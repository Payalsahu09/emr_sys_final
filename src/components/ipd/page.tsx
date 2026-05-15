"use client";

import { useActionState, useEffect, useMemo, useRef, useState, useTransition, useOptimistic } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { Check, ChevronsUpDown, Search, UserPlus, Stethoscope, UserRoundPlus } from "lucide-react";
import { admitPatient, searchPatientsByPhoneForIpd, registerPatientForIpd } from "@/actions/ipd/main";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable } from "@/components/templates/table/data-table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type ActionState = {
  success: boolean;
  message: string;
  errors?: {
    [field: string]: string[] | undefined;
  };
};

type DoctorOption = {
  id: number;
  name: string;
};

type BedRow = {
  id: number;
  ward: string;
  room: string | null;
  bedNumber: string;
};

type AdmissionRow = {
  id: number;
  patient: {
    id: number;
    name: string;
    age: number;
    gender: string;
    phone: string | null;
  };
  bed: BedRow;
  attendingDoctor: {
    id: number;
    name: string;
  } | null;
  admittedAt: string;
  status: string;
};

type SearchedPatient = {
  id: number;
  name: string;
  age: number;
  gender: string;
  phone: string;
  address: string | null;
};

function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }

  return <p className="mt-1 text-xs text-red-600">{message}</p>;
}

