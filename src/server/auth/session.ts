import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  profileImageUrl: string | null;
  isActive: boolean;
  roles: string[];
  permissions: string[];
};

export type AuthSession = {
  user?: SessionUser;
  isLoggedIn?: boolean;
};

export const SESSION_COOKIE_NAME = "emr_auth_session";

function resolveSessionPassword(): string {
  const password = process.env.SESSION_PASSWORD;

  if (password && password.length >= 32) {
    return password;
  }

  return "dev-only-session-password-32-chars";
}

export const sessionOptions: SessionOptions = {
  cookieName: SESSION_COOKIE_NAME,
  password: resolveSessionPassword(),
  cookieOptions: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  },
};

export async function getSession() {
  const cookieStore = await cookies();
  return getIronSession<AuthSession>(cookieStore, sessionOptions);
}
