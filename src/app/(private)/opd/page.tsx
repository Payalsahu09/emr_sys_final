import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { OpdQueueDashboard, type QueueEntryView } from "@/components/opd/queue";

type PageProps = {
	searchParams?: Promise<{
		q?: string;
		status?: string;
	}>;
};

function getStartOfToday() {
	const now = new Date();
	now.setHours(0, 0, 0, 0);
	return now;
}

function normalizeStatus(status?: string) {
	if (status === "WAITING" || status === "IN_PROGRESS" || status === "COMPLETED") {
		return status;
	}

	return "ALL";
}

type QueueEntryDbRow = {
	id: number;
	queueDate: Date;
	tokenNumber: number;
	status: string;
	complaint: string | null;
	notes: string | null;
	completedAt: Date | null;
	createdAt: Date;
	patient: {
		id: number;
		name: string;
		age: number;
		gender: string;
		phone: string | null;
		address: string | null;
	};
	createdBy: {
		name: string;
	};
};

function toQueueEntryView(entry: QueueEntryDbRow): QueueEntryView {
	return {
		...entry,
		queueDate: entry.queueDate.toISOString(),
		completedAt: entry.completedAt ? entry.completedAt.toISOString() : null,
		createdAt: entry.createdAt.toISOString(),
	};
}

export default async function OpdPage({ searchParams }: PageProps) {
	const session = await getSession();

	if (!session.isLoggedIn || !session.user) {
		redirect("/signin");
	}

	const allowedRoles = new Set(["DOCTOR", "ADMIN"]);

	if (!session.user.roles.some((role) => allowedRoles.has(role))) {
		redirect("/dashboard");
	}

	const resolvedSearchParams = (await searchParams) ?? {};
	const queueDate = getStartOfToday();
	const selectedStatus = normalizeStatus(resolvedSearchParams.status);
	const search = resolvedSearchParams.q?.trim() ?? "";

	const statusWhere = selectedStatus === "ALL" ? {} : { status: selectedStatus };
	const numericSearch = Number(search);
	const orSearchConditions = search
		? [
				{ patient: { name: { contains: search, mode: "insensitive" as const } } },
				{ patient: { phone: { contains: search, mode: "insensitive" as const } } },
				{ complaint: { contains: search, mode: "insensitive" as const } },
				...(Number.isNaN(numericSearch) ? [] : [{ tokenNumber: numericSearch }]),
			]
		: [];

	const [entries, total, waiting, inProgress, completed] = await Promise.all([
		prisma.opdQueueEntry.findMany({
			where: {
				queueDate,
				...statusWhere,
				...(orSearchConditions.length ? { OR: orSearchConditions } : {}),
			},
			include: {
				patient: true,
				createdBy: {
					select: {
						name: true,
					},
				},
			},
			orderBy: { tokenNumber: "asc" },
		}),
		prisma.opdQueueEntry.count({ where: { queueDate } }),
		prisma.opdQueueEntry.count({ where: { queueDate, status: "WAITING" } }),
		prisma.opdQueueEntry.count({ where: { queueDate, status: "IN_PROGRESS" } }),
		prisma.opdQueueEntry.count({ where: { queueDate, status: "COMPLETED" } }),
	]);

	return (
		<main className="min-h-screen bg-background p-4 md:p-8">
			<div className="mx-auto max-w-7xl">
				<div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-border bg-card p-5 shadow-[0_10px_40px_rgba(15,23,42,0.08)] backdrop-blur">
					<div>
						<p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">OPD Queue Control</p>
						<h1 className="mt-2 text-3xl font-semibold text-slate-950">Doctor Queue Dashboard</h1>
						<p className="mt-2 text-sm text-slate-600">
							Manage today&apos;s patients, move them through consultation, and close out completed entries.
						</p>
					</div>

					
				</div>

				<OpdQueueDashboard
					entries={(entries as QueueEntryDbRow[]).map(toQueueEntryView)}
					summary={{ total, waiting, inProgress, completed }}
					selectedStatus={selectedStatus}
					search={search}
				/>
			</div>
		</main>
	);
}
