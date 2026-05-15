import { redirect } from "next/navigation";
import { IpdPageContent } from "@/components/ipd/page";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import type { BedDelegate } from "@/generated/prisma/models/Bed";
import type { IpdAdmissionDelegate } from "@/generated/prisma/models/IpdAdmission";
import type { PatientDelegate } from "@/generated/prisma/models/Patient";
import type { UserDelegate } from "@/generated/prisma/models/User";

type IpdPrismaClient = typeof prisma & {
  bed: BedDelegate;
  patient: PatientDelegate;
  user: UserDelegate;
  ipdAdmission: IpdAdmissionDelegate;
};

type BedRow = {
  id: number;
  ward: string;
  room: string | null;
  bedNumber: string;
  status: string;
};

type DoctorOption = {
  id: number;
  name: string;
};

type AdmissionRow = {
  id: number;
  patient: {
    id: number;
    name: string;
    age: number;
    gender: string;
    phone: string | null;
  };
  bed: {
    id: number;
    ward: string;
    room: string | null;
    bedNumber: string;
  };
  attendingDoctor: DoctorOption | null;
  admittedAt: Date;
  dischargedAt: Date | null;
  bills: Array<{
    id: number;
    amount: number;
    createdAt: Date;
  }>;
  status: string;
};

const ipdPrisma = prisma as IpdPrismaClient;

export default async function IpdPage() {
  const session = await getSession();

  if (!session.isLoggedIn || !session.user) {
    redirect("/signin");
  }

  const allowedRoles = new Set(["ADMIN", "DOCTOR", "RECEPTIONIST"]);

  if (!session.user.roles.some((role) => allowedRoles.has(role))) {
    redirect("/dashboard");
  }

  const [beds, doctors, _occupiedBedIds, activeAdmissions, recentAdmissions] = await Promise.all([
    ipdPrisma.bed.findMany({
      orderBy: [
        { ward: "asc" },
        { bedNumber: "asc" },
      ],
    }) as Promise<BedRow[]>,
    ipdPrisma.user.findMany({
      where: {
        isActive: true,
        roles: {
          some: {
            role: {
              name: {
                in: ["DOCTOR", "ADMIN"],
              },
            },
          },
        },
      },
      select: {
        id: true,
        name: true,
      },
      orderBy: {
        name: "asc",
      },
    }) as Promise<DoctorOption[]>,
    ipdPrisma.ipdAdmission.findMany({
      where: {
        status: "ADMITTED",
      },
      select: {
        bedId: true,
      },
    }) as Promise<{ bedId: number }[]>,
    ipdPrisma.ipdAdmission.findMany({
      where: {
        status: "ADMITTED",
      },
      include: {
        patient: {
          select: {
            id: true,
            name: true,
            age: true,
            gender: true,
            phone: true,
          },
        },
        bed: {
          select: {
            id: true,
            ward: true,
            room: true,
            bedNumber: true,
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
        },
        bills: {
          select: {
            id: true,
            amount: true,
            createdAt: true,
          },
          orderBy: {
            createdAt: "desc",
          },
          take: 1,
        },
      },
      orderBy: {
        admittedAt: "desc",
      },
    }) as Promise<AdmissionRow[]>,
    ipdPrisma.ipdAdmission.findMany({
      include: {
        patient: {
          select: {
            id: true,
            name: true,
            age: true,
            gender: true,
            phone: true,
          },
        },
        bed: {
          select: {
            id: true,
            ward: true,
            room: true,
            bedNumber: true,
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
        },
        bills: {
          select: {
            id: true,
            amount: true,
            createdAt: true,
          },
          orderBy: {
            createdAt: "desc",
          },
          take: 1,
        },
      },
      orderBy: {
        admittedAt: "desc",
      },
      take: 15,
    }) as Promise<AdmissionRow[]>,
  ]);

  const mappedActiveAdmissions = activeAdmissions.map((item: AdmissionRow) => ({
    ...item,
    admittedAt: item.admittedAt ? new Date(item.admittedAt).toISOString() : new Date().toISOString(),
    dischargedAt: item.dischargedAt ? new Date(item.dischargedAt).toISOString() : null,
    bills: (item.bills || []).map((bill: { id: number; amount: number; createdAt: Date }) => ({
      id: bill.id,
      amount: bill.amount,
      createdAt: bill.createdAt ? new Date(bill.createdAt).toISOString() : new Date().toISOString(),
    })),
  }));

  const mappedRecentAdmissions = recentAdmissions.map((item: AdmissionRow) => ({
    ...item,
    admittedAt: item.admittedAt ? new Date(item.admittedAt).toISOString() : new Date().toISOString(),
    dischargedAt: item.dischargedAt ? new Date(item.dischargedAt).toISOString() : null,
    bills: (item.bills || []).map((bill: { id: number; amount: number; createdAt: Date }) => ({
      id: bill.id,
      amount: bill.amount,
      createdAt: bill.createdAt ? new Date(bill.createdAt).toISOString() : new Date().toISOString(),
    })),
  }));

  return (
    <main className="min-h-screen bg-background p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <section className="rounded-3xl border border-border bg-card p-6 shadow-[0_10px_40px_rgba(15,23,42,0.08)] backdrop-blur md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">In-Patient Department</p>
              <h1 className="mt-2 text-3xl font-semibold text-slate-950">IPD Admission Desk</h1>
              <p className="mt-2 text-sm text-slate-600">
                Admit patients, assign beds, and discharge directly from one workflow.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-border bg-card p-5 shadow-sm backdrop-blur md:p-6">
          {(() => {
            const occupiedIds = new Set(_occupiedBedIds.map((record) => record.bedId));
            const filteredAvailable = beds.filter((bed) => 
              (bed.status || "").trim().toUpperCase() === "AVAILABLE" && !occupiedIds.has(bed.id)
            );

            return (
              <IpdPageContent
                beds={beds}
                availableBeds={filteredAvailable}
                activeAdmissions={mappedActiveAdmissions}
                recentAdmissions={mappedRecentAdmissions}
                doctors={doctors}
              />
            );
          })()}
        </section>
      </div>
    </main>
  );
}
