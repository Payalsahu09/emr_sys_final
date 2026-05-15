"use client";

import { Button } from "@/components/ui/button";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import ExcelJS from "exceljs";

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

type IpdPrintActionsProps = {
  clinic: ClinicInfo | null;
  admission: {
    id: number;
    admittedAt: string;
    dischargedAt: string | null;
    dischargeSummary: string | null;
    patientName: string;
    patientAge: number;
    patientGender: string;
    patientPhone: string | null;
    ward: string;
    room: string | null;
    bedNumber: string;
    attendingDoctorName: string | null;
    prescriptions: Array<{
      name: string;
      qty: number;
      unit: string;
      timesPerDay: string;
      price: number;
    }>;
    treatmentBills: Array<{
      amount: number;
      createdAt: string;
      details: unknown;
    }>;
  };
};

export type IpdDischargePrintPayload = IpdPrintActionsProps;

type BillItem = {
  name: string;
  price: number;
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

function drawCommonPatientBlock(doc: jsPDF, props: IpdPrintActionsProps, title: string, logoDataUrl: string | null) {
  drawBrandHeader(doc, props.clinic, title, logoDataUrl);

  let y = 44;

  doc.setTextColor(14, 116, 144);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text(title, 14, y);
  y += 6;

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(`Patient: ${props.admission.patientName} (${props.admission.patientAge} / ${props.admission.patientGender})`, 14, y);
  y += 5;
  doc.text(`Phone: ${props.admission.patientPhone || "-"}`, 14, y);
  y += 5;
  doc.text(`Admission Date: ${formatDate(props.admission.admittedAt)}`, 14, y);
  y += 5;
  doc.text(
    `Location: Ward ${props.admission.ward}, Bed ${props.admission.bedNumber}${props.admission.room ? `, Room ${props.admission.room}` : ""}`,
    14,
    y,
  );
  y += 5;
  doc.text(`Doctor: ${props.admission.attendingDoctorName || "-"}`, 14, y);

  return y + 4;
}

function readBillItems(bills: IpdPrintActionsProps["admission"]["treatmentBills"]): BillItem[] {
  const items: BillItem[] = [];

  for (const bill of bills) {
    if (!bill.details || typeof bill.details !== "object") {
      continue;
    }

    const possibleItems = (bill.details as { items?: unknown }).items;

    if (!Array.isArray(possibleItems)) {
      continue;
    }

    for (const item of possibleItems) {
      if (!item || typeof item !== "object") {
        continue;
      }

      const name = (item as { name?: unknown }).name;
      const price = (item as { price?: unknown }).price;

      if (typeof name === "string" && typeof price === "number") {
        items.push({ name, price });
      }
    }
  }

  return items;
}

export function IpdPrintActions(props: IpdPrintActionsProps) {
  const treatmentTotal = props.admission.treatmentBills.reduce((sum, bill) => sum + bill.amount, 0);

  const onDownloadPrescriptionPdf = async () => {
    const [logoDataUrl, qrDataUrl] = await Promise.all([
      loadLogoDataUrl(props.clinic?.logoPath || null),
      loadQrDataUrl(props.clinic?.qrText || `IPD Prescription|Admission:${props.admission.id}|Patient:${props.admission.patientName}|Clinic:${props.clinic?.hname || "Clinic"}`),
    ]);

    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const startY = drawCommonPatientBlock(doc, props, "IPD Prescription", logoDataUrl);

    autoTable(doc, {
      startY,
      margin: { top: 48, bottom: 26, left: 14, right: 14 },
      theme: "grid",
      head: [["#", "Medicine", "Qty", "Unit", "Times/Day", "Price"]],
      body:
        props.admission.prescriptions.length > 0
          ? props.admission.prescriptions.map((prescription, index) => [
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

    drawSignatureBlock(doc, props.clinic, qrDataUrl, (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? startY + 8);
    addClosingMarks(doc, props.clinic);
    doc.save(`ipd-prescription-admission-${props.admission.id}.pdf`);
  };

  const onDownloadTreatmentBillPdf = async () => {
    const [logoDataUrl, qrDataUrl] = await Promise.all([
      loadLogoDataUrl(props.clinic?.logoPath || null),
      loadQrDataUrl(props.clinic?.qrText || `IPD Treatment Bill|Admission:${props.admission.id}|Patient:${props.admission.patientName}|Clinic:${props.clinic?.hname || "Clinic"}`),
    ]);

    const billItems = readBillItems(props.admission.treatmentBills);
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const startY = drawCommonPatientBlock(doc, props, "IPD Treatment Charge Bill", logoDataUrl);

    autoTable(doc, {
      startY,
      margin: { top: 48, bottom: 26, left: 14, right: 14 },
      theme: "grid",
      head: [["#", "Treatment", "Amount"]],
      body:
        billItems.length > 0
          ? billItems.map((item, index) => [String(index + 1), item.name, formatCurrency(item.price)])
          : props.admission.treatmentBills.length > 0
            ? props.admission.treatmentBills.map((bill, index) => [String(index + 1), `Treatment charge (${formatDate(bill.createdAt)})`, formatCurrency(bill.amount)])
            : [["", "No treatment charges recorded.", ""]],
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
    doc.text(`Total Treatment Charges: ${formatCurrency(treatmentTotal)}`, 196, finalY + 8, { align: "right" });

    drawSignatureBlock(doc, props.clinic, qrDataUrl, finalY + 14);
    addClosingMarks(doc, props.clinic);
    doc.save(`ipd-treatment-bill-admission-${props.admission.id}.pdf`);
  };

  const onDownloadDischargeSummaryPdf = async () => {
    await downloadIpdDischargeSummaryPdf(props);
  };

  const onDownloadPrescriptionExcel = async () => {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("IPD Prescription");

    // Add clinic info
    worksheet.mergeCells("A1:F1");
    const clinicNameCell = worksheet.getCell("A1");
    clinicNameCell.value = props.clinic?.hname || "Clinic";
    clinicNameCell.font = { bold: true, size: 14 };
    clinicNameCell.alignment = { horizontal: "center" };

    worksheet.mergeCells("A2:F2");
    const titleCell = worksheet.getCell("A2");
    titleCell.value = "IPD Prescription";
    titleCell.font = { bold: true, size: 12 };
    titleCell.alignment = { horizontal: "center" };

    // Patient Details Section
    worksheet.addRow([]);
    const patientRow = worksheet.addRow(["PATIENT DETAILS"]);
    patientRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "E2E8F0" } };
    });

    worksheet.addRow(["Patient Name", props.admission.patientName]);
    worksheet.addRow(["Age / Gender", `${props.admission.patientAge} / ${props.admission.patientGender}`]);
    worksheet.addRow(["Phone", props.admission.patientPhone || "-"]);
    worksheet.addRow(["Admission Date", formatDate(props.admission.admittedAt)]);
    worksheet.addRow(["Ward", props.admission.ward]);
    worksheet.addRow(["Bed", props.admission.bedNumber]);
    worksheet.addRow(["Room", props.admission.room || "-"]);
    worksheet.addRow(["Doctor", props.admission.attendingDoctorName || "-"]);

    worksheet.addRow([]);

    // Prescription Table
    const prescriptionHeaderRow = worksheet.addRow(["#", "Medicine", "Quantity", "Unit", "Times/Day", "Price"]);
    prescriptionHeaderRow.eachCell((cell, colNumber) => {
      if (colNumber <= 6) {
        cell.font = { bold: true, color: { argb: "FFFFFF" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "0E7474" } };
        cell.alignment = { horizontal: "center" };
      }
    });

    if (props.admission.prescriptions.length > 0) {
      props.admission.prescriptions.forEach((prescription, index) => {
        const row = worksheet.addRow([
          index + 1,
          prescription.name,
          prescription.qty,
          prescription.unit,
          prescription.timesPerDay,
          prescription.price,
        ]);
        row.getCell(6).numFmt = '₹#,##0.00';
      });
    } else {
      worksheet.addRow(["", "No prescriptions recorded.", "", "", "", ""]);
    }

    // Calculate total
    const totalPrice = props.admission.prescriptions.reduce((sum, p) => sum + p.price, 0);
    const totalRow = worksheet.addRow(["", "", "", "", "Total:", totalPrice]);
    totalRow.getCell(6).numFmt = '₹#,##0.00';
    totalRow.font = { bold: true };

    // Column widths
    worksheet.getColumn(1).width = 8;
    worksheet.getColumn(2).width = 30;
    worksheet.getColumn(3).width = 12;
    worksheet.getColumn(4).width = 10;
    worksheet.getColumn(5).width = 12;
    worksheet.getColumn(6).width = 15;

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ipd-prescription-admission-${props.admission.id}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const onDownloadTreatmentBillExcel = async () => {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("IPD Treatment Bill");

    worksheet.mergeCells("A1:D1");
    const clinicNameCell = worksheet.getCell("A1");
    clinicNameCell.value = props.clinic?.hname || "Clinic";
    clinicNameCell.font = { bold: true, size: 14 };
    clinicNameCell.alignment = { horizontal: "center" };

    worksheet.mergeCells("A2:D2");
    const titleCell = worksheet.getCell("A2");
    titleCell.value = "IPD Treatment Charge Bill";
    titleCell.font = { bold: true, size: 12 };
    titleCell.alignment = { horizontal: "center" };

    worksheet.addRow([]);
    const patientRow = worksheet.addRow(["PATIENT DETAILS"]);
    patientRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "E2E8F0" } };
    });

    worksheet.addRow(["Patient Name", props.admission.patientName]);
    worksheet.addRow(["Age / Gender", `${props.admission.patientAge} / ${props.admission.patientGender}`]);
    worksheet.addRow(["Phone", props.admission.patientPhone || "-"]);
    worksheet.addRow(["Admission Date", formatDate(props.admission.admittedAt)]);
    worksheet.addRow(["Ward", props.admission.ward]);
    worksheet.addRow(["Bed", props.admission.bedNumber]);
    worksheet.addRow(["Doctor", props.admission.attendingDoctorName || "-"]);

    worksheet.addRow([]);

    const billHeaderRow = worksheet.addRow(["#", "Treatment", "Date", "Amount"]);
    billHeaderRow.eachCell((cell, colNumber) => {
      if (colNumber <= 4) {
        cell.font = { bold: true, color: { argb: "FFFFFF" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "0E7474" } };
        cell.alignment = { horizontal: "center" };
      }
    });

    const treatmentTotal = props.admission.treatmentBills.reduce((sum, bill) => sum + bill.amount, 0);

    if (props.admission.treatmentBills.length > 0) {
      props.admission.treatmentBills.forEach((bill, index) => {
        const row = worksheet.addRow([
          index + 1,
          `Treatment charge`,
          formatDate(bill.createdAt),
          bill.amount,
        ]);
        row.getCell(4).numFmt = '₹#,##0.00';
      });
    } else {
      worksheet.addRow(["", "No treatment charges recorded.", "", ""]);
    }

    const totalRow = worksheet.addRow(["", "", "Total:", treatmentTotal]);
    totalRow.getCell(4).numFmt = '₹#,##0.00';
    totalRow.font = { bold: true };

    worksheet.getColumn(1).width = 8;
    worksheet.getColumn(2).width = 35;
    worksheet.getColumn(3).width = 18;
    worksheet.getColumn(4).width = 15;

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ipd-treatment-bill-admission-${props.admission.id}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const onDownloadDischargeSummaryExcel = async () => {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("IPD Discharge Summary");

    worksheet.mergeCells("A1:B1");
    const clinicNameCell = worksheet.getCell("A1");
    clinicNameCell.value = props.clinic?.hname || "Clinic";
    clinicNameCell.font = { bold: true, size: 14 };
    clinicNameCell.alignment = { horizontal: "center" };

    worksheet.mergeCells("A2:B2");
    const titleCell = worksheet.getCell("A2");
    titleCell.value = "IPD Discharge Summary";
    titleCell.font = { bold: true, size: 12 };
    titleCell.alignment = { horizontal: "center" };

    worksheet.addRow([]);
    const patientRow = worksheet.addRow(["PATIENT DETAILS"]);
    patientRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "E2E8F0" } };
    });

    worksheet.addRow(["Patient Name", props.admission.patientName]);
    worksheet.addRow(["Age / Gender", `${props.admission.patientAge} / ${props.admission.patientGender}`]);
    worksheet.addRow(["Phone", props.admission.patientPhone || "-"]);
    worksheet.addRow(["Address", "-"]);
    worksheet.addRow(["Admission Date", formatDate(props.admission.admittedAt)]);
    worksheet.addRow(["Discharge Date", props.admission.dischargedAt ? formatDate(props.admission.dischargedAt) : "Not discharged yet"]);
    worksheet.addRow(["Ward", props.admission.ward]);
    worksheet.addRow(["Bed", props.admission.bedNumber]);
    worksheet.addRow(["Room", props.admission.room || "-"]);
    worksheet.addRow(["Doctor", props.admission.attendingDoctorName || "-"]);
    worksheet.addRow(["Status", props.admission.dischargedAt ? "DISCHARGED" : "ADMITTED"]);

    worksheet.addRow([]);

    const treatmentTotal = props.admission.treatmentBills.reduce((sum, bill) => sum + bill.amount, 0);
    const summaryRow = worksheet.addRow(["DISCHARGE SUMMARY"]);
    summaryRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "E2E8F0" } };
    });

    worksheet.addRow(["Treatment Charges Total", treatmentTotal]);
    worksheet.getCell("B" + worksheet.rowCount).numFmt = '₹#,##0.00';
    worksheet.getCell("B" + worksheet.rowCount).font = { bold: true };

    worksheet.addRow([]);
    worksheet.addRow(["Summary Details"]);
    const summaryText = props.admission.dischargeSummary || "Discharge summary is not available yet.";
    const summaryCell = worksheet.addRow([summaryText]);
    summaryCell.getCell(1).alignment = { wrapText: true };
    worksheet.getRow(worksheet.rowCount).height = 100;

    worksheet.getColumn(1).width = 25;
    worksheet.getColumn(2).width = 50;

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ipd-discharge-summary-admission-${props.admission.id}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" onClick={onDownloadPrescriptionPdf}>
        Prescription PDF
      </Button>
      <Button type="button" variant="outline" onClick={onDownloadPrescriptionExcel}>
        Prescription Excel
      </Button>
      <Button type="button" variant="outline" onClick={onDownloadTreatmentBillPdf}>
        Treatment Bill PDF
      </Button>
      <Button type="button" variant="outline" onClick={onDownloadTreatmentBillExcel}>
        Treatment Bill Excel
      </Button>
      <Button type="button" variant="outline" onClick={onDownloadDischargeSummaryPdf}>
        Discharge Summary PDF
      </Button>
      <Button type="button" variant="outline" onClick={onDownloadDischargeSummaryExcel}>
        Discharge Summary Excel
      </Button>
    </div>
  );
}

