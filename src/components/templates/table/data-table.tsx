"use client"

import {
  type ColumnDef,
  type ColumnFiltersState,
  flexRender,
  getCoreRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
  type VisibilityState,
} from "@tanstack/react-table"
import * as React from "react"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { DataTablePagination } from "./data-table-pagination"
import { DataTableToolbar } from "./data-table-toolbar"
import { DataTableViewOptions } from "./data-table-view-options"
import { exportToExcel, exportToPDF } from "./export-utils"
import { Download, FileJson, Sheet, Printer } from "lucide-react"

export type PaginationState = {
  pageIndex: number
  pageSize: number
}

export interface FilterOption {
  label: string
  value: string
}

export interface FilterableColumn {
  accessorKey: string
  title: string
  options: FilterOption[]
  onSearch?: (search: string) => void
  onFilterChange?: (selectedValues: string[] | undefined) => void
}

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]
  totalCount: number
  pageIndex?: number
  pageSize?: number
  onPageChange?: (pageIndex: number) => void
  onPageSizeChange?: (pageSize: number) => void
  filterableColumns?: {
    accessorKey: string
    title: string
    options?: FilterOption[]
    onSearch?: (search: string) => void
    onFilterChange?: (selectedValues: string[] | undefined) => void
  }[]
  globalFilter?: string
  onGlobalFilterChange?: (filter: string) => void
  collapsible?: boolean
  selectable?: boolean
  onRowSelect?: (rowData: TData) => void
  onRowClick?: (rowData: TData) => void
  optionalButton?: {
    name: string
    icon: React.ReactNode
    onClick: () => void
  }
  useServerFiltering?: boolean
  loading?: boolean
}

