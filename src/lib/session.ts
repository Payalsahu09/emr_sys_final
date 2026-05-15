// Re-export from canonical location: @/server/auth/session
// This file is kept for backward compatibility during migration.
export {
  getSession,
  sessionOptions,
  SESSION_COOKIE_NAME,
  type SessionUser,
  type AuthSession,
} from "@/server/auth/session";
