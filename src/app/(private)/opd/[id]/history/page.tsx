import Link from "next/link";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { VisitPrintActions } from "@/components/opd/visit-print-actions";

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

export default async function OpdPatientVisitHistoryPage({ params }: PageProps) {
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

  const [patient, visits, clinicRows] = await Promise.all([
    prisma.patient.findUnique({
      where: { id: patientId },
    }),
    prisma.visit.findMany({
      where: { patientId },
      include: {
        doctor: {
          select: {
            name: true,
          },
        },
        prescriptions: {
          orderBy: {
            createdAt: "asc",
          },
        },
      },
      orderBy: {
        visitDate: "desc",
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

  const clinic = clinicRows[0] ?? null;

  return (
    <main className="min-h-screen bg-neutral-100 p-4 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <section className="rounded-2xl bg-white p-6 shadow-sm md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-neutral-500">Patient Visit History</p>
              <h1 className="mt-1 text-3xl font-semibold text-neutral-900">{patient.name}</h1>
              <p className="mt-2 text-sm text-neutral-600">
                {patient.age} years, {patient.gender}
                {patient.phone ? ` • ${patient.phone}` : ""}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <ButtonLink href={`/opd/${patient.id}`} label="Back to OPD Form" />
              <ButtonLink href="/opd" label="Back to Queue" />
            </div>
          </div>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm md:p-8">
          <h2 className="text-xl font-semibold text-neutral-900">Visit History</h2>

          <div className="mt-4 space-y-3">
            {visits.length === 0 ? (
              <p className="text-sm text-neutral-500">No visits recorded yet.</p>
            ) : (
              visits.map((visit) => (
                <article key={visit.id} className="rounded-xl border border-neutral-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium text-neutral-900">{formatDateTime(visit.visitDate)}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs text-neutral-500">Doctor: {visit.doctor.name}</p>
                      <VisitPrintActions
                        clinic={clinic}
                        patient={{
                          name: patient.name,
                          age: patient.age,
                          gender: patient.gender,
                          phone: patient.phone,
                        }}
                        visit={{
                          id: visit.id,
                          visitDateIso: visit.visitDate.toISOString(),
                          doctorName: visit.doctor.name,
                          prescriptions: visit.prescriptions.map((prescription) => ({
                            name: prescription.name,
                            qty: prescription.qty,
                            unit: prescription.unit,
                            timesPerDay: prescription.timesPerDay,
                            price: prescription.price,
                          })),
                          treatments: Array.isArray(visit.treatments)
                            ? (visit.treatments as Array<{ name?: string; price?: number }>).map((treatment) => ({
                                name: treatment.name || "Treatment",
                                price: typeof treatment.price === "number" ? treatment.price : 0,
                              }))
                            : [],
                        }}
                      />
                    </div>
                  </div>

                  <div className="mt-2 grid gap-2 text-sm text-neutral-700 md:grid-cols-2">
                    <p>Temperature: {visit.temperature ?? "-"}</p>
                    <p>Blood Pressure: {visit.bloodPressure ?? "-"}</p>
                    <p>Pulse: {visit.pulse ?? "-"}</p>
                    <p>Weight: {visit.weight ?? "-"}</p>
                  </div>

                  <div className="mt-3 space-y-2 text-sm text-neutral-700">
                    <p><strong>Subjective:</strong> {visit.subjective || "-"}</p>
                    <p><strong>Objective:</strong> {visit.objective || "-"}</p>
                    <p><strong>Assessment:</strong> {visit.assessment || "-"}</p>
                    <p><strong>Plan:</strong> {visit.plan || "-"}</p>
                    <p><strong>Notes:</strong> {visit.notes || "-"}</p>
                  </div>

                  {visit.prescriptions.length > 0 ? (
                    <div className="mt-4 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                      <p className="text-sm font-medium text-neutral-900">Prescriptions</p>
                      <ul className="mt-2 space-y-1 text-sm text-neutral-700">
                        {visit.prescriptions.map((medicine) => (
                          <li key={medicine.id}>
                            {medicine.name} - Qty {medicine.qty}
                            {medicine.timesPerDay || medicine.unit ? ` (${medicine.timesPerDay || "-"}, ${medicine.unit || "-"})` : ""}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {Array.isArray(visit.treatments) && visit.treatments.length > 0 ? (
                    <div className="mt-4 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                      <p className="text-sm font-medium text-neutral-900">Treatments</p>
                      <ul className="mt-2 space-y-1 text-sm text-neutral-700">
                        {(visit.treatments as Array<{ name?: string }>).map((treatment, index) => (
                          <li key={`${visit.id}-treatment-${index}`}>{treatment.name || "Treatment"}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {Array.isArray(visit.woundImages) && visit.woundImages.length > 0 ? (
                    <div className="mt-4">
                      <p className="text-sm font-medium text-neutral-900">
                        Wound Images ({visit.woundImages.length})
                      </p>
                      <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {(visit.woundImages as Array<{ dataUrl?: string; name?: string }>).map((image, index) => (
                          <figure key={`${visit.id}-${index}`} className="overflow-hidden rounded-lg border border-neutral-200 bg-neutral-50">
                            {image.dataUrl ? (
                              <Image
                                src={image.dataUrl}
                                alt={image.name || `Wound image ${index + 1}`}
                                width={640}
                                height={320}
                                unoptimized
                                className="h-40 w-full object-cover"
                              />
                            ) : null}
                            <figcaption className="px-3 py-2 text-xs text-neutral-500">
                              {image.name || `Wound image ${index + 1}`}
                            </figcaption>
                          </figure>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </article>
              ))
            )}
          </div>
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
