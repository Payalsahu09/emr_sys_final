"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { Building2, ClipboardPlus, BedDouble, Armchair, DoorOpen } from "lucide-react";
import { createBed, deleteBed, updateBedStatus } from "@/actions/ipd/main";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

type ActionState = {
  success: boolean;
  message: string;
  errors?: {
    [field: string]: string[] | undefined;
  };
};

type BedRow = {
  id: number;
  ward: string;
  room: string | null;
  bedNumber: string;
  bedType: string | null;
  floor: string | null;
  status: string;
  notes: string | null;
};

function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }

  return <p className="mt-1 text-xs text-red-600">{message}</p>;
}

function statusBadgeClass(status: string) {
  if (status === "AVAILABLE") {
    return "bg-emerald-100 text-emerald-800";
  }

  if (status === "OCCUPIED") {
    return "bg-amber-100 text-amber-800";
  }

  if (status === "ADMITTED") {
    return "bg-blue-100 text-blue-800";
  }

  if (status === "DISCHARGED") {
    return "bg-neutral-100 text-neutral-700";
  }

  return "bg-rose-100 text-rose-800";
}

function bedTileClass(status: string) {
  if (status === "AVAILABLE") {
    return "border-emerald-300 bg-emerald-50";
  }

  if (status === "OCCUPIED") {
    return "border-amber-300 bg-amber-50";
  }

  return "border-rose-300 bg-rose-50";
}

function parseNumericToken(value: string) {
  const match = value.match(/-?\d+/);

  if (!match) {
    return null;
  }

  return Number(match[0]);
}

function floorWeight(value: string) {
  const normalized = value.trim().toLowerCase();

  if (normalized.includes("basement") || normalized === "b" || normalized === "bf") {
    return -1;
  }

  if (normalized === "ground" || normalized === "g" || normalized === "gf") {
    return 0;
  }

  const numericValue = parseNumericToken(normalized);

  if (numericValue !== null) {
    return numericValue;
  }

  return null;
}

function compareFloorLabels(left: string, right: string, collator: Intl.Collator) {
  const leftWeight = floorWeight(left);
  const rightWeight = floorWeight(right);

  if (leftWeight !== null && rightWeight !== null && leftWeight !== rightWeight) {
    return leftWeight - rightWeight;
  }

  if (leftWeight !== null && rightWeight === null) {
    return -1;
  }

  if (leftWeight === null && rightWeight !== null) {
    return 1;
  }

  return collator.compare(left, right);
}

function compareRoomLabels(left: string, right: string, collator: Intl.Collator) {
  const leftWeight = parseNumericToken(left);
  const rightWeight = parseNumericToken(right);

  if (leftWeight !== null && rightWeight !== null && leftWeight !== rightWeight) {
    return leftWeight - rightWeight;
  }

  if (leftWeight !== null && rightWeight === null) {
    return -1;
  }

  if (leftWeight === null && rightWeight !== null) {
    return 1;
  }

  return collator.compare(left, right);
}

