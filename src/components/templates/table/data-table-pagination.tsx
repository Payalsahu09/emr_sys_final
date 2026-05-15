import {
  ChevronLeftIcon,
  ChevronRightIcon,
  DoubleArrowLeftIcon,
  DoubleArrowRightIcon,
} from '@radix-ui/react-icons';
import { Table } from '@tanstack/react-table';

import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import React from 'react';

interface DataTablePaginationProps<TData> {
  table: Table<TData>;
  totalCount: number;
}

export function DataTablePagination<TData>({
  table,
  totalCount,
}: DataTablePaginationProps<TData>) {
  // List of possible page size options
  const [showAll, setShowAll] = React.useState(false);
  const pageSizeOptions = [10, 20, 30, 40, 50, 80, 100, 500];

  // Ensure the page size options never exceed the total count or 1000
  const filteredPageSizeOptions = pageSizeOptions.filter(
    option => option <= Math.min(totalCount, 1000),
  );

  // Add the total count as the last option to allow showing all rows at once, but only if <= 1000
  if (totalCount <= 1000 && !filteredPageSizeOptions.includes(totalCount)) {
    filteredPageSizeOptions.push(totalCount);
  }

  if (totalCount <= 5 && !filteredPageSizeOptions.includes(1)) {
    filteredPageSizeOptions.unshift(1); // Add 1 as an option when total count is 5 or less
  }
  const handleShowAllChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setShowAll(event.target.checked);
    // Set the page size to totalCount when "Show All" is checked
    if (event.target.checked) {
      table.setPageSize(Number(totalCount));
      // Optionally reset to the first page
    }
  };
  return (
    <div className="flex items-center justify-center md:justify-between px-2">
      <div className="hidden flex-1 text-sm text-muted-foreground md:block">
        {table.getFilteredSelectedRowModel().rows.length} of{' '}
        {table.getFilteredRowModel().rows.length} row(s) selected.
      </div>

      <div className="flex items-center space-x-6 lg:space-x-8">
        <div className="hidden md:flex items-center space-x-2">
          {totalCount <= 1000 && (
            <>
              <input
                type="checkbox"
                id="showAll"
                checked={showAll}
                onChange={handleShowAllChange}
                className="h-4 w-4"
              />
              <label htmlFor="showAll" className="text-sm font-medium">
                Show All ({totalCount})
              </label>
            </>
          )}
        </div>
        <div className="hidden md:flex items-center space-x-2">
          <p className="text-sm font-medium">Rows per page</p>
          <Select
            value={`${table.getState().pagination.pageSize}`}
            onValueChange={(value: string) => {
              table.setPageSize(Number(value));
            }}
          >
            <SelectTrigger className="h-8 w-[70px]">
              <SelectValue placeholder={table.getState().pagination.pageSize} />
            </SelectTrigger>
            <SelectContent side="top">
              {filteredPageSizeOptions.map(pageSize => (
                <SelectItem key={pageSize} value={`${pageSize}`}>
                  {pageSize}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="hidden md:flex w-[100px] items-center justify-center text-sm font-medium">
          Page {table.getState().pagination.pageIndex + 1} of{' '}
          {table.getPageCount()}
        </div>
        <div className="flex flex-row items-center space-x-2">
          <Button
            variant="outline"
            className=" h-8 w-8 p-0 lg:flex"
            onClick={() => table.setPageIndex(0)}
            disabled={!table.getCanPreviousPage()}
          >
            <span className="sr-only">Go to first page</span>
            <DoubleArrowLeftIcon className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            className="h-8 w-8 p-0"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            <span className="sr-only">Go to previous page</span>
            <ChevronLeftIcon className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            className="h-8 w-8 p-0"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            <span className="sr-only">Go to next page</span>
            <ChevronRightIcon className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            className=" h-8 w-8 p-0 lg:flex"
            onClick={() => table.setPageIndex(table.getPageCount() - 1)}
            disabled={!table.getCanNextPage()}
          >
            <span className="sr-only">Go to last page</span>
            <DoubleArrowRightIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
