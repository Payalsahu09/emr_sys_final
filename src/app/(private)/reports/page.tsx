import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { ReportsDataTables } from "@/components/reports";

type ReportsPageProps = {
  searchParams?: Promise<{
    start?: string;
    end?: string;
  }>;
};

function toDateInputValue(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getDefaultDateRange() {
  const today = new Date();
  const end = new Date(today);
  end.setHours(0, 0, 0, 0);

  const start = new Date(end);
  start.setDate(start.getDate() - 6);

  return {
    startInput: toDateInputValue(start),
    endInput: toDateInputValue(end),
  };
}

function parseDateInput(value: string | undefined, fallback: string) {
  const safeValue = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : fallback;
  const parsed = new Date(`${safeValue}T00:00:00`);

  if (Number.isNaN(parsed.getTime())) {
    return new Date(`${fallback}T00:00:00`);
  }

  return parsed;
}

function getDateRange(searchStart?: string, searchEnd?: string) {
  const defaults = getDefaultDateRange();
  const parsedStart = parseDateInput(searchStart, defaults.startInput);
  const parsedEnd = parseDateInput(searchEnd, defaults.endInput);

  const startOfRange = parsedStart <= parsedEnd ? parsedStart : parsedEnd;
  const endOfRange = parsedEnd >= parsedStart ? parsedEnd : parsedStart;

  const start = new Date(startOfRange);
  start.setHours(0, 0, 0, 0);

  const end = new Date(endOfRange);
  end.setHours(23, 59, 59, 999);

  return {
    start,
    end,
    startInput: toDateInputValue(startOfRange),
    endInput: toDateInputValue(endOfRange),
  };
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

export default async function ReportsPage({ searchParams }: ReportsPageProps) {
  const session = await getSession();

  if (!session.isLoggedIn || !session.user) {
    redirect("/signin");
  }

  const allowedRoles = new Set(["ADMIN", "DOCTOR", "RECEPTIONIST"]);

  if (!session.user.roles.some((role) => allowedRoles.has(role))) {
    redirect("/dashboard");
  }

  const resolvedSearchParams = (await searchParams) ?? {};
  const { start, end, startInput, endInput } = getDateRange(
    resolvedSearchParams.start,
    resolvedSearchParams.end,
  );

  const [
    ipdAdmissions,
    ipdAdmissionsCount,
    ipdDischargesCount,
    ipdRevenueAggregate,
    opdBills,
    opdBillsCount,
    opdVisitCount,
    opdRevenueAggregate,
    appointmentsCount,
  ] = await Promise.all([
    prisma.ipdAdmission.findMany({
      where: {
        admittedAt: {
          gte: start,
          lte: end,
        },
      },
      include: {
        patient: {
          select: {
            name: true,
            phone: true,
          },
        },
        bed: {
          select: {
            ward: true,
            room: true,
            bedNumber: true,
          },
        },
        attendingDoctor: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        admittedAt: "desc",
      },
      take: 200,
    }),
    prisma.ipdAdmission.count({
      where: {
        admittedAt: {
          gte: start,
          lte: end,
        },
      },
    }),
    prisma.ipdAdmission.count({
      where: {
        dischargedAt: {
          gte: start,
          lte: end,
        },
      },
    }),
    prisma.ipdBill.aggregate({
      where: {
        createdAt: {
          gte: start,
          lte: end,
        },
      },
      _sum: {
        amount: true,
      },
    }),
    prisma.bill.findMany({
      where: {
        createdAt: {
          gte: start,
          lte: end,
        },
      },
      include: {
        visit: {
          select: {
            id: true,
            visitDate: true,
            patient: {
              select: {
                name: true,
                phone: true,
              },
            },
            doctor: {
              select: {
                name: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 200,
    }),
    prisma.bill.count({
      where: {
        createdAt: {
          gte: start,
          lte: end,
        },
      },
    }),
    prisma.visit.count({
      where: {
        visitDate: {
          gte: start,
          lte: end,
        },
      },
    }),
    prisma.bill.aggregate({
      where: {
        createdAt: {
          gte: start,
          lte: end,
        },
      },
      _sum: {
        amount: true,
      },
    }),
    prisma.appointment.count({
      where: {
        appointmentDate: {
          gte: start,
          lte: end,
        },
      },
    }),
  ]);

  const ipdRevenue = ipdRevenueAggregate._sum.amount ?? 0;
  const opdRevenue = opdRevenueAggregate._sum.amount ?? 0;

  const ipdReportRows = ipdAdmissions.map((admission) => ({
    id: admission.id,
    patientName: admission.patient.name,
    patientPhone: admission.patient.phone ?? "",
    bedLabel: `${admission.bed.ward} / ${admission.bed.room || "-"} / ${admission.bed.bedNumber}`,
    doctorName: admission.attendingDoctor?.name ?? "-",
    admittedAt: admission.admittedAt.toISOString(),
    dischargedAt: admission.dischargedAt ? admission.dischargedAt.toISOString() : "",
    status: admission.status,
  }));

  const opdBillReportRows = opdBills.map((bill) => ({
    id: bill.id,
    billDate: bill.createdAt.toISOString(),
    amount: bill.amount,
    visitDate: bill.visit.visitDate.toISOString(),
    patientName: bill.visit.patient.name,
    patientPhone: bill.visit.patient.phone ?? "",
    doctorName: bill.visit.doctor.name,
  }));

  return (
    <main className="min-h-screen bg-background p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <section className="rounded-3xl border border-border bg-card p-6 shadow-[0_10px_40px_rgba(15,23,42,0.08)] backdrop-blur md:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Analytics</p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-950">IPD and OPD Reports</h1>
          <p className="mt-2 text-sm text-slate-600">
            Filter by date range to review admissions, OPD queue activity, revenue, and appointments.
          </p>

          <form className="mt-5 grid gap-3 rounded-2xl bg-slate-50 p-4 md:grid-cols-[1fr_1fr_auto_auto]" method="get">
            <label className="text-sm font-medium text-slate-700">
              Start date
              <input
                type="date"
                name="start"
                defaultValue={startInput}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-blue-500 focus:ring-2"
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              End date
              <input
                type="date"
                name="end"
                defaultValue={endInput}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-blue-500 focus:ring-2"
              />
            </label>

            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 md:self-end"
            >
              Apply
            </button>

            <a
              href="/reports"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-center text-sm font-medium text-slate-700 transition hover:bg-slate-100 md:self-end"
            >
              Reset
            </a>
          </form>
        </section>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5 bg-card rounded-3xl border border-border p-5 shadow-sm backdrop-blur">
          <article className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">IPD Admissions</p>
            <p className="mt-2 text-2xl font-semibold text-blue-950">{ipdAdmissionsCount}</p>
          </article>

          <article className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">IPD Discharges</p>
            <p className="mt-2 text-2xl font-semibold text-emerald-950">{ipdDischargesCount}</p>
          </article>

          <article className="rounded-2xl border border-sky-200 bg-sky-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">OPD Bills</p>
            <p className="mt-2 text-2xl font-semibold text-sky-950">{opdBillsCount}</p>
          </article>

          <article className="rounded-2xl border border-violet-200 bg-violet-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-violet-700">OPD Visits</p>
            <p className="mt-2 text-2xl font-semibold text-violet-950">{opdVisitCount}</p>
          </article>

          <article className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Appointments</p>
            <p className="mt-2 text-2xl font-semibold text-amber-950">{appointmentsCount}</p>
          </article>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">IPD Revenue</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{formatCurrency(ipdRevenue)}</p>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">OPD Revenue</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{formatCurrency(opdRevenue)}</p>
            <p className="mt-2 text-xs text-slate-500">Generated OPD bills in range: {opdBillsCount}</p>
          </article>
        </section>

        <ReportsDataTables ipdRows={ipdReportRows} opdBillRows={opdBillReportRows} />
      </div>
    </main>
  );
}
