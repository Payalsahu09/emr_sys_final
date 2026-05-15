import { redirect } from "next/navigation";
import { SetupPageContent } from "@/components/setup/page";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export default async function SetupPage() {
  const session = await getSession();

  if (!session.isLoggedIn || !session.user) {
    redirect("/signin");
  }

  const allowedRoles = new Set(["ADMIN", "DOCTOR"]);

  if (!session.user.roles.some((role) => allowedRoles.has(role))) {
    redirect("/dashboard");
  }

  const [medicines, treatments, clinic] = await Promise.all([
    prisma.medicine.findMany({
      orderBy: { name: "asc" },
    }),
    prisma.treatment.findMany({
      orderBy: { name: "asc" },
    }),
    prisma.clicnic.findFirst({
      orderBy: { id: "asc" },
    }),
  ]);

  return (
    <main className="min-h-screen bg-background p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="rounded-3xl border border-border bg-card p-5 shadow-[0_10px_40px_rgba(15,23,42,0.08)] backdrop-blur">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Hospital Setup</p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-950">Master Data Configuration</h1>
          <p className="mt-2 text-sm text-slate-600">
            Manage medicines and treatment pricing used during OPD and billing workflows.
          </p>
        </div>

        <SetupPageContent
          medicines={medicines.map((item) => ({
            ...item,
            updatedAt: item.updatedAt.toISOString(),
          }))}
          treatments={treatments.map((item) => ({
            ...item,
            updatedAt: item.updatedAt.toISOString(),
          }))}
          clinic={
            clinic
              ? {
                  id: clinic.id,
                  doctorname: clinic.doctorname,
                  docqualification: clinic.docqualification,
                  hname: clinic.hname,
                  tagline: clinic.tagline,
                  address: clinic.address,
                  phone: clinic.phone,
                }
              : null
          }
        />
      </div>
    </main>
  );
}
