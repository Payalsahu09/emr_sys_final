import "dotenv/config";
import { hash } from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not set.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const roles = ["ADMIN", "DOCTOR", "NURSE", "RECEPTIONIST"] as const;

const permissions = [
  "CREATE_PATIENT",
  "READ_PATIENT",
  "UPDATE_PATIENT",
  "DELETE_PATIENT",
  "CREATE_PRESCRIPTION",
  "READ_BILLING",
] as const;

const rolePermissions: Record<(typeof roles)[number], (typeof permissions)[number][]> = {
  ADMIN: [...permissions],
  DOCTOR: ["CREATE_PATIENT", "READ_PATIENT", "UPDATE_PATIENT", "CREATE_PRESCRIPTION"],
  NURSE: ["READ_PATIENT", "UPDATE_PATIENT"],
  RECEPTIONIST: ["CREATE_PATIENT", "READ_PATIENT", "READ_BILLING"],
};

const seedUsers: {
  name: string;
  email: string;
  passwordEnvKey: string;
  defaultPassword: string;
  role: (typeof roles)[number];
}[] = [
  {
    name: "System Admin",
    email: "admin@emr.local",
    passwordEnvKey: "SEED_ADMIN_PASSWORD",
    defaultPassword: "Admin@123",
    role: "ADMIN",
  },
  {
    name: "System Doctor",
    email: "doctor@emr.local",
    passwordEnvKey: "SEED_DOCTOR_PASSWORD",
    defaultPassword: "Doctor@123",
    role: "DOCTOR",
  },
  {
    name: "System Nurse",
    email: "nurse@emr.local",
    passwordEnvKey: "SEED_NURSE_PASSWORD",
    defaultPassword: "Nurse@123",
    role: "NURSE",
  },
  {
    name: "System Receptionist",
    email: "receptionist@emr.local",
    passwordEnvKey: "SEED_RECEPTIONIST_PASSWORD",
    defaultPassword: "Receptionist@123",
    role: "RECEPTIONIST",
  },
  {
    name: "Dr. Physician",
    email: "physician@emr.local",
    passwordEnvKey: "SEED_PHYSICIAN_PASSWORD",
    defaultPassword: "Physician@123",
    role: "DOCTOR",
  },
  {
    name: "Dr. Cardiologist",
    email: "cardiologist@emr.local",
    passwordEnvKey: "SEED_CARDIOLOGIST_PASSWORD",
    defaultPassword: "Cardio@123",
    role: "DOCTOR",
  },
  {
    name: "Dr. Pediatrician",
    email: "pediatrician@emr.local",
    passwordEnvKey: "SEED_PEDIATRICIAN_PASSWORD",
    defaultPassword: "Pediatric@123",
    role: "DOCTOR",
  },
  {
    name: "Dr. Gynecologist",
    email: "gynecologist@emr.local",
    passwordEnvKey: "SEED_GYNECOLOGIST_PASSWORD",
    defaultPassword: "Gyneco@123",
    role: "DOCTOR",
  },
];

async function seed() {
  for (const permissionName of permissions) {
    await prisma.permission.upsert({
      where: { name: permissionName },
      create: { name: permissionName },
      update: {},
    });
  }

  for (const roleName of roles) {
    await prisma.role.upsert({
      where: { name: roleName },
      create: {
        name: roleName,
        description: `${roleName} role`,
      },
      update: {},
    });
  }

  const allRoles = (await prisma.role.findMany({
    where: { name: { in: [...roles] } },
  })) as Array<{ id: number; name: string }>;

  const allPermissions = (await prisma.permission.findMany({
    where: { name: { in: [...permissions] } },
  })) as Array<{ id: number; name: string }>;

  const roleIdByName = new Map<string, number>(
    allRoles.map((role): [string, number] => [role.name, role.id]),
  );
  const permissionIdByName = new Map<string, number>(
    allPermissions.map((permission): [string, number] => [permission.name, permission.id]),
  );

  for (const roleName of roles) {
    const roleId = roleIdByName.get(roleName);

    if (roleId === undefined) {
      continue;
    }

    for (const permissionName of rolePermissions[roleName]) {
      const permissionId = permissionIdByName.get(permissionName);

      if (permissionId === undefined) {
        continue;
      }

      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId,
            permissionId,
          },
        },
        create: {
          roleId,
          permissionId,
        },
        update: {},
      });
    }
  }

  for (const seedUser of seedUsers) {
    const password = process.env[seedUser.passwordEnvKey] ?? seedUser.defaultPassword;
    const hashedPassword = await hash(password, 12);

    const user = await prisma.user.upsert({
      where: { email: seedUser.email },
      update: {
        name: seedUser.name,
        password: hashedPassword,
        isActive: true,
      },
      create: {
        name: seedUser.name,
        email: seedUser.email,
        password: hashedPassword,
        isActive: true,
      },
    });

    const roleId = roleIdByName.get(seedUser.role);

    if (roleId !== undefined) {
      await prisma.userRole.upsert({
        where: {
          userId_roleId: {
            userId: user.id,
            roleId,
          },
        },
        create: {
          userId: user.id,
          roleId,
        },
        update: {},
      });
    }
  }
}

seed()
  .then(async () => {
    await prisma.$disconnect();
    console.log("Seed completed successfully.");
  })
  .catch(async (error) => {
    console.error("Seed failed:", error);
    await prisma.$disconnect();
    process.exit(1);
  });