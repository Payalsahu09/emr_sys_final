"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

type IpdActionState = {
  success: boolean;
  message: string;
  dischargedAt?: string;
  dischargeSummaryText?: string;
  treatmentTotalAmount?: number;
  errors?: {
    [field: string]: string[] | undefined;
  };
};

const bedStatusEnum = z.enum(["AVAILABLE", "OCCUPIED", "MAINTENANCE"]);
const admissionStatusEnum = z.enum(["ADMITTED", "DISCHARGED"]);

const bedSchema = z.object({
  ward: z.string().trim().min(1, "Ward is required."),
  room: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  bedNumber: z.string().trim().min(1, "Bed number is required."),
  bedType: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  floor: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  notes: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
});

const bedStatusSchema = z.object({
  bedId: z.coerce.number().int().positive(),
  status: bedStatusEnum,
});

const bedDeleteSchema = z.object({
  bedId: z.coerce.number().int().positive(),
});

const admissionSchema = z.object({
  patientId: z.coerce.number().int().positive(),
  bedId: z.coerce.number().int().positive(),
  attendingDoctorId: z
    .preprocess(
      (value) => {
        if (value === null || value === undefined || value === "") {
          return undefined;
        }
        return value;
      },
      z.coerce.number().int().positive().optional(),
    ),
  reason: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  diagnosis: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  notes: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
});

const dischargeSchema = z.object({
  admissionId: z.coerce.number().int().positive(),
  dischargeSummary: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
});

const ipdChartSchema = z.object({
  admissionId: z.coerce.number().int().positive(),
});

const patientRegistrationSchema = z.object({
  name: z.string().trim().min(2, "Patient name must be at least 2 characters."),
  age: z.coerce.number().int().min(0, "Age must be 0 or greater.").max(120, "Age must be 120 or less."),
  gender: z
    .string()
    .trim()
    .toUpperCase()
    .refine((value) => ["MALE", "FEMALE", "OTHER"].includes(value), {
      message: "Gender must be Male, Female, or Other.",
    }),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined)
    .refine((value) => !value || value.length >= 10, "Phone number must be at least 10 characters."),
  address: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
});

type RegisterPatientResult = {
  success: boolean;
  message: string;
  patientId?: number;
  errors?: {
    [field: string]: string[] | undefined;
  };
};

function readSelectedIds(formData: FormData, key: string): number[] {
  return Array.from(
    new Set(
      formData
        .getAll(key)
        .map((value) => Number(value))
        .filter((value) => Number.isInteger(value) && value > 0),
    ),
  );
}

function readPrescriptionQuantities(formData: FormData, medicineIds: number[]): Map<number, number> {
  const quantities = new Map<number, number>();

  for (const medicineId of medicineIds) {
    const rawQuantity = formData.get(`medicineQty-${medicineId}`);
    const parsedQuantity = Number(rawQuantity);
    quantities.set(medicineId, Number.isInteger(parsedQuantity) && parsedQuantity > 0 ? parsedQuantity : 1);
  }

  return quantities;
}

async function requireIpdAccess(options?: { allowReceptionist?: boolean }) {
  const session = await getSession();

  if (!session.isLoggedIn || !session.user) {
    redirect("/signin");
  }

  const allowedRoles = options?.allowReceptionist
    ? new Set(["ADMIN", "DOCTOR", "RECEPTIONIST"])
    : new Set(["ADMIN", "DOCTOR"]);
  const hasAccess = session.user.roles.some((role) => allowedRoles.has(role));

  if (!hasAccess) {
    redirect("/dashboard");
  }

  return session.user;
}

function normalizeErrorMessage(error: unknown, fallback: string) {
  if (!(error instanceof Error)) {
    return fallback;
  }

  if (error.message.includes("Unique constraint")) {
    return "This bed already exists in the selected ward.";
  }

  return fallback;
}

