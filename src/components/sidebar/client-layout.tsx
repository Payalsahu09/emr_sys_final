"use client";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "./app-sidebar";
import { SiteHeader } from "./site-header";

interface ClientLayoutProps {
  user: {
    email: string;
    name: string;
    avatar: string;
    role: string;
  };
  children: React.ReactNode;
}

export function ClientLayout({ user, children }: ClientLayoutProps) {
  return (
    <>
    <SidebarProvider>
      <AppSidebar variant="inset" user={user} />
      <SidebarInset>
        <SiteHeader />
        {children}
      </SidebarInset>
    </SidebarProvider>
    </>
  );
}
