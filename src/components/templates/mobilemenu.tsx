"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Sidebar, SidebarBody, SidebarLink } from "./desktop-sidebar";
import type { LucideIcon } from 'lucide-react';
import { Home, FileText, Users2 } from 'lucide-react';
import LumaBar from "./lumabar";
import { fetchSessionData, SerializableSessionData } from '@/lib/fetchsession';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { usePathname } from 'next/navigation';
import { LogOut } from 'lucide-react';

export const Logo = () => {
  return (
    <Link
      href="#"
      className="font-normal flex space-x-2 items-center text-sm text-black py-1 relative z-20"
    >
      <Image src="/favicon.ico" width={24} height={20} alt="Logo" className="shrink-0" />
      <motion.span
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="font-medium text-black dark:text-white whitespace-pre"
      >
        BNI Sports Utsav
      </motion.span>
    </Link>
  );
};

export const LogoIcon = () => {
  return (
    <Link
      href="#"
      className="font-normal flex space-x-2 items-center text-sm text-black py-1 relative z-20"
    >
      <Image src="/favicon.ico" width={24} height={20} alt="Logo" className="shrink-0" />
    </Link>
  );
};

interface MenuItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

interface ResponsiveLayoutProps {
  children: React.ReactNode;
}

export const ResponsiveLayout: React.FC<ResponsiveLayoutProps> = ({ children }) => {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState<SerializableSessionData | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    fetchSessionData().then(setSession);
  }, [pathname]);

  const items: MenuItem[] = [
    {
      label: "Home",
      href: "/",
      icon: Home,
    },
    // Only show Members for admin and co-ordinator roles
    ...(session?.role === 'admin' || session?.role === 'co-ordinator' ? [{
      label: "Members",
      href: "/member",
      icon: Users2,
    }] : []),
    {
      label: "Reports",
      href: "/reports",
      icon: FileText,
    },
  ];

  if (!session || !session.isLoggedIn || pathname === '/signin' || pathname === '/register') {
    return (
      <div >
        {children}
      </div>
    );
  } 

  return (
    <div
      className={cn(
        "rounded-md flex flex-col md:flex-row bg-gray-100 dark:bg-neutral-800 w-full flex-1 overflow-auto",
        "md:h-screen"
      )}
    >
      <div className="hidden md:block h-full">
        <Sidebar open={open} setOpen={setOpen}>
          <SidebarBody className="justify-between gap-4">
            <div className="flex flex-col flex-1 overflow-y-auto overflow-x-hidden">
              {open ? <Logo /> : <LogoIcon />}
              <div className="mt-8 flex flex-col gap-2">
                {items.map((item, idx) => (
                  <SidebarLink key={idx} link={{
                    label: item.label,
                    href: item.href,
                    icon: <item.icon className="text-neutral-700 dark:text-neutral-200 h-5 w-5 shrink-0" />
                  }} />
                ))}
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between px-2 py-2 group/sidebar">
                <div className="flex items-center gap-2">
                  <Avatar className="h-7 w-7">
                    <AvatarFallback>{session.name?.[0]?.toUpperCase() || 'U'}</AvatarFallback>
                  </Avatar>
                  <motion.span
                    animate={{
                      display: open ? "inline-block" : "none",
                      opacity: open ? 1 : 0,
                    }}
                    className="text-neutral-700 dark:text-neutral-200 text-sm group-hover/sidebar:translate-x-1 transition duration-150 whitespace-pre inline-block p-0 m-0"
                  >
                    {session.name || "User"}
                  </motion.span>
                </div>
                <motion.button
                  animate={{
                    display: open ? "flex" : "none",
                    opacity: open ? 1 : 0,
                  }}
                  onClick={async () => {
                    try {
                      const response = await fetch('/api/v1/auth/logout', {
                        method: 'DELETE',
                      });
                      if (response.ok) {
                        window.location.href = '/';
                      } else {
                        console.error('Logout failed');
                      }
                    } catch (error) {
                      console.error('Logout error:', error);
                    }
                  }}
                  className="flex items-center justify-center w-8 h-8 rounded-md hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
                  title="Logout"
                >
                  <LogOut className="h-4 w-4 text-neutral-700 dark:text-neutral-200" />
                </motion.button>
              </div>
            </div>
          </SidebarBody>
        </Sidebar>
      </div>
      <div className="flex flex-1">
        <div className="bg-white dark:bg-neutral-900 flex flex-col gap-2 flex-1 w-full overflow-auto pb-20 md:pb-0">
          {children}
        </div>
      </div>
      <div className="md:hidden">
        {/* <InteractiveMenu items={mobileItems} /> */}
        <div className="fixed bottom-0 left-0 right-0 z-50">
          {/* <MenuBar active={active} onSelect={setActive} /> */}
          <LumaBar />
        </div>
      </div>
    </div>
  );
};