function statusBadgeClass(status: string) {
  if (status === "ADMITTED") {
    return "bg-blue-100 text-blue-800";
  }

  if (status === "DISCHARGED") {
    return "bg-neutral-100 text-neutral-700";
  }

  return "bg-rose-100 text-rose-800";
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function IpdPageContent({
  beds,
  availableBeds,
  activeAdmissions,
  recentAdmissions,
  doctors,
}: {
  beds: BedRow[];
  availableBeds: BedRow[];
  activeAdmissions: AdmissionRow[];
  recentAdmissions: AdmissionRow[];
  doctors: DoctorOption[];
}) {
  const admitFormRef = useRef<HTMLFormElement>(null);
  const lastToastRef = useRef("");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchedPatient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<SearchedPatient | null>(null);
  const [searchMessage, setSearchMessage] = useState<string>("");
  const [searching, startSearchTransition] = useTransition();
  const [isRegisterDialogOpen, setIsRegisterDialogOpen] = useState(false);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [activePageSize, setActivePageSize] = useState(10);
  const [recentPageIndex, setRecentPageIndex] = useState(0);
  const [recentPageSize, setRecentPageSize] = useState(10);
  const [registerFormData, setRegisterFormData] = useState({
    name: "",
    age: "",
    gender: "MALE",
    phone: "",
    address: "",
  });
  const [registerErrors, setRegisterErrors] = useState<Record<string, string>>({});
  const [registering, startRegisterTransition] = useTransition();

  const activeAdmissionColumns = useMemo<ColumnDef<AdmissionRow>[]>(
    () => [
      {
        id: "patient",
        header: "Patient",
        accessorFn: (row) => row.patient?.name || "Unknown",
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-slate-900">{row.original.patient?.name || "Unknown"}</p>
            <p className="text-xs text-slate-600">
              {row.original.patient?.age ?? "-"} / {row.original.patient?.gender || "-"}
              {row.original.patient?.phone ? ` | ${row.original.patient.phone}` : ""}
            </p>
          </div>
        ),
      },
      {
        id: "bed",
        header: "Bed",
        accessorFn: (row) => `Ward ${row.bed?.ward || "-"} - Bed ${row.bed?.bedNumber || "-"}${row.bed?.room ? ` (Room ${row.bed.room})` : ""}`,
        cell: ({ row }) => (
          <span className="text-slate-700">
            Ward {row.original.bed?.ward || "-"} - Bed {row.original.bed?.bedNumber || "-"}
            {row.original.bed?.room ? ` (Room ${row.original.bed.room})` : ""}
          </span>
        ),
      },
      {
        id: "doctor",
        header: "Doctor",
        accessorFn: (row) => row.attendingDoctor?.name ?? "-",
        cell: ({ row }) => row.original.attendingDoctor?.name ?? "-",
      },
      {
        accessorKey: "admittedAt",
        header: "Admitted At",
        cell: ({ row }) => <span className="text-slate-700">{formatDateTime(row.original.admittedAt)}</span>,
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <Badge className={statusBadgeClass(row.original.status)}>{row.original.status}</Badge>,
      },
      {
        id: "manage",
        header: "Manage",
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/ipd/${row.original.id}`}
              className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Open Form
            </Link>
            {/* <Link
              href={`/ipd/${row.original.id}?quickAdd=medicine`}
              className="inline-flex h-8 items-center rounded-md border border-blue-300 bg-blue-50 px-3 text-xs font-medium text-blue-700 hover:bg-blue-100"
            >
              Add Medicine
            </Link>
            <Link
              href={`/ipd/${row.original.id}?quickAdd=treatment`}
              className="inline-flex h-8 items-center rounded-md border border-emerald-300 bg-emerald-50 px-3 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
            >
              Add Treatment
            </Link> */}
          </div>
        ),
      },
    ],
    [],
  );

  const recentAdmissionColumns = useMemo<ColumnDef<AdmissionRow>[]>(
    () => [
      {
        id: "patient",
        header: "Patient",
        accessorFn: (row) => row.patient?.name || "Unknown",
        cell: ({ row }) => <span className="font-medium text-slate-900">{row.original.patient?.name || "Unknown"}</span>,
      },
      {
        id: "bed",
        header: "Bed",
        accessorFn: (row) => `Ward ${row.bed?.ward || "-"}, Bed ${row.bed?.bedNumber || "-"}`,
        cell: ({ row }) => (
          <span className="text-slate-700">
            Ward {row.original.bed?.ward || "-"}, Bed {row.original.bed?.bedNumber || "-"}
          </span>
        ),
      },
      {
        accessorKey: "admittedAt",
        header: "Admitted At",
        cell: ({ row }) => <span className="text-slate-700">{formatDateTime(row.original.admittedAt)}</span>,
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <Badge className={statusBadgeClass(row.original.status)}>{row.original.status}</Badge>,
      },
    ],
    [],
  );

  const activeLastPageIndex = useMemo(
    () => Math.max(0, Math.ceil(activeAdmissions.length / activePageSize) - 1),
    [activeAdmissions.length, activePageSize],
  );
  const activeCurrentPageIndex = Math.min(activePageIndex, activeLastPageIndex);

  const recentLastPageIndex = useMemo(
    () => Math.max(0, Math.ceil(recentAdmissions.length / recentPageSize) - 1),
    [recentAdmissions.length, recentPageSize],
  );
  const recentCurrentPageIndex = Math.min(recentPageIndex, recentLastPageIndex);

  const paginatedActiveAdmissions = useMemo(() => {
    const start = activeCurrentPageIndex * activePageSize;
    return activeAdmissions.slice(start, start + activePageSize);
  }, [activeAdmissions, activeCurrentPageIndex, activePageSize]);

  const paginatedRecentAdmissions = useMemo(() => {
    const start = recentCurrentPageIndex * recentPageSize;
    return recentAdmissions.slice(start, start + recentPageSize);
  }, [recentAdmissions, recentCurrentPageIndex, recentPageSize]);

  const [admitState, admitAction, admitPending] = useActionState<ActionState, FormData>(admitPatient, {
    success: false,
    message: "",
  });

  const [optimisticAvailableBeds, removeOptimisticBed] = useOptimistic(
    availableBeds,
    (state, bedIdToRemove: string) => state.filter((bed) => String(bed.id) !== bedIdToRemove)
  );

  const handleAdmitAction = (formData: FormData) => {
    const bedStr = formData.get("bedId");
    if (bedStr) {
      removeOptimisticBed(String(bedStr));
    }
    admitAction(formData);
  };

  useEffect(() => {
    if (!admitState.message) {
      return;
    }

    const toastKey = `${admitState.success ? "success" : "error"}:${admitState.message}`;

    if (lastToastRef.current === toastKey) {
      return;
    }

    lastToastRef.current = toastKey;

    if (admitState.success) {
      toast.success(admitState.message);
    } else {
      toast.error(admitState.message);
    }
  }, [admitState]);

  useEffect(() => {
    if (admitState.success) {
      admitFormRef.current?.reset();

      const resetTimer = window.setTimeout(() => {
        setSelectedPatient(null);
        setSearchQuery("");
        setDebouncedSearchQuery("");
        setSearchResults([]);
        setSearchMessage("");
      }, 0);

      return () => {
        window.clearTimeout(resetTimer);
      };
    }
  }, [admitState.success]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
    }, 400);

    return () => {
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  useEffect(() => {
    if (debouncedSearchQuery.length < 3) {
      return;
    }

    let cancelled = false;

    startSearchTransition(async () => {
      try {
        const results = await searchPatientsByPhoneForIpd(debouncedSearchQuery);

        if (cancelled) {
          return;
        }

        setSearchResults(results);
        setSearchMessage(results.length === 0 ? "No existing patient found for this mobile number." : "");
      } catch {
        if (cancelled) {
          return;
        }

        setSearchResults([]);
        setSearchMessage("Unable to search patient now. Please retry.");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [debouncedSearchQuery, selectedPatient]);

  const canUseExistingPatient = Boolean(selectedPatient);
  const visibleSearchResults = debouncedSearchQuery.length >= 3 ? searchResults : [];
  const visibleSearchMessage = debouncedSearchQuery.length > 0 && debouncedSearchQuery.length < 3
    ? "Type at least 3 digits to search."
    : searchMessage;

  const handleRegisterPatient = () => {
    const newErrors: Record<string, string> = {};

    if (!registerFormData.name.trim()) {
      newErrors.name = "Patient name is required.";
    } else if (registerFormData.name.trim().length < 2) {
      newErrors.name = "Patient name must be at least 2 characters.";
    }

    if (!registerFormData.age) {
      newErrors.age = "Age is required.";
    } else {
      const age = Number(registerFormData.age);
      if (!Number.isInteger(age) || age < 0 || age > 120) {
        newErrors.age = "Age must be between 0 and 120.";
      }
    }

    if (registerFormData.phone && registerFormData.phone.length < 10) {
      newErrors.phone = "Phone number must be at least 10 characters.";
    }

    setRegisterErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      return;
    }

    startRegisterTransition(async () => {
      try {
        const result = await registerPatientForIpd({
          name: registerFormData.name.trim(),
          age: Number(registerFormData.age),
          gender: registerFormData.gender,
          phone: registerFormData.phone.trim() || undefined,
          address: registerFormData.address.trim() || undefined,
        });

        if (result.success && result.patientId) {
          toast.success(result.message);
          setSelectedPatient({
            id: result.patientId,
            name: registerFormData.name,
            age: Number(registerFormData.age),
            gender: registerFormData.gender,
            phone: registerFormData.phone || "",
            address: registerFormData.address || null,
          });
          setIsRegisterDialogOpen(false);
          setRegisterFormData({ name: "", age: "", gender: "MALE", phone: "", address: "" });
          setRegisterErrors({});
        } else {
          toast.error(result.message);
          if (result.errors) {
            const errors: Record<string, string> = {};
            for (const [field, messages] of Object.entries(result.errors)) {
              if (messages && messages.length > 0) {
                errors[field] = messages[0];
              }
            }
            setRegisterErrors(errors);
          }
        }
      } catch {
        toast.error("Failed to register patient. Please try again.");
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-slate-600">Active Admissions</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-slate-900">{activeAdmissions.length}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-slate-600">Available Beds</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-slate-900">{availableBeds.length}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-slate-600">Total Beds</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-slate-900">{beds.length}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-200 bg-white/80">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <UserRoundPlus className="h-5 w-5 text-blue-600" />
            New Admission
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form 
            ref={admitFormRef} 
            action={handleAdmitAction} 
            className="space-y-5"
            onSubmit={(e) => {
              const form = e.currentTarget;
              const patientId = form.elements.namedItem("patientId") as HTMLInputElement;
              const bedId = form.elements.namedItem("bedId") as HTMLSelectElement;
              
              if (!patientId?.value) {
                e.preventDefault();
                toast.error("Please select a patient first.");
                return;
              }
              if (!bedId?.value) {
                e.preventDefault();
                toast.error("Please select a bed.");
                return;
              }
            }}
          >
            <section className="space-y-3 rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-cyan-50 p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-white p-2 text-blue-700 shadow-sm">
                  <Search className="h-4 w-4" />
                </div>
                <div>
                  <Label className="text-sm font-semibold text-blue-950">Find Existing Patient by Mobile Number</Label>
                  <p className="mt-1 text-xs text-blue-800/80">Type mobile digits to search, or register a new patient if not found.</p>
                </div>
              </div>

              <div className="space-y-2">
                <Input
                  placeholder="Type at least 3 digits to search..."
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                />
                <p className="text-sm text-slate-500" aria-live="polite">
                  {searchQuery.length < 3 ? "Type at least 3 digits to search." : searching ? "Searching..." : visibleSearchMessage}
                </p>
                {visibleSearchResults.length > 0 ? (
                  <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
                    {visibleSearchResults.map((patient) => (
                      <Button
                        key={patient.id}
                        type="button"
                        variant="outline"
                        className="w-full justify-between text-left"
                        onClick={() => {
                          setSelectedPatient(patient);
                          setSearchQuery("");
                          setDebouncedSearchQuery("");
                        }}
                      >
                        <div>
                          <p className="font-medium">{patient.name}</p>
                          <p className="text-xs text-slate-600">
                            {patient.age} / {patient.gender} | {patient.phone}
                            {patient.address ? ` | ${patient.address}` : ""}
                          </p>
                        </div>
                      </Button>
                    ))}
                  </div>
                ) : null}
              </div>

              {debouncedSearchQuery.length >= 3 && searchResults.length === 0 && !searching && (
                <Dialog open={isRegisterDialogOpen} onOpenChange={setIsRegisterDialogOpen}>
                  <DialogTrigger asChild>
                    <Button type="button" variant="outline" className="w-full gap-2 text-amber-700 border-amber-200 hover:bg-amber-50">
                      <UserPlus className="h-4 w-4" />
                      Register New Patient
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Register New Patient</DialogTitle>
                      <DialogDescription>
                        Patient with this mobile number not found. Please register them first.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="reg-name">Patient Name *</Label>
                        <Input
                          id="reg-name"
                          value={registerFormData.name}
                          onChange={(e) => {
                            setRegisterFormData({ ...registerFormData, name: e.target.value });
                            if (registerErrors.name) {
                              setRegisterErrors({ ...registerErrors, name: "" });
                            }
                          }}
                          placeholder="Enter patient name"
                        />
                        {registerErrors.name && <FieldError message={registerErrors.name} />}
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label htmlFor="reg-age">Age *</Label>
                          <Input
                            id="reg-age"
                            type="number"
                            value={registerFormData.age}
                            onChange={(e) => {
                              setRegisterFormData({ ...registerFormData, age: e.target.value });
                              if (registerErrors.age) {
                                setRegisterErrors({ ...registerErrors, age: "" });
                              }
                            }}
                            placeholder="Age"
                            min="0"
                            max="120"
                          />
                          {registerErrors.age && <FieldError message={registerErrors.age} />}
                        </div>

                        <div>
                          <Label htmlFor="reg-gender">Gender *</Label>
                          <select
                            id="reg-gender"
                            value={registerFormData.gender}
                            onChange={(e) => setRegisterFormData({ ...registerFormData, gender: e.target.value })}
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                          >
                            <option value="MALE">Male</option>
                            <option value="FEMALE">Female</option>
                            <option value="OTHER">Other</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <Label htmlFor="reg-phone">Mobile Number</Label>
                        <Input
                          id="reg-phone"
                          value={registerFormData.phone}
                          onChange={(e) => {
                            setRegisterFormData({ ...registerFormData, phone: e.target.value });
                            if (registerErrors.phone) {
                              setRegisterErrors({ ...registerErrors, phone: "" });
                            }
                          }}
                          placeholder="Mobile number"
                        />
                        {registerErrors.phone && <FieldError message={registerErrors.phone} />}
                      </div>

                      <div>
                        <Label htmlFor="reg-address">Address</Label>
                        <Textarea
                          id="reg-address"
                          value={registerFormData.address}
                          onChange={(e) => setRegisterFormData({ ...registerFormData, address: e.target.value })}
                          placeholder="Address"
                          rows={2}
                        />
                      </div>
                    </div>

                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setIsRegisterDialogOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="button" onClick={handleRegisterPatient} disabled={registering}>
                        {registering ? "Registering..." : "Register Patient"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              )}
            </section>

            {selectedPatient ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.24em] text-emerald-700">Selected patient</p>
                    <p className="mt-2 text-lg font-semibold text-slate-900">{selectedPatient.name}</p>
                    <p className="text-sm text-slate-600">
                      {selectedPatient.age} / {selectedPatient.gender} • {selectedPatient.phone}
                      {selectedPatient.address ? ` • ${selectedPatient.address}` : ""}
                    </p>
                  </div>
                  <Button type="button" variant="outline" onClick={() => setSelectedPatient(null)}>
                    Change patient
                  </Button>
                </div>
              </div>
            ) : null}

            {admitState.errors?.patientId?.[0] ? <FieldError message={admitState.errors.patientId[0]} /> : null}

            <input type="hidden" name="patientId" value={selectedPatient ? String(selectedPatient.id) : ""} />

            {/* Group available beds by ward for clearer display */}
            {(() => {
              const bedsByWard = optimisticAvailableBeds.reduce<Record<string, typeof optimisticAvailableBeds>>((acc, bed) => {
                const ward = bed.ward || "Unknown";
                if (!acc[ward]) acc[ward] = [];
                acc[ward].push(bed);
                return acc;
              }, {});
              const wardOptions = Object.entries(bedsByWard).sort(([a], [b]) => a.localeCompare(b));
              
              return (
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="bedId">Bed *</Label>
                    <select
                      id="bedId"
                      name="bedId"
                      required
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <option value="">Select available bed ({optimisticAvailableBeds.length} total)</option>
                      {wardOptions.map(([ward, wardBeds]) => (
                        <optgroup key={ward} label={`${ward} (${wardBeds.length} available)`}>
                          {wardBeds.map((bed) => (
                            <option key={bed.id} value={String(bed.id)}>
                              Bed {bed.bedNumber}{bed.room ? ` - Room ${bed.room}` : ""}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    <FieldError message={admitState.errors?.bedId?.[0]} />
                  </div>

                  <div>
                    <Label htmlFor="attendingDoctorId">Attending Doctor</Label>
                    <select
                      id="attendingDoctorId"
                      name="attendingDoctorId"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <option value="">Select doctor (optional)</option>
                      {doctors.map((doctor) => (
                        <option key={doctor.id} value={String(doctor.id)}>{doctor.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <Label htmlFor="diagnosis">Diagnosis</Label>
                    <Input id="diagnosis" name="diagnosis" placeholder="Initial diagnosis" />
                  </div>

                  <div>
                    <Label htmlFor="admissionReason">Reason</Label>
                    <Input id="admissionReason" name="reason" placeholder="Reason for IPD admission" />
                  </div>
                </div>
              );
            })()}

            <div>
              <Label htmlFor="notes">Notes</Label>
              <Textarea id="notes" name="notes" rows={3} placeholder="Clinical notes" />
            </div>

            {!canUseExistingPatient && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                💡 Please search and select a patient before admitting. Use the search field above.
              </div>
            )}
            <Button 
              type="submit" 
              disabled={admitPending || !canUseExistingPatient} 
              className="w-full bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              title={!canUseExistingPatient ? "Select a patient first to enable this button" : ""}
            >
              {admitPending ? "Admitting..." : "Admit Patient"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-slate-200 bg-white/85">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <Stethoscope className="h-5 w-5 text-emerald-600" />
            Active Admissions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={activeAdmissionColumns}
            data={paginatedActiveAdmissions}
            totalCount={activeAdmissions.length}
            pageIndex={activeCurrentPageIndex}
            pageSize={activePageSize}
            onPageChange={(next) => setActivePageIndex(Math.min(next, activeLastPageIndex))}
            onPageSizeChange={(size) => {
              setActivePageSize(size);
              setActivePageIndex(0);
            }}
          />
        </CardContent>
      </Card>

      <Card className="border-slate-200 bg-white/85">
        <CardHeader>
          <CardTitle className="text-xl">Recent Admissions</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={recentAdmissionColumns}
            data={paginatedRecentAdmissions}
            totalCount={recentAdmissions.length}
            pageIndex={recentCurrentPageIndex}
            pageSize={recentPageSize}
            onPageChange={(next) => setRecentPageIndex(Math.min(next, recentLastPageIndex))}
            onPageSizeChange={(size) => {
              setRecentPageSize(size);
              setRecentPageIndex(0);
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
