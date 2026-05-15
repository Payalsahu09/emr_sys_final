/**
 * Client-side organization API calls.
 * Moved from src/actions/organization/main.ts since this uses browser fetch(), not Server Actions.
 */

import { apiFetch } from "@/services/api";
import type { SerializableSessionData } from "@/services/auth.api";

export type LoggedInUserOrg = {
  chaptername: string;
  addresses: Array<{
    type: string;
    phone?: string;
    email?: string;
  }>;
} | null;

export async function getLoggedInUserOrg(): Promise<LoggedInUserOrg> {
  try {
    const { data } = await apiFetch<{ user?: SerializableSessionData }>("/api/v1/auth/session");
    const user = data.user;

    if (!user) {
      return null;
    }

    return {
      chaptername: user.name || "EMR Organization",
      addresses: [
        {
          type: "BILLING",
          phone: "",
          email: user.email,
        },
      ],
    };
  } catch {
    return null;
  }
}
