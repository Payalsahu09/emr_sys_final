import { redirect } from "next/navigation";
import { BedsPageContent } from "@/components/beds/page";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import type { BedDelegate } from "@/generated/prisma/models/Bed";

type BedsPrismaClient = typeof prisma & {
  bed: BedDelegate;
};

const bedsPrisma = prisma as BedsPrismaClient;

export default async function BedsPage() {
  const session = await getSession();

  if (!session.isLoggedIn || !session.user) {
    redirect("/signin");
  }

  const allowedRoles = new Set(["ADMIN", "DOCTOR", "RECEPTIONIST"]);

  if (!session.user.roles.some((role) => allowedRoles.has(role))) {
    redirect("/dashboard");
  }

  const beds = await bedsPrisma.bed.findMany({
    orderBy: [
      { ward: "asc" },
      { bedNumber: "asc" },
    ],
  });

  const mappedBeds = beds.map((bed) => ({
    ...bed,
  }));

  return (
    <main className="min-h-screen bg-background p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <section className="rounded-3xl border border-border bg-card p-6 shadow-[0_10px_40px_rgba(15,23,42,0.08)] backdrop-blur md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Bed Operations</p>
              <h1 className="mt-2 text-3xl font-semibold text-slate-950">Bed Management</h1>
              <p className="mt-2 text-sm text-slate-600">
                Configure bed inventory, monitor occupancy, and control bed availability.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-border bg-card p-5 shadow-sm backdrop-blur md:p-6">
          <BedsPageContent beds={mappedBeds} />
        </section>
      </div>
    </main>
  );
}
