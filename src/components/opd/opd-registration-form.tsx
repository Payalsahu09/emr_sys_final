"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronsUpDown, Search, UserPlus, UserRoundCheck } from "lucide-react";
import { addExistingPatientToOpdQueue, registerPatientToOpdQueue, searchPatientsByPhone } from "@/actions/opd/main";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type OpdRegistrationState = {
  message: string;
  success: boolean;
  tokenNumber?: number;
  errors?: {
    [field: string]: string[] | undefined;
  };
};

const initialOpdRegistrationState: OpdRegistrationState = {
  message: "",
  success: false,
};

type ExistingPatientSearchResult = {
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

export function OpdRegistrationForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const lastSubmitToastRef = useRef("");
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    registerPatientToOpdQueue,
    initialOpdRegistrationState,
  );
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ExistingPatientSearchResult[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<ExistingPatientSearchResult | null>(null);
  const [searchMessage, setSearchMessage] = useState<string>("");
  const [searching, startSearchTransition] = useTransition();
  const [quickQueueState, setQuickQueueState] = useState<{ success: boolean; message: string } | null>(null);
  const [quickQueuePending, startQuickQueueTransition] = useTransition();

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
      router.refresh();
    }
  }, [router, state.success]);

  useEffect(() => {
    if (!state.message) {
      return;
    }

    const toastKey = `${state.success ? "success" : "error"}:${state.message}`;

    if (lastSubmitToastRef.current === toastKey) {
      return;
    }

    lastSubmitToastRef.current = toastKey;

    if (state.success) {
      toast.success(state.message);
      return;
    }

    toast.error(state.message);
  }, [state.message, state.success]);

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
        const results = await searchPatientsByPhone(debouncedSearchQuery);

        if (cancelled) {
          return;
        }

        setSearchResults(results);
        setSearchMessage(results.length === 0 ? "No existing patient found for this mobile number." : "");

        if (results.length === 0 && !selectedPatient) {
          const phoneInput = formRef.current?.elements.namedItem("phone");

          if (phoneInput instanceof HTMLInputElement) {
            phoneInput.value = debouncedSearchQuery;
          }
        }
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

  const handleExistingPatientQueueAdd = () => {
    if (!selectedPatient || !formRef.current) {
      return;
    }

    const currentFormData = new FormData(formRef.current);
    const complaint = currentFormData.get("complaint");
    const notes = currentFormData.get("notes");

    startQuickQueueTransition(async () => {
      const result = await addExistingPatientToOpdQueue({
        patientId: selectedPatient.id,
        complaint: typeof complaint === "string" ? complaint : undefined,
        notes: typeof notes === "string" ? notes : undefined,
      });

      if (result.success) {
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }

      setQuickQueueState({
        success: result.success,
        message: result.message,
      });

      if (result.success) {
        formRef.current?.reset();
        setSelectedPatient(null);
        setSearchQuery("");
        setDebouncedSearchQuery("");
        setSearchResults([]);
        setSearchMessage("");
        router.refresh();
      }
    });
  };

  return (
    <form ref={formRef} action={formAction} className="space-y-5">
      <input type="hidden" name="existingPatientId" value={selectedPatient?.id ?? ""} />

      <section className="space-y-3 rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50 to-cyan-50 p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-white p-2 text-sky-700 shadow-sm">
            <Search className="h-4 w-4" />
          </div>
          <div>
            <Label className="text-sm font-semibold text-sky-950">Find Existing Patient by Mobile Number</Label>
            <p className="mt-1 text-xs text-sky-800/80">Type mobile digits, select patient, then add to queue in one click.</p>
          </div>
        </div>

        <Popover open={isSearchOpen} onOpenChange={setIsSearchOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={isSearchOpen}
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
                  setQuickQueueState(null);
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
                      onSelect={() => {
                        setSelectedPatient(patient);
                        setIsSearchOpen(false);
                        setQuickQueueState(null);
                      }}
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
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
            <div className="flex items-start gap-2">
              <UserRoundCheck className="mt-0.5 h-4 w-4" />
              <div>
                <p className="font-medium">Selected: {selectedPatient.name}</p>
                <p className="text-xs text-emerald-800">{selectedPatient.phone} | {selectedPatient.age} years | {selectedPatient.gender}</p>
              </div>
            </div>
          </div>
        ) : null}

        <Button
          type="button"
          onClick={handleExistingPatientQueueAdd}
          disabled={!canUseExistingPatient || quickQueuePending}
          className="h-10 w-full bg-emerald-600 text-white hover:bg-emerald-700 md:w-auto"
        >
          {quickQueuePending ? "Adding to queue..." : "Search Mobile & Add to Queue"}
        </Button>
      </section>

      <section className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-neutral-100 p-2 text-neutral-700">
            <UserPlus className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-neutral-900">Register New Patient</p>
            <p className="mt-1 text-xs text-neutral-500">Use this section only when mobile search does not find an existing patient.</p>
          </div>
        </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <Label htmlFor="name">Patient Name</Label>
          <Input
            id="name"
            name="name"
            placeholder="Enter full name"
            required={!canUseExistingPatient}
            disabled={canUseExistingPatient}
            className={canUseExistingPatient ? "bg-neutral-100" : undefined}
          />
          <FieldError message={state.errors?.name?.[0]} />
        </div>

        <div>
          <Label htmlFor="age">Age</Label>
          <Input
            id="age"
            name="age"
            type="number"
            min={0}
            max={120}
            required={!canUseExistingPatient}
            disabled={canUseExistingPatient}
            className={canUseExistingPatient ? "bg-neutral-100" : undefined}
          />
          <FieldError message={state.errors?.age?.[0]} />
        </div>

        <div>
          <Label htmlFor="gender">Gender</Label>
          <select
            id="gender"
            name="gender"
            required={!canUseExistingPatient}
            disabled={canUseExistingPatient}
            className={cn(
              "border-input dark:bg-input/30 focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border bg-transparent px-3 text-sm outline-none focus-visible:ring-[3px]",
              canUseExistingPatient ? "bg-neutral-100" : "",
            )}
            defaultValue=""
          >
            <option value="" disabled>
              Select gender
            </option>
            <option value="MALE">Male</option>
            <option value="FEMALE">Female</option>
            <option value="OTHER">Other</option>
          </select>
          <FieldError message={state.errors?.gender?.[0]} />
        </div>

        <div>
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" name="phone" type="tel" placeholder="Optional" disabled={canUseExistingPatient} className={canUseExistingPatient ? "bg-neutral-100" : undefined} />
          <FieldError message={state.errors?.phone?.[0]} />
        </div>

        <div>
          <Label htmlFor="weight">Weight (kg)</Label>
          <Input id="weight" name="weight" type="number" step="0.1" min="0" placeholder="Optional" disabled={canUseExistingPatient} className={canUseExistingPatient ? "bg-neutral-100" : undefined} />
          <FieldError message={state.errors?.weight?.[0]} />
        </div>

        <div>
          <Label htmlFor="height">Height (cm)</Label>
          <Input id="height" name="height" type="number" step="0.1" min="0" placeholder="Optional" disabled={canUseExistingPatient} className={canUseExistingPatient ? "bg-neutral-100" : undefined} />
          <FieldError message={state.errors?.height?.[0]} />
        </div>
      </div>

      <div>
        <Label htmlFor="address">Address</Label>
        <Textarea id="address" name="address" placeholder="Optional" rows={2} disabled={canUseExistingPatient} className={canUseExistingPatient ? "bg-neutral-100" : undefined} />
      </div>

      {canUseExistingPatient ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Existing patient mode is active. Patient demographic fields are locked. You can still add complaint and notes.
        </p>
      ) : null}
      </section>

      <section className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
      <div>
        <Label htmlFor="complaint">Chief Complaint</Label>
        <Textarea id="complaint" name="complaint" placeholder="Optional" rows={2} />
      </div>

      <div>
        <Label htmlFor="notes">Notes</Label>
        <Textarea id="notes" name="notes" placeholder="Optional" rows={2} />
      </div>
      </section>

      {quickQueueState?.message ? (
        <p className={quickQueueState.success ? "text-sm text-green-700" : "text-sm text-red-600"}>{quickQueueState.message}</p>
      ) : state.message ? (
        <p className={state.success ? "text-sm text-green-700" : "text-sm text-red-600"}>{state.message}</p>
      ) : null}

      <Button type="submit" disabled={pending} className="h-10 w-full bg-black text-white hover:bg-neutral-800 md:w-auto">
        {pending ? "Adding to queue..." : canUseExistingPatient ? "Add Selected Patient to Queue" : "Add to OPD Queue"}
      </Button>
    </form>
  );
}
