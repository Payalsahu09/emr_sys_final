import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const RECORDS_PER_TABLE = 100;

const genders = ["Male", "Female", "Other"] as const;
const wards = ["General", "ICU", "Emergency", "Private"] as const;
const bedTypes = ["General", "Semi-Private", "Private", "ICU"] as const;
const queueStatuses = ["WAITING", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const;
const auditActions = ["CREATE", "UPDATE", "DELETE"] as const;
const queueReasons = [
  "Fever and weakness",
  "Follow-up consultation",
  "Routine checkup",
  "Abdominal pain",
  "Cough and cold",
  "Back pain",
  "Blood pressure review",
] as const;
const diagnoses = [
  "Acute viral illness",
  "Hypertension",
  "Gastritis",
  "Type 2 diabetes",
  "Musculoskeletal pain",
  "Seasonal allergy",
  "Routine observation",
] as const;
const medicineUnits = ["Tablet", "Capsule", "Syrup", "Injection"] as const;
const timesPerDayValues = ["1-0-1", "1-1-1", "0-1-0", "1-0-0"] as const;
const clinicNames = ["Sunrise Health", "CarePoint Clinic", "Prime Medical", "City Wellness"] as const;

function padIndex(index: number) {
  return String(index + 1).padStart(3, "0");
}

function pick<T>(items: readonly T[], index: number) {
  return items[index % items.length];
}

function daysFromBase(days: number, hours = 0) {
  const date = new Date("2025-01-01T08:00:00.000Z");
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(date.getUTCHours() + hours);
  return date;
}

function appointmentDaysFromToday(days: number, hours = 0) {
  const date = new Date("2026-04-10T08:00:00.000Z");
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(date.getUTCHours() + hours);
  return date;
}

async function clearDatabase(prisma: PrismaClient) {
  await prisma.bill.deleteMany();
  await prisma.prescription.deleteMany();
  await prisma.visit.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.opdQueueEntry.deleteMany();
  await prisma.ipdBill.deleteMany();
  await prisma.ipdPrescription.deleteMany();
  await prisma.ipdAdmission.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.bed.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.medicine.deleteMany();
  await prisma.treatment.deleteMany();
  await prisma.clicnic.deleteMany();
}

async function getExistingUsers(prisma: PrismaClient) {
  const users = await prisma.user.findMany({
    where: { isActive: true },
    select: { id: true },
    orderBy: { id: "asc" },
  });

  if (users.length === 0) {
    throw new Error("No active users found. Run prisma/seed.ts first to create users.");
  }

  return users;
}

async function seedSetupTables(prisma: PrismaClient) {
  // Seed at least 50 defaults for Users, Roles, Permissions, RolePermissions, and UserRoles
  const { hash } = require("bcryptjs");
  const defaultPasswordHash = await hash("Password@123", 10);

  for (let index = 0; index < 50; index += 1) {
    const roleName = `DUMMY_ROLE_${padIndex(index)}`;
    const permName = `DUMMY_PERM_${padIndex(index)}`;
    const userName = `Dummy User ${padIndex(index)}`;
    const email = `dummy${padIndex(index)}@emr.local`;

    const role = await prisma.role.upsert({
      where: { name: roleName },
      create: { name: roleName, description: "Dummy Role for testing" },
      update: {},
    });

    const perm = await prisma.permission.upsert({
      where: { name: permName },
      create: { name: permName, description: "Dummy Permission for testing" },
      update: {},
    });

    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
      create: { roleId: role.id, permissionId: perm.id },
      update: {},
    });

    const user = await prisma.user.upsert({
      where: { email },
      create: { name: userName, email, password: defaultPasswordHash, isActive: true },
      update: {},
    });

    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: role.id } },
      create: { userId: user.id, roleId: role.id },
      update: {},
    });
  }

  for (let index = 0; index < RECORDS_PER_TABLE; index += 1) {
    await prisma.medicine.create({
      data: {
        name: `Medicine ${padIndex(index)}`,
        description: `Medicine description ${padIndex(index)}`,
        price: 10 + index,
        unit: pick(medicineUnits, index),
        timesPerDay: pick(timesPerDayValues, index),
      },
    });

    await prisma.treatment.create({
      data: {
        name: `Treatment ${padIndex(index)}`,
        description: `Treatment description ${padIndex(index)}`,
        price: 50 + index,
      },
    });

    await prisma.clicnic.create({
      data: {
        doctorname: `Dr. Doctor ${padIndex(index)}`,
        docqualification: pick(["MBBS", "MD", "DNB", "BAMS"], index),
        hname: pick(clinicNames, index),
        tagline: `Trusted care ${padIndex(index)}`,
        address: `${padIndex(index)} Wellness Avenue, City Center`,
        phone: `900000${padIndex(index)}`,
        logoPath: `/logos/clinic-${padIndex(index)}.png`,
        footerText: `Footer text ${padIndex(index)}`,
        signatureName: `Doctor ${padIndex(index)}`,
        signatureTitle: "Consultant Physician",
        qrText: `CLINIC-${padIndex(index)}`,
      },
    });
  }
}

