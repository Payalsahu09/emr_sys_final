"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Check, ChevronsUpDown, X } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import { useRouter } from "next/navigation";
import { completeQueueEntryWithVisit, quickAddMedicine, quickAddTreatment } from "@/actions/opd/main";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type VisitCompletionState = {
  message: string;
  success: boolean;
  errors?: {
    [field: string]: string[] | undefined;
  };
};

type CapturedImage = {
  name: string;
  type: string;
  size: number;
  dataUrl: string;
};

type QuickAddState = {
  message: string;
  success: boolean;
  createdId?: number;
  errors?: {
    [field: string]: string[] | undefined;
  };
};

const initialVisitCompletionState: VisitCompletionState = {
  message: "",
  success: false,
};

const initialQuickAddState: QuickAddState = {
  message: "",
  success: false,
};

type VisitCompletionDialogProps = {
  queueEntryId: number;
  tokenNumber: number;
  patientName: string;
  patientAge: number;
  patientGender: string;
  patientPhone: string | null;
  clinic: {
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
  } | null;
  medicines: Array<{
    id: number;
    name: string;
    unit: string;
    timesPerDay: string;
  }>;
  treatments: Array<{
    id: number;
    name: string;
    price: number;
  }>;
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }

  return <p className="mt-1 text-xs text-red-600">{message}</p>;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Unable to read image data."));
    reader.readAsDataURL(blob);
  });
}

async function loadLogoDataUrl(logoPath: string | null) {
  const resolvedPath = logoPath || "/dash.jpg";

  try {
    const response = await fetch(resolvedPath);
    if (!response.ok) {
      return null;
    }

    return await blobToDataUrl(await response.blob());
  } catch {
    return null;
  }
}

async function loadQrDataUrl(payload: string) {
  return QRCode.toDataURL(payload, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 220,
    color: {
      dark: "#0f172a",
      light: "#ffffff",
    },
  });
}

function drawBrandHeader(doc: jsPDF, clinic: VisitCompletionDialogProps["clinic"], title: string, logoDataUrl: string | null) {
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(248, 250, 252);
  doc.rect(0, 0, pageWidth, 34, "F");
  doc.setDrawColor(14, 116, 144);
  doc.setLineWidth(0.8);
  doc.line(14, 34, pageWidth - 14, 34);

  if (logoDataUrl) {
    doc.addImage(logoDataUrl, "JPEG", 14, 8, 18, 18);
  } else {
    doc.setFillColor(14, 116, 144);
    doc.roundedRect(14, 8, 18, 18, 3, 3, "F");
  }

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(clinic?.hname || "Clinic", 36, 16);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(clinic?.tagline || "Official medical record", 36, 21);
  if (clinic) {
    doc.text(`${clinic.address} | ${clinic.phone}`, 36, 26);
  }

  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text(title.toUpperCase(), pageWidth - 14, 16, { align: "right" });
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text("Electronically generated document", pageWidth - 14, 21, { align: "right" });
}

function drawBrandFooter(doc: jsPDF, clinic: VisitCompletionDialogProps["clinic"], pageNumber: number) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(14, pageHeight - 18, pageWidth - 14, pageHeight - 18);

  doc.setTextColor(71, 85, 105);
  doc.setFontSize(8);
  doc.text(clinic?.footerText || `Generated from ${clinic?.hname || "clinic"} EMR`, 14, pageHeight - 12);
  doc.text(clinic?.qrText || "Scan QR to verify the record", pageWidth / 2, pageHeight - 12, { align: "center" });
  doc.text(`Page ${pageNumber}`, pageWidth - 14, pageHeight - 12, { align: "right" });
}

