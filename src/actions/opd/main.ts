"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

const opdRegistrationSchema = z.object({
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
  weight: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? Number(value) : undefined))
    .refine((value) => value === undefined || Number.isFinite(value), "Weight must be a valid number."),
  height: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? Number(value) : undefined))
    .refine((value) => value === undefined || Number.isFinite(value), "Height must be a valid number."),
  complaint: z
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

function getStartOfToday() {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now;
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

async function createQueueEntryForPatient(params: {
  patientId: number;
  createdById: number;
  complaint?: string;
  notes?: string;
}) {
  const queueDate = getStartOfToday();

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await prisma.$transaction(async (tx) => {
        const alreadyQueued = await tx.opdQueueEntry.findFirst({
          where: {
            patientId: params.patientId,
            queueDate,
          },
          select: {
            tokenNumber: true,
          },
        });

        if (alreadyQueued) {
          return {
            tokenNumber: alreadyQueued.tokenNumber,
            alreadyQueued: true,
          } as const;
        }

        const lastToken = await tx.opdQueueEntry.findFirst({
          where: { queueDate },
          orderBy: { tokenNumber: "desc" },
          select: { tokenNumber: true },
        });

        const nextTokenNumber = (lastToken?.tokenNumber ?? 0) + 1;

        const queueEntry = await tx.opdQueueEntry.create({
          data: {
            queueDate,
            tokenNumber: nextTokenNumber,
            status: "WAITING",
            complaint: params.complaint,
            notes: params.notes,
            patientId: params.patientId,
            createdById: params.createdById,
          },
          select: { tokenNumber: true },
        });

        return {
          tokenNumber: queueEntry.tokenNumber,
          alreadyQueued: false,
        } as const;
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      const isQueueTokenConflict = message.includes("queueDate") && message.includes("tokenNumber");

      if (!isQueueTokenConflict || attempt === 2) {
        throw error;
      }
    }
  }

  return null;
}

const queueStatusSchema = z.object({
  queueEntryId: z.coerce.number().int().positive(),
  status: z.enum(["WAITING", "IN_PROGRESS", "COMPLETED"]),
});

const deleteQueueSchema = z.object({
  queueEntryId: z.coerce.number().int().positive(),
});

const existingPatientQueueSchema = z.object({
  patientId: z.coerce.number().int().positive(),
  complaint: z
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

const quickAddMedicineSchema = z.object({
  name: z.string().trim().min(2, "Medicine name must be at least 2 characters."),
  description: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  price: z.coerce.number().min(0, "Price must be 0 or greater."),
  unit: z.string().trim().min(1, "Unit is required."),
  timesPerDay: z.string().trim().min(1, "Times per day is required."),
});

const quickAddTreatmentSchema = z.object({
  name: z.string().trim().min(2, "Treatment name must be at least 2 characters."),
  description: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  price: z.coerce.number().min(0, "Price must be 0 or greater."),
});

const visitCompletionSchema = z.object({
  queueEntryId: z.coerce.number().int().positive(),
  temperature: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? Number(value) : undefined))
    .refine((value) => value === undefined || Number.isFinite(value), "Temperature must be a valid number."),
  bloodPressure: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  pulse: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? Number(value) : undefined))
    .refine((value) => value === undefined || Number.isInteger(value), "Pulse must be a valid integer."),
  weight: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? Number(value) : undefined))
    .refine((value) => value === undefined || Number.isFinite(value), "Weight must be a valid number."),
  subjective: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  objective: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  assessment: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  plan: z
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

type StoredWoundImage = {
  name: string;
  type: string;
  size: number;
  dataUrl: string;
};

function readCapturedWoundImages(formData: FormData): StoredWoundImage[] {
  const rawImages = formData.get("woundImagesJson");

  if (typeof rawImages !== "string" || !rawImages.trim()) {
    return [];
  }

  try {
    const parsedImages = JSON.parse(rawImages) as Array<Partial<StoredWoundImage>>;

    if (!Array.isArray(parsedImages)) {
      return [];
    }

    return parsedImages
      .filter((image): image is StoredWoundImage => typeof image?.dataUrl === "string" && image.dataUrl.startsWith("data:image/"))
      .map((image, index) => ({
        name: typeof image.name === "string" && image.name.trim() ? image.name : `camera-${index + 1}.jpg`,
        type: typeof image.type === "string" && image.type.trim() ? image.type : "image/jpeg",
        size: typeof image.size === "number" && Number.isFinite(image.size) ? image.size : 0,
        dataUrl: image.dataUrl,
      }));
  } catch {
    return [];
  }
}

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

