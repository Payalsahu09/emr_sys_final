"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { dischargePatient, saveIpdPrescriptionAndBilling } from "@/actions/ipd/main";
import { downloadIpdDischargeSummaryPdf, IpdPrintActions } from "@/components/ipd/ipd-print-actions";
import { quickAddMedicine, quickAddTreatment } from "@/actions/opd/main";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type ActionState = {
  success: boolean;
  message: string;
  dischargedAt?: string;
  dischargeSummaryText?: string;
  treatmentTotalAmount?: number;
  errors?: {
    [field: string]: string[] | undefined;
  };
};

type MedicineOption = {
  id: number;
  name: string;
  price: number;
  unit: string;
  timesPerDay: string;
};

type TreatmentOption = {
  id: number;
  name: string;
  price: number;
};

type IpdAdmissionRecord = {
  id: number;
  status: string;
  reason: string | null;
  diagnosis: string | null;
  notes: string | null;
  admittedAt: string;
  dischargedAt: string | null;
  dischargeSummary: string | null;
  patient: {
    id: number;
    name: string;
    age: number;
    gender: string;
    phone: string | null;
    address: string | null;
  };
  bed: {
    ward: string;
    room: string | null;
    bedNumber: string;
    floor: string | null;
  };
  attendingDoctor: {
    id: number;
    name: string;
  } | null;
  prescriptions: Array<{
    id: number;
    name: string;
    qty: number;
    unit: string;
    timesPerDay: string;
    price: number;
  }>;
  bills: Array<{
    id: number;
    amount: number;
    createdAt: string;
    details: unknown;
  }>;
};

type ClinicInfo = {
  doctorname: string;
  docqualification: string;
  hname: string;
  tagline: string;
  address: string;
  phone: string;
  logoPath: string | null;
  footerText: string | null;
  signatureName: string | null;
  signatureTitle: string | null;
  qrText: string | null;
};

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

