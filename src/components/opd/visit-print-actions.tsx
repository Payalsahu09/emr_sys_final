"use client";

import { Button } from "@/components/ui/button";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";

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

type PatientInfo = {
  name: string;
  age: number;
  gender: string;
  phone: string | null;
};

type VisitInfo = {
  id: number;
  visitDateIso: string;
  doctorName: string;
  prescriptions: Array<{
    name: string;
    qty: number;
    unit: string;
    timesPerDay: string;
    price: number;
  }>;
  treatments: Array<{
    name: string;
    price: number;
  }>;
};

type VisitPrintActionsProps = {
  clinic: ClinicInfo | null;
  patient: PatientInfo;
  visit: VisitInfo;
};

function formatCurrency(value: number): string {
  return `Rs. ${new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
  }).format(value)}`;
}

function formatDate(valueIso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(valueIso));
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

function drawBrandHeader(doc: jsPDF, clinic: ClinicInfo | null, title: string, logoDataUrl: string | null) {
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

function drawBrandFooter(doc: jsPDF, clinic: ClinicInfo | null, pageNumber: number) {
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

function drawSignatureBlock(doc: jsPDF, clinic: ClinicInfo | null, qrDataUrl: string, y: number) {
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

function addClosingMarks(doc: jsPDF, clinic: ClinicInfo | null) {
  const pageCount = doc.getNumberOfPages();

  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    doc.setPage(pageNumber);
    drawBrandFooter(doc, clinic, pageNumber);
  }
}

function buildPdfHeader(doc: jsPDF, clinic: ClinicInfo | null, patient: PatientInfo, visit: VisitInfo, title: string, logoDataUrl: string | null) {
  drawBrandHeader(doc, clinic, title, logoDataUrl);

  let y = 44;

  doc.setTextColor(14, 116, 144);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text(title, 14, y);
  y += 6;

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(`Patient: ${patient.name} (${patient.age} / ${patient.gender})`, 14, y);
  y += 5;
  doc.text(`Phone: ${patient.phone || "-"}`, 14, y);
  y += 5;
  doc.text(`Visit Date: ${formatDate(visit.visitDateIso)}`, 14, y);
  y += 5;
  doc.text(`Doctor: ${visit.doctorName}`, 14, y);

  return y + 4;
}

export function VisitPrintActions({ clinic, patient, visit }: VisitPrintActionsProps) {
  const onDownloadPrescriptionPdf = async () => {
    const [logoDataUrl, qrDataUrl] = await Promise.all([
      loadLogoDataUrl(clinic?.logoPath || null),
      loadQrDataUrl(clinic?.qrText || `Prescription|Visit:${visit.id}|Patient:${patient.name}|Date:${visit.visitDateIso}|Clinic:${clinic?.hname || "Clinic"}`),
    ]);

    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const startY = buildPdfHeader(doc, clinic, patient, visit, "Prescription", logoDataUrl);

    autoTable(doc, {
      startY,
      margin: { top: 48, bottom: 26, left: 14, right: 14 },
      theme: "grid",
      head: [["#", "Medicine", "Qty", "Unit", "Times/Day", "Price"]],
      body:
        visit.prescriptions.length > 0
          ? visit.prescriptions.map((prescription, index) => [
              String(index + 1),
              prescription.name,
              String(prescription.qty),
              prescription.unit,
              prescription.timesPerDay,
              formatCurrency(prescription.price),
            ])
          : [["", "No prescriptions recorded.", "", "", "", ""]],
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

    drawSignatureBlock(doc, clinic, qrDataUrl, (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? startY + 6);
    addClosingMarks(doc, clinic);
    doc.save(`prescription-visit-${visit.id}.pdf`);
  };

  const onDownloadTreatmentBillPdf = async () => {
    const [logoDataUrl, qrDataUrl] = await Promise.all([
      loadLogoDataUrl(clinic?.logoPath || null),
      loadQrDataUrl(clinic?.qrText || `Treatment Bill|Visit:${visit.id}|Patient:${patient.name}|Date:${visit.visitDateIso}|Clinic:${clinic?.hname || "Clinic"}`),
    ]);

    const treatmentTotal = visit.treatments.reduce((sum, treatment) => sum + treatment.price, 0);
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const startY = buildPdfHeader(doc, clinic, patient, visit, "Treatment Bill", logoDataUrl);

    autoTable(doc, {
      startY,
      margin: { top: 48, bottom: 26, left: 14, right: 14 },
      theme: "grid",
      head: [["#", "Treatment", "Amount"]],
      body:
        visit.treatments.length > 0
          ? visit.treatments.map((treatment, index) => [String(index + 1), treatment.name, formatCurrency(treatment.price)])
          : [["", "No treatments recorded.", ""]],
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

    const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? startY;
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(`Total: ${formatCurrency(treatmentTotal)}`, 196, finalY + 8, { align: "right" });

    drawSignatureBlock(doc, clinic, qrDataUrl, finalY + 14);
    addClosingMarks(doc, clinic);
    doc.save(`treatment-bill-visit-${visit.id}.pdf`);
  };

  return (
    <div className="flex gap-2">
      <Button type="button" variant="outline" size="sm" onClick={onDownloadPrescriptionPdf}>
        Download Prescription PDF
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={onDownloadTreatmentBillPdf}>
        Download Treatment Bill PDF
      </Button>
    </div>
  );
}