async function getQueueManagerUser() {
  const session = await getSession();

  if (!session.isLoggedIn || !session.user) {
    redirect("/signin");
  }

  const allowedRoles = new Set(["DOCTOR", "ADMIN"]);
  const hasAccess = session.user.roles.some((role) => allowedRoles.has(role));

  if (!hasAccess) {
    redirect("/dashboard");
  }

  return session.user;
}

async function readWoundImages(formData: FormData): Promise<StoredWoundImage[]> {
  const uploadedImages = formData.getAll("woundImages");
  const images: StoredWoundImage[] = [];

  for (const uploadedImage of uploadedImages) {
    if (!(uploadedImage instanceof File) || uploadedImage.size === 0) {
      continue;
    }

    if (!uploadedImage.type.startsWith("image/")) {
      continue;
    }

    const buffer = Buffer.from(await uploadedImage.arrayBuffer());
    const base64 = buffer.toString("base64");

    images.push({
      name: uploadedImage.name,
      type: uploadedImage.type,
      size: uploadedImage.size,
      dataUrl: `data:${uploadedImage.type};base64,${base64}`,
    });
  }

  return images;
}

export async function registerPatientToOpdQueue(
  _prevState: {
    message: string;
    success: boolean;
    tokenNumber?: number;
    errors?: {
      [field: string]: string[] | undefined;
    };
  },
  formData: FormData,
): Promise<{
  message: string;
  success: boolean;
  tokenNumber?: number;
  errors?: {
    [field: string]: string[] | undefined;
  };
}> {
  const currentUser = await getQueueManagerUser();
  const existingPatientIdRaw = formData.get("existingPatientId");
  const parsedExistingPatientId = Number(existingPatientIdRaw);

  if (Number.isInteger(parsedExistingPatientId) && parsedExistingPatientId > 0) {
    const existingPatient = await prisma.patient.findUnique({
      where: { id: parsedExistingPatientId },
      select: {
        id: true,
        name: true,
      },
    });

    if (!existingPatient) {
      return {
        success: false,
        message: "Selected patient was not found. Please search again.",
      };
    }

    const queueEntry = await createQueueEntryForPatient({
      patientId: existingPatient.id,
      createdById: currentUser.id,
      complaint: typeof formData.get("complaint") === "string" ? (formData.get("complaint") as string).trim() || undefined : undefined,
      notes: typeof formData.get("notes") === "string" ? (formData.get("notes") as string).trim() || undefined : undefined,
    });

    if (!queueEntry) {
      return {
        success: false,
        message: "Unable to register the patient in queue right now. Please retry.",
      };
    }

    revalidatePath("/dashboard");

    return {
      success: true,
      message: queueEntry.alreadyQueued
        ? `${existingPatient.name} is already in today's queue. Token #${queueEntry.tokenNumber}`
        : `${existingPatient.name} added to OPD queue successfully. Token #${queueEntry.tokenNumber}`,
      tokenNumber: queueEntry.tokenNumber,
    };
  }

  const parsed = opdRegistrationSchema.safeParse({
    name: formData.get("name"),
    age: formData.get("age"),
    gender: formData.get("gender"),
    phone: formData.get("phone"),
    address: formData.get("address"),
    weight: formData.get("weight"),
    height: formData.get("height"),
    complaint: formData.get("complaint"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Please fix the highlighted errors.",
      errors: parsed.error.flatten().fieldErrors,
    };
  }

  const values = parsed.data;
  const createdPatient = await prisma.patient.create({
    data: {
      name: values.name,
      age: values.age,
      gender: normalizeGender(values.gender),
      phone: values.phone,
      address: values.address,
      weight: values.weight,
      height: values.height,
      createdById: currentUser.id,
    },
    select: { id: true },
  });

  const createdQueueEntry = await createQueueEntryForPatient({
    patientId: createdPatient.id,
    createdById: currentUser.id,
    complaint: values.complaint,
    notes: values.notes,
  });

  if (!createdQueueEntry) {
    return {
      success: false,
      message: "Unable to register the patient in queue right now. Please retry.",
    };
  }

  revalidatePath("/dashboard");

  return {
    success: true,
    message: `Patient added to OPD queue successfully. Token #${createdQueueEntry.tokenNumber}`,
    tokenNumber: createdQueueEntry.tokenNumber,
  };
}

export async function searchPatientsByPhone(phoneQuery: string): Promise<
  Array<{
    id: number;
    name: string;
    age: number;
    gender: string;
    phone: string;
    address: string | null;
  }>
> {
  await getQueueManagerUser();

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

export async function addExistingPatientToOpdQueue(input: {
  patientId: number;
  complaint?: string;
  notes?: string;
}): Promise<{
  success: boolean;
  message: string;
  tokenNumber?: number;
}> {
  const currentUser = await getQueueManagerUser();

  const parsed = existingPatientQueueSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      message: "Please select a valid patient.",
    };
  }

  const patient = await prisma.patient.findUnique({
    where: { id: parsed.data.patientId },
    select: {
      id: true,
      name: true,
    },
  });

  if (!patient) {
    return {
      success: false,
      message: "Patient not found. Please search again.",
    };
  }

  const queueEntry = await createQueueEntryForPatient({
    patientId: patient.id,
    createdById: currentUser.id,
    complaint: parsed.data.complaint,
    notes: parsed.data.notes,
  });

  if (!queueEntry) {
    return {
      success: false,
      message: "Unable to add this patient to queue right now. Please retry.",
    };
  }

  revalidatePath("/dashboard");

  return {
    success: true,
    message: queueEntry.alreadyQueued
      ? `${patient.name} is already in today's queue. Token #${queueEntry.tokenNumber}`
      : `${patient.name} added to OPD queue successfully. Token #${queueEntry.tokenNumber}`,
    tokenNumber: queueEntry.tokenNumber,
  };
}

