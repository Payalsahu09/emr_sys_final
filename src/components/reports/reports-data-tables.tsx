"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/templates/table/data-table";

export type IpdReportRow = {
  id: number;
  patientName: string;
  patientPhone: string;
  bedLabel: string;
  doctorName: string;
  admittedAt: string;
  dischargedAt: string;
  status: string;
};

export type OpdReportRow = {
  id: number;
  billDate: string;
  amount: number;
  visitDate: string;
  patientName: string;
  patientPhone: string;
  doctorName: string;
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDateTime(value: string) {
  if (!value) {
    return "-";
  }

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
}

export function ReportsDataTables({
  ipdRows,
  opdBillRows,
}: {
  ipdRows: IpdReportRow[];
  opdBillRows: OpdReportRow[];
}) {
  const ipdColumns = useMemo<ColumnDef<IpdReportRow>[]>(
    () => [
      {
        accessorKey: "patientName",
        header: "Patient",
      },
      {
        accessorKey: "patientPhone",
        header: "Phone",
        cell: ({ row }) => row.original.patientPhone || "-",
      },
      {
        accessorKey: "bedLabel",
        header: "Bed",
      },
      {
        accessorKey: "doctorName",
        header: "Doctor",
      },
      {
        accessorKey: "admittedAt",
        header: "Admitted At",
        cell: ({ row }) => formatDateTime(row.original.admittedAt),
      },
      {
        accessorKey: "dischargedAt",
        header: "Discharged At",
        cell: ({ row }) => formatDateTime(row.original.dischargedAt),
      },
      {
        accessorKey: "status",
        header: "Status",
      },
    ],
    [],
  );

  const opdColumns = useMemo<ColumnDef<OpdReportRow>[]>(
    () => [
      {
        accessorKey: "billDate",
        header: "Bill Date",
        cell: ({ row }) => formatDateTime(row.original.billDate),
      },
      {
        accessorKey: "amount",
        header: "Amount",
        cell: ({ row }) => formatCurrency(row.original.amount),
      },
      {
        accessorKey: "visitDate",
        header: "Visit Date",
        cell: ({ row }) => formatDateTime(row.original.visitDate),
      },
      {
        accessorKey: "patientName",
        header: "Patient",
      },
      {
        accessorKey: "patientPhone",
        header: "Phone",
        cell: ({ row }) => row.original.patientPhone || "-",
      },
      {
        accessorKey: "doctorName",
        header: "Doctor",
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3">
          <h2 className="text-lg font-semibold text-slate-900">IPD Admissions in Range</h2>
          <p className="text-sm text-slate-600">
            Showing latest {ipdRows.length} records based on admission date.
          </p>
        </div>

        <DataTable
          columns={ipdColumns}
          data={ipdRows}
          totalCount={ipdRows.length}
          onPageChange={() => {}}
          onPageSizeChange={() => {}}
        />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3">
          <h2 className="text-lg font-semibold text-slate-900">OPD Bills in Range</h2>
          <p className="text-sm text-slate-600">
            Showing latest {opdBillRows.length} records based on bill date.
          </p>
        </div>

        <DataTable
          columns={opdColumns}
          data={opdBillRows}
          totalCount={opdBillRows.length}
          onPageChange={() => {}}
          onPageSizeChange={() => {}}
        />
      </section>
    </div>
  );
}
