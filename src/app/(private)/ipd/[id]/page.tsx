import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { IpdRecordForm } from "@/components/ipd/ipd-record-form";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import type { IpdAdmissionDelegate } from "@/generated/prisma/models/IpdAdmission";

type IpdRecordPrismaClient = typeof prisma & {
  ipdAdmission: IpdAdmissionDelegate;
};

const ipdRecordPrisma = prisma as IpdRecordPrismaClient;

type PageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams?: Promise<{
    quickAdd?: string;
  }>;
};

type ClinicInfo = {
  doctorname: string;
  docqualification: string;
  hname: string;
  tagline: string;
  address: string;
  phone: string;
  logoPath: string | null;
  footerText: string | null;
  signatureName: string | null;
  signatureTitle: string | null;
  qrText: string | null;
};

export default async function IpdRecordPage({ params, searchParams }: PageProps) {
  const session = await getSession();

  if (!session.isLoggedIn || !session.user) {
    redirect("/signin");
  }

  const allowedRoles = new Set(["ADMIN", "DOCTOR", "RECEPTIONIST"]);

  if (!session.user.roles.some((role) => allowedRoles.has(role))) {
    redirect("/dashboard");
  }

  const { id } = await params;
  const resolvedSearchParams = (await searchParams) ?? {};
  const admissionId = Number(id);
  const quickAdd = resolvedSearchParams.quickAdd === "medicine" || resolvedSearchParams.quickAdd === "treatment"
    ? resolvedSearchParams.quickAdd
    : null;

  if (!Number.isInteger(admissionId) || admissionId <= 0) {
    notFound();
  }

  const [admission, medicines, treatments, clinic] = await Promise.all([
    ipdRecordPrisma.ipdAdmission.findUnique({
      where: {
        id: admissionId,
      },
      include: {
        patient: {
          select: {
            id: true,
            name: true,
            age: true,
            gender: true,
            phone: true,
            address: true,
          },
        },
        bed: {
          select: {
            ward: true,
            room: true,
            bedNumber: true,
            floor: true,
          },
        },
        attendingDoctor: {
          select: {
            id: true,
            name: true,
          },
        },
        prescriptions: {
          orderBy: {
            id: "asc",
          },
          select: {
            id: true,
            name: true,
            qty: true,
            unit: true,
            timesPerDay: true,
            price: true,
          },
        },
        bills: {
          orderBy: {
            createdAt: "desc",
          },
          select: {
            id: true,
            amount: true,
            createdAt: true,
            details: true,
          },
        },
      },
    }),
    ipdRecordPrisma.medicine.findMany({
      select: {
        id: true,
        name: true,
        price: true,
        unit: true,
        timesPerDay: true,
      },
      orderBy: {
        name: "asc",
      },
    }),
    ipdRecordPrisma.treatment.findMany({
      select: {
        id: true,
        name: true,
        price: true,
      },
      orderBy: {
        name: "asc",
      },
    }),
    ipdRecordPrisma.clicnic.findFirst({
      orderBy: {
        id: "asc",
      },
      select: {
        doctorname: true,
        docqualification: true,
        hname: true,
        tagline: true,
        address: true,
        phone: true,
        logoPath: true,
        footerText: true,
        signatureName: true,
        signatureTitle: true,
        qrText: true,
      },
    }),
  ]);

  if (!admission) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_#f8fafc,_#dbeafe_55%,_#d8e4f0_100%)] p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="rounded-3xl border border-white/60 bg-white/80 p-6 shadow-[0_10px_40px_rgba(15,23,42,0.08)] backdrop-blur md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">IPD Detailed Form</p>
              <h1 className="mt-2 text-3xl font-semibold text-slate-950">In-Patient Record</h1>
              <p className="mt-2 text-sm text-slate-600">
                Manage prescription and treatment charges separately, then discharge with total treatment amount calculation.
              </p>
            </div>

            <Link
              href="/ipd"
              className="inline-flex h-10 items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Back to IPD Dashboard
            </Link>
          </div>
        </section>

        <IpdRecordForm
          admission={{
            ...admission,
            admittedAt: admission.admittedAt.toISOString(),
            dischargedAt: admission.dischargedAt ? admission.dischargedAt.toISOString() : null,
            bills: admission.bills.map((bill: { id: number; amount: number; createdAt: Date }) => ({
              id: bill.id,
              amount: bill.amount,
              createdAt: bill.createdAt.toISOString(),
              details: (bill as { details?: unknown }).details,
            })),
          }}
          medicines={medicines}
          treatments={treatments}
          clinic={(clinic as ClinicInfo | null) ?? null}
          initialQuickAdd={quickAdd}
        />
      </div>
    </main>
  );
}
