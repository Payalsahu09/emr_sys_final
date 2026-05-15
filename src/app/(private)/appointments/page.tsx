import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { AppointmentManager, type AppointmentRow } from "@/components/appointments/appointment-manager";

export default async function AppointmentsPage() {
  const session = await getSession();

  if (!session.isLoggedIn || !session.user) {
    redirect("/signin");
  }

  const [appointments, doctors] = await Promise.all([
    prisma.appointment.findMany({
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
        doctor: {
          select: {
            id: true,
            name: true,
          },
        },
        queueEntry: {
          select: {
            id: true,
            tokenNumber: true,
            status: true,
          },
        },
      },
      orderBy: [
        {
          appointmentDate: "asc",
        },
        {
          createdAt: "desc",
        },
      ],
      take: 40,
    }),
    prisma.user.findMany({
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
        email: true,
      },
      orderBy: {
        name: "asc",
      },
    }),
  ]);

  const doctorOptions = doctors.length > 0
    ? doctors
    : [
        {
          id: session.user.id,
          name: session.user.name,
          email: session.user.email,
        },
      ];

  const appointmentRows = appointments.map((appointment) => ({
    ...appointment,
    appointmentDate: appointment.appointmentDate.toISOString(),
    checkedInAt: appointment.checkedInAt ? appointment.checkedInAt.toISOString() : null,
    cancelledAt: appointment.cancelledAt ? appointment.cancelledAt.toISOString() : null,
  })) as AppointmentRow[];

  return (
    <main className="min-h-screen bg-background p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <section className="rounded-3xl border border-border bg-card p-6 shadow-[0_10px_40px_rgba(15,23,42,0.08)] backdrop-blur md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-primary">Patient Appointments</p>
              <h1 className="mt-2 text-3xl font-semibold text-foreground">Appointment Scheduler</h1>
              <p className="mt-2 text-sm text-muted-foreground">Book patient visits, manage time slots, and move today&apos;s appointments into the OPD queue.</p>
            </div>
            
            
          </div>
        </section>

        <AppointmentManager appointments={appointmentRows} doctors={doctorOptions} />
      </div>
    </main>
  );
}