export async function updateQueueEntryStatus(formData: FormData) {
  await getQueueManagerUser();

  const parsed = queueStatusSchema.safeParse({
    queueEntryId: formData.get("queueEntryId"),
    status: formData.get("status"),
  });

  if (!parsed.success) {
    return;
  }

  await prisma.opdQueueEntry.update({
    where: { id: parsed.data.queueEntryId },
    data: {
      status: parsed.data.status,
    },
  });

  revalidatePath("/opd");
  revalidatePath("/dashboard");
}

export async function deleteQueueEntry(formData: FormData) {
  await getQueueManagerUser();

  const parsed = deleteQueueSchema.safeParse({
    queueEntryId: formData.get("queueEntryId"),
  });

  if (!parsed.success) {
    return;
  }

  await prisma.opdQueueEntry.delete({
    where: { id: parsed.data.queueEntryId },
  });

  revalidatePath("/opd");
  revalidatePath("/dashboard");
}

export async function quickAddMedicine(
  _prevState: {
    message: string;
    success: boolean;
    createdId?: number;
    errors?: {
      [field: string]: string[] | undefined;
    };
  },
  formData: FormData,
): Promise<{
  message: string;
  success: boolean;
  createdId?: number;
  errors?: {
    [field: string]: string[] | undefined;
  };
}> {
  await getQueueManagerUser();

  const parsed = quickAddMedicineSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    price: formData.get("price"),
    unit: formData.get("unit"),
    timesPerDay: formData.get("timesPerDay"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Please fix medicine details.",
      errors: parsed.error.flatten().fieldErrors,
    };
  }

  const createdMedicine = await prisma.medicine.create({
    data: parsed.data,
    select: {
      id: true,
    },
  });

  revalidatePath("/opd");

  return {
    success: true,
    message: "Medicine added successfully.",
    createdId: createdMedicine.id,
  };
}

