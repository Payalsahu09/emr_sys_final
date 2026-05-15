"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { createTreatment, deleteTreatment } from "@/actions/setup/main";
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

type TreatmentItem = {
  id: number;
  name: string;
  description: string | null;
  price: number;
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

export function TreatmentSetup({ treatments }: { treatments: TreatmentItem[] }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(createTreatment, initialState);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const lastPageIndex = useMemo(() => Math.max(0, Math.ceil(treatments.length / pageSize) - 1), [treatments.length, pageSize]);
  const currentPageIndex = Math.min(pageIndex, lastPageIndex);
  const treatmentColumns = useMemo<ColumnDef<TreatmentItem>[]>(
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
        accessorKey: "price",
        header: "Price",
        cell: ({ row }) => <span className="text-muted-foreground">{formatCurrency(row.original.price)}</span>,
      },
      {
        id: "manage",
        header: "Manage",
        cell: ({ row }) => (
          <form action={deleteTreatment}>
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

  const paginatedTreatments = useMemo(() => {
    const start = currentPageIndex * pageSize;
    return treatments.slice(start, start + pageSize);
  }, [currentPageIndex, pageSize, treatments]);

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
    }
  }, [state.success]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
      <Card>
        <CardHeader>
          <CardTitle>Add Treatment</CardTitle>
          <CardDescription>Create treatment charges and package defaults.</CardDescription>
        </CardHeader>
        <CardContent>
          <form ref={formRef} action={action} className="space-y-4">
            <div>
              <Label htmlFor="treatment-name">Name</Label>
              <Input id="treatment-name" name="name" placeholder="Dressing" required />
              <FieldError message={state.errors?.name?.[0]} />
            </div>

            <div>
              <Label htmlFor="treatment-description">Description</Label>
              <Textarea id="treatment-description" name="description" rows={3} placeholder="Optional" />
              <FieldError message={state.errors?.description?.[0]} />
            </div>

            <div>
              <Label htmlFor="treatment-price">Price</Label>
              <Input id="treatment-price" name="price" type="number" step="0.01" min={0} required />
              <FieldError message={state.errors?.price?.[0]} />
            </div>

            {state.message ? (
              <p className={state.success ? "text-sm text-green-700" : "text-sm text-red-600"}>{state.message}</p>
            ) : null}

            <Button type="submit" disabled={pending}>
              {pending ? "Saving..." : "Save Treatment"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Treatment List</CardTitle>
          <CardDescription>{treatments.length} treatments configured.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-lg border p-3">
            <DataTable
              columns={treatmentColumns}
              data={paginatedTreatments}
              totalCount={treatments.length}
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
