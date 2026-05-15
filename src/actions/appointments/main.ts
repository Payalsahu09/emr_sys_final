"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import type { appointmentDelegate } from "@/generated/prisma/models/appointment";

type AppointmentDelegate = appointmentDelegate;

const appointmentPrisma = prisma as typeof prisma & { appointment: AppointmentDelegate };

const appointmentBookingSchema = z.object({
  existingPatientId: z
    .coerce
    .number()
    .int()
    .positive()
    .optional(),
  patientName: z.string().trim().min(2, "Patient name must be at least 2 characters."),
  patientPhone: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined)
    .refine((value) => !value || value.length >= 10, "Phone number must be at least 10 digits."),
  patientAge: z.coerce.number().int().min(0, "Age must be 0 or greater.").max(120, "Age must be 120 or less."),
  patientGender: z
    .string()
    .trim()
    .toUpperCase()
    .refine((value) => ["MALE", "FEMALE", "OTHER"].includes(value), {
      message: "Gender must be Male, Female, or Other.",
    }),
  patientAddress: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  doctorId: z.coerce.number().int().positive(),
  appointmentDate: z.string().trim().min(1, "Appointment date is required."),
  appointmentTime: z
    .string()
    .trim()
    .regex(/^\d{2}:\d{2}$/, "Appointment time must be in HH:MM format."),
  reason: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
});

const appointmentIdSchema = z.object({
  appointmentId: z.coerce.number().int().positive(),
});

const appointmentRescheduleSchema = z.object({
  appointmentId: z.coerce.number().int().positive(),
  appointmentDate: z.string().trim().min(1, "Appointment date is required."),
  appointmentTime: z
    .string()
    .trim()
    .regex(/^\d{2}:\d{2}$/, "Appointment time must be in HH:MM format."),
});

const cancelAppointmentSchema = z.object({
  appointmentId: z.coerce.number().int().positive(),
  cancelReason: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
});

function getStartOfDay(value: Date) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

function buildAppointmentDateTime(dateValue: string, timeValue: string) {
  const appointmentDateTime = new Date(`${dateValue}T${timeValue}:00`);

  if (Number.isNaN(appointmentDateTime.getTime())) {
    return null;
  }

  return appointmentDateTime;
}

async function requireLoggedInUser() {
  const session = await getSession();

  if (!session.isLoggedIn || !session.user) {
    redirect("/signin");
  }

  return session.user;
}

async function createQueueEntryForAppointment(params: {
  appointmentId: number;
  patientId: number;
  createdById: number;
  queueDate: Date;
  complaint?: string;
}) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await prisma.$transaction(async (tx) => {
        const appointmentTx = tx as typeof tx & { appointment: AppointmentDelegate };

        const existingQueueEntry = await tx.opdQueueEntry.findFirst({
          where: {
            patientId: params.patientId,
            queueDate: params.queueDate,
          },
          select: {
            id: true,
            tokenNumber: true,
          },
        });

        if (existingQueueEntry) {
          await appointmentTx.appointment.update({
            where: { id: params.appointmentId },
            data: {
              queueEntryId: existingQueueEntry.id,
              status: "CHECKED_IN",
              checkedInAt: new Date(),
            },
          });

          return {
            tokenNumber: existingQueueEntry.tokenNumber,
            alreadyQueued: true,
          } as const;
        }

        const lastToken = await tx.opdQueueEntry.findFirst({
          where: { queueDate: params.queueDate },
          orderBy: { tokenNumber: "desc" },
          select: { tokenNumber: true },
        });

        const nextTokenNumber = (lastToken?.tokenNumber ?? 0) + 1;

        const createdQueueEntry = await tx.opdQueueEntry.create({
          data: {
            queueDate: params.queueDate,
            tokenNumber: nextTokenNumber,
            status: "WAITING",
            complaint: params.complaint,
            patientId: params.patientId,
            createdById: params.createdById,
          },
          select: {
            id: true,
            tokenNumber: true,
          },
        });

        await appointmentTx.appointment.update({
          where: { id: params.appointmentId },
          data: {
            queueEntryId: createdQueueEntry.id,
            status: "CHECKED_IN",
            checkedInAt: new Date(),
          },
        });

        return {
          tokenNumber: createdQueueEntry.tokenNumber,
          alreadyQueued: false,
        } as const;
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      const isTokenConflict = message.includes("queueDate") && message.includes("tokenNumber");

      if (!isTokenConflict || attempt === 2) {
        throw error;
      }
    }
  }

  return null;
}

function normalizeGender(gender: string) {
  if (gender === "MALE") {
    return "Male";
  }

  if (gender === "FEMALE") {
    return "Female";
  }

  return "Other";
}

