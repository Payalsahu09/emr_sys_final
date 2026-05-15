/**
 * Client-side auth API calls.
 * Consolidates session fetching and login/logout logic that runs in the browser.
 */

import { apiFetch } from "@/services/api";
import type { SessionUser } from "@/server/auth/session";

export type SerializableSessionData = SessionUser & {
  isLoggedIn: boolean;
  role: string | null;
};

type SessionResponse = {
  user?: SessionUser;
};

type LoginResponse = {
  message: string;
  user: SessionUser;
};

export async function fetchSessionData(): Promise<SerializableSessionData | null> {
  try {
    const { data } = await apiFetch<SessionResponse>("/api/v1/auth/session");
    const user = data.user;

    if (!user) {
      return null;
    }

    return {
      ...user,
      isLoggedIn: true,
      role: user.roles[0] ?? null,
    };
  } catch {
    return null;
  }
}

export async function loginUser(email: string, password: string): Promise<LoginResponse> {
  const { data } = await apiFetch<LoginResponse>("/api/v1/auth/login", {
    method: "POST",
    body: { email, password },
  });

  return data;
}

export async function logoutUser(): Promise<void> {
  await apiFetch("/api/v1/auth/logout", {
    method: "POST",
  });
}
