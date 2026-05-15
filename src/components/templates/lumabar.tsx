"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { Home, Bell, Settings, QrCode, Users, LogOut } from "lucide-react";
import { fetchSessionData, SerializableSessionData } from '@/lib/fetchsession';

interface NavItem {
  id: number;
  icon: React.ReactNode;
  label: string;
}

const LumaBar = () => {
  const [active, setActive] = useState(0);
  const [session, setSession] = useState<SerializableSessionData | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetchSessionData().then(setSession);
  }, []);

  // Define items based on user role
  const getItems = (): NavItem[] => {
    const baseItems: NavItem[] = [
      { id: 0, icon: <Home size={20} />, label: "Home" },
    ];

    // Only add Members for admin and co-ordinator roles
    if (session?.role === 'admin' || session?.role === 'co-ordinator') {
      baseItems.push({ id: 1, icon: <Users size={20} />, label: "Members" });
    }

    // Add remaining items with adjusted IDs
    const remainingItems = [
      { icon: <QrCode size={20} />, label: "Scan" },
      { icon: <Bell size={20} />, label: "Alerts" },
      { icon: <Settings size={20} />, label: "Settings" },
      { icon: <LogOut size={20} />, label: "Logout" },
    ];

    remainingItems.forEach((item) => {
      baseItems.push({
        id: baseItems.length,
        icon: item.icon,
        label: item.label,
      });
    });

    return baseItems;
  };

  const items = getItems();

  const getPath = (label: string) => {
    switch (label) {
      case "Home":
        return "/dashboard";
      case "Members":
        return "/member";
      case "Scan":
        return "/reports";
      case "Alerts":
        return "/reports";
      case "Settings":
        return "/reports";
      case "Logout":
        return "logout"; // Special case for logout
      default:
        return "/";
    }
  };

  const handleLogout = async () => {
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
  };

  return (
    <div className="fixed bottom-4 left-0 right-0 z-50 flex justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 120, damping: 20 }}
        className="relative flex items-center justify-center gap-2 bg-white/80 dark:bg-black/40 
                   backdrop-blur-xl rounded-full px-3 py-3 shadow-xl border border-white/50 
                   dark:border-gray-700/50"
      >
        {items.map((item, index) => {
          const isActive = index === active;

          return (
            <motion.button
              key={item.id}
              onClick={() => {
                if (item.label === "Logout") {
                  handleLogout();
                } else {
                  setActive(index);
                  router.push(getPath(item.label));
                }
              }}
              whileTap={{ scale: 0.9 }}
              className="relative flex items-center justify-center"
            >
              <motion.div
                animate={{
                  scale: isActive ? 1 : 0.9,
                }}
                transition={{ type: "spring", stiffness: 400, damping: 25 }}
                className="relative flex items-center justify-center w-12 h-12"
              >
                {/* Active background */}
                {isActive && (
                  <motion.div
                    layoutId="active-pill"
                    className="absolute inset-0 bg-primary rounded-full"
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  />
                )}
                
                {/* Icon */}
                <motion.div
                  animate={{
                    scale: isActive ? 1.1 : 1,
                  }}
                  transition={{ type: "spring", stiffness: 400, damping: 25 }}
                  className={`relative z-10 transition-colors duration-200
                    ${isActive ? "text-primary-foreground" : "text-muted-foreground"}`}
                >
                  {item.icon}
                </motion.div>
              </motion.div>
            </motion.button>
          );
        })}
      </motion.div>
    </div>
  );
};

export default LumaBar;