async function queueTodayAppointments() {
  const user = await requireLoggedInUser();
  const queueDate = getStartOfDay(new Date());

  const appointments = await appointmentPrisma.appointment.findMany({
    where: {
      status: "SCHEDULED",
      appointmentDate: {
        gte: queueDate,
        lt: new Date(queueDate.getTime() + 24 * 60 * 60 * 1000),
      },
      queueEntryId: null,
    },
    select: {
      id: true,
      patientId: true,
      reason: true,
    },
  });

  let queuedCount = 0;

  for (const appointment of appointments) {
    const result = await createQueueEntryForAppointment({
      appointmentId: appointment.id,
      patientId: appointment.patientId,
      createdById: user.id,
      queueDate,
      complaint: appointment.reason || undefined,
    });

    if (result) {
      queuedCount += 1;
    }
  }

  revalidatePath("/appointments");
  revalidatePath("/opd");
  revalidatePath("/dashboard");

  return queuedCount;
}

export async function bookAppointment(
  _prevState: {
    success: boolean;
    message: string;
    errors?: {
      [field: string]: string[] | undefined;
    };
  },
  formData: FormData,
): Promise<{
  success: boolean;
  message: string;
  appointmentId?: number;
  errors?: {
    [field: string]: string[] | undefined;
  };
}> {
  const user = await requireLoggedInUser();

  const parsed = appointmentBookingSchema.safeParse({
    existingPatientId: formData.get("existingPatientId") || undefined,
    patientName: formData.get("patientName"),
    patientPhone: formData.get("patientPhone"),
    patientAge: formData.get("patientAge"),
    patientGender: formData.get("patientGender"),
    patientAddress: formData.get("patientAddress"),
    doctorId: formData.get("doctorId"),
    appointmentDate: formData.get("appointmentDate"),
    appointmentTime: formData.get("appointmentTime"),
    reason: formData.get("reason"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Please fix the highlighted errors.",
      errors: parsed.error.flatten().fieldErrors,
    };
  }

  const appointmentAt = buildAppointmentDateTime(parsed.data.appointmentDate, parsed.data.appointmentTime);

  if (!appointmentAt) {
    return {
      success: false,
      message: "Please enter a valid appointment date and time.",
    };
  }

  const now = new Date();

  if (appointmentAt.getTime() < now.getTime()) {
    return {
      success: false,
      message: "Appointment time cannot be in the past.",
    };
  }

  let patient = parsed.data.existingPatientId
    ? await prisma.patient.findUnique({
        where: {
          id: parsed.data.existingPatientId,
        },
        select: {
          id: true,
          name: true,
        },
      })
    : null;

  if (parsed.data.existingPatientId && !patient) {
    return {
      success: false,
      message: "Selected patient was not found. Please search again.",
    };
  }

  if (!patient && parsed.data.patientPhone) {
    patient = await prisma.patient.findFirst({
      where: {
        phone: parsed.data.patientPhone,
      },
      select: {
        id: true,
        name: true,
      },
    });
  }

  if (!patient) {
    const createdPatient = await prisma.patient.create({
      data: {
        name: parsed.data.patientName,
        age: parsed.data.patientAge,
        gender: normalizeGender(parsed.data.patientGender),
        phone: parsed.data.patientPhone,
        address: parsed.data.patientAddress,
        createdById: user.id,
      },
      select: {
        id: true,
        name: true,
      },
    });

    patient = createdPatient;
  }

  const appointment = await appointmentPrisma.appointment.create({
    data: {
      patientId: patient.id,
      doctorId: parsed.data.doctorId,
      appointmentDate: appointmentAt,
      reason: parsed.data.reason,
      status: "SCHEDULED",
    },
    select: {
      id: true,
      appointmentDate: true,
    },
  });

  const bookingDate = getStartOfDay(appointment.appointmentDate);
  const today = getStartOfDay(new Date());

  if (bookingDate.getTime() === today.getTime()) {
    const queueResult = await createQueueEntryForAppointment({
      appointmentId: appointment.id,
      patientId: patient.id,
      createdById: user.id,
      queueDate: today,
      complaint: parsed.data.reason,
    });

    revalidatePath("/appointments");
    revalidatePath("/opd");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: queueResult?.alreadyQueued
        ? `${patient.name} booked and linked to today's queue. Token #${queueResult.tokenNumber}`
        : `${patient.name} booked for today and added to today's queue. Token #${queueResult?.tokenNumber ?? "-"}`,
      appointmentId: appointment.id,
    };
  }

  revalidatePath("/appointments");
  revalidatePath("/opd");
  revalidatePath("/dashboard");

  return {
    success: true,
    message: `${patient.name} booked successfully for ${appointmentAt.toLocaleString("en-IN")}.`,
    appointmentId: appointment.id,
  };
}

