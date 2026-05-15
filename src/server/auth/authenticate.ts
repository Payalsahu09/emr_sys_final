import { compare } from "bcryptjs";
import { prisma } from "@/server/db/prisma";
import type { SessionUser } from "@/server/auth/session";

type Credentials = {
  email: string;
  password: string;
};

type UserRoleWithPermissions = {
  role: {
    name: string;
    permissions: Array<{
      permission: {
        name: string;
      };
    }>;
  };
};

export async function authenticateUser(credentials: Credentials): Promise<SessionUser | null> {
  const user = await prisma.user.findUnique({
    where: { email: credentials.email.toLowerCase() },
    include: {
      roles: {
        include: {
          role: {
            include: {
              permissions: {
                include: {
                  permission: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!user || !user.isActive) {
    return null;
  }

  const isPasswordValid = await compare(credentials.password, user.password);

  if (!isPasswordValid) {
    return null;
  }

  const userRoles = user.roles as UserRoleWithPermissions[];
  const roles = userRoles.map((userRole) => userRole.role.name);

  const permissionsSet = new Set<string>();
  for (const userRole of userRoles) {
    for (const rolePermission of userRole.role.permissions) {
      permissionsSet.add(rolePermission.permission.name);
    }
  }

  const permissions = Array.from(permissionsSet);

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    profileImageUrl: user.profileimageurl ?? null,
    isActive: user.isActive,
    roles,
    permissions,
  };
}