export function IpdRecordForm({
  admission,
  medicines,
  treatments,
  clinic,
  initialQuickAdd,
}: {
  admission: IpdAdmissionRecord;
  medicines: MedicineOption[];
  treatments: TreatmentOption[];
  clinic: ClinicInfo | null;
  initialQuickAdd: "medicine" | "treatment" | null;
}) {
  const router = useRouter();
  const lastToastKeyRef = useRef("");
  const [selectedMedicineIds, setSelectedMedicineIds] = useState<number[]>([]);
  const [selectedTreatmentIds, setSelectedTreatmentIds] = useState<number[]>([]);
  const [medicineQtyById, setMedicineQtyById] = useState<Record<number, number>>({});
  const [medicineComboboxOpen, setMedicineComboboxOpen] = useState(false);
  const [treatmentComboboxOpen, setTreatmentComboboxOpen] = useState(false);
  const [quickAddMedicineOpen, setQuickAddMedicineOpen] = useState(initialQuickAdd === "medicine");
  const [quickAddTreatmentOpen, setQuickAddTreatmentOpen] = useState(initialQuickAdd === "treatment");

  const [quickMedicineState, quickMedicineAction, quickMedicinePending] = useActionState(quickAddMedicine, {
    message: "",
    success: false,
  });
  const [quickTreatmentState, quickTreatmentAction, quickTreatmentPending] = useActionState(quickAddTreatment, {
    message: "",
    success: false,
  });

  const [chartState, chartAction, chartPending] = useActionState<ActionState, FormData>(saveIpdPrescriptionAndBilling, {
    success: false,
    message: "",
  });
  const [dischargeState, dischargeAction, dischargePending] = useActionState<ActionState, FormData>(dischargePatient, {
    success: false,
    message: "",
  });

  useEffect(() => {
    const states = [chartState, dischargeState];

    for (const state of states) {
      if (!state.message) {
        continue;
      }

      const toastKey = `${state.success ? "success" : "error"}:${state.message}`;

      if (lastToastKeyRef.current === toastKey) {
        continue;
      }

      lastToastKeyRef.current = toastKey;

      if (state.success) {
        if (state === dischargeState) {
          void downloadIpdDischargeSummaryPdf({
            clinic,
            admission: {
              id: admission.id,
              admittedAt: admission.admittedAt,
              dischargedAt: state.dischargedAt ?? admission.dischargedAt,
              dischargeSummary: state.dischargeSummaryText ?? admission.dischargeSummary,
              patientName: admission.patient.name,
              patientAge: admission.patient.age,
              patientGender: admission.patient.gender,
              patientPhone: admission.patient.phone,
              ward: admission.bed.ward,
              room: admission.bed.room,
              bedNumber: admission.bed.bedNumber,
              attendingDoctorName: admission.attendingDoctor?.name || null,
              prescriptions: admission.prescriptions.map((prescription) => ({
                name: prescription.name,
                qty: prescription.qty,
                unit: prescription.unit,
                timesPerDay: prescription.timesPerDay,
                price: prescription.price,
              })),
              treatmentBills: admission.bills.map((bill) => ({
                amount: bill.amount,
                createdAt: bill.createdAt,
                details: bill.details,
              })),
            },
          });
        }

        toast.success(state.message);
        router.refresh();
      } else {
        toast.error(state.message);
      }
    }
  }, [admission, chartState, clinic, dischargeState, router]);

  useEffect(() => {
    if (quickMedicineState.success) {
      if (quickMedicineState.createdId) {
        queueMicrotask(() => {
          setSelectedMedicineIds((currentIds) =>
            currentIds.includes(quickMedicineState.createdId as number)
              ? currentIds
              : [...currentIds, quickMedicineState.createdId as number],
          );
          setMedicineQtyById((currentQuantities) => ({
            ...currentQuantities,
            [quickMedicineState.createdId as number]: currentQuantities[quickMedicineState.createdId as number] || 1,
          }));
          setQuickAddMedicineOpen(false);
        });
      }

      router.refresh();
    }
  }, [quickMedicineState.createdId, quickMedicineState.success, router]);

  useEffect(() => {
    if (quickTreatmentState.success) {
      if (quickTreatmentState.createdId) {
        queueMicrotask(() => {
          setSelectedTreatmentIds((currentIds) =>
            currentIds.includes(quickTreatmentState.createdId as number)
              ? currentIds
              : [...currentIds, quickTreatmentState.createdId as number],
          );
          setQuickAddTreatmentOpen(false);
        });
      }

      router.refresh();
    }
  }, [quickTreatmentState.createdId, quickTreatmentState.success, router]);

  const selectedMedicines = useMemo(
    () => medicines.filter((medicine) => selectedMedicineIds.includes(medicine.id)),
    [medicines, selectedMedicineIds],
  );

  const selectedTreatments = useMemo(
    () => treatments.filter((treatment) => selectedTreatmentIds.includes(treatment.id)),
    [selectedTreatmentIds, treatments],
  );

  const selectedTreatmentTotal = useMemo(
    () => selectedTreatments.reduce((sum, treatment) => sum + treatment.price, 0),
    [selectedTreatments],
  );

  const selectedMedicineTotal = useMemo(
    () =>
      selectedMedicines.reduce((sum, medicine) => {
        const qty = medicineQtyById[medicine.id] ?? 1;
        return sum + medicine.price * qty;
      }, 0),
    [selectedMedicines, medicineQtyById],
  );

  const totalSavedTreatmentAmount = useMemo(
    () => admission.bills.reduce((sum, bill) => sum + bill.amount, 0),
    [admission.bills],
  );

  const toggleMedicine = (medicineId: number) => {
    setSelectedMedicineIds((current) =>
      current.includes(medicineId) ? current.filter((id) => id !== medicineId) : [...current, medicineId],
    );

    setMedicineQtyById((current) => ({
      ...current,
      [medicineId]: current[medicineId] ?? 1,
    }));
  };

  const toggleTreatment = (treatmentId: number) => {
    setSelectedTreatmentIds((current) =>
      current.includes(treatmentId) ? current.filter((id) => id !== treatmentId) : [...current, treatmentId],
    );
  };

  const setMedicineQuantity = (medicineId: number, quantity: number) => {
    setMedicineQtyById((current) => ({
      ...current,
      [medicineId]: Number.isFinite(quantity) && quantity > 0 ? Math.floor(quantity) : 1,
    }));
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">IPD Record</p>
            <h1 className="mt-2 text-2xl font-semibold text-slate-900">{admission.patient.name}</h1>
            <p className="mt-1 text-sm text-slate-600">
              {admission.patient.age} years, {admission.patient.gender}
              {admission.patient.phone ? ` | ${admission.patient.phone}` : ""}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Ward {admission.bed.ward}, Bed {admission.bed.bedNumber}
              {admission.bed.room ? `, Room ${admission.bed.room}` : ""}
              {admission.bed.floor ? `, Floor ${admission.bed.floor}` : ""}
            </p>
            <p className="mt-1 text-xs text-slate-500">Admitted: {formatDateTime(admission.admittedAt)}</p>
          </div>

          <Badge className="bg-blue-100 text-blue-800">{admission.status}</Badge>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500">Diagnosis</p>
            <p className="mt-1 text-sm text-slate-800">{admission.diagnosis || "-"}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500">Reason</p>
            <p className="mt-1 text-sm text-slate-800">{admission.reason || "-"}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500">Doctor</p>
            <p className="mt-1 text-sm text-slate-800">{admission.attendingDoctor?.name || "Not assigned"}</p>
          </div>
        </div>

        <div className="mt-4">
          <IpdPrintActions
            clinic={clinic}
            admission={{
              id: admission.id,
              admittedAt: admission.admittedAt,
              dischargedAt: admission.dischargedAt,
              dischargeSummary: admission.dischargeSummary,
              patientName: admission.patient.name,
              patientAge: admission.patient.age,
              patientGender: admission.patient.gender,
              patientPhone: admission.patient.phone,
              ward: admission.bed.ward,
              room: admission.bed.room,
              bedNumber: admission.bed.bedNumber,
              attendingDoctorName: admission.attendingDoctor?.name || null,
              prescriptions: admission.prescriptions.map((prescription) => ({
                name: prescription.name,
                qty: prescription.qty,
                unit: prescription.unit,
                timesPerDay: prescription.timesPerDay,
                price: prescription.price,
              })),
              treatmentBills: admission.bills.map((bill) => ({
                amount: bill.amount,
                createdAt: bill.createdAt,
                details: bill.details,
              })),
            }}
          />
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Prescription and Treatment Charges</h2>
        <p className="mt-1 text-sm text-slate-600">Prescription and treatment charges are managed separately for this IPD patient.</p>

        <form action={chartAction} className="mt-4 space-y-4">
          <input type="hidden" name="admissionId" value={admission.id} />
          {selectedMedicineIds.map((medicineId) => (
            <input key={`selected-medicine-${medicineId}`} type="hidden" name="medicineIds" value={medicineId} />
          ))}
          {selectedTreatmentIds.map((treatmentId) => (
            <input key={`selected-treatment-${treatmentId}`} type="hidden" name="treatmentIds" value={treatmentId} />
          ))}

          <div className="grid gap-4 md:grid-cols-2">
            {/* ── Prescription (medicines) ── */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="mb-2 flex items-start justify-between gap-2">
                <p className="text-sm font-medium text-slate-900">Prescription</p>
                <Dialog open={quickAddMedicineOpen} onOpenChange={setQuickAddMedicineOpen}>
                  <DialogTrigger asChild>
                    <Button type="button" variant="outline" size="sm">Quick Add Medicine</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Add Medicine</DialogTitle>
                      <DialogDescription>Create a medicine directly from the IPD form.</DialogDescription>
                    </DialogHeader>

                    <form action={quickMedicineAction} className="space-y-4">
                      <div className="space-y-1">
                        <Label htmlFor={`quick-medicine-name-${admission.id}`}>Name</Label>
                        <Input id={`quick-medicine-name-${admission.id}`} name="name" placeholder="Medicine name" />
                        <p className="mt-1 text-xs text-red-600">{quickMedicineState.errors?.name?.[0]}</p>
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor={`quick-medicine-unit-${admission.id}`}>Unit</Label>
                        <Input id={`quick-medicine-unit-${admission.id}`} name="unit" placeholder="tablet / ml / sachet" />
                        <p className="mt-1 text-xs text-red-600">{quickMedicineState.errors?.unit?.[0]}</p>
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor={`quick-medicine-times-${admission.id}`}>Times Per Day</Label>
                        <Input id={`quick-medicine-times-${admission.id}`} name="timesPerDay" placeholder="1-0-1" />
                        <p className="mt-1 text-xs text-red-600">{quickMedicineState.errors?.timesPerDay?.[0]}</p>
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor={`quick-medicine-description-${admission.id}`}>Description</Label>
                        <Textarea id={`quick-medicine-description-${admission.id}`} name="description" rows={2} placeholder="Optional" />
                        <p className="mt-1 text-xs text-red-600">{quickMedicineState.errors?.description?.[0]}</p>
                      </div>

                      {quickMedicineState.message ? (
                        <p className={quickMedicineState.success ? "text-sm text-green-700" : "text-sm text-red-600"}>{quickMedicineState.message}</p>
                      ) : null}

                      <DialogFooter>
                        <Button type="submit" disabled={quickMedicinePending}>
                          {quickMedicinePending ? "Adding..." : "Add Medicine"}
                        </Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>
              {medicines.length === 0 ? (
                <p className="text-xs text-slate-500">No medicines available.</p>
              ) : (
                <div className="space-y-3">
                  <Popover open={medicineComboboxOpen} onOpenChange={setMedicineComboboxOpen}>
                    <PopoverTrigger asChild>
                      <Button type="button" variant="outline" role="combobox" aria-expanded={medicineComboboxOpen} className="w-full justify-between bg-white">
                        {selectedMedicines.length > 0 ? `${selectedMedicines.length} medicine(s) selected` : "Search and select medicines"}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-[420px] p-0">
                      <Command>
                        <CommandInput placeholder="Search medicines..." />
                        <CommandList>
                          <CommandEmpty>No medicine found.</CommandEmpty>
                          <CommandGroup>
                            {medicines.map((medicine) => (
                              <CommandItem key={medicine.id} value={`${medicine.name} ${medicine.timesPerDay} ${medicine.unit}`} onSelect={() => toggleMedicine(medicine.id)}>
                                <Check className={cn("mr-2 h-4 w-4", selectedMedicineIds.includes(medicine.id) ? "opacity-100" : "opacity-0")} />
                                <span>{medicine.name}</span>
                                <span className="ml-auto text-xs text-slate-500">{medicine.timesPerDay} | {medicine.unit} | {formatCurrency(medicine.price)}</span>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>

                  <div className="flex flex-wrap gap-2">
                    {selectedMedicines.length === 0 ? (
                      <p className="text-xs text-slate-500">No medicines selected.</p>
                    ) : (
                      selectedMedicines.map((medicine) => (
                        <span key={`selected-rx-${medicine.id}`} className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs text-slate-700">
                          <span>{medicine.name} ({medicine.timesPerDay}, {medicine.unit}) {formatCurrency(medicine.price)}</span>
                          <span className="inline-flex items-center gap-1">
                            <span>Qty</span>
                            <Input
                              type="number"
                              min={1}
                              step={1}
                              value={medicineQtyById[medicine.id] ?? 1}
                              name={`medicineQty-${medicine.id}`}
                              onChange={(event) => setMedicineQuantity(medicine.id, Number(event.target.value))}
                              className="h-7 w-16"
                            />
                          </span>
                          <button type="button" onClick={() => toggleMedicine(medicine.id)} className="text-slate-500 hover:text-slate-700" aria-label={`Remove ${medicine.name}`}>
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))
                    )}
                  </div>

                  {selectedMedicines.length > 0 && (
                    <div className="rounded-md border border-slate-200 bg-white p-2">
                      <p className="text-xs text-slate-600">Selected Medicine Charges</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">{formatCurrency(selectedMedicineTotal)}</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ── Treatment Charges ── */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="mb-2 flex items-start justify-between gap-2">
                <p className="text-sm font-medium text-slate-900">Treatment Charges</p>
                <Dialog open={quickAddTreatmentOpen} onOpenChange={setQuickAddTreatmentOpen}>
                  <DialogTrigger asChild>
                    <Button type="button" variant="outline" size="sm">Quick Add Treatment</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Add Treatment</DialogTitle>
                      <DialogDescription>Create a treatment directly from the IPD form.</DialogDescription>
                    </DialogHeader>

                    <form action={quickTreatmentAction} className="space-y-4">
                      <div className="space-y-1">
                        <Label htmlFor={`quick-treatment-name-${admission.id}`}>Name</Label>
                        <Input id={`quick-treatment-name-${admission.id}`} name="name" placeholder="Treatment name" />
                        <p className="mt-1 text-xs text-red-600">{quickTreatmentState.errors?.name?.[0]}</p>
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor={`quick-treatment-price-${admission.id}`}>Price</Label>
                        <Input id={`quick-treatment-price-${admission.id}`} name="price" type="number" min="0" step="0.01" placeholder="0" />
                        <p className="mt-1 text-xs text-red-600">{quickTreatmentState.errors?.price?.[0]}</p>
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor={`quick-treatment-description-${admission.id}`}>Description</Label>
                        <Textarea id={`quick-treatment-description-${admission.id}`} name="description" rows={2} placeholder="Optional" />
                        <p className="mt-1 text-xs text-red-600">{quickTreatmentState.errors?.description?.[0]}</p>
                      </div>

                      {quickTreatmentState.message ? (
                        <p className={quickTreatmentState.success ? "text-sm text-green-700" : "text-sm text-red-600"}>{quickTreatmentState.message}</p>
                      ) : null}

                      <DialogFooter>
                        <Button type="submit" disabled={quickTreatmentPending}>
                          {quickTreatmentPending ? "Adding..." : "Add Treatment"}
                        </Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>
              {treatments.length === 0 ? (
                <p className="text-xs text-slate-500">No treatments available.</p>
              ) : (
                <div className="space-y-3">
                  <Popover open={treatmentComboboxOpen} onOpenChange={setTreatmentComboboxOpen}>
                    <PopoverTrigger asChild>
                      <Button type="button" variant="outline" role="combobox" aria-expanded={treatmentComboboxOpen} className="w-full justify-between bg-white">
                        {selectedTreatments.length > 0 ? `${selectedTreatments.length} treatment(s) selected` : "Search and select treatments"}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-[420px] p-0">
                      <Command>
                        <CommandInput placeholder="Search treatments..." />
                        <CommandList>
                          <CommandEmpty>No treatment found.</CommandEmpty>
                          <CommandGroup>
                            {treatments.map((treatment) => (
                              <CommandItem key={treatment.id} value={treatment.name} onSelect={() => toggleTreatment(treatment.id)}>
                                <Check className={cn("mr-2 h-4 w-4", selectedTreatmentIds.includes(treatment.id) ? "opacity-100" : "opacity-0")} />
                                <span>{treatment.name}</span>
                                <span className="ml-auto text-xs text-slate-500">{formatCurrency(treatment.price)}</span>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>

                  <div className="flex flex-wrap gap-2">
                    {selectedTreatments.length === 0 ? (
                      <p className="text-xs text-slate-500">No treatments selected.</p>
                    ) : (
                      selectedTreatments.map((treatment) => (
                        <span key={`selected-trt-${treatment.id}`} className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs text-slate-700">
                          {treatment.name} ({formatCurrency(treatment.price)})
                          <button type="button" onClick={() => toggleTreatment(treatment.id)} className="text-slate-500 hover:text-slate-700" aria-label={`Remove ${treatment.name}`}>
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))
                    )}
                  </div>

                  <div className="rounded-md border border-slate-200 bg-white p-2">
                    <p className="text-xs text-slate-600">Selected Treatment Charges</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{formatCurrency(selectedTreatmentTotal)}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <Button type="submit" disabled={chartPending} className="bg-indigo-600 text-white hover:bg-indigo-700">
            {chartPending ? "Saving..." : "Save Prescription and Treatment Charges"}
          </Button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Saved Record</h2>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-sm font-medium text-slate-900">Prescription</p>
            {admission.prescriptions.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No prescription saved yet.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-xs text-slate-700">
                {admission.prescriptions.map((prescription) => (
                  <li key={`saved-rx-${prescription.id}`} className="flex items-center justify-between gap-2">
                    <span>{prescription.name} x {prescription.qty}</span>
                    <span className="text-slate-500">{prescription.timesPerDay} | {formatCurrency(prescription.price * prescription.qty)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-sm font-medium text-slate-900">Treatment Bills</p>
            {admission.bills.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No treatment charges saved yet.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-xs text-slate-700">
                {admission.bills.map((bill) => (
                  <li key={`saved-bill-${bill.id}`} className="flex items-center justify-between gap-2">
                    <span>{formatDateTime(bill.createdAt)}</span>
                    <span>{formatCurrency(bill.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-2 border-t border-slate-200 pt-2 text-xs text-slate-800">
              <span className="font-semibold">Total Saved Treatment Amount: </span>
              <span>{formatCurrency(totalSavedTreatmentAmount)}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-emerald-900">Discharge</h2>
        <p className="mt-1 text-sm text-emerald-800">
          At discharge, total treatment charges are calculated automatically from saved treatment bills.
        </p>

        <form action={dischargeAction} className="mt-4 space-y-3">
          <input type="hidden" name="admissionId" value={admission.id} />
          <div>
            <Label htmlFor={`discharge-summary-${admission.id}`}>Discharge Summary</Label>
            <Textarea
              id={`discharge-summary-${admission.id}`}
              name="dischargeSummary"
              rows={4}
              placeholder="Final summary, advice, and discharge notes"
              className="bg-white"
            />
          </div>
          <Button type="submit" disabled={dischargePending} className="bg-emerald-600 text-white hover:bg-emerald-700">
            {dischargePending ? "Processing..." : "Discharge and Calculate Total Charges"}
          </Button>
        </form>
      </section>
    </div>
  );
}