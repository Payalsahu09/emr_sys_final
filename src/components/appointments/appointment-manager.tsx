"use client";

import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, Check, ChevronsUpDown, CirclePlus, Clock3, FileText, RefreshCcw, Search, Trash2 } from "lucide-react";
import { bookAppointment, cancelAppointment, queueAppointmentToOpd, rescheduleAppointment, searchPatientsForAppointment } from "@/actions/appointments/main";
import { Button } from "@/components/ui/button";
import { Calendar, CalendarDayButton } from "@/components/ui/calendar";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type AppointmentStatus = "SCHEDULED" | "CHECKED_IN" | "COMPLETED" | "CANCELLED" | "NO_SHOW";

export type AppointmentRow = {
  id: number;
  appointmentDate: string;
  durationMinutes: number;
  reason: string | null;
  status: AppointmentStatus | string;
  checkedInAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  queueEntry: {
    id: number;
    tokenNumber: number;
    status: string;
  } | null;
  patient: {
    id: number;
    name: string;
    age: number;
    gender: string;
    phone: string | null;
    address: string | null;
  };
  doctor: {
    id: number;
    name: string;
  };
};

type DoctorOption = {
  id: number;
  name: string;
  email: string;
};

type ExistingPatientSearchResult = {
  id: number;
  name: string;
  age: number;
  gender: string;
  phone: string;
  address: string | null;
};

type BookingState = {
  success: boolean;
  message: string;
  errors?: {
    [field: string]: string[] | undefined;
  };
};

const initialBookingState: BookingState = {
  success: false,
  message: "",
};

function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }

  return <p className="mt-1 text-xs text-red-600">{message}</p>;
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function badgeStyles(status: string) {
  switch (status) {
    case "SCHEDULED":
      return "bg-sky-100 text-sky-800";
    case "CHECKED_IN":
      return "bg-amber-100 text-amber-800";
    case "COMPLETED":
      return "bg-emerald-100 text-emerald-800";
    case "CANCELLED":
      return "bg-rose-100 text-rose-800";
    case "NO_SHOW":
      return "bg-neutral-100 text-neutral-700";
    default:
      return "bg-neutral-100 text-neutral-700";
  }
}

function startOfToday() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

function startOfWeek(value: Date) {
  const date = new Date(value);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

function endOfWeek(value: Date) {
  const start = startOfWeek(value);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  return end;
}

function startOfMonth(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), 1, 0, 0, 0, 0);
}

function endOfMonth(value: Date) {
  return new Date(value.getFullYear(), value.getMonth() + 1, 0, 23, 59, 59, 999);
}

function toDateInputValue(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function isSameCalendarDay(left: Date, right: Date) {
  return (
    left.getFullYear() === right.getFullYear()
    && left.getMonth() === right.getMonth()
    && left.getDate() === right.getDate()
  );
}

export function AppointmentManager({ appointments, doctors }: { appointments: AppointmentRow[]; doctors: DoctorOption[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const formRef = useRef<HTMLFormElement>(null);
  const lastToastRef = useRef("");
  const [bookingState, bookingAction, bookingPending] = useActionState(bookAppointment, initialBookingState);
  const [reschedulingAppointmentId, setReschedulingAppointmentId] = useState<number | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ExistingPatientSearchResult[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<ExistingPatientSearchResult | null>(null);
  const [searchMessage, setSearchMessage] = useState("");
  const [searching, startSearchTransition] = useTransition();
  const [isBookingDialogOpen, setIsBookingDialogOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(startOfToday());
  const [calendarFilter, setCalendarFilter] = useState<"today" | "week" | "month">("today");
  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [patientAge, setPatientAge] = useState("");
  const [patientGender, setPatientGender] = useState("MALE");
  const [patientAddress, setPatientAddress] = useState("");
  const [reason, setReason] = useState("");
  const [isQueuePrefillMode, setIsQueuePrefillMode] = useState(false);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(doctors[0] ? String(doctors[0].id) : "");
  const [appointmentDate, setAppointmentDate] = useState<string>(toDateInputValue(startOfToday()));
  const [appointmentTime, setAppointmentTime] = useState<string>("10:00");
  const today = startOfToday();
  const effectiveDoctorId = selectedDoctorId || (doctors[0] ? String(doctors[0].id) : "");

  useEffect(() => {
    if (!bookingState.message) {
      return;
    }

    const toastKey = `${bookingState.success ? "success" : "error"}:${bookingState.message}`;

    if (lastToastRef.current === toastKey) {
      return;
    }

    lastToastRef.current = toastKey;

    if (bookingState.success) {
      toast.success(bookingState.message);
      const resetTimer = window.setTimeout(() => {
        formRef.current?.reset();
        setIsBookingDialogOpen(false);
        setSelectedPatient(null);
        setSearchQuery("");
        setDebouncedSearchQuery("");
        setSearchResults([]);
        setSearchMessage("");
        setPatientName("");
        setPatientPhone("");
        setPatientAge("");
        setPatientGender("MALE");
        setPatientAddress("");
        setReason("");
        setAppointmentDate(toDateInputValue(startOfToday()));
        setAppointmentTime("10:00");
        setIsQueuePrefillMode(false);
      }, 0);

      router.refresh();

      return () => {
        window.clearTimeout(resetTimer);
      };
    }

    toast.error(bookingState.message);
  }, [bookingState.message, bookingState.success, router]);

  const stats = useMemo(() => {
    const scheduled = appointments.filter((appointment) => appointment.status === "SCHEDULED").length;
    const checkedIn = appointments.filter((appointment) => appointment.status === "CHECKED_IN").length;
    const completed = appointments.filter((appointment) => appointment.status === "COMPLETED").length;
    const cancelled = appointments.filter((appointment) => appointment.status === "CANCELLED").length;

    return { scheduled, checkedIn, completed, cancelled };
  }, [appointments]);

  useEffect(() => {
    const prefillSource = searchParams.get("prefill");

    if (prefillSource !== "queue") {
      return;
    }

    const patientIdRaw = searchParams.get("patientId");
    const patientNameRaw = searchParams.get("patientName");
    const patientAgeRaw = searchParams.get("patientAge");
    const patientGenderRaw = searchParams.get("patientGender");
    const patientPhoneRaw = searchParams.get("patientPhone");
    const patientAddressRaw = searchParams.get("patientAddress");
    const reasonRaw = searchParams.get("reason");

    const patientId = Number(patientIdRaw);

    if (!Number.isInteger(patientId) || patientId <= 0 || !patientNameRaw || !patientAgeRaw || !patientGenderRaw) {
      return;
    }

    const prefillTimer = window.setTimeout(() => {
      setIsQueuePrefillMode(true);
      setIsBookingDialogOpen(true);
      setSelectedPatient({
        id: patientId,
        name: patientNameRaw,
        age: Number(patientAgeRaw),
        gender: patientGenderRaw,
        phone: patientPhoneRaw ?? "",
        address: patientAddressRaw,
      });
      setPatientName(patientNameRaw);
      setPatientAge(patientAgeRaw);
      setPatientGender(patientGenderRaw.toUpperCase());
      setPatientPhone(patientPhoneRaw ?? "");
      setPatientAddress(patientAddressRaw ?? "");
      setReason(reasonRaw ?? "");
    }, 0);

    // Clear query params after prefill so refresh doesn't reopen/reseed dialog repeatedly.
    router.replace("/appointments");

    return () => {
      window.clearTimeout(prefillTimer);
    };
  }, [router, searchParams]);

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
        const results = await searchPatientsForAppointment(debouncedSearchQuery);

        if (cancelled) {
          return;
        }

        setSearchResults(results);
        setSearchMessage(results.length === 0 ? "No patient found for this mobile number." : "");

        if (results.length === 0 && !selectedPatient) {
          setPatientPhone(debouncedSearchQuery);
        }
      } catch {
        if (cancelled) {
          return;
        }

        setSearchResults([]);
        setSearchMessage("Unable to search patient right now. Please retry.");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [debouncedSearchQuery, selectedPatient]);

  const visibleSearchResults = debouncedSearchQuery.length >= 3 ? searchResults : [];
  const visibleSearchMessage = debouncedSearchQuery.length > 0 && debouncedSearchQuery.length < 3
    ? "Type at least 3 digits to search."
    : searchMessage;

  const appointmentDates = useMemo(() => {
    const dayMap = new Map<string, Date>();

    for (const appointment of appointments) {
      const date = new Date(appointment.appointmentDate);
      const dateKey = toDateInputValue(date);

      if (!dayMap.has(dateKey)) {
        dayMap.set(dateKey, new Date(date.getFullYear(), date.getMonth(), date.getDate()));
      }
    }

    return Array.from(dayMap.values());
  }, [appointments]);

  const appointmentCountByDate = useMemo(() => {
    const countMap = new Map<string, number>();

    for (const appointment of appointments) {
      const dateKey = toDateInputValue(new Date(appointment.appointmentDate));
      countMap.set(dateKey, (countMap.get(dateKey) ?? 0) + 1);
    }

    return countMap;
  }, [appointments]);

  const selectedDateAppointments = useMemo(() => {
    return appointments
      .filter((appointment) => isSameCalendarDay(new Date(appointment.appointmentDate), selectedDate))
      .sort((left, right) => new Date(left.appointmentDate).getTime() - new Date(right.appointmentDate).getTime());
  }, [appointments, selectedDate]);

  const filteredAppointments = useMemo(() => {
    if (calendarFilter === "today") {
      return selectedDateAppointments;
    }

    const [rangeStart, rangeEnd] = calendarFilter === "week"
      ? [startOfWeek(selectedDate), endOfWeek(selectedDate)]
      : [startOfMonth(selectedDate), endOfMonth(selectedDate)];

    return appointments
      .filter((appointment) => {
        const appointmentDate = new Date(appointment.appointmentDate);
        return appointmentDate >= rangeStart && appointmentDate <= rangeEnd;
      })
      .sort((left, right) => new Date(left.appointmentDate).getTime() - new Date(right.appointmentDate).getTime());
  }, [appointments, calendarFilter, selectedDate, selectedDateAppointments]);

  const filterLabel = useMemo(() => {
    if (calendarFilter === "today") {
      return `Today • ${selectedDate.toLocaleDateString("en-IN", { dateStyle: "full" })}`;
    }

    if (calendarFilter === "week") {
      const start = startOfWeek(selectedDate);
      const end = endOfWeek(selectedDate);
      return `Week • ${start.toLocaleDateString("en-IN", { dateStyle: "medium" })} - ${end.toLocaleDateString("en-IN", { dateStyle: "medium" })}`;
    }

    return `Month • ${selectedDate.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}`;
  }, [calendarFilter, selectedDate]);

  const handleSelectExistingPatient = (patient: ExistingPatientSearchResult) => {
    setSelectedPatient(patient);
    setPatientName(patient.name);
    setPatientPhone(patient.phone);
    setPatientAge(String(patient.age));
    setPatientGender(patient.gender.toUpperCase());
    setPatientAddress(patient.address ?? "");
    setIsSearchOpen(false);
  };

  const clearSelectedPatient = () => {
    setSelectedPatient(null);
    setPatientName("");
    setPatientPhone(searchQuery.trim());
    setPatientAge("");
    setPatientGender("MALE");
    setPatientAddress("");
  };

  return (
    <div className="space-y-6">
      <section className="grid gap-4 md:grid-cols-4">
        <StatCard label="Scheduled" value={stats.scheduled} icon={<CalendarDays className="size-4" />} />
        <StatCard label="Checked In" value={stats.checkedIn} icon={<Clock3 className="size-4" />} />
        <StatCard label="Completed" value={stats.completed} icon={<CirclePlus className="size-4" />} />
        <StatCard label="Cancelled" value={stats.cancelled} icon={<Trash2 className="size-4" />} />
      </section>

      <section className="space-y-6 rounded-3xl border border-border bg-card p-5 shadow-[0_10px_40px_rgba(15,23,42,0.08)] backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-primary">Appointment Board</p>
            <h2 className="mt-1 text-2xl font-semibold text-foreground">Calendar Scheduler</h2>
            <p className="mt-2 text-sm text-muted-foreground">Filter appointments by today, week, or month and manage each slot from one place.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* <form action={syncTodayAppointmentsToQueue}>
              <Button type="submit" variant="outline" className="border-border bg-background ">
                Sync Queue
              </Button>
            </form> */}

            <Dialog open={isBookingDialogOpen} onOpenChange={setIsBookingDialogOpen}>
              <DialogTrigger asChild>
                <Button className="bg-primary text-white hover:bg-primary/90">
                  <CirclePlus className="size-4" />
                  Add Appointment
                </Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
                <DialogHeader>
                  <DialogTitle>Book Appointment</DialogTitle>
                  <DialogDescription>
                    Search patient by mobile first. If not found, enter details to register and book.
                  </DialogDescription>
                </DialogHeader>

                <form ref={formRef} action={bookingAction} className="space-y-4">
                  <input type="hidden" name="existingPatientId" value={selectedPatient?.id ?? ""} />

                  <section className="space-y-3 rounded-2xl border border-primary/20 bg-card p-4 shadow-sm">
                    <div className="flex items-start gap-3">
                      <div className="rounded-lg bg-white p-2 text-sky-700 shadow-sm">
                        <Search className="h-4 w-4" />
                      </div>
                      <div>
                        <Label className="text-sm font-semibold text-foreground">Find Patient by Mobile Number</Label>
                        <p className="mt-1 text-xs text-muted-foreground">Select an existing patient or continue with new registration fields below.</p>
                      </div>
                    </div>

                    <Popover open={isSearchOpen} onOpenChange={setIsSearchOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          role="combobox"
                          aria-expanded={isSearchOpen}
                          disabled={isQueuePrefillMode}
                          className="h-11 w-full justify-between border-sky-200 bg-white hover:bg-sky-50"
                        >
                          {selectedPatient ? `${selectedPatient.phone} - ${selectedPatient.name}` : "Search mobile number and select patient"}
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[360px] max-w-[calc(100vw-2rem)] p-0" align="start">
                        <Command>
                          <CommandInput
                            placeholder="Type mobile number..."
                            value={searchQuery}
                            onValueChange={(value) => {
                              setSearchQuery(value);
                            }}
                          />
                          <CommandList>
                            {searching ? <CommandEmpty>Searching...</CommandEmpty> : null}
                            {!searching ? (
                              <CommandEmpty>
                                {visibleSearchMessage || (debouncedSearchQuery.length < 3 ? "Type at least 3 digits to search." : "No patient found.")}
                              </CommandEmpty>
                            ) : null}
                            <CommandGroup>
                              {visibleSearchResults.map((patient) => (
                                <CommandItem
                                  key={patient.id}
                                  value={`${patient.phone} ${patient.name} ${patient.gender} ${patient.age}`}
                                  onSelect={() => handleSelectExistingPatient(patient)}
                                >
                                  <Check className={cn("mr-2 h-4 w-4", selectedPatient?.id === patient.id ? "opacity-100" : "opacity-0")} />
                                  <span className="flex flex-col">
                                    <span>{patient.name}</span>
                                    <span className="text-xs text-neutral-500">
                                      {patient.phone} | {patient.age}y | {patient.gender}
                                    </span>
                                  </span>
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>

                    {selectedPatient ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
                        <p>
                          Existing patient selected: <span className="font-semibold">{selectedPatient.name}</span>
                        </p>
                        <Button type="button" variant="outline" className="border-emerald-300 bg-white" onClick={clearSelectedPatient} disabled={isQueuePrefillMode}>
                          Register New Instead
                        </Button>
                      </div>
                    ) : null}
                  </section>

                  <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
              <Label htmlFor="patientName">Patient name</Label>
              <Input
                id="patientName"
                name="patientName"
                placeholder="Enter patient name"
                required
                value={patientName}
                disabled={isQueuePrefillMode}
                onChange={(event) => setPatientName(event.target.value)}
              />
              <FieldError message={bookingState.errors?.patientName?.[0]} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="patientPhone">Phone number</Label>
              <Input
                id="patientPhone"
                name="patientPhone"
                placeholder="Optional mobile number"
                value={patientPhone}
                disabled={isQueuePrefillMode}
                onChange={(event) => setPatientPhone(event.target.value)}
              />
              <FieldError message={bookingState.errors?.patientPhone?.[0]} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="patientAge">Age</Label>
              <Input
                id="patientAge"
                name="patientAge"
                type="number"
                min={0}
                max={120}
                required
                value={patientAge}
                disabled={isQueuePrefillMode}
                onChange={(event) => setPatientAge(event.target.value)}
              />
              <FieldError message={bookingState.errors?.patientAge?.[0]} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="patientGender">Gender</Label>
              <select
                id="patientGender"
                name="patientGender"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                value={patientGender}
                disabled={isQueuePrefillMode}
                onChange={(event) => setPatientGender(event.target.value)}
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
              <FieldError message={bookingState.errors?.patientGender?.[0]} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="patientAddress">Address</Label>
              <Textarea
                id="patientAddress"
                name="patientAddress"
                placeholder="Optional address"
                rows={3}
                value={patientAddress}
                disabled={isQueuePrefillMode}
                onChange={(event) => setPatientAddress(event.target.value)}
              />
              <FieldError message={bookingState.errors?.patientAddress?.[0]} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="doctorId">Doctor</Label>
              <select
                id="doctorId"
                name="doctorId"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                value={effectiveDoctorId}
                onChange={(event) => setSelectedDoctorId(event.target.value)}
              >
                {doctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name}
                  </option>
                ))}
              </select>
              <FieldError message={bookingState.errors?.doctorId?.[0]} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="appointmentDate">Date</Label>
              <Input 
                id="appointmentDate" 
                name="appointmentDate" 
                type="date" 
                min={toDateInputValue(today)} 
                required 
                value={appointmentDate}
                onChange={(event) => setAppointmentDate(event.target.value)}
              />
              <FieldError message={bookingState.errors?.appointmentDate?.[0]} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="appointmentTime">Time</Label>
              <Input 
                id="appointmentTime" 
                name="appointmentTime" 
                type="time" 
                required 
                value={appointmentTime}
                onChange={(event) => setAppointmentTime(event.target.value)}
              />
              <FieldError message={bookingState.errors?.appointmentTime?.[0]} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="reason">Reason</Label>
              <Textarea
                id="reason"
                name="reason"
                placeholder="Symptoms or visit reason"
                rows={3}
                value={reason}
                disabled={isQueuePrefillMode}
                onChange={(event) => setReason(event.target.value)}
              />
              <FieldError message={bookingState.errors?.reason?.[0]} />
            </div>
          </div>

                  <div className="flex justify-end">
                    <Button type="submit" disabled={bookingPending} className="bg-slate-950 text-white hover:bg-slate-800">
                      {bookingPending ? "Booking..." : "Book Appointment"}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>


        <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 lg:grid-cols-[360px_1fr]">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant={calendarFilter === "today" ? "default" : "outline"} onClick={() => setCalendarFilter("today")}>
                Today
              </Button>
              <Button type="button" variant={calendarFilter === "week" ? "default" : "outline"} onClick={() => setCalendarFilter("week")}>
                Week
              </Button>
              <Button type="button" variant={calendarFilter === "month" ? "default" : "outline"} onClick={() => setCalendarFilter("month")}>
                Month
              </Button>
            </div>

            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={(date) => {
                if (date) {
                  setSelectedDate(date);
                }
              }}
              modifiers={{
                hasAppointments: appointmentDates,
              }}
              modifiersClassNames={{
                hasAppointments: "bg-sky-100 text-sky-900 font-semibold",
              }}
              components={{
                DayButton: (props) => {
                  const dateKey = toDateInputValue(props.day.date);
                  const count = appointmentCountByDate.get(dateKey) ?? 0;

                  return (
                    <CalendarDayButton {...props}>
                      <span>{props.day.date.getDate()}</span>
                      {count > 0 ? (
                        <span className="rounded-full bg-sky-600 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                          {count}
                        </span>
                      ) : null}
                    </CalendarDayButton>
                  );
                },
              }}
              className="rounded-xl border border-slate-200 bg-white"
            />
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium text-foreground">{filterLabel}</p>
              <div className="rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground">
                {filteredAppointments.length} appointments
              </div>
            </div>

            <div className="mt-4 space-y-4">
              {filteredAppointments.map((appointment) => {
              const appointmentDay = new Date(appointment.appointmentDate);
              const canQueueToday = appointment.status === "SCHEDULED" && isSameCalendarDay(appointmentDay, today);
              const canReschedule = appointment.status !== "COMPLETED";

              return (
                <article key={appointment.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold text-foreground">{appointment.patient.name}</h3>
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${badgeStyles(appointment.status)}`}>
                          {appointment.status.replaceAll("_", " ")}
                        </span>
                        {appointment.queueEntry ? (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                            Queue #{appointment.queueEntry.tokenNumber}
                          </span>
                        ) : null}
                      </div>

                      <p className="text-sm text-muted-foreground">
                        {appointment.patient.age} years, {appointment.patient.gender}
                        {appointment.patient.phone ? ` • ${appointment.patient.phone}` : ""}
                      </p>
                      <p className="text-sm text-muted-foreground">Doctor: {appointment.doctor.name}</p>
                      <p className="text-sm text-muted-foreground">Scheduled: {formatDateTime(appointment.appointmentDate)}</p>
                      <p className="text-sm text-muted-foreground">Reason: {appointment.reason || "-"}</p>
                    </div>

                    <div className="flex flex-nowrap items-center justify-end gap-2 overflow-x-auto pb-1">
                      <form action={queueAppointmentToOpd}>
                        <input type="hidden" name="appointmentId" value={appointment.id} />
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button type="submit" size="icon" variant="outline" disabled={!canQueueToday} className="border-slate-300 bg-white" aria-label="Queue Today">
                              <Clock3 className="size-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Queue Today</TooltipContent>
                        </Tooltip>
                      </form>

                      {canReschedule ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              type="button"
                              size="icon"
                              variant="outline"
                              className="border-slate-300 bg-white"
                              aria-label="Reschedule"
                              onClick={() => setReschedulingAppointmentId((current) => (current === appointment.id ? null : appointment.id))}
                            >
                              <RefreshCcw className="size-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Reschedule</TooltipContent>
                        </Tooltip>
                      ) : null}

                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            className="border-slate-300 bg-white"
                            disabled={!appointment.queueEntry}
                            aria-label="Open OPD Form"
                            onClick={() => router.push(`/opd/${appointment.patient.id}`)}
                          >
                            <FileText className="size-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Open OPD Form</TooltipContent>
                      </Tooltip>

                      <form action={cancelAppointment}>
                        <input type="hidden" name="appointmentId" value={appointment.id} />
                        <input type="hidden" name="cancelReason" value="Patient cancelled from appointments board" />
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button type="submit" size="icon" variant="destructive" className="bg-red-600 text-white hover:bg-red-700" aria-label="Cancel Appointment">
                              <Trash2 className="size-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Cancel Appointment</TooltipContent>
                        </Tooltip>
                      </form>
                    </div>
                  </div>

                  {reschedulingAppointmentId === appointment.id ? (
                    <form action={rescheduleAppointment} className="mt-4 grid gap-3 rounded-2xl bg-slate-50 p-4 md:grid-cols-[1fr_1fr_auto]">
                      <input type="hidden" name="appointmentId" value={appointment.id} />
                      <div>
                        <Label htmlFor={`appointmentDate-${appointment.id}`}>New date</Label>
                        <Input id={`appointmentDate-${appointment.id}`} name="appointmentDate" type="date" min={toDateInputValue(today)} required />
                      </div>
                      <div>
                        <Label htmlFor={`appointmentTime-${appointment.id}`}>New time</Label>
                        <Input id={`appointmentTime-${appointment.id}`} name="appointmentTime" type="time" required />
                      </div>
                      <div className="flex items-end gap-2">
                        <Button type="submit" className="bg-slate-950 text-white hover:bg-slate-800">
                          Save Slot
                        </Button>
                        <Button type="button" variant="outline" className="border-slate-300 bg-white" onClick={() => setReschedulingAppointmentId(null)}>
                          Close
                        </Button>
                      </div>
                    </form>
                  ) : null}

                  {appointment.cancelReason ? <p className="mt-3 text-xs text-slate-500">Cancellation note: {appointment.cancelReason}</p> : null}
                </article>
              );
            })}

            {filteredAppointments.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
                <p className="text-sm font-medium text-slate-900">No appointments for this filter.</p>
                <p className="mt-1 text-sm text-slate-500">Try a different date range or add a new appointment.</p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
      </section>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-white/60 bg-white/80 p-4 shadow-[0_10px_40px_rgba(15,23,42,0.08)] backdrop-blur">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-slate-100 p-2 text-slate-700">{icon}</div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
          <p className="text-2xl font-semibold text-slate-950">{value}</p>
        </div>
      </div>
    </div>
  );
}
