import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"

export function SiteHeader() {
  return (
    <header className="group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 sticky top-0 z-20 flex h-12 shrink-0 items-center gap-2 border-b border-white/60 bg-gradient-to-r from-white/85 via-sky-50/70 to-indigo-50/65 shadow-[0_8px_28px_rgba(15,23,42,0.08)] backdrop-blur-xl transition-[width,height] ease-linear">
      <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
        <SidebarTrigger className="-ml-1 rounded-md border border-white/60 bg-white/70 shadow-sm hover:bg-white" />
        <Separator
          orientation="vertical"
          className="mx-2 bg-slate-300/70 data-[orientation=vertical]:h-4"
        />
        <h1 className="text-base font-medium text-slate-800">Documents</h1>
      </div>
    </header>
  )
}