export async function downloadIpdDischargeSummaryPdf(props: IpdDischargePrintPayload) {
  const [logoDataUrl, qrDataUrl] = await Promise.all([
    loadLogoDataUrl(props.clinic?.logoPath || null),
    loadQrDataUrl(props.clinic?.qrText || `IPD Discharge Summary|Admission:${props.admission.id}|Patient:${props.admission.patientName}|Clinic:${props.clinic?.hname || "Clinic"}`),
  ]);

  const treatmentTotal = props.admission.treatmentBills.reduce((sum, bill) => sum + bill.amount, 0);
  const dischargeTitle = props.admission.dischargedAt ? "Discharge Summary" : "Provisional Discharge Summary";

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = drawCommonPatientBlock(doc, props, "IPD Final Discharge Summary", logoDataUrl);

  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`Status: ${props.admission.dischargedAt ? "DISCHARGED" : "ADMITTED"}`, 14, y);
  y += 5;
  doc.text(dischargeTitle, 14, y);
  y += 8;

  doc.setFont("helvetica", "bold");
  doc.text("Treatment Charges Total", 14, y);
  doc.text(formatCurrency(treatmentTotal), 196, y, { align: "right" });
  y += 8;

  doc.setFont("helvetica", "bold");
  doc.text("Discharge Summary", 14, y);
  y += 5;
  doc.setFont("helvetica", "normal");

  const summaryText = props.admission.dischargeSummary || "Discharge summary is not available yet.";
  const wrapped = doc.splitTextToSize(summaryText, 182);
  doc.text(wrapped, 14, y);

  const blockY = y + wrapped.length * 4 + 8;
  drawSignatureBlock(doc, props.clinic, qrDataUrl, blockY);
  addClosingMarks(doc, props.clinic);
  doc.save(`ipd-discharge-summary-admission-${props.admission.id}.pdf`);
}
