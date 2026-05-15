import { ClientLayout } from "@/components/sidebar/client-layout";
import { getSession } from "@/lib/session";

export default async function PrivateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (session?.isLoggedIn && session.user) {
    const user = {
      email: session.user.email || "",
      name: session.user.name || "",
      avatar: session.user.profileImageUrl || "",
      role: session.user.roles[0] || "",
    };

    return <ClientLayout user={user}>{children}</ClientLayout>;
  }

  return <>{children}</>;
}