export async function cancelAppointment(formData: FormData) {
  await requireLoggedInUser();

  const parsed = cancelAppointmentSchema.safeParse({
    appointmentId: formData.get("appointmentId"),
    cancelReason: formData.get("cancelReason"),
  });

  if (!parsed.success) {
    return;
  }

  const appointment = await appointmentPrisma.appointment.findUnique({
    where: {
      id: parsed.data.appointmentId,
    },
    include: {
      queueEntry: true,
    },
  });

  if (!appointment) {
    return;
  }

  if (appointment.status === "COMPLETED") {
    return;
  }

  if (appointment.queueEntry && appointment.queueEntry.status === "WAITING") {
    await prisma.opdQueueEntry.delete({
      where: {
        id: appointment.queueEntry.id,
      },
    });
  }

  await appointmentPrisma.appointment.update({
    where: { id: appointment.id },
    data: {
      status: "CANCELLED",
      cancelledAt: new Date(),
      cancelReason: parsed.data.cancelReason,
      queueEntryId: null,
    },
  });

  revalidatePath("/appointments");
  revalidatePath("/opd");
  revalidatePath("/dashboard");
}

export async function rescheduleAppointment(formData: FormData) {
  const user = await requireLoggedInUser();

  const parsed = appointmentRescheduleSchema.safeParse({
    appointmentId: formData.get("appointmentId"),
    appointmentDate: formData.get("appointmentDate"),
    appointmentTime: formData.get("appointmentTime"),
  });

  if (!parsed.success) {
    return;
  }

  const appointmentAt = buildAppointmentDateTime(parsed.data.appointmentDate, parsed.data.appointmentTime);

  if (!appointmentAt || appointmentAt.getTime() < new Date().getTime()) {
    return;
  }

  const appointment = await appointmentPrisma.appointment.findUnique({
    where: {
      id: parsed.data.appointmentId,
    },
    include: {
      queueEntry: true,
    },
  });

  if (!appointment || appointment.status === "COMPLETED") {
    return;
  }

  if (appointment.queueEntry && appointment.queueEntry.status === "WAITING") {
    await prisma.opdQueueEntry.delete({
      where: {
        id: appointment.queueEntry.id,
      },
    });
  }

  const updatedAppointment = await appointmentPrisma.appointment.update({
    where: { id: appointment.id },
    data: {
      appointmentDate: appointmentAt,
      status: "SCHEDULED",
      cancelledAt: null,
      cancelReason: null,
      checkedInAt: null,
      queueEntryId: null,
    },
    select: {
      id: true,
      appointmentDate: true,
      patientId: true,
      reason: true,
    },
  });

  const queueDate = getStartOfDay(updatedAppointment.appointmentDate);
  const today = getStartOfDay(new Date());

  if (queueDate.getTime() === today.getTime()) {
    await createQueueEntryForAppointment({
      appointmentId: updatedAppointment.id,
      patientId: updatedAppointment.patientId,
      createdById: user.id,
      queueDate: today,
      complaint: updatedAppointment.reason || undefined,
    });
  }

  revalidatePath("/appointments");
  revalidatePath("/opd");
  revalidatePath("/dashboard");
}

export async function queueAppointmentToOpd(formData: FormData) {
  const user = await requireLoggedInUser();

  const parsed = appointmentIdSchema.safeParse({
    appointmentId: formData.get("appointmentId"),
  });

  if (!parsed.success) {
    return;
  }

  const appointment = await appointmentPrisma.appointment.findUnique({
    where: { id: parsed.data.appointmentId },
    include: {
      patient: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  if (!appointment || appointment.status !== "SCHEDULED") {
    return;
  }

  const queueDate = getStartOfDay(appointment.appointmentDate);
  const today = getStartOfDay(new Date());

  if (queueDate.getTime() !== today.getTime()) {
    return;
  }

  await createQueueEntryForAppointment({
    appointmentId: appointment.id,
    patientId: appointment.patientId,
    createdById: user.id,
    queueDate: today,
    complaint: appointment.reason || undefined,
  });

  revalidatePath("/appointments");
  revalidatePath("/opd");
  revalidatePath("/dashboard");
}

export async function syncTodayAppointmentsToQueue() {
  await queueTodayAppointments();
}

export async function searchPatientsForAppointment(phoneQuery: string): Promise<
  Array<{
    id: number;
    name: string;
    age: number;
    gender: string;
    phone: string;
    address: string | null;
  }>
> {
  await requireLoggedInUser();

  const normalizedPhoneQuery = phoneQuery.trim();

  if (normalizedPhoneQuery.length < 3) {
    return [];
  }

  const patients = await prisma.patient.findMany({
    where: {
      phone: {
        contains: normalizedPhoneQuery,
        mode: "insensitive",
      },
      NOT: {
        phone: null,
      },
    },
    orderBy: {
      updatedAt: "desc",
    },
    take: 8,
    select: {
      id: true,
      name: true,
      age: true,
      gender: true,
      phone: true,
      address: true,
    },
  });

  return patients
    .filter((patient): patient is typeof patient & { phone: string } => Boolean(patient.phone))
    .map((patient) => ({
      id: patient.id,
      name: patient.name,
      age: patient.age,
      gender: patient.gender,
      phone: patient.phone,
      address: patient.address,
    }));
}
