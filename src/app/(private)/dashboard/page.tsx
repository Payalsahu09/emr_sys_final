import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import DashboardPageView, {
	type DashboardBreakdownPoint,
	type DashboardTrendPoint,
} from "@/components/dashboard/page";

function getStartOfToday() {
	const now = new Date();
	now.setHours(0, 0, 0, 0);
	return now;
}

function formatDateKey(date: Date) {
	return date.toISOString().slice(0, 10);
}

function getTomorrow(startOfToday: Date) {
	const nextDay = new Date(startOfToday);
	nextDay.setDate(nextDay.getDate() + 1);
	return nextDay;
}

function getWeekStart(startOfToday: Date) {
	const weekStart = new Date(startOfToday);
	weekStart.setDate(weekStart.getDate() - 6);
	return weekStart;
}

function getPastWeekDays(startOfToday: Date) {
	const days: Date[] = [];

	for (let index = 6; index >= 0; index -= 1) {
		const day = new Date(startOfToday);
		day.setDate(day.getDate() - index);
		days.push(day);
	}

	return days;
}

function toQueueStatusColor(status: string) {
	switch (status) {
		case "WAITING":
			return "var(--chart-1)";
		case "IN_PROGRESS":
			return "var(--chart-3)";
		case "COMPLETED":
			return "var(--chart-2)";
		default:
			return "var(--chart-5)";
	}
}

function normalizeGender(gender: string) {
	const upper = gender.trim().toUpperCase();

	if (upper === "MALE" || upper === "FEMALE" || upper === "OTHER") {
		return upper;
	}

	return "UNKNOWN";
}

function toGenderColor(gender: string) {
	switch (gender) {
		case "MALE":
			return "var(--chart-1)";
		case "FEMALE":
			return "var(--chart-2)";
		case "OTHER":
			return "var(--chart-4)";
		default:
			return "var(--chart-5)";
	}
}

export default async function DashboardPage() {
	const session = await getSession();

	if (!session.isLoggedIn || !session.user) {
		redirect("/signin");
	}

	const startOfToday = getStartOfToday();
	const tomorrow = getTomorrow(startOfToday);
	const weekStart = getWeekStart(startOfToday);

	const [
		totalPatients,
		opdToday,
		completedToday,
		activeIpd,
		appointmentsToday,
		opdBillsToday,
		ipdBillsToday,
		queueStatusRaw,
		genderRaw,
		weeklyTotalsRaw,
		weeklyCompletedRaw,
		weeklyOpdBills,
		weeklyIpdBills,
	] = await Promise.all([
		prisma.patient.count(),
		prisma.opdQueueEntry.count({ where: { queueDate: startOfToday } }),
		prisma.opdQueueEntry.count({ where: { queueDate: startOfToday, status: "COMPLETED" } }),
		prisma.ipdAdmission.count({ where: { status: "ADMITTED" } }),
		prisma.appointment.count({
			where: {
				appointmentDate: {
					gte: startOfToday,
					lt: tomorrow,
				},
			},
		}),
		prisma.bill.aggregate({
			where: {
				createdAt: {
					gte: startOfToday,
					lt: tomorrow,
				},
			},
			_sum: { amount: true },
		}),
		prisma.ipdBill.aggregate({
			where: {
				createdAt: {
					gte: startOfToday,
					lt: tomorrow,
				},
			},
			_sum: { amount: true },
		}),
		prisma.opdQueueEntry.groupBy({
			by: ["status"],
			where: { queueDate: startOfToday },
			_count: { _all: true },
		}),
		prisma.patient.groupBy({
			by: ["gender"],
			_count: { _all: true },
		}),
		prisma.opdQueueEntry.groupBy({
			by: ["queueDate"],
			where: {
				queueDate: {
					gte: weekStart,
					lt: tomorrow,
				},
			},
			_count: { _all: true },
		}),
		prisma.opdQueueEntry.groupBy({
			by: ["queueDate"],
			where: {
				queueDate: {
					gte: weekStart,
					lt: tomorrow,
				},
				status: "COMPLETED",
			},
			_count: { _all: true },
		}),
		prisma.bill.findMany({
			where: {
				createdAt: {
					gte: weekStart,
					lt: tomorrow,
				},
			},
			select: {
				createdAt: true,
				amount: true,
			},
		}),
		prisma.ipdBill.findMany({
			where: {
				createdAt: {
					gte: weekStart,
					lt: tomorrow,
				},
			},
			select: {
				createdAt: true,
				amount: true,
			},
		}),
	]);

	const queueStatus: DashboardBreakdownPoint[] = queueStatusRaw
		.map((entry) => ({
			label: entry.status,
			value: entry._count._all,
			fill: toQueueStatusColor(entry.status),
		}))
		.sort((left, right) => right.value - left.value);

	const genderCountMap = new Map<string, number>();

	for (const entry of genderRaw) {
		const key = normalizeGender(entry.gender);
		const existing = genderCountMap.get(key) ?? 0;
		genderCountMap.set(key, existing + entry._count._all);
	}

	const genderMix: DashboardBreakdownPoint[] = Array.from(genderCountMap.entries())
		.map(([label, value]) => ({
			label,
			value,
			fill: toGenderColor(label),
		}))
		.sort((left, right) => right.value - left.value);

	const totalsMap = new Map(
		weeklyTotalsRaw.map((entry) => [formatDateKey(entry.queueDate), entry._count._all])
	);
	const completedMap = new Map(
		weeklyCompletedRaw.map((entry) => [formatDateKey(entry.queueDate), entry._count._all])
	);
	const revenueMap = new Map<string, number>();

	for (const entry of weeklyOpdBills) {
		const key = formatDateKey(entry.createdAt);
		revenueMap.set(key, (revenueMap.get(key) ?? 0) + entry.amount);
	}

	for (const entry of weeklyIpdBills) {
		const key = formatDateKey(entry.createdAt);
		revenueMap.set(key, (revenueMap.get(key) ?? 0) + entry.amount);
	}

	const formatter = new Intl.DateTimeFormat("en-IN", {
		month: "short",
		day: "numeric",
	});
	const dayLabelFormatter = new Intl.DateTimeFormat("en-IN", {
		weekday: "short",
	});

	const opdTrend: DashboardTrendPoint[] = getPastWeekDays(startOfToday).map((day) => {
		const key = formatDateKey(day);

		return {
			date: formatter.format(day),
			label: dayLabelFormatter.format(day),
			total: totalsMap.get(key) ?? 0,
			completed: completedMap.get(key) ?? 0,
			revenue: revenueMap.get(key) ?? 0,
		};
	});

	const revenueToday = (opdBillsToday._sum.amount ?? 0) + (ipdBillsToday._sum.amount ?? 0);

	return (
		<DashboardPageView
			userEmail={session.user.email}
			totals={{
				totalPatients,
				opdToday,
				completedToday,
				activeIpd,
				appointmentsToday,
				revenueToday,
			}}
			opdTrend={opdTrend}
			queueStatus={queueStatus}
			genderMix={genderMix}
		/>
	);
}
