import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { VisitCompletionDialog } from "@/components/opd/visit-completion-dialog";

type MedicineOption = {
  id: number;
  name: string;
  unit: string;
  timesPerDay: string;
};

type TreatmentOption = {
  id: number;
  name: string;
  price: number;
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

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

function formatDateTime(value: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value);
}

export default async function OpdPatientDetailsPage({ params }: PageProps) {
  const session = await getSession();

  if (!session.isLoggedIn || !session.user) {
    redirect("/signin");
  }

  const allowedRoles = new Set(["DOCTOR", "ADMIN"]);
  if (!session.user.roles.some((role) => allowedRoles.has(role))) {
    redirect("/dashboard");
  }

  const { id } = await params;
  const patientId = Number(id);

  if (!Number.isInteger(patientId) || patientId <= 0) {
    notFound();
  }

  const [patient, visitCount, queueEntries, medicines, treatments, clinicRows] = await Promise.all([
    prisma.patient.findUnique({
      where: { id: patientId },
    }),
    prisma.visit.count({
      where: { patientId },
    }),
    prisma.opdQueueEntry.findMany({
      where: { patientId },
      orderBy: {
        queueDate: "desc",
      },
      take: 10,
    }),
    prisma.medicine.findMany({
      select: {
        id: true,
        name: true,
        unit: true,
        timesPerDay: true,
      },
      orderBy: {
        name: "asc",
      },
    }),
    prisma.treatment.findMany({
      select: {
        id: true,
        name: true,
        price: true,
      },
      orderBy: {
        name: "asc",
      },
    }),
    prisma.$queryRaw<ClinicInfo[]>`
      SELECT
        doctorname,
        docqualification,
        hname,
        tagline,
        address,
        phone,
        "logoPath",
        "footerText",
        "signatureName",
        "signatureTitle",
        "qrText"
      FROM "clicnic"
      ORDER BY "updatedAt" DESC
      LIMIT 1
    `,
  ]);

  if (!patient) {
    notFound();
  }

  const activeQueueEntry = queueEntries.find((entry) => entry.status !== "COMPLETED") ?? null;
  const clinic = clinicRows[0] ?? null;

  return (
    <main className="min-h-screen bg-neutral-100 p-4 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <section className="rounded-2xl bg-white p-6 shadow-sm md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-neutral-500">Patient Profile</p>
              <h1 className="mt-1 text-3xl font-semibold text-neutral-900">{patient.name}</h1>
              <p className="mt-2 text-sm text-neutral-600">
                {patient.age} years, {patient.gender}
                {patient.phone ? ` • ${patient.phone}` : ""}
              </p>
              {patient.address ? <p className="mt-1 text-sm text-neutral-500">{patient.address}</p> : null}
            </div>

            <ButtonLink href="/opd" label="Back to Queue" />
          </div>

          <div className="mt-6 grid gap-3 md:grid-cols-4">
            <InfoCard label="Weight" value={patient.weight ? `${patient.weight} kg` : "-"} />
            <InfoCard label="Height" value={patient.height ? `${patient.height} cm` : "-"} />
            <InfoCard label="Total Visits" value={String(visitCount)} />
            <InfoCard label="Last Updated" value={formatDateTime(patient.updatedAt)} />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <ButtonLink href={`/opd/${patient.id}/history`} label="Open Visit History" />
          </div>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm md:p-8">
          {activeQueueEntry ? (
            <VisitCompletionDialog
              queueEntryId={activeQueueEntry.id}
              tokenNumber={activeQueueEntry.tokenNumber}
              patientName={patient.name}
              patientAge={patient.age}
              patientGender={patient.gender}
              patientPhone={patient.phone}
              clinic={clinic}
              medicines={medicines as MedicineOption[]}
              treatments={treatments as TreatmentOption[]}
            />
          ) : (
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-sm text-neutral-600">
              No active queue entry available for checkout. Add this patient to OPD queue first.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function ButtonLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex h-9 items-center justify-center rounded-md border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 shadow-sm hover:bg-neutral-50"
    >
      {label}
    </Link>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3">
      <p className="text-xs uppercase tracking-wide text-neutral-500">{label}</p>
      <p className="mt-1 text-sm font-medium text-neutral-900">{value}</p>
    </div>
  );
}