export function BedsPageContent({ beds }: { beds: BedRow[] }) {
  const bedFormRef = useRef<HTMLFormElement>(null);
  const lastToastRef = useRef("");
  const [bedViewMode, setBedViewMode] = useState<"map" | "floorplan">("map");

  const [bedState, bedAction, bedPending] = useActionState<ActionState, FormData>(createBed, {
    success: false,
    message: "",
  });

  const [deleteState, deleteAction, deletePending] = useActionState<ActionState, FormData>(deleteBed, {
    success: false,
    message: "",
  });

  // State for bed status updates (Free and Maint buttons)
  const [statusState, statusAction] = useActionState<ActionState, FormData>(updateBedStatus, {
    success: false,
    message: "",
  });

  useEffect(() => {
    if (!bedState.message) {
      return;
    }

    const toastKey = `create:${bedState.success ? "success" : "error"}:${bedState.message}`;

    if (lastToastRef.current === toastKey) {
      return;
    }

    lastToastRef.current = toastKey;

    if (bedState.success) {
      toast.success(bedState.message);
    } else {
      toast.error(bedState.message);
    }
  }, [bedState]);

  // Handle status update toasts (Free and Maint buttons)
  useEffect(() => {
    if (!statusState.message) {
      return;
    }

    const toastKey = `status:${statusState.success ? "success" : "error"}:${statusState.message}`;

    if (lastToastRef.current === toastKey) {
      return;
    }

    lastToastRef.current = toastKey;

    if (statusState.success) {
      toast.success(statusState.message);
    } else {
      toast.error(statusState.message);
    }
  }, [statusState]);

  useEffect(() => {
    if (!deleteState.message) {
      return;
    }

    const toastKey = `delete:${deleteState.success ? "success" : "error"}:${deleteState.message}`;

    if (lastToastRef.current === toastKey) {
      return;
    }

    lastToastRef.current = toastKey;

    if (deleteState.success) {
      toast.success(deleteState.message);
    } else {
      toast.error(deleteState.message);
    }
  }, [deleteState]);

  useEffect(() => {
    if (bedState.success) {
      bedFormRef.current?.reset();
    }
  }, [bedState.success]);

  const collator = useMemo(() => new Intl.Collator(undefined, { numeric: true, sensitivity: "base" }), []);

  const bedsByWard = beds.reduce<Record<string, BedRow[]>>((accumulator, bed) => {
    const key = bed.ward.trim() || "Unassigned";

    if (!accumulator[key]) {
      accumulator[key] = [];
    }

    accumulator[key].push(bed);
    return accumulator;
  }, {});

  const wardEntries = Object.entries(bedsByWard)
    .map(([ward, wardBeds]) => [
      ward,
      [...wardBeds].sort((left, right) => collator.compare(left.bedNumber, right.bedNumber)),
    ] as const)
    .sort(([left], [right]) => collator.compare(left, right));

  const floorPlan = beds.reduce<Record<string, Record<string, Record<string, BedRow[]>>>>((accumulator, bed) => {
    const floorKey = bed.floor?.trim() || "Unspecified";
    const wardKey = bed.ward.trim() || "Unassigned";
    const roomKey = bed.room?.trim() || "No Room";

    if (!accumulator[floorKey]) {
      accumulator[floorKey] = {};
    }

    if (!accumulator[floorKey][wardKey]) {
      accumulator[floorKey][wardKey] = {};
    }

    if (!accumulator[floorKey][wardKey][roomKey]) {
      accumulator[floorKey][wardKey][roomKey] = [];
    }

    accumulator[floorKey][wardKey][roomKey].push(bed);
    return accumulator;
  }, {});

  const floorEntries = Object.entries(floorPlan)
    .map(([floor, wards]) => [
      floor,
      Object.entries(wards)
        .map(([ward, rooms]) => [
          ward,
          Object.entries(rooms)
            .map(([room, roomBeds]) => [
              room,
              [...roomBeds].sort((left, right) => collator.compare(left.bedNumber, right.bedNumber)),
            ] as const)
            .sort(([left], [right]) => compareRoomLabels(left, right, collator)),
        ] as const)
        .sort(([left], [right]) => collator.compare(left, right)),
    ] as const)
    .sort(([left], [right]) => compareFloorLabels(left, right, collator));

  return (
    <div className="space-y-6">
      <Card className="border-slate-200 bg-white/85">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <ClipboardPlus className="h-5 w-5 text-indigo-600" />
            Add Bed
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form ref={bedFormRef} action={bedAction} className="grid gap-4 md:grid-cols-3">
            <div>
              <Label htmlFor="ward">Ward</Label>
              <Input id="ward" name="ward" placeholder="A / ICU / Female" required />
              <FieldError message={bedState.errors?.ward?.[0]} />
            </div>

            <div>
              <Label htmlFor="room">Room</Label>
              <Input id="room" name="room" placeholder="101" />
            </div>

            <div>
              <Label htmlFor="bedNumber">Bed Number</Label>
              <Input id="bedNumber" name="bedNumber" placeholder="B-1" required />
              <FieldError message={bedState.errors?.bedNumber?.[0]} />
            </div>

            <div>
              <Label htmlFor="bedType">Bed Type</Label>
              <Input id="bedType" name="bedType" placeholder="General / ICU" />
            </div>

            <div>
              <Label htmlFor="floor">Floor</Label>
              <Input id="floor" name="floor" placeholder="1st" />
            </div>

            <div className="md:col-span-3">
              <Label htmlFor="bedNotes">Notes</Label>
              <Textarea id="bedNotes" name="notes" rows={2} placeholder="Optional details" />
            </div>

            <div className="md:col-span-3">
              <Button type="submit" disabled={bedPending} className="bg-indigo-600 text-white hover:bg-indigo-700">
                {bedPending ? "Saving..." : "Save Bed"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="border-slate-200 bg-white/85">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <Building2 className="h-5 w-5 text-slate-700" />
            Bed Inventory Map
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={bedViewMode === "map" ? "default" : "outline"}
              className={bedViewMode === "map" ? "bg-slate-900 text-white hover:bg-slate-800" : ""}
              onClick={() => setBedViewMode("map")}
            >
              Ward Map View
            </Button>
            <Button
              type="button"
              size="sm"
              variant={bedViewMode === "floorplan" ? "default" : "outline"}
              className={bedViewMode === "floorplan" ? "bg-slate-900 text-white hover:bg-slate-800" : ""}
              onClick={() => setBedViewMode("floorplan")}
            >
              Floorplan View
            </Button>
          </div>

          <div className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 md:grid-cols-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              Available
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              Occupied
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
              Maintenance
            </div>
          </div>

          {beds.length === 0 ? (
            <p className="text-sm text-slate-500">No beds configured yet.</p>
          ) : bedViewMode === "map" ? (
            <div className="space-y-4">
              {wardEntries.map(([ward, wardBeds]) => (
                <section key={ward} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">Ward {ward}</p>
                    <Badge variant="outline" className="text-xs">{wardBeds.length} beds</Badge>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
                    {wardBeds.map((bed) => (
                      <div key={bed.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold tracking-wide text-slate-800">BED {bed.bedNumber}</p>
                            <p className="text-[11px] text-slate-600">
                              {bed.room ? `Room ${bed.room}` : "No room"}
                              {bed.floor ? ` | Floor ${bed.floor}` : ""}
                            </p>
                          </div>
                          <Badge className={statusBadgeClass(bed.status)}>{bed.status}</Badge>
                        </div>

                        <div className="mt-3 flex justify-center">
                          <div className={`relative h-20 w-20 rounded-xl border-2 shadow-sm flex items-center justify-center ${bedTileClass(bed.status)}`}>
                            {bed.status === "AVAILABLE" && (
                              <BedDouble className="w-12 h-12 text-emerald-600" />
                            )}
                            {bed.status === "OCCUPIED" && (
                              <div className="relative">
                                <BedDouble className="w-12 h-12 text-amber-600" />
                                <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center">
                                  <span className="text-[8px] text-white font-bold">!</span>
                                </div>
                              </div>
                            )}
                            {bed.status === "MAINTENANCE" && (
                              <div className="relative">
                                <BedDouble className="w-12 h-12 text-rose-600 opacity-60" />
                                <div className="absolute inset-0 flex items-center justify-center">
                                  <Armchair className="w-6 h-6 text-slate-400" />
                                </div>
                              </div>
                            )}
                            {bed.status !== "AVAILABLE" && bed.status !== "OCCUPIED" && bed.status !== "MAINTENANCE" && (
                              <BedDouble className="w-12 h-12 text-slate-400" />
                            )}
                          </div>
                        </div>

                        <p className="mt-2 text-center text-[11px] text-slate-600">{bed.bedType || "Standard"}</p>

                        <div className="mt-2 flex flex-wrap justify-center gap-1">
                          <form action={statusAction}>
                            <input type="hidden" name="bedId" value={bed.id} />
                            <input type="hidden" name="status" value="AVAILABLE" />
                            <Button type="submit" size="sm" variant="outline" disabled={bed.status === "AVAILABLE"} className="h-6 px-2 text-[10px] text-emerald-700 border-emerald-300 hover:bg-emerald-50 disabled:opacity-50">
                              Free Bed
                            </Button>
                          </form>
                          <form action={statusAction}>
                            <input type="hidden" name="bedId" value={bed.id} />
                            <input type="hidden" name="status" value="MAINTENANCE" />
                            <Button type="submit" size="sm" variant="outline" disabled={bed.status === "MAINTENANCE"} className="h-6 px-2 text-[10px] text-rose-700 border-rose-300 hover:bg-rose-50 disabled:opacity-50">
                              Maintenance
                            </Button>
                          </form>
                          <form action={statusAction}>
                            <input type="hidden" name="bedId" value={bed.id} />
                            <input type="hidden" name="status" value="OCCUPIED" />
                            <Button type="submit" size="sm" variant="outline" disabled={bed.status === "OCCUPIED" || bed.status === "ADMITTED"} className="h-6 px-2 text-[10px] text-amber-700 border-amber-300 hover:bg-amber-50 disabled:opacity-50">
                              Occupied
                            </Button>
                          </form>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="space-y-5">
              {floorEntries.map(([floor, wards]) => (
                <section key={floor} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">Floor {floor}</p>
                    <Badge variant="outline" className="text-xs">
                      {wards.reduce((count, [, rooms]) => count + rooms.reduce((sum, [, roomBeds]) => sum + roomBeds.length, 0), 0)} beds
                    </Badge>
                  </div>

                  <div className="space-y-4">
                    {wards.map(([ward, rooms]) => {
                      const bedColumns = Array.from(
                        new Set(rooms.flatMap(([, roomBeds]) => roomBeds.map((bed) => bed.bedNumber))),
                      ).sort((left, right) => collator.compare(left, right));

                      return (
                        <div key={`${floor}-${ward}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-700">Ward {ward}</p>

                          <div className="overflow-x-auto">
                            <table className="min-w-full border-separate border-spacing-2">
                              <thead>
                                <tr>
                                  <th className="min-w-[110px] rounded bg-slate-200 px-2 py-1 text-left text-[11px] font-semibold text-slate-700">Room</th>
                                  {bedColumns.map((bedNumber) => (
                                    <th key={`${floor}-${ward}-col-${bedNumber}`} className="min-w-[120px] rounded bg-slate-200 px-2 py-1 text-center text-[11px] font-semibold text-slate-700">
                                      Bed {bedNumber}
                                    </th>
                                  ))}
                                </tr>
                              </thead>

                              <tbody>
                                {rooms.map(([room, roomBeds]) => (
                                  <tr key={`${floor}-${ward}-room-${room}`}>
                                    <td className="rounded bg-white px-2 py-2 text-xs font-medium text-slate-700">{room}</td>
                                    {bedColumns.map((bedNumber) => {
                                      const bed = roomBeds.find((roomBed) => roomBed.bedNumber === bedNumber);

                                      if (!bed) {
                                        return (
                                          <td key={`${floor}-${ward}-${room}-${bedNumber}`} className="rounded border border-dashed border-slate-300 bg-white/70 px-1 py-2 text-center text-[11px] text-slate-400">
                                            Empty
                                          </td>
                                        );
                                      }

                                      return (
                                        <td key={`${floor}-${ward}-${room}-${bed.id}`} className="rounded border border-slate-200 bg-white px-2 py-2 align-top">
                                          <div className="mx-auto mb-2 h-14 w-14 rounded-lg border-2 p-1 shadow-sm">
                                            <div className={`relative h-full w-full rounded-md ${bedTileClass(bed.status)}`}>
                                              <div className="absolute left-1 right-1 top-1 h-2 rounded bg-white/90" />
                                              <div className="absolute left-1 right-1 bottom-1 top-4 rounded bg-white/60" />
                                            </div>
                                          </div>

                                          <Badge className={`${statusBadgeClass(bed.status)} w-full justify-center text-[10px] mt-1`}>{bed.status}</Badge>

                                          <div className="mt-1 flex flex-col gap-1">
                                            <form action={statusAction}>
                                              <input type="hidden" name="bedId" value={bed.id} />
                                              <input type="hidden" name="status" value="AVAILABLE" />
                                              <Button type="submit" size="sm" variant="outline" disabled={bed.status === "AVAILABLE"} className="w-full h-5 text-[9px] px-1 text-emerald-700 border-emerald-300 hover:bg-emerald-50 disabled:opacity-50">
                                                Free Bed
                                              </Button>
                                            </form>
                                            <form action={statusAction}>
                                              <input type="hidden" name="bedId" value={bed.id} />
                                              <input type="hidden" name="status" value="MAINTENANCE" />
                                              <Button type="submit" size="sm" variant="outline" disabled={bed.status === "MAINTENANCE"} className="w-full h-5 text-[9px] px-1 text-rose-700 border-rose-300 hover:bg-rose-50 disabled:opacity-50">
                                                Maintenance
                                              </Button>
                                            </form>
                                            <form action={statusAction}>
                                              <input type="hidden" name="bedId" value={bed.id} />
                                              <input type="hidden" name="status" value="OCCUPIED" />
                                              <Button type="submit" size="sm" variant="outline" disabled={bed.status === "OCCUPIED" || bed.status === "ADMITTED"} className="w-full h-5 text-[9px] px-1 text-amber-700 border-amber-300 hover:bg-amber-50 disabled:opacity-50">
                                                Occupied
                                              </Button>
                                            </form>
                                          </div>
                                        </td>
                                      );
                                    })}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