export async function createBed(
  _prevState: IpdActionState,
  formData: FormData,
): Promise<IpdActionState> {
  await requireIpdAccess();

  const parsed = bedSchema.safeParse({
    ward: formData.get("ward"),
    room: formData.get("room"),
    bedNumber: formData.get("bedNumber"),
    bedType: formData.get("bedType"),
    floor: formData.get("floor"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Please fix the highlighted errors.",
      errors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    await prisma.bed.create({
      data: {
        ...parsed.data,
        status: "AVAILABLE",
      },
    });
  } catch (error) {
    return {
      success: false,
      message: normalizeErrorMessage(error, "Unable to create bed right now."),
    };
  }

  revalidatePath("/beds");
  revalidatePath("/ipd");

  return {
    success: true,
    message: "Bed created successfully.",
  };
}

type BedStatusActionState = {
  success: boolean;
  message: string;
};

export async function updateBedStatus(
  _prevState: BedStatusActionState | null,
  formData: FormData,
): Promise<BedStatusActionState> {
  await requireIpdAccess();

  if (!formData) {
    return { success: false, message: "Invalid request. Please try again." };
  }

  const parsed = bedStatusSchema.safeParse({
    bedId: formData.get("bedId"),
    status: formData.get("status"),
  });

  if (!parsed.success) {
    return { success: false, message: "Invalid bed or status." };
  }

  const bed = await prisma.bed.findUnique({
    where: { id: parsed.data.bedId },
    select: { id: true, status: true, ward: true, bedNumber: true },
  });

  if (!bed) {
    return { success: false, message: "Bed not found." };
  }

  const activeAdmission = await prisma.ipdAdmission.findFirst({
    where: {
      bedId: parsed.data.bedId,
      status: admissionStatusEnum.enum.ADMITTED,
    },
    select: { id: true },
  });

  if (parsed.data.status === bedStatusEnum.enum.AVAILABLE && activeAdmission) {
    await prisma.$transaction(async (tx) => {
      await tx.ipdAdmission.update({
        where: { id: activeAdmission.id },
        data: {
          status: admissionStatusEnum.enum.DISCHARGED,
          dischargedAt: new Date(),
          dischargeSummary: "Bed force-freed manually from beds page.",
        },
      });

      await tx.bed.update({
        where: { id: parsed.data.bedId },
        data: { status: parsed.data.status },
      });
    });
  } else {
    await prisma.bed.update({
      where: { id: parsed.data.bedId },
      data: { status: parsed.data.status },
    });
  }

  revalidatePath("/", "layout");

  return {
    success: true,
    message:
      activeAdmission && parsed.data.status === bedStatusEnum.enum.AVAILABLE
        ? "Bed marked available and existing patient auto-discharged."
        : "Bed status updated.",
  };
}

export async function deleteBed(
  _prevState: IpdActionState,
  formData: FormData,
): Promise<IpdActionState> {
  await requireIpdAccess();

  const parsed = bedDeleteSchema.safeParse({
    bedId: formData.get("bedId"),
  });

  if (!parsed.success) {
    return { success: false, message: "Invalid bed ID." };
  }

  const anyAdmission = await prisma.ipdAdmission.findFirst({
    where: {
      bedId: parsed.data.bedId,
    },
    select: { id: true },
  });

  if (anyAdmission) {
    return { success: false, message: "Cannot delete bed with existing admission records." };
  }

  await prisma.bed.delete({
    where: { id: parsed.data.bedId },
  });

  revalidatePath("/beds");
  revalidatePath("/ipd");

  return { success: true, message: "Bed deleted successfully." };
}

export async function admitPatient(
  _prevState: IpdActionState,
  formData: FormData,
): Promise<IpdActionState> {
  try {
    const user = await requireIpdAccess({ allowReceptionist: true });

    const patientIdStr = formData.get("patientId");
    const bedIdStr = formData.get("bedId");

    if (!patientIdStr || String(patientIdStr).trim() === "") {
      return {
        success: false,
        message: "Please select a patient first.",
        errors: { patientId: ["Patient is required"] },
      };
    }

    if (!bedIdStr || String(bedIdStr).trim() === "") {
      return {
        success: false,
        message: "Please select a bed.",
        errors: { bedId: ["Bed is required"] },
      };
    }

    const parsed = admissionSchema.safeParse({
      patientId: patientIdStr,
      bedId: bedIdStr,
      attendingDoctorId: formData.get("attendingDoctorId"),
      reason: formData.get("reason"),
      diagnosis: formData.get("diagnosis"),
      notes: formData.get("notes"),
    });

    if (!parsed.success) {
      return {
        success: false,
        message: "Please fix the highlighted errors.",
        errors: parsed.error.flatten().fieldErrors,
      };
    }

    const existingPatientAdmission = await prisma.ipdAdmission.findFirst({
      where: {
        patientId: parsed.data.patientId,
        status: admissionStatusEnum.enum.ADMITTED,
      },
      select: { id: true },
    });

    if (existingPatientAdmission) {
      return {
        success: false,
        message: "This patient already has an active IPD admission.",
      };
    }

    await prisma.$transaction(async (tx) => {
      const bedInfo = await tx.bed.findUnique({
        where: { id: parsed.data.bedId },
        select: { id: true, ward: true, bedNumber: true },
      });

      if (!bedInfo) {
        throw new Error(`Bed not found with ID: ${parsed.data.bedId}`);
      }

      const activeBedAdmission = await tx.ipdAdmission.findFirst({
        where: {
          bedId: parsed.data.bedId,
          status: admissionStatusEnum.enum.ADMITTED,
        },
        select: { id: true },
      });

      if (activeBedAdmission) {
        throw new Error("Bed is already occupied by another patient. Please refresh and try another bed.");
      }

      const bedUpdateResult = await tx.bed.updateMany({
        where: {
          id: parsed.data.bedId,
          status: "AVAILABLE",
        },
        data: {
          status: bedStatusEnum.enum.OCCUPIED,
        },
      });

      if (bedUpdateResult.count === 0) {
        throw new Error("This bed is already booked or currently unavailable. Please refresh and select another bed.");
      }

      await tx.ipdAdmission.create({
        data: {
          patientId: parsed.data.patientId,
          bedId: parsed.data.bedId,
          admittedById: user.id,
          attendingDoctorId: parsed.data.attendingDoctorId,
          reason: parsed.data.reason,
          diagnosis: parsed.data.diagnosis,
          notes: parsed.data.notes,
          status: admissionStatusEnum.enum.ADMITTED,
        },
      });
    });

    revalidatePath("/ipd");
    revalidatePath("/beds");

    return {
      success: true,
      message: "Patient admitted successfully.",
    };
  } catch (error) {
    console.error("admitPatient error:", error);
    const message = error instanceof Error ? error.message : "An unexpected error occurred";
    return {
      success: false,
      message: message,
    };
  }
}

export async function dischargePatient(
  _prevState: IpdActionState,
  formData: FormData,
): Promise<IpdActionState> {
  await requireIpdAccess();

  const parsed = dischargeSchema.safeParse({
    admissionId: formData.get("admissionId"),
    dischargeSummary: formData.get("dischargeSummary"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Please fix the highlighted errors.",
      errors: parsed.error.flatten().fieldErrors,
    };
  }

  const now = new Date();
  let treatmentTotalAmount = 0;
  let dischargeSummaryText: string | undefined;

  try {
    await prisma.$transaction(async (tx) => {
      const admission = await tx.ipdAdmission.findUnique({
        where: { id: parsed.data.admissionId },
        select: {
          id: true,
          bedId: true,
          status: true,
        },
      });

      if (!admission || admission.status !== admissionStatusEnum.enum.ADMITTED) {
        throw new Error("Admission not active");
      }

      const treatmentTotal = await tx.ipdBill.aggregate({
        where: {
          ipdAdmissionId: admission.id,
        },
        _sum: {
          amount: true,
        },
      });

      treatmentTotalAmount = treatmentTotal._sum.amount ?? 0;

      const summaryWithCharges = parsed.data.dischargeSummary
        ? `${parsed.data.dischargeSummary}\nTreatment Charges Total (INR): ${treatmentTotalAmount.toFixed(2)}`
        : `Treatment Charges Total (INR): ${treatmentTotalAmount.toFixed(2)}`;
      dischargeSummaryText = summaryWithCharges;

      await tx.ipdAdmission.update({
        where: { id: admission.id },
        data: {
          status: admissionStatusEnum.enum.DISCHARGED,
          dischargedAt: now,
          dischargeSummary: summaryWithCharges,
        },
      });

      const otherActiveAdmission = await tx.ipdAdmission.findFirst({
        where: {
          bedId: admission.bedId,
          status: admissionStatusEnum.enum.ADMITTED,
        },
        select: { id: true },
      });

      if (!otherActiveAdmission) {
        await tx.bed.update({
          where: { id: admission.bedId },
          data: {
            status: bedStatusEnum.enum.AVAILABLE,
          },
        });
      }
    });
  } catch {
    return {
      success: false,
      message: "Unable to discharge patient right now.",
    };
  }

  revalidatePath("/ipd");
  revalidatePath("/beds");

  return {
    success: true,
    message: `Patient discharged successfully. Treatment total: INR ${treatmentTotalAmount.toFixed(2)}.`,
    dischargedAt: now.toISOString(),
    dischargeSummaryText,
    treatmentTotalAmount,
  };
}

export async function saveIpdPrescriptionAndBilling(
  _prevState: IpdActionState,
  formData: FormData,
): Promise<IpdActionState> {
  await requireIpdAccess();

  const parsed = ipdChartSchema.safeParse({
    admissionId: formData.get("admissionId"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Invalid admission details.",
      errors: parsed.error.flatten().fieldErrors,
    };
  }

  const selectedMedicineIds = readSelectedIds(formData, "medicineIds");
  const selectedTreatmentIds = readSelectedIds(formData, "treatmentIds");
  const prescriptionQuantities = readPrescriptionQuantities(formData, selectedMedicineIds);

  if (selectedMedicineIds.length === 0 && selectedTreatmentIds.length === 0) {
    return {
      success: false,
      message: "Select at least one medicine or treatment.",
    };
  }

  const admission = await prisma.ipdAdmission.findUnique({
    where: { id: parsed.data.admissionId },
    select: {
      id: true,
      status: true,
      patient: {
        select: {
          name: true,
        },
      },
    },
  });

  if (!admission || admission.status !== admissionStatusEnum.enum.ADMITTED) {
    return {
      success: false,
      message: "Only active IPD admissions can be updated.",
    };
  }

  const [selectedMedicines, selectedTreatments] = await Promise.all([
    selectedMedicineIds.length
      ? prisma.medicine.findMany({
          where: { id: { in: selectedMedicineIds } },
          select: {
            id: true,
            name: true,
            description: true,
            price: true,
            unit: true,
            timesPerDay: true,
          },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
    selectedTreatmentIds.length
      ? prisma.treatment.findMany({
          where: { id: { in: selectedTreatmentIds } },
          select: {
            id: true,
            name: true,
            price: true,
          },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
  ]);

  const treatmentItems = selectedTreatments.map((treatment) => ({
    id: treatment.id,
    name: treatment.name,
    price: treatment.price,
  }));
  const treatmentBillAmount = treatmentItems.reduce((total, item) => total + item.price, 0);

  const medicineBillAmount = selectedMedicines.reduce((total, medicine) => {
    const qty = prescriptionQuantities.get(medicine.id) ?? 1;
    return total + medicine.price * qty;
  }, 0);

  await prisma.$transaction(async (tx) => {
    await tx.ipdPrescription.deleteMany({
      where: {
        ipdAdmissionId: admission.id,
      },
    });

    if (selectedMedicines.length > 0) {
      await tx.ipdPrescription.createMany({
        data: selectedMedicines.map((medicine) => ({
          ipdAdmissionId: admission.id,
          name: medicine.name,
          description: medicine.description,
          price: medicine.price,
          qty: prescriptionQuantities.get(medicine.id) ?? 1,
          unit: medicine.unit,
          timesPerDay: medicine.timesPerDay,
        })),
      });
    }

    await tx.ipdAdmission.update({
      where: { id: admission.id },
      data: {
        treatments: treatmentItems.length > 0 ? treatmentItems : undefined,
      },
    });

    if (treatmentItems.length > 0) {
      await tx.ipdBill.create({
        data: {
          ipdAdmissionId: admission.id,
          amount: treatmentBillAmount,
          details: {
            items: treatmentItems,
          },
        },
      });
    }

    if (selectedMedicines.length > 0) {
      await tx.ipdBill.create({
        data: {
          ipdAdmissionId: admission.id,
          amount: medicineBillAmount,
          details: {
            items: selectedMedicines.map((medicine) => ({
              id: medicine.id,
              name: medicine.name,
              price: medicine.price,
              qty: prescriptionQuantities.get(medicine.id) ?? 1,
            })),
          },
        },
      });
    }
  });

  revalidatePath("/ipd");
  revalidatePath("/beds");

  return {
    success: true,
    message: `Prescription and billing saved for ${admission.patient.name}.`,
  };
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

export async function searchPatientsByPhoneForIpd(
  phoneQuery: string,
): Promise<Array<{
  id: number;
  name: string;
  age: number;
  gender: string;
  phone: string;
  address: string | null;
}>> {
  await requireIpdAccess({ allowReceptionist: true });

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

  return patients as Array<{
    id: number;
    name: string;
    age: number;
    gender: string;
    phone: string;
    address: string | null;
  }>;
}

export async function registerPatientForIpd(data: {
  name: string;
  age: number;
  gender: string;
  phone?: string;
  address?: string;
}): Promise<RegisterPatientResult> {
  const user = await requireIpdAccess({ allowReceptionist: true });

  const parsed = patientRegistrationSchema.safeParse(data);

  if (!parsed.success) {
    return {
      success: false,
      message: "Please fix the highlighted errors.",
      errors: parsed.error.flatten().fieldErrors,
    };
  }

  const values = parsed.data;

  try {
    const createdPatient = await prisma.patient.create({
      data: {
        name: values.name,
        age: values.age,
        gender: normalizeGender(values.gender),
        phone: values.phone,
        address: values.address,
        createdById: user.id,
      },
      select: { id: true },
    });

    revalidatePath("/ipd");

    return {
      success: true,
      message: "Patient registered successfully.",
      patientId: createdPatient.id,
    };
  } catch (error) {
    const message = normalizeErrorMessage(error, "Unable to register patient. Please try again.");
    return {
      success: false,
      message,
    };
  }
}