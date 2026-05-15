import { redirect } from "next/navigation";
import { getSession } from "@/server/auth/session";
import type { SessionUser } from "@/server/auth/session";

/**
 * Require that the user is logged in. Redirects to /signin if not.
 * Returns the authenticated user.
 */
export async function requireAuth(): Promise<SessionUser> {
  const session = await getSession();

  if (!session.isLoggedIn || !session.user) {
    redirect("/signin");
  }

  return session.user;
}

/**
 * Require that the user has at least one of the specified roles.
 * Redirects to /signin if not logged in, or /dashboard if missing role.
 * Returns the authenticated user.
 */
export async function requireRole(...roles: string[]): Promise<SessionUser> {
  const user = await requireAuth();

  const allowedRoles = new Set(roles);
  const hasAccess = user.roles.some((role) => allowedRoles.has(role));

  if (!hasAccess) {
    redirect("/dashboard");
  }

  return user;
}
