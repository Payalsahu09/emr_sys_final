"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

import { PackageIcon, RulerIcon, TagIcon, type LucideIcon } from "lucide-react"
import {
  DatabaseIcon,
  ClipboardListIcon,
  FileIcon,
  UsersIcon,
  SettingsIcon,
  FileTextIcon,
  FolderIcon,
  ListIcon,
  LayoutDashboardIcon,
  BarChartIcon,
  CameraIcon,
  FileCodeIcon,
  SearchIcon,
  HelpCircleIcon,
} from "lucide-react"

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"

// Map of icon name strings -> Lucide icon components. Use the component name strings when passing from server.
export const ICONS: Record<string, LucideIcon> = {
  DatabaseIcon: DatabaseIcon,
  ClipboardListIcon: ClipboardListIcon,
  FileIcon: FileIcon,
  UsersIcon: UsersIcon,
  SettingsIcon: SettingsIcon,
  FileTextIcon: FileTextIcon,
  FolderIcon: FolderIcon,
  ListIcon: ListIcon,
  LayoutDashboardIcon: LayoutDashboardIcon,
  BarChartIcon: BarChartIcon,
  CameraIcon: CameraIcon,
  FileCodeIcon: FileCodeIcon,
  SearchIcon: SearchIcon,
  HelpCircleIcon: HelpCircleIcon,
  PackageIcon: PackageIcon,
  TagIcon: TagIcon,
  RulerIcon: RulerIcon,
}

export function Navwithsubitems({
  items,
  title,
}: {
  title: string
  items: (
    | {
        name?: string
        title?: string
        url?: string
        href?: string
        // allow either passing the icon component (client) or a string icon name (server)
        icon?: LucideIcon | string | null
        actions?: { label: string; href: string }[]
      }
  
  )[]
}) {
  const router = useRouter();
/*   const { isMobile } = useSidebar() */

  return (
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel>{title}</SidebarGroupLabel>
      <SidebarMenu>
        {items.map((raw) => {
          // normalize server/client shapes
          const name = raw.name ?? raw.title ?? "Untitled"
          const url = raw.url ?? raw.href ?? "#"

          // resolve icon: if string, look up in ICONS map; if component, use as-is; otherwise fallback to FileIcon
          let IconComponent: LucideIcon = FileIcon
          if (typeof raw.icon === "string") {
            IconComponent = (ICONS[raw.icon] as LucideIcon) ?? FileIcon
          } else if (raw.icon) {
            IconComponent = raw.icon as LucideIcon
          }

          const item = {
            name,
            url,
            icon: IconComponent,
            actions: raw.actions,
          }

          return (
            <SidebarMenuItem key={item.name + item.url}>
              <SidebarMenuButton onClick={() => router.push(item.url)}>
                <item.icon className="mr-2 h-4 w-4" />
                <span>{item.name}</span>
              </SidebarMenuButton>

              {/* Render dropdown per-item only if there are actions (explicit or defaults) */}
             {/*  <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <SidebarMenuAction
                    showOnHover
                    className="rounded-sm data-[state=open]:bg-accent"
                  >
                    <MoreHorizontalIcon />
                    <span className="sr-only">More</span>
                  </SidebarMenuAction>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  className="w-40 rounded-lg"
                  side={isMobile ? "bottom" : "right"}
                  align={isMobile ? "end" : "start"}
                >
                  {(item.actions && item.actions.length > 0
                    ? item.actions
                    : [
                        { label: "Create", href: `${item.url}/create` },
                        { label: "View All", href: item.url },
                      ]
                  ).map((act) => (
                    <DropdownMenuItem key={act.label} asChild>
                      <a href={act.href}>{act.label}</a>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu> */}
            </SidebarMenuItem>
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}
