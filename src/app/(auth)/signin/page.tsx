import { AuthPage } from "@/components/auth-page";

export default async function SignInPage() {
  // Always show the login page, regardless of session status
  return <AuthPage />;
}