async function seedOperationalTables(prisma: PrismaClient, users: Array<{ id: number }>) {
  const patients: Array<{ id: number }> = [];
  const beds: Array<{ id: number }> = [];
  const queueEntries: Array<{ id: number }> = [];

  for (let index = 0; index < RECORDS_PER_TABLE; index += 1) {
    const creatorUserId = users[index % users.length].id;
    const doctorUserId = users[(index + 1) % users.length].id;

    const patient = await prisma.patient.create({
      data: {
        name: `Patient ${padIndex(index)}`,
        age: 18 + (index % 60),
        gender: genders[index % genders.length],
        phone: `98${String(10000000 + index).slice(-8)}`,
        address: `${padIndex(index)} Patient Lane, Ward ${padIndex(index % 12)}`,
        weight: 45 + (index % 35),
        height: 145 + (index % 30),
        createdById: creatorUserId,
      },
    });

    patients.push(patient);

    const bed = await prisma.bed.create({
      data: {
        ward: pick(wards, index),
        room: `Room ${padIndex(index % 25)}`,
        bedNumber: `B-${padIndex(index)}`,
        bedType: pick(bedTypes, index),
        floor: `Floor ${1 + (index % 5)}`,
        status: index % 5 === 0 ? "OCCUPIED" : "AVAILABLE",
        notes: `Bed notes ${padIndex(index)}`,
      },
    });

    beds.push(bed);

    const queueEntry = await prisma.opdQueueEntry.create({
      data: {
        queueDate: daysFromBase(index),
        tokenNumber: index + 1,
        status: pick(queueStatuses, index),
        complaint: pick(queueReasons, index),
        notes: `Queue note ${padIndex(index)}`,
        completedAt: index % 3 === 0 ? daysFromBase(index, 1) : null,
        patientId: patient.id,
        createdById: creatorUserId,
        completedById: index % 3 === 0 ? doctorUserId : null,
      },
    });

    queueEntries.push(queueEntry);

    const admission = await prisma.ipdAdmission.create({
      data: {
        patientId: patient.id,
        bedId: bed.id,
        admittedById: creatorUserId,
        attendingDoctorId: doctorUserId,
        reason: pick(queueReasons, index),
        diagnosis: pick(diagnoses, index),
        treatments: {
          symptoms: pick(queueReasons, index),
          plan: `Treatment plan ${padIndex(index)}`,
          medications: [`Medicine ${padIndex(index)}`],
        },
        notes: `Admission note ${padIndex(index)}`,
        dischargeSummary: index % 4 === 0 ? `Discharge summary ${padIndex(index)}` : null,
        admittedAt: daysFromBase(index),
        dischargedAt: index % 4 === 0 ? daysFromBase(index + 3) : null,
        status: index % 4 === 0 ? "DISCHARGED" : "ADMITTED",
      },
    });

    await prisma.ipdPrescription.create({
      data: {
        ipdAdmissionId: admission.id,
        name: `IPD Prescription ${padIndex(index)}`,
        description: `IPD prescription description ${padIndex(index)}`,
        price: 120 + index,
        qty: 1 + (index % 4),
        unit: pick(medicineUnits, index),
        timesPerDay: pick(timesPerDayValues, index),
      },
    });

    await prisma.ipdBill.create({
      data: {
        ipdAdmissionId: admission.id,
        amount: 1500 + index * 25,
        details: {
          roomCharge: 1000 + index,
          medicineCharge: 300 + index,
          serviceCharge: 200 + index,
        },
      },
    });

    const visit = await prisma.visit.create({
      data: {
        patientId: patient.id,
        doctorId: doctorUserId,
        queueEntryId: queueEntry.id,
        visitDate: daysFromBase(index, 2),
        temperature: 98 + (index % 4) * 0.5,
        bloodPressure: `${110 + (index % 20)}/${70 + (index % 10)}`,
        pulse: 70 + (index % 25),
        weight: 50 + (index % 30),
        subjective: `Subjective note ${padIndex(index)}`,
        objective: `Objective note ${padIndex(index)}`,
        assessment: pick(diagnoses, index),
        plan: `Plan note ${padIndex(index)}`,
        treatments: {
          advice: `Advice ${padIndex(index)}`,
          followUpDays: 3 + (index % 7),
        },
        notes: `Visit note ${padIndex(index)}`,
        woundImages: [`/images/wound-${padIndex(index)}.jpg`],
      },
    });

    await prisma.prescription.create({
      data: {
        visitId: visit.id,
        name: `Prescription ${padIndex(index)}`,
        description: `Prescription description ${padIndex(index)}`,
        price: 75 + index,
        qty: 1 + (index % 3),
        unit: pick(medicineUnits, index),
        timesPerDay: pick(timesPerDayValues, index),
      },
    });

    await prisma.bill.create({
      data: {
        visitId: visit.id,
        amount: 500 + index * 20,
        details: {
          consultationFee: 300 + index,
          medicineFee: 150 + index,
          otherFee: 50 + index,
        },
      },
    });

    await prisma.appointment.create({
      data: {
        patientId: patient.id,
        doctorId: doctorUserId,
        appointmentDate: appointmentDaysFromToday(index, 4),
        durationMinutes: 15 + (index % 4) * 5,
        reason: pick(queueReasons, index),
        status: index % 5 === 0 ? "CANCELLED" : "SCHEDULED",
        checkedInAt: index % 5 !== 0 ? appointmentDaysFromToday(index, 3) : null,
        cancelledAt: index % 5 === 0 ? appointmentDaysFromToday(index, 1) : null,
        cancelReason: index % 5 === 0 ? "Patient requested reschedule" : null,
        queueEntryId: queueEntry.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: creatorUserId,
        action: auditActions[index % auditActions.length],
        entity: pick(["Patient", "Visit", "Appointment", "Admission"], index),
        entityId: visit.id,
        meta: {
          recordIndex: index + 1,
          seed: true,
          queueEntryId: queueEntry.id,
        },
      },
    });
  }
  console.log(`Seeded ${patients.length} patients, ${beds.length} beds, and ${queueEntries.length} queue entries.`);
  return { patients, beds, queueEntries };
}

export async function seedDatabase(prisma: PrismaClient) {
  await clearDatabase(prisma);
  const users = await getExistingUsers(prisma);
  await seedSetupTables(prisma);
  await seedOperationalTables(prisma, users);
}

async function runDirectSeedDataScript() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL is not set.");
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    console.log("Starting seed-data...\n");
    await seedDatabase(prisma);
    console.log("\nseed-data completed successfully.");
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1]?.includes("seed-data.ts")) {
  runDirectSeedDataScript().catch((error: unknown) => {
    console.error("seed-data failed:", error);
    process.exit(1);
  });
}
