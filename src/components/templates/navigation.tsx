"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { fetchSessionData, SerializableSessionData } from "@/lib/fetchsession";
import { LogoutButton } from "@/components/auth/logout-button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Users, UserPlus, FileText, LogOut } from "lucide-react";

const SettingsPage = () => {
  const [session, setSession] = useState<SerializableSessionData | null>(null);

  useEffect(() => {
    fetchSessionData().then(setSession);
  }, []);

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-neutral-900 p-4">
      <div className="max-w-md mx-auto">

        {/* Page Title */}
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
          Settings
        </h1>

        {/* User Info Card */}
        {session && (
          <div className="bg-white dark:bg-neutral-800 rounded-2xl p-5 shadow-sm border border-gray-200 dark:border-neutral-700 mb-4">
            <div className="flex items-center space-x-4">
              <Avatar className="h-14 w-14">
                <AvatarFallback className="bg-primary/10 text-primary font-semibold text-lg">
                  {session.name?.[0]?.toUpperCase() || "U"}
                </AvatarFallback>
              </Avatar>

              <div>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  {session.name}
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {session.email || "user@example.com"}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Settings Sections */}
        <div className="space-y-4">

          {/* Section Card */}
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-sm border border-gray-200 dark:border-neutral-700 overflow-hidden">

            <SettingLink
              href="/substitute"
              title="Substitute"
              subtitle="Manage substitutes"
              icon={<Users className="h-5 w-5 text-chart-2" />}
              iconBg="bg-chart-2/20"
            />

            <SettingLink
              href="/guests"
              title="Guests"
              subtitle="Manage guest access"
              icon={<UserPlus className="h-5 w-5 text-chart-3" />}
              iconBg="bg-chart-3/20"
            />

            <SettingLink
              href="/reports"
              title="Reports"
              subtitle="View and generate reports"
              icon={<FileText className="h-5 w-5 text-chart-4" />}
              iconBg="bg-chart-4/20"
            />
          </div>

          {/* Logout Card */}
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-sm border border-gray-200 dark:border-neutral-700 overflow-hidden">
            <div className="flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-neutral-700 transition-colors">
              <div className="flex items-center space-x-4">
                <div className="w-10 h-10 rounded-full bg-destructive/20 flex items-center justify-center">
                  <LogOut className="h-5 w-5 text-destructive" />
                </div>

                <div>
                  <p className="text-base font-medium text-gray-900 dark:text-white">Logout</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Sign out of your account</p>
                </div>
              </div>

              <LogoutButton />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;


/* -----------------------
 * REUSABLE SETTINGS LINK
 * ---------------------- */
const SettingLink = ({
  href,
  title,
  subtitle,
  icon,
  iconBg,
}: {
  href: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  iconBg: string;
}) => {
  return (
    <Link
      href={href}
      className="flex items-center justify-between p-4 border-b last:border-b-0 
                 border-gray-100 dark:border-neutral-700 hover:bg-gray-50 
                 dark:hover:bg-neutral-700 transition-colors"
    >
      <div className="flex items-center space-x-4">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${iconBg}`}>
          {icon}
        </div>
        <div>
          <p className="text-base font-medium text-gray-900 dark:text-white">{title}</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">{subtitle}</p>
        </div>
      </div>

      <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
      </svg>
    </Link>
  );
};