function drawSignatureBlock(doc: jsPDF, clinic: VisitCompletionDialogProps["clinic"], qrDataUrl: string, y: number) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let blockTop = y;

  if (blockTop + 42 > pageHeight - 24) {
    doc.addPage();
    blockTop = 48;
  }

  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(14, blockTop, pageWidth - 28, 34, 3, 3, "S");
  doc.addImage(qrDataUrl, "PNG", 18, blockTop + 4, 26, 26);

  doc.setDrawColor(15, 23, 42);
  doc.line(pageWidth - 84, blockTop + 18, pageWidth - 24, blockTop + 18);
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text(clinic?.signatureName || `Dr. ${clinic?.doctorname || "Doctor"}`, pageWidth - 54, blockTop + 24, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(clinic?.signatureTitle || clinic?.docqualification || "Authorized Signatory", pageWidth - 54, blockTop + 29, { align: "center" });
}

function addClosingMarks(doc: jsPDF, clinic: VisitCompletionDialogProps["clinic"]) {
  const pageCount = doc.getNumberOfPages();

  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    doc.setPage(pageNumber);
    drawBrandFooter(doc, clinic, pageNumber);
  }
}

export function VisitCompletionDialog({ queueEntryId, tokenNumber, patientName, patientAge, patientGender, patientPhone, clinic, medicines, treatments }: VisitCompletionDialogProps) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(completeQueueEntryWithVisit, initialVisitCompletionState);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedImages, setCapturedImages] = useState<CapturedImage[]>([]);
  const [selectedMedicineIds, setSelectedMedicineIds] = useState<number[]>([]);
  const [selectedTreatmentIds, setSelectedTreatmentIds] = useState<number[]>([]);
  const [medicineQtyById, setMedicineQtyById] = useState<Record<number, number>>({});
  const [medicineComboboxOpen, setMedicineComboboxOpen] = useState(false);
  const [treatmentComboboxOpen, setTreatmentComboboxOpen] = useState(false);
  const [quickAddMedicineOpen, setQuickAddMedicineOpen] = useState(false);
  const [quickAddTreatmentOpen, setQuickAddTreatmentOpen] = useState(false);
  const [quickMedicineState, quickMedicineAction, quickMedicinePending] = useActionState(quickAddMedicine, initialQuickAddState);
  const [quickTreatmentState, quickTreatmentAction, quickTreatmentPending] = useActionState(quickAddTreatment, initialQuickAddState);

  useEffect(() => {
    if (state.success) {
      router.refresh();
    }
  }, [router, state.success]);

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
  }, [quickMedicineState.success, quickMedicineState.createdId, router]);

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
  }, [quickTreatmentState.success, quickTreatmentState.createdId, router]);

  useEffect(() => {
    let cancelled = false;
    const videoElement = videoRef.current;

    async function startCamera() {
      if (!isCameraActive || !navigator.mediaDevices?.getUserMedia) {
        return;
      }

      try {
        setCameraError(null);
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;

        if (videoElement) {
          videoElement.srcObject = stream;
          await videoElement.play();
        }
      } catch {
        setCameraError("Unable to access the camera. Please allow camera permission and try again.");
        setIsCameraActive(false);
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;

      if (videoElement) {
        videoElement.srcObject = null;
      }
    };
  }, [isCameraActive]);

  const stopCamera = () => {
    setIsCameraActive(false);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const startCamera = () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Your browser does not support camera capture. Use the device upload option instead.");
      return;
    }

    setIsCameraActive(true);
  };

  const capturePhoto = () => {
    const video = videoRef.current;

    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError("Camera is not ready yet. Please wait a moment and try again.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");
    if (!context) {
      setCameraError("Unable to capture the photo.");
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);

    setCapturedImages((currentImages) => [
      ...currentImages,
      {
        name: `wound-${currentImages.length + 1}-${Date.now()}.jpg`,
        type: "image/jpeg",
        size: Math.round((dataUrl.length * 3) / 4),
        dataUrl,
      },
    ]);
  };

  const removeCapturedImage = (index: number) => {
    setCapturedImages((currentImages) => currentImages.filter((_, currentIndex) => currentIndex !== index));
  };

  const hiddenCapturedImagesValue = JSON.stringify(capturedImages);
  const selectedMedicines = medicines.filter((medicine) => selectedMedicineIds.includes(medicine.id));
  const selectedTreatments = treatments.filter((treatment) => selectedTreatmentIds.includes(treatment.id));
  const selectedTreatmentTotal = selectedTreatments.reduce((sum, treatment) => sum + treatment.price, 0);

  const toggleMedicineSelection = (medicineId: number) => {
    setSelectedMedicineIds((currentIds) =>
      currentIds.includes(medicineId) ? currentIds.filter((id) => id !== medicineId) : [...currentIds, medicineId],
    );
    setMedicineQtyById((currentQuantities) => {
      if (selectedMedicineIds.includes(medicineId)) {
        const nextQuantities = { ...currentQuantities };
        delete nextQuantities[medicineId];
        return nextQuantities;
      }

      return {
        ...currentQuantities,
        [medicineId]: currentQuantities[medicineId] && currentQuantities[medicineId] > 0 ? currentQuantities[medicineId] : 1,
      };
    });
  };

  const setMedicineQuantity = (medicineId: number, quantity: number) => {
    setMedicineQtyById((currentQuantities) => ({
      ...currentQuantities,
      [medicineId]: Number.isInteger(quantity) && quantity > 0 ? quantity : 1,
    }));
  };

  const toggleTreatmentSelection = (treatmentId: number) => {
    setSelectedTreatmentIds((currentIds) =>
      currentIds.includes(treatmentId) ? currentIds.filter((id) => id !== treatmentId) : [...currentIds, treatmentId],
    );
  };

  const downloadPrescriptionFromForm = async () => {
    const selectedItems = selectedMedicines.map((medicine) => ({
      ...medicine,
      qty: medicineQtyById[medicine.id] ?? 1,
    }));

    if (selectedItems.length === 0) {
      return;
    }

    const [logoDataUrl, qrDataUrl] = await Promise.all([
      loadLogoDataUrl(clinic?.logoPath || null),
      loadQrDataUrl(clinic?.qrText || `Prescription Draft|Token:${tokenNumber}|Patient:${patientName}|Clinic:${clinic?.hname || "Clinic"}`),
    ]);

    const nowLabel = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date());
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    drawBrandHeader(doc, clinic, "Prescription Draft", logoDataUrl);

    let y = 44;

    doc.setTextColor(14, 116, 144);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Prescription Draft", 14, y);
    y += 6;

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Patient: ${patientName} (${patientAge} / ${patientGender})`, 14, y);
    y += 5;
    doc.text(`Phone: ${patientPhone || "-"}`, 14, y);
    y += 5;
    doc.text(`Token: ${tokenNumber}`, 14, y);
    y += 5;
    doc.text(`Date: ${nowLabel}`, 14, y);

    autoTable(doc, {
      startY: y + 4,
      margin: { top: 48, bottom: 26, left: 14, right: 14 },
      theme: "grid",
      head: [["#", "Medicine", "Qty", "Unit", "Times/Day"]],
      body: selectedItems.map((item, index) => [String(index + 1), item.name, String(item.qty), item.unit, item.timesPerDay]),
      styles: {
        fontSize: 10,
      },
      headStyles: {
        fillColor: [14, 116, 144],
        textColor: [255, 255, 255],
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
    });

    drawSignatureBlock(doc, clinic, qrDataUrl, (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 10);
    addClosingMarks(doc, clinic);
    doc.save(`prescription-draft-token-${tokenNumber}.pdf`);
  };

  const downloadTreatmentBillFromForm = async () => {
    if (selectedTreatments.length === 0) {
      return;
    }

    const [logoDataUrl, qrDataUrl] = await Promise.all([
      loadLogoDataUrl(clinic?.logoPath || null),
      loadQrDataUrl(clinic?.qrText || `Treatment Bill Draft|Token:${tokenNumber}|Patient:${patientName}|Clinic:${clinic?.hname || "Clinic"}`),
    ]);

    const nowLabel = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date());
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    drawBrandHeader(doc, clinic, "Treatment Bill Draft", logoDataUrl);

    let y = 44;

    doc.setTextColor(14, 116, 144);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Treatment Bill Draft", 14, y);
    y += 6;

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Patient: ${patientName} (${patientAge} / ${patientGender})`, 14, y);
    y += 5;
    doc.text(`Phone: ${patientPhone || "-"}`, 14, y);
    y += 5;
    doc.text(`Token: ${tokenNumber}`, 14, y);
    y += 5;
    doc.text(`Date: ${nowLabel}`, 14, y);

    autoTable(doc, {
      startY: y + 4,
      margin: { top: 48, bottom: 26, left: 14, right: 14 },
      theme: "grid",
      head: [["#", "Treatment", "Amount"]],
      body: selectedTreatments.map((treatment, index) => [String(index + 1), treatment.name, formatCurrency(treatment.price)]),
      styles: {
        fontSize: 10,
      },
      headStyles: {
        fillColor: [14, 116, 144],
        textColor: [255, 255, 255],
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
    });

    const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 10;
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text(`Total: ${formatCurrency(selectedTreatmentTotal)}`, 196, finalY + 8, { align: "right" });

    drawSignatureBlock(doc, clinic, qrDataUrl, finalY + 14);
    addClosingMarks(doc, clinic);
    doc.save(`treatment-bill-draft-token-${tokenNumber}.pdf`);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
      <div>
        <h2 className="text-xl font-semibold text-neutral-900">OPD Visit Form</h2>
        <p className="mt-1 text-sm text-neutral-600">
          Token #{tokenNumber} - {patientName}
        </p>
      </div>

      <form action={formAction} className="space-y-5">
        <input type="hidden" name="queueEntryId" value={queueEntryId} />
        <input type="hidden" name="woundImagesJson" value={hiddenCapturedImagesValue} />
        {selectedMedicineIds.map((medicineId) => (
          <input key={`medicine-${medicineId}`} type="hidden" name="medicineIds" value={medicineId} />
        ))}
        {selectedMedicineIds.map((medicineId) => (
          <input key={`medicine-qty-${medicineId}`} type="hidden" name={`medicineQty-${medicineId}`} value={medicineQtyById[medicineId] ?? 1} />
        ))}
        {selectedTreatmentIds.map((treatmentId) => (
          <input key={`treatment-${treatmentId}`} type="hidden" name="treatmentIds" value={treatmentId} />
        ))}

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <Label htmlFor={`temperature-${queueEntryId}`}>Temperature (C)</Label>
            <Input id={`temperature-${queueEntryId}`} name="temperature" type="number" step="0.1" placeholder="Optional" />
            <FieldError message={state.errors?.temperature?.[0]} />
          </div>

          <div>
            <Label htmlFor={`bloodPressure-${queueEntryId}`}>Blood Pressure</Label>
            <Input id={`bloodPressure-${queueEntryId}`} name="bloodPressure" placeholder="Optional" />
            <FieldError message={state.errors?.bloodPressure?.[0]} />
          </div>

          <div>
            <Label htmlFor={`pulse-${queueEntryId}`}>Pulse</Label>
            <Input id={`pulse-${queueEntryId}`} name="pulse" type="number" step="1" min="0" placeholder="Optional" />
            <FieldError message={state.errors?.pulse?.[0]} />
          </div>

          <div>
            <Label htmlFor={`weight-${queueEntryId}`}>Weight (kg)</Label>
            <Input id={`weight-${queueEntryId}`} name="weight" type="number" step="0.1" min="0" placeholder="Optional" />
            <FieldError message={state.errors?.weight?.[0]} />
          </div>
        </div>

        <div>
          <Label htmlFor={`subjective-${queueEntryId}`}>Subjective</Label>
          <Textarea id={`subjective-${queueEntryId}`} name="subjective" rows={3} placeholder="Symptoms described by the patient" />
          <FieldError message={state.errors?.subjective?.[0]} />
        </div>

        <div>
          <Label htmlFor={`objective-${queueEntryId}`}>Objective</Label>
          <Textarea id={`objective-${queueEntryId}`} name="objective" rows={3} placeholder="Clinical findings and observations" />
          <FieldError message={state.errors?.objective?.[0]} />
        </div>

        <div>
          <Label htmlFor={`assessment-${queueEntryId}`}>Assessment</Label>
          <Textarea id={`assessment-${queueEntryId}`} name="assessment" rows={3} placeholder="Diagnosis or assessment" />
          <FieldError message={state.errors?.assessment?.[0]} />
        </div>

        <div>
          <Label htmlFor={`plan-${queueEntryId}`}>Plan</Label>
          <Textarea id={`plan-${queueEntryId}`} name="plan" rows={3} placeholder="Treatment plan" />
          <FieldError message={state.errors?.plan?.[0]} />
        </div>

        <div>
          <Label htmlFor={`notes-${queueEntryId}`}>Additional Notes</Label>
          <Textarea id={`notes-${queueEntryId}`} name="notes" rows={2} placeholder="Optional notes" />
          <FieldError message={state.errors?.notes?.[0]} />
        </div>

        <section className="space-y-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <Label>Prescribe Medicines</Label>
              <p className="mt-1 text-xs text-neutral-500">Use the combobox to search and add medicines for this visit.</p>
            </div>

            <Dialog open={quickAddMedicineOpen} onOpenChange={setQuickAddMedicineOpen}>
              <DialogTrigger asChild>
                <Button type="button" variant="outline" size="sm">Quick Add Medicine</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Medicine</DialogTitle>
                  <DialogDescription>Create a medicine directly from the OPD visit form.</DialogDescription>
                </DialogHeader>

                <form action={quickMedicineAction} className="space-y-4">
                  <div className="space-y-1">
                    <Label htmlFor={`quick-medicine-name-${queueEntryId}`}>Name</Label>
                    <Input id={`quick-medicine-name-${queueEntryId}`} name="name" placeholder="Medicine name" />
                    <FieldError message={quickMedicineState.errors?.name?.[0]} />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`quick-medicine-unit-${queueEntryId}`}>Unit</Label>
                    <Input id={`quick-medicine-unit-${queueEntryId}`} name="unit" placeholder="tablet / ml / sachet" />
                    <FieldError message={quickMedicineState.errors?.unit?.[0]} />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`quick-medicine-times-${queueEntryId}`}>Times Per Day</Label>
                    <Input id={`quick-medicine-times-${queueEntryId}`} name="timesPerDay" placeholder="1-0-1" />
                    <FieldError message={quickMedicineState.errors?.timesPerDay?.[0]} />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`quick-medicine-price-${queueEntryId}`}>Price</Label>
                    <Input id={`quick-medicine-price-${queueEntryId}`} name="price" type="number" min="0" step="0.01" placeholder="0" />
                    <FieldError message={quickMedicineState.errors?.price?.[0]} />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`quick-medicine-description-${queueEntryId}`}>Description</Label>
                    <Textarea id={`quick-medicine-description-${queueEntryId}`} name="description" rows={2} placeholder="Optional" />
                    <FieldError message={quickMedicineState.errors?.description?.[0]} />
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
            <p className="text-sm text-neutral-500">No medicines configured in setup yet.</p>
          ) : (
            <div className="space-y-3">
              <Popover open={medicineComboboxOpen} onOpenChange={setMedicineComboboxOpen}>
                <PopoverTrigger asChild>
                  <Button type="button" variant="outline" role="combobox" aria-expanded={medicineComboboxOpen} className="w-full justify-between">
                    {selectedMedicines.length > 0 ? `${selectedMedicines.length} medicine(s) selected` : "Search and select medicines"}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-[360px] p-0">
                  <Command>
                    <CommandInput placeholder="Search medicines..." />
                    <CommandList>
                      <CommandEmpty>No medicine found.</CommandEmpty>
                      <CommandGroup>
                        {medicines.map((medicine) => (
                          <CommandItem key={medicine.id} value={`${medicine.name} ${medicine.timesPerDay} ${medicine.unit}`} onSelect={() => toggleMedicineSelection(medicine.id)}>
                            <Check className={cn("mr-2 h-4 w-4", selectedMedicineIds.includes(medicine.id) ? "opacity-100" : "opacity-0")} />
                            <span>{medicine.name}</span>
                            <span className="ml-auto text-xs text-neutral-500">{medicine.timesPerDay} • {medicine.unit}</span>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>

              <div className="flex flex-wrap gap-2">
                {selectedMedicines.length === 0 ? (
                  <p className="text-sm text-neutral-500">No medicines selected.</p>
                ) : (
                  selectedMedicines.map((medicine) => (
                    <span key={medicine.id} className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-3 py-1 text-xs text-neutral-700">
                      <span>{medicine.name} ({medicine.timesPerDay}, {medicine.unit})</span>
                      <span className="inline-flex items-center gap-1">
                        <span>Qty</span>
                        <Input
                          type="number"
                          min="1"
                          step="1"
                          value={medicineQtyById[medicine.id] ?? 1}
                          onChange={(event) => setMedicineQuantity(medicine.id, Number(event.target.value))}
                          className="h-7 w-16"
                        />
                      </span>
                      <button type="button" onClick={() => toggleMedicineSelection(medicine.id)} className="text-neutral-500 hover:text-neutral-700" aria-label={`Remove ${medicine.name}`}>
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <Label>Add Treatments</Label>
              <p className="mt-1 text-xs text-neutral-500">Use the combobox to search and add treatment procedures.</p>
            </div>

            <Dialog open={quickAddTreatmentOpen} onOpenChange={setQuickAddTreatmentOpen}>
              <DialogTrigger asChild>
                <Button type="button" variant="outline" size="sm">Quick Add Treatment</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Treatment</DialogTitle>
                  <DialogDescription>Create a treatment directly from the OPD visit form.</DialogDescription>
                </DialogHeader>

                <form action={quickTreatmentAction} className="space-y-4">
                  <div className="space-y-1">
                    <Label htmlFor={`quick-treatment-name-${queueEntryId}`}>Name</Label>
                    <Input id={`quick-treatment-name-${queueEntryId}`} name="name" placeholder="Treatment name" />
                    <FieldError message={quickTreatmentState.errors?.name?.[0]} />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`quick-treatment-price-${queueEntryId}`}>Price</Label>
                    <Input id={`quick-treatment-price-${queueEntryId}`} name="price" type="number" min="0" step="0.01" placeholder="0" />
                    <FieldError message={quickTreatmentState.errors?.price?.[0]} />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`quick-treatment-description-${queueEntryId}`}>Description</Label>
                    <Textarea id={`quick-treatment-description-${queueEntryId}`} name="description" rows={2} placeholder="Optional" />
                    <FieldError message={quickTreatmentState.errors?.description?.[0]} />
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
            <p className="text-sm text-neutral-500">No treatments configured in setup yet.</p>
          ) : (
            <div className="space-y-3">
              <Popover open={treatmentComboboxOpen} onOpenChange={setTreatmentComboboxOpen}>
                <PopoverTrigger asChild>
                  <Button type="button" variant="outline" role="combobox" aria-expanded={treatmentComboboxOpen} className="w-full justify-between">
                    {selectedTreatments.length > 0 ? `${selectedTreatments.length} treatment(s) selected` : "Search and select treatments"}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-[360px] p-0">
                  <Command>
                    <CommandInput placeholder="Search treatments..." />
                    <CommandList>
                      <CommandEmpty>No treatment found.</CommandEmpty>
                      <CommandGroup>
                        {treatments.map((treatment) => (
                          <CommandItem key={treatment.id} value={treatment.name} onSelect={() => toggleTreatmentSelection(treatment.id)}>
                            <Check className={cn("mr-2 h-4 w-4", selectedTreatmentIds.includes(treatment.id) ? "opacity-100" : "opacity-0")} />
                            <span>{treatment.name}</span>
                            <span className="ml-auto text-xs text-neutral-500">{formatCurrency(treatment.price)}</span>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>

              <div className="flex flex-wrap gap-2">
                {selectedTreatments.length === 0 ? (
                  <p className="text-sm text-neutral-500">No treatments selected.</p>
                ) : (
                  selectedTreatments.map((treatment) => (
                    <span key={treatment.id} className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-3 py-1 text-xs text-neutral-700">
                      {treatment.name} ({formatCurrency(treatment.price)})
                      <button type="button" onClick={() => toggleTreatmentSelection(treatment.id)} className="text-neutral-500 hover:text-neutral-700" aria-label={`Remove ${treatment.name}`}>
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>

              {selectedTreatments.length > 0 ? (
                <div className="rounded-lg border border-neutral-200 bg-white p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-medium text-neutral-900">Treatment Bill Preview</p>
                    <p className="text-sm font-semibold text-neutral-900">{formatCurrency(selectedTreatmentTotal)}</p>
                  </div>
                  <ul className="space-y-1 text-xs text-neutral-600">
                    {selectedTreatments.map((treatment) => (
                      <li key={`bill-${treatment.id}`} className="flex items-center justify-between">
                        <span>{treatment.name}</span>
                        <span>{formatCurrency(treatment.price)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-neutral-500">
                    On checkout, this amount is saved to the bill record for this visit.
                  </p>
                </div>
              ) : null}
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <Label>Wound Images</Label>
              <p className="mt-1 text-xs text-neutral-500">
                Capture photos one by one with the camera. Each click adds a new image to the visit.
              </p>
            </div>

            <div className="flex gap-2">
              {isCameraActive ? (
                <Button type="button" variant="outline" onClick={stopCamera}>
                  Stop Camera
                </Button>
              ) : (
                <Button type="button" onClick={startCamera}>
                  Start Camera
                </Button>
              )}
              <Button type="button" variant="outline" onClick={capturePhoto} disabled={!isCameraActive}>
                Capture Photo
              </Button>
            </div>
          </div>

          <div>
            <Label htmlFor={`woundImages-${queueEntryId}`}>Add From Device</Label>
            <Input
              id={`woundImages-${queueEntryId}`}
              name="woundImages"
              type="file"
              accept="image/*"
              multiple
            />
            <p className="mt-1 text-xs text-neutral-500">
              Pick one or more photos from the device gallery. These will be combined with captured camera photos.
            </p>
          </div>

          {cameraError ? <p className="text-sm text-red-600">{cameraError}</p> : null}

          {isCameraActive ? (
            <div className="overflow-hidden rounded-xl border border-neutral-200 bg-black">
              <video ref={videoRef} autoPlay playsInline muted className="h-72 w-full object-cover" />
            </div>
          ) : (
            <div className="flex h-72 items-center justify-center rounded-xl border border-neutral-200 bg-white text-sm text-neutral-500">
              Camera is off. Start the camera to capture wound images.
            </div>
          )}

          {capturedImages.length > 0 ? (
            <div className="space-y-2">
              <p className="text-sm font-medium text-neutral-900">Captured Photos ({capturedImages.length})</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {capturedImages.map((image, index) => (
                  <figure key={image.name} className="overflow-hidden rounded-lg border border-neutral-200 bg-white">
                    <Image
                      src={image.dataUrl}
                      alt={image.name}
                      width={640}
                      height={240}
                      unoptimized
                      className="h-36 w-full object-cover"
                    />
                    <figcaption className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-neutral-500">
                      <span className="truncate">{image.name}</span>
                      <button
                        type="button"
                        onClick={() => removeCapturedImage(index)}
                        className="font-medium text-red-600 hover:text-red-700"
                      >
                        Remove
                      </button>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        {state.message ? (
          <p className={state.success ? "text-sm text-green-700" : "text-sm text-red-600"}>{state.message}</p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={downloadPrescriptionFromForm} disabled={selectedMedicines.length === 0}>
            Download Prescription PDF
          </Button>
          <Button type="button" variant="outline" onClick={downloadTreatmentBillFromForm} disabled={selectedTreatments.length === 0}>
            Download Treatment Bill PDF
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving visit..." : "Save Visit & Checkout"}
          </Button>
        </div>
      </form>
    </div>
  );
}
