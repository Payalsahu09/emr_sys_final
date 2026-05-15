"use client"

import { type LucideIcon } from "lucide-react"
import { useRouter, usePathname } from "next/navigation"
import { motion } from "framer-motion"

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"

export function NavMain({
  items,
}: {
  items: {
    title: string
    url: string
    icon?: LucideIcon
    color?: string
    bgColor?: string
  }[]
}) {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <SidebarGroup>
      <SidebarGroupContent className="flex flex-col gap-2">
        <SidebarMenu>
          {items.map((item, index) => {
            const isActive = pathname === item.url || (item.url !== '/dashboard' && pathname.startsWith(item.url));

            return (
              <SidebarMenuItem key={item.title}>
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <SidebarMenuButton
                    tooltip={item.title}
                    onClick={() => router.push(item.url)}
                    className={`
                      relative overflow-hidden transition-all duration-300 hover:scale-105
                      ${isActive
                        ? 'bg-gradient-to-r from-blue-500/20 to-indigo-500/20 text-blue-700 border-l-4 border-blue-500'
                        : 'hover:bg-gradient-to-r hover:from-gray-100/50 hover:to-blue-50/50'
                      }
                    `}
                  >
                    {item.icon && (
                      <motion.div
                        className={`p-1.5 rounded-lg ${item.bgColor || 'bg-gray-100/50'} ${item.color || 'text-gray-600'}`}
                        whileHover={{ scale: 1.1, rotate: 5 }}
                        whileTap={{ scale: 0.95 }}
                      >
                        <item.icon className="w-4 h-4" />
                      </motion.div>
                    )}
                    <span className="font-medium">{item.title}</span>

                    {/* Active indicator */}
                    {isActive && (
                      <motion.div
                        className="absolute inset-0 bg-gradient-to-r from-blue-500/10 to-indigo-500/10 rounded-lg"
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ duration: 0.3 }}
                      />
                    )}

                    {/* Hover effect */}
                    <motion.div
                      className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full"
                      whileHover={{ translateX: '100%' }}
                      transition={{ duration: 0.6 }}
                    />
                  </SidebarMenuButton>
                </motion.div>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
