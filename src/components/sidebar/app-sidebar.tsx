"use client";

import * as React from "react";
import {
  ClipboardListIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  SettingsIcon,
  UsersIcon,
  PackageIcon,
  RulerIcon,
  Heart,
  Activity,
  Shield,
} from "lucide-react";
import { motion } from "framer-motion";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import Image from "next/image";
// import { useSidebarConfig } from "./sidebar/sidebar-context"
import { useRouter } from "next/navigation";
import { NavMain } from "./nav-main";
// import { NavSecondary } from "./nav-secondary";
import { NavUser } from "./nav-user";

// Default sidebar data
const defaultData = {
  user: {
    name: "shadcn",
    email: "m@example.com",
    avatar: "/images/shadcn.jpg",
    role: "",
  },
  navMain: [
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: LayoutDashboardIcon,
      color: "text-blue-600",
      bgColor: "bg-blue-100/50",
    },
    {
      title: "Registration",
      url: "/registration",
      icon: UsersIcon,
      color: "text-green-600",
      bgColor: "bg-green-100/50",
    },
    {
      title: "OPD",
      url: "/opd",
      icon: ClipboardListIcon,
      color: "text-purple-600",
      bgColor: "bg-purple-100/50",
    },
    {
      title: "Appointments",
      url: "/appointments",
      icon: ClipboardListIcon,
      color: "text-orange-600",
      bgColor: "bg-orange-100/50",
    },
    {
      title: "Setup",
      url: "/setup",
      icon: SettingsIcon,
      color: "text-gray-600",
      bgColor: "bg-gray-100/50",
    },
    {
      title: "IPD",
      url: "/ipd",
      icon: PackageIcon,
      color: "text-red-600",
      bgColor: "bg-red-100/50",
    },
    {
      title: "Beds",
      url: "/beds",
      icon: RulerIcon,
      color: "text-indigo-600",
      bgColor: "bg-indigo-100/50",
    },
    {
      title: "Reports",
      url: "/reports",
      icon: FileTextIcon,
      color: "text-teal-600",
      bgColor: "bg-teal-100/50",
    },
  ],

  navSecondary: [
    // {
    //   title: "Settings",
    //   url: "#",
    //   icon: SettingsIcon,
    // },
    // {
    //   title: "Get Help",
    //   url: "#",
    //   icon: HelpCircleIcon,
    // },
    // {
    //   title: "Search",
    //   url: "#",
    //   icon: SearchIcon,
    // },
  ],

};

export function AppSidebar({
  user,
  ...props
}: {
  user?: { name: string; email: string; avatar: string; role: string };
} & React.ComponentProps<typeof Sidebar>) {
  const router = useRouter();
  const normalizedRole = user?.role?.toLowerCase() ?? "";
  const isReceptionist = normalizedRole === "receptionist";

  const receptionistAllowedTabs = new Set(["Registration", "Appointments", "OPD"]);
  const navMain = isReceptionist
    ? defaultData.navMain.filter((item) => receptionistAllowedTabs.has(item.title))
    : defaultData.navMain;
  const homeRoute = isReceptionist ? "/registration" : "/dashboard";

  // const adminNavSecondary = [
  //   // {
  //   //   title: "Get Help",
  //   //   url: "#",
  //   //   icon: HelpCircleIcon,
  //   // },
  //   // {
  //   //   title: "Search",
  //   //   url: "#",
  //   //   icon: SearchIcon,
  //   // },
  // ];
  const config = {
    ...defaultData,
    navMain,
    // navSecondary: isAdmin ? adminNavSecondary : defaultData.navSecondary,
    user: user ?? defaultData.user,
  };

  return (
    <Sidebar
      collapsible="offcanvas"
      className="border-r border-white/60 bg-gradient-to-b from-white/85 via-sky-50/70 to-indigo-50/65 shadow-[0_8px_30px_rgba(15,23,42,0.08)] backdrop-blur-xl"
      {...props}
    >
      <SidebarHeader className="border-b border-white/55 bg-white/40">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => router.push(homeRoute)}
              className="data-[slot=sidebar-menu-button]:py-8! hover:bg-white/65"
            >
              <div className="relative flex h-16 w-full max-w-[220px] items-center justify-center px-4 py-5">
                {/* <ArrowUpCircleIcon className="h-5 w-5" /> */}
                <Image
                  src="/logo.png"
                  alt="EMR Logo"
                  fill
                  sizes="220px"
                  priority
                  className="object-contain"
                />
                  {/* <span className="text-base font-semibold">
                    {process.env.NEXT_PUBLIC_ORG_NAME}
                  </span> */}
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent className="bg-white/25">
        <NavMain items={config.navMain} />
        {/* <NavSecondary items={config.navSecondary} className="mt-auto" /> */}
      </SidebarContent>
      <SidebarFooter className="border-t border-white/55 bg-white/35">
        <NavUser user={config.user} />
      </SidebarFooter>
    </Sidebar>
  );
}
