"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

type SetupActionState = {
  message: string;
  success: boolean;
  errors?: {
    [field: string]: string[] | undefined;
  };
};

const medicineSchema = z.object({
  name: z.string().trim().min(2, "Medicine name must be at least 2 characters."),
  description: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  price: z.coerce.number().min(0, "Price must be zero or greater."),
  unit: z.string().trim().min(1, "Unit is required."),
  timesPerDay: z.string().trim().min(1, "Times per day is required."),
});

const treatmentSchema = z.object({
  name: z.string().trim().min(2, "Treatment name must be at least 2 characters."),
  description: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  price: z.coerce.number().min(0, "Price must be zero or greater."),
});

const clinicSchema = z.object({
  id: z.preprocess(
    (value) => {
      if (value === null || value === undefined || value === "") {
        return undefined;
      }

      return value;
    },
    z.coerce.number().int().positive().optional(),
  ),
  doctorname: z.string().trim().min(2, "Doctor name must be at least 2 characters."),
  docqualification: z.string().trim().min(2, "Qualification is required."),
  hname: z.string().trim().min(2, "Clinic/Hospital name is required."),
  tagline: z.string().trim().min(2, "Tagline is required."),
  address: z.string().trim().min(5, "Address must be at least 5 characters."),
  phone: z
    .string()
    .trim()
    .min(7, "Phone number is required.")
    .max(20, "Phone number is too long."),
});

const deleteSchema = z.object({
  id: z.coerce.number().int().positive(),
});

async function requireSetupAccess() {
  const session = await getSession();

  if (!session.isLoggedIn || !session.user) {
    redirect("/signin");
  }

  const allowedRoles = new Set(["ADMIN", "DOCTOR"]);
  const hasAccess = session.user.roles.some((role) => allowedRoles.has(role));

  if (!hasAccess) {
    redirect("/dashboard");
  }
}

export async function createMedicine(
  _prevState: SetupActionState,
  formData: FormData,
): Promise<SetupActionState> {
  await requireSetupAccess();

  const parsed = medicineSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    price: formData.get("price"),
    unit: formData.get("unit"),
    timesPerDay: formData.get("timesPerDay"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Please fix the highlighted errors.",
      errors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    await prisma.medicine.create({
      data: parsed.data,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";

    // Fallback for stale Prisma runtime where `timesPerDay` is not yet in the model.
    if (message.includes("Unknown argument `timesPerDay`")) {
      const prismaRuntime = prisma as unknown as {
        medicine: {
          create: (args: { data: Record<string, unknown> }) => Promise<unknown>;
        };
      };

      await prismaRuntime.medicine.create({
        data: {
          name: parsed.data.name,
          description: parsed.data.description,
          price: parsed.data.price,
          unit: parsed.data.unit,
        },
      });
    } else {
      throw error;
    }
  }

  revalidatePath("/setup");

  return {
    success: true,
    message: "Medicine created successfully.",
  };
}

export async function deleteMedicine(formData: FormData) {
  await requireSetupAccess();

  const parsed = deleteSchema.safeParse({
    id: formData.get("id"),
  });

  if (!parsed.success) {
    return;
  }

  await prisma.medicine.delete({
    where: { id: parsed.data.id },
  });

  revalidatePath("/setup");
}

export async function createTreatment(
  _prevState: SetupActionState,
  formData: FormData,
): Promise<SetupActionState> {
  await requireSetupAccess();

  const parsed = treatmentSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    price: formData.get("price"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Please fix the highlighted errors.",
      errors: parsed.error.flatten().fieldErrors,
    };
  }

  await prisma.treatment.create({
    data: parsed.data,
  });

  revalidatePath("/setup");

  return {
    success: true,
    message: "Treatment created successfully.",
  };
}

export async function deleteTreatment(formData: FormData) {
  await requireSetupAccess();

  const parsed = deleteSchema.safeParse({
    id: formData.get("id"),
  });

  if (!parsed.success) {
    return;
  }

  await prisma.treatment.delete({
    where: { id: parsed.data.id },
  });

  revalidatePath("/setup");
}

export async function saveClinicDetails(
  _prevState: SetupActionState,
  formData: FormData,
): Promise<SetupActionState> {
  await requireSetupAccess();

  const parsed = clinicSchema.safeParse({
    id: formData.get("id"),
    doctorname: formData.get("doctorname"),
    docqualification: formData.get("docqualification"),
    hname: formData.get("hname"),
    tagline: formData.get("tagline"),
    address: formData.get("address"),
    phone: formData.get("phone"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Please fix the highlighted errors.",
      errors: parsed.error.flatten().fieldErrors,
    };
  }

  const { id, ...clinicData } = parsed.data;

  if (id) {
    await prisma.clicnic.update({
      where: { id },
      data: clinicData,
    });
  } else {
    const existing = await prisma.clicnic.findFirst({
      orderBy: { id: "asc" },
      select: { id: true },
    });

    if (existing) {
      await prisma.clicnic.update({
        where: { id: existing.id },
        data: clinicData,
      });
    } else {
      await prisma.clicnic.create({
        data: clinicData,
      });
    }
  }

  revalidatePath("/setup");

  return {
    success: true,
    message: "Clinic details saved successfully.",
  };
}

export type ClinicExportDetails = {
  doctorname: string;
  docqualification: string;
  hname: string;
  tagline: string;
  address: string;
  phone: string;
} | null;

export async function getClinicDetailsForExport(): Promise<ClinicExportDetails> {
  const clinic = await prisma.clicnic.findFirst({
    orderBy: { id: "asc" },
    select: {
      doctorname: true,
      docqualification: true,
      hname: true,
      tagline: true,
      address: true,
      phone: true,
    },
  });

  if (!clinic) {
    return null;
  }

  return clinic;
}