export async function quickAddTreatment(
  _prevState: {
    message: string;
    success: boolean;
    createdId?: number;
    errors?: {
      [field: string]: string[] | undefined;
    };
  },
  formData: FormData,
): Promise<{
  message: string;
  success: boolean;
  createdId?: number;
  errors?: {
    [field: string]: string[] | undefined;
  };
}> {
  await getQueueManagerUser();

  const parsed = quickAddTreatmentSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    price: formData.get("price"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Please fix treatment details.",
      errors: parsed.error.flatten().fieldErrors,
    };
  }

  const createdTreatment = await prisma.treatment.create({
    data: parsed.data,
    select: {
      id: true,
    },
  });

  revalidatePath("/opd");

  return {
    success: true,
    message: "Treatment added successfully.",
    createdId: createdTreatment.id,
  };
}

export async function completeQueueEntryWithVisit(
  _prevState: {
    message: string;
    success: boolean;
    errors?: {
      [field: string]: string[] | undefined;
    };
  },
  formData: FormData,
): Promise<{
  message: string;
  success: boolean;
  errors?: {
    [field: string]: string[] | undefined;
  };
}> {
  const currentUser = await getQueueManagerUser();
  const woundImages = [...readCapturedWoundImages(formData), ...(await readWoundImages(formData))];
  const selectedMedicineIds = readSelectedIds(formData, "medicineIds");
  const selectedTreatmentIds = readSelectedIds(formData, "treatmentIds");
  const prescriptionQuantities = readPrescriptionQuantities(formData, selectedMedicineIds);

  const parsed = visitCompletionSchema.safeParse({
    queueEntryId: formData.get("queueEntryId"),
    temperature: formData.get("temperature"),
    bloodPressure: formData.get("bloodPressure"),
    pulse: formData.get("pulse"),
    weight: formData.get("weight"),
    subjective: formData.get("subjective"),
    objective: formData.get("objective"),
    assessment: formData.get("assessment"),
    plan: formData.get("plan"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Please fix the highlighted visit details.",
      errors: parsed.error.flatten().fieldErrors,
    };
  }

  const queueEntry = await prisma.opdQueueEntry.findUnique({
    where: { id: parsed.data.queueEntryId },
    select: {
      id: true,
      status: true,
      tokenNumber: true,
      patientId: true,
      patient: {
        select: {
          name: true,
        },
      },
    },
  });

  if (!queueEntry) {
    return {
      success: false,
      message: "Queue entry not found.",
    };
  }

  if (queueEntry.status === "COMPLETED") {
    return {
      success: false,
      message: "This patient has already been checked out.",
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

  const visitTreatments = selectedTreatments.map((treatment) => ({
    id: treatment.id,
    name: treatment.name,
    price: treatment.price,
  }));
  const treatmentBillAmount = visitTreatments.reduce((total, treatment) => total + treatment.price, 0);

  await prisma.$transaction(async (tx) => {
    const createdVisit = await tx.visit.create({
      data: {
        patientId: queueEntry.patientId,
        doctorId: currentUser.id,
        temperature: parsed.data.temperature,
        bloodPressure: parsed.data.bloodPressure,
        pulse: parsed.data.pulse,
        weight: parsed.data.weight,
        subjective: parsed.data.subjective,
        objective: parsed.data.objective,
        assessment: parsed.data.assessment,
        plan: parsed.data.plan,
        notes: parsed.data.notes,
        prescriptions: selectedMedicines.length > 0
          ? {
              create: selectedMedicines.map((medicine) => ({
                name: medicine.name,
                description: medicine.description,
                price: medicine.price,
                qty: prescriptionQuantities.get(medicine.id) ?? 1,
                unit: medicine.unit,
                timesPerDay: medicine.timesPerDay,
              })),
            }
          : undefined,
        treatments: visitTreatments.length > 0 ? visitTreatments : undefined,
        woundImages: woundImages.length > 0 ? woundImages : undefined,
      },
      select: {
        id: true,
      },
    });

    if (visitTreatments.length > 0) {
      await tx.bill.create({
        data: {
          visitId: createdVisit.id,
          amount: treatmentBillAmount,
          details: {
            items: visitTreatments,
          },
        },
      });
    }

    await tx.opdQueueEntry.delete({
      where: { id: queueEntry.id },
    });
  });

  revalidatePath("/opd");
  revalidatePath("/dashboard");

  return {
    success: true,
    message: `Visit saved and ${queueEntry.patient.name} has been checked out from token #${queueEntry.tokenNumber}.`,
  };
}