export function DataTable<TData, TValue>({
  columns: originalColumns,
  data,
  totalCount,
  pageIndex = 0,
  pageSize = 10,
  onPageChange,
  onPageSizeChange,
  filterableColumns = [],
  collapsible = false,
  selectable,
  onRowSelect,
  onRowClick,
  optionalButton,
  useServerFiltering = false,
  globalFilter,
  onGlobalFilterChange,
  loading = false,
}: DataTableProps<TData, TValue>) {
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex,
    pageSize,
  })
  const [rowSelection, setRowSelection] = React.useState({})
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [localFilter, setLocalFilter] = React.useState("")

  const filteredData = useServerFiltering
    ? data
    : data.filter((item) => JSON.stringify(item).toLowerCase().includes(localFilter.toLowerCase()))

  const columns = React.useMemo(() => {
    const slNoColumn: ColumnDef<TData, TValue> = {
      id: "slNo",
      header: "SL No.",
      cell: ({ row, table }) => {
        const { pageIndex, pageSize } = table.getState().pagination
        return pageIndex * pageSize + row.index + 1
      },
      enableSorting: false,
      enableHiding: false,
    }

    const filteredColumns = originalColumns.filter((col) => {
      if (typeof col.header === "string") {
        const header = col.header.toLowerCase()
        return header !== "action" && header !== "sl no"
      }
      return true
    })

    return [slNoColumn, ...filteredColumns]
  }, [originalColumns])

  const table = useReactTable({
    data: filteredData,
    columns,
    manualPagination: true,
    manualFiltering: useServerFiltering,
    pageCount: Math.ceil(totalCount / pagination.pageSize),
    state: {
      pagination,
      sorting,
      columnVisibility,
      rowSelection,
      columnFilters,
      globalFilter: useServerFiltering ? globalFilter : localFilter,
    },
    onPaginationChange: (updater) => {
      const newPagination = typeof updater === "function" ? updater(pagination) : updater
      setPagination(newPagination)
      onPageChange?.(newPagination.pageIndex)
      onPageSizeChange?.(newPagination.pageSize)
    },
    enableRowSelection: selectable,
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onGlobalFilterChange: useServerFiltering ? onGlobalFilterChange : setLocalFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
  })

  const handleExportPDF = async () => {
    const exportableColumns = columns.filter((col) => {
      if (typeof col.header === "string") {
        const header = col.header.toLowerCase()
        return !header.includes("action") && !header.includes("manage")
      }
      return true
    })

    const headers = exportableColumns.map((col) => col.header as string)
    const rows = data.map((row, index) =>
      exportableColumns.map((col) => {
        if (col.id === "slNo") {
          return String(index + 1)
        }
        let value: string | number
        if ("accessorKey" in col && col.accessorKey) {
          // Handle nested accessor keys like 'customer.name'
          let rawValue = row as Record<string, unknown>;
          const keys = (col.accessorKey as string).split('.');
          for (const key of keys) {
            rawValue = rawValue?.[key] as Record<string, unknown>;
          }
          if (rawValue instanceof Date) {
            value = rawValue.toLocaleString("en-US", {
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
            })
          } else if (typeof rawValue === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(rawValue)) {
            value = new Date(rawValue).toLocaleString("en-US", {
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
            })
          } else {
            value = String(rawValue ?? "")
          }
        } else if ("accessorFn" in col && col.accessorFn) {
          try {
            const rawValue = col.accessorFn(row, index)
            if (rawValue instanceof Date) {
              value = rawValue.toLocaleString("en-US", {
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              })
            } else if (typeof rawValue === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(rawValue)) {
              value = new Date(rawValue).toLocaleString("en-US", {
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              })
            } else {
              value = String(rawValue ?? "")
            }
          } catch {
            value = ""
          }
        } else {
          value = ""
        }
        return value
      }),
    )
    await exportToPDF("DataTable", headers, rows)
  }

  const handleExportExcel = () => {
    const exportableColumns = columns.filter((col) => {
      if (typeof col.header === "string") {
        const header = col.header.toLowerCase()
        return !header.includes("action") && !header.includes("manage")
      }
      return true
    })
    const headers = exportableColumns.map((col) => col.header as string)
    const rows = data.map((row, index) =>
      exportableColumns.map((col) => {
        if (col.id === "slNo") {
          return index + 1
        }
        let value: string | number
        if ("accessorKey" in col && col.accessorKey) {
          // Handle nested accessor keys like 'customer.name'
          let rawValue = row as Record<string, unknown>;
          const keys = (col.accessorKey as string).split('.');
          for (const key of keys) {
            rawValue = rawValue?.[key] as Record<string, unknown>;
          }
          if (rawValue instanceof Date) {
            value = rawValue.toLocaleString("en-US", {
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
            })
          } else if (typeof rawValue === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(rawValue)) {
            value = new Date(rawValue).toLocaleString("en-US", {
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
            })
          } else {
            value = String(rawValue ?? "")
          }
        } else if ("accessorFn" in col && col.accessorFn) {
          try {
            const rawValue = col.accessorFn(row, index)
            if (rawValue instanceof Date) {
              value = rawValue.toLocaleString("en-US", {
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              })
            } else if (typeof rawValue === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(rawValue)) {
              value = new Date(rawValue).toLocaleString("en-US", {
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              })
            } else {
              value = String(rawValue ?? "")
            }
          } catch {
            value = ""
          }
        } else {
          value = ""
        }
        return value
      }),
    )
    exportToExcel("DataTable", headers, rows)
  }

  return (
    <div className="space-y-4 w-full">
      {/* Header Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <DataTableToolbar
              table={table}
              filterableColumns={filterableColumns}
              onGlobalFilterChange={useServerFiltering ? onGlobalFilterChange : setLocalFilter}
            />
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
          {optionalButton && (
            <Button onClick={optionalButton.onClick} className="gap-2">
              {optionalButton.icon && <span>{optionalButton.icon}</span>}
              {optionalButton.name}
            </Button>
          )}

          <div className="flex gap-2 ml-auto">
            <DataTableViewOptions table={table} />
            <Button onClick={() => window.print()} variant="outline" size="sm" className="gap-2 bg-transparent">
              <Printer className="w-4 h-4" />
              Print
            </Button>
            <Button onClick={handleExportPDF} variant="outline" size="sm" className="gap-2 bg-transparent">
              <FileJson className="w-4 h-4" />
              PDF
            </Button>
            <Button onClick={handleExportExcel} variant="outline" size="sm" className="gap-2 bg-transparent">
              <Sheet className="w-4 h-4" />
              Excel
            </Button>
          </div>
        </div>
        </div>

        {/* Action Buttons Row */}
        
      </div>

      {/* Table Section */}
      <div className="rounded-lg border border-border overflow-hidden shadow-sm">
        <Table>
          <TableHeader className="bg-muted/50">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="border-b border-border hover:bg-transparent">
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id} colSpan={header.colSpan} className="font-semibold text-foreground">
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-32 text-center">
                  <div className="flex items-center justify-center space-x-3">
                    <div>
                      <p className="text-sm font-medium text-foreground">Loading data...</p>
                      <p className="text-xs text-muted-foreground">Please wait</p>
                    </div>
                  </div>
                </TableCell>
              </TableRow>
            ) : table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <React.Fragment key={row.id}>
                  <TableRow
                    data-state={row.getIsSelected() ? "selected" : ""}
                    onClick={() => {
                      if (selectable) {
                        const newSelection = row.getIsSelected() ? {} : { [row.id]: true }
                        setRowSelection(newSelection)
                        table.setRowSelection(newSelection)
                      }
                      if (onRowSelect) {
                        onRowSelect(row.original)
                      }
                      if (onRowClick) {
                        onRowClick(row.original)
                      }
                    }}
                    className={`transition-colors ${selectable || onRowSelect || onRowClick ? "cursor-pointer hover:bg-muted/50" : ""} border-b border-border last:border-b-0`}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id} className="py-3">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                  {collapsible && row.getIsSelected() && (
                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                      <TableCell colSpan={columns.length} className="py-0">
                        <div className="p-4">
                          <Collapsible open>
                            <CollapsibleContent>
                              <div className="text-sm text-muted-foreground">Expanded content for row {row.id}</div>
                            </CollapsibleContent>
                          </Collapsible>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-32 text-center">
                  <div className="flex flex-col items-center justify-center space-y-2">
                    <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center">
                      <Download className="w-6 h-6 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">No results found</p>
                      <p className="text-xs text-muted-foreground">Try adjusting your filters</p>
                    </div>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination Section */}
      {onPageChange && onPageSizeChange && (
        <div className="border-t border-border pt-4">
          <DataTablePagination table={table} totalCount={totalCount} />
        </div>
      )}
    </div>
  )
}
