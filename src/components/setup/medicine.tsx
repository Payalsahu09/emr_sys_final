"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { createMedicine, deleteMedicine } from "@/actions/setup/main";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DataTable } from "@/components/templates/table/data-table";
import { Textarea } from "@/components/ui/textarea";

type SetupActionState = {
  message: string;
  success: boolean;
  errors?: {
    [field: string]: string[] | undefined;
  };
};

type MedicineItem = {
  id: number;
  name: string;
  description: string | null;
  price: number;
  unit: string;
  timesPerDay: string;
  updatedAt: string;
};

const initialState: SetupActionState = {
  message: "",
  success: false,
};

function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }

  return <p className="mt-1 text-xs text-red-600">{message}</p>;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

export function MedicineSetup({ medicines }: { medicines: MedicineItem[] }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(createMedicine, initialState);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const lastPageIndex = useMemo(() => Math.max(0, Math.ceil(medicines.length / pageSize) - 1), [medicines.length, pageSize]);
  const currentPageIndex = Math.min(pageIndex, lastPageIndex);
  const medicineColumns = useMemo<ColumnDef<MedicineItem>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.name}</p>
            {row.original.description ? (
              <p className="text-muted-foreground text-xs">{row.original.description}</p>
            ) : null}
          </div>
        ),
      },
      {
        accessorKey: "timesPerDay",
        header: "Dose",
        cell: ({ row }) => <span className="text-muted-foreground">{row.original.timesPerDay}</span>,
      },
      {
        accessorKey: "price",
        header: "Price",
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {formatCurrency(row.original.price)} / {row.original.unit}
          </span>
        ),
      },
      {
        id: "manage",
        header: "Manage",
        cell: ({ row }) => (
          <form action={deleteMedicine}>
            <input type="hidden" name="id" value={row.original.id} />
            <Button type="submit" variant="destructive" size="sm">
              Delete
            </Button>
          </form>
        ),
      },
    ],
    [],
  );

  const paginatedMedicines = useMemo(() => {
    const start = currentPageIndex * pageSize;
    return medicines.slice(start, start + pageSize);
  }, [currentPageIndex, medicines, pageSize]);

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
    }
  }, [state.success]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
      <Card>
        <CardHeader>
          <CardTitle>Add Medicine</CardTitle>
          <CardDescription>Create medicine defaults for prescriptions.</CardDescription>
        </CardHeader>
        <CardContent>
          <form ref={formRef} action={action} className="space-y-4">
            <div>
              <Label htmlFor="medicine-name">Name</Label>
              <Input id="medicine-name" name="name" placeholder="Paracetamol" required />
              <FieldError message={state.errors?.name?.[0]} />
            </div>

            <div>
              <Label htmlFor="medicine-description">Description</Label>
              <Textarea id="medicine-description" name="description" rows={3} placeholder="Optional" />
              <FieldError message={state.errors?.description?.[0]} />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="medicine-price">Price</Label>
                <Input id="medicine-price" name="price" type="number" step="0.01" min={0} required />
                <FieldError message={state.errors?.price?.[0]} />
              </div>

              <div>
                <Label htmlFor="medicine-unit">Unit</Label>
                <Input id="medicine-unit" name="unit" placeholder="Tablet, ml, strip" required />
                <FieldError message={state.errors?.unit?.[0]} />
              </div>
            </div>

            <div>
              <Label htmlFor="medicine-times">Times Per Day</Label>
              <Input id="medicine-times" name="timesPerDay" placeholder="1-0-1 / Once daily" required />
              <FieldError message={state.errors?.timesPerDay?.[0]} />
            </div>

            {state.message ? (
              <p className={state.success ? "text-sm text-green-700" : "text-sm text-red-600"}>{state.message}</p>
            ) : null}

            <Button type="submit" disabled={pending}>
              {pending ? "Saving..." : "Save Medicine"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Medicine List</CardTitle>
          <CardDescription>{medicines.length} medicines configured.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-lg border p-3">
            <DataTable
              columns={medicineColumns}
              data={paginatedMedicines}
              totalCount={medicines.length}
              pageIndex={currentPageIndex}
              pageSize={pageSize}
              onPageChange={(next) => setPageIndex(Math.min(next, lastPageIndex))}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPageIndex(0);
              }}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
