import type { SerializableSessionData } from "@/lib/fetchsession";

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
    const response = await fetch("/api/v1/auth/session", {
      cache: "no-store",
    });

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as { user?: SerializableSessionData };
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
