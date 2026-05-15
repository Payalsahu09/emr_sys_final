'use client';

import { Cross2Icon } from '@radix-ui/react-icons';
import { Table } from '@tanstack/react-table';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import { DataTableFacetedFilter } from './data-table-faceted-filter';
import React from 'react';

// Define the proper interface for filterable columns
interface FilterableColumn {
  accessorKey: string;
  title: string;
  options?: {
    label: string;
    value: string;
    icon?: React.ComponentType<{ className?: string }>;
  }[];
  onSearch?: (search: string) => void;
  onFilterChange?: (selectedValues: string[] | undefined) => void;
}

interface DataTableToolbarProps<TData> {
  table: Table<TData>;
  filterableColumns: FilterableColumn[];
  onGlobalFilterChange?: (value: string) => void;
}

export function DataTableToolbar<TData>({
  table,
  filterableColumns,
  onGlobalFilterChange,
}: DataTableToolbarProps<TData>) {
  const isFiltered = table.getState().columnFilters.length > 0;

  const [search, setSearch] = React.useState("");

  // Debounced function to handle search input
  // const debouncedSetGlobalFilter = useCallback(
  //   debounce((value: string) => {
  //     table.setGlobalFilter(value);
  //   }, 300), // Adjust debounce delay as needed
  //   [table]
  // );

  //   // Update search value and call debounced function
  //   const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
  //     const value = event.target.value;
  //     setSearchValue(value);
  //     debouncedSetGlobalFilter(value);
  //   };

  //   // Handle updates when the table's global filter changes
  //   useEffect(() => {
  //     setSearchValue(table.getState().globalFilter ?? "");
  //   }, [table.getState().globalFilter]);

  // Handle search input change
  // const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
  //   const value = event.target.value;
  //   setSearchValue(value);
  //   debouncedSetGlobalFilter(value);
  // };

  // // Sync local search value with table global filter
  // useEffect(() => {
  //   setSearchValue(table.getState().globalFilter ?? "");
  // }, [table.getState().globalFilter]);

  const handleSearch = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    setSearch(value);
    onGlobalFilterChange?.(value); // Only call if provided
  };

  return (
    <div className="flex flex-col space-y-2 lg:flex-row lg:items-center lg:justify-between lg:space-y-0">
      <div className="flex flex-col space-y-2 items-start lg:flex-row lg:items-center lg:space-x-2 lg:space-y-0">
        <Input
          placeholder="Search..."
          value={search}
          onChange={handleSearch}
          className="h-8 w-full lg:w-[250px]"
        />

        {filterableColumns.map(
          col =>
            table.getColumn(col.accessorKey) && (
              <DataTableFacetedFilter
                key={col.accessorKey}
                column={table.getColumn(col.accessorKey)}
                title={col.title}
                options={col.options ?? []}
                onSearch={col.onSearch}
                onFilterChange={col.onFilterChange}
              />
            ),
        )}
      </div>
      {isFiltered && (
        <Button
          variant="ghost"
          onClick={() => table.resetColumnFilters()}
          className="h-8 px-2 lg:px-3"
        >
          Reset
          <Cross2Icon className="ml-2 h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
