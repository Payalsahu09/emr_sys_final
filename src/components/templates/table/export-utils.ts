import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as ExcelJS from "exceljs";
import { getClinicDetailsForExport } from "@/actions/setup/main";

// --- Configuration Constants ---
const COLORS = {
  PRIMARY: [41, 128, 185] as [number, number, number], // Professional Blue
  TEXT: [60, 60, 60] as [number, number, number],      // Dark Grey
  TEXT_LIGHT: [100, 100, 100] as [number, number, number], // Light Grey
  LINE: [200, 200, 200] as [number, number, number],   // Border Grey
  TABLE_HEADER: [41, 128, 185] as [number, number, number],
  TABLE_ALT_ROW: [249, 250, 251] as [number, number, number],
};

const LAYOUT = {
  MARGIN: 40,
  TOP_PADDING: 30,
  HEADER_HEIGHT: 110, // Fixed height for the header section
  LOGO_WIDTH: 100,
  LOGO_HEIGHT: 40,
};

/**
 * Helper: Load a font from public folder and convert to base64
 */
async function loadFontBase64(url: string) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();

    return new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(",")[1];
        resolve(base64);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/**
 * Helper: Register Poppins fonts in jsPDF
 * Expects fonts at /public/fonts/Poppins-Regular.ttf and /public/fonts/Poppins-Bold.ttf
 */
async function registerPoppinsFonts(doc: jsPDF) {
  try {
    const [regular, bold] = await Promise.all([
      loadFontBase64("/fonts/Poppins-Regular.ttf"),
      loadFontBase64("/fonts/Poppins-Bold.ttf"),
    ]);

    if (!regular || !bold) return false;

    doc.addFileToVFS("Poppins-Regular.ttf", regular);
    doc.addFileToVFS("Poppins-Bold.ttf", bold);

    doc.addFont("Poppins-Regular.ttf", "Poppins", "normal");
    doc.addFont("Poppins-Bold.ttf", "Poppins", "bold");
    return true;
  } catch {
    return false;
  }
}

/**
 * MAIN: Export data to a professionally styled PDF
 */
export async function exportToPDF(
  fileName: string,
  headers: string[],
  rows: (string | number)[][],
  title?: string
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "A4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // 1. Load Fonts
  const fontsLoaded = await registerPoppinsFonts(doc);
  const fontName = fontsLoaded ? "Poppins" : "helvetica";

  // 2. Fetch Clinic Data
  const clinic = await getClinicDetailsForExport().catch(() => null);

  // --- HEADER SECTION ---

  // Logo
  try {
    doc.addImage(
      "/logo.png",
      "PNG",
      LAYOUT.MARGIN,
      LAYOUT.TOP_PADDING,
      LAYOUT.LOGO_WIDTH + 20,
      LAYOUT.LOGO_HEIGHT
    );
  } catch {
    console.warn("Logo image not found or failed to load.");
  }

  // Company Info (Left Side)
  const leftTextX = LAYOUT.MARGIN + LAYOUT.LOGO_WIDTH + 22;
  let currentY = LAYOUT.TOP_PADDING + 10;

  // Company Name
  doc.setFont(fontName, "bold");
  doc.setFontSize(16);
  doc.setTextColor(...COLORS.PRIMARY);
  doc.text(clinic?.hname || "EMR", leftTextX, currentY);

  // Tagline
  currentY += 14;
  doc.setFont(fontName, "normal");
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.TEXT);
  doc.text(clinic?.tagline || "Electronic Medical Records", leftTextX, currentY);

  // Address (Wrapped)
  currentY += 12;
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.TEXT_LIGHT);
  const addressText =
    clinic?.address || "Belgaum";
  doc.text(addressText, leftTextX, currentY, { maxWidth: 280 });

  // Contact Info (Right Side - Aligned to Margin)
  const rightTextX = pageWidth - LAYOUT.MARGIN;
  let rightTextY = LAYOUT.TOP_PADDING + 10;

  doc.setTextColor(...COLORS.TEXT);
  doc.setFontSize(9);

  const drawRightLine = (text: string, isBold = false) => {
    doc.setFont(fontName, isBold ? "bold" : "normal");
    doc.text(text, rightTextX, rightTextY, { align: "right" });
    rightTextY += 12;
  };

  if (clinic?.phone) drawRightLine(`Phone: ${clinic.phone}`, true);
  else drawRightLine("Phone: +91 9845741174", true);

  drawRightLine("Email: emr@gmail.com");

  drawRightLine("www.emr.co");

  // Date
  rightTextY += 5;
  doc.setTextColor(...COLORS.PRIMARY);
  drawRightLine(`Date: ${new Date().toLocaleDateString()}`, true);

  // Divider Line
  doc.setDrawColor(...COLORS.LINE);
  doc.setLineWidth(0.5);
  doc.line(
    LAYOUT.MARGIN,
    LAYOUT.HEADER_HEIGHT - 20,
    pageWidth - LAYOUT.MARGIN,
    LAYOUT.HEADER_HEIGHT - 20
  );

  // Document Title
  if (title) {
    doc.setFont(fontName, "bold");
    doc.setFontSize(14);
    doc.setTextColor(0, 0, 0);
    doc.text(title, pageWidth / 2, LAYOUT.HEADER_HEIGHT - 20, {
      align: "center",
    });
  }

  // --- TABLE SECTION ---
  const tableStartY = title
    ? LAYOUT.HEADER_HEIGHT + 20
    : LAYOUT.HEADER_HEIGHT - 5;

  autoTable(doc, {
    startY: tableStartY,
    head: [headers],
    body: rows,
    theme: "grid", // Cleaner than striped for modern UI
    margin: { left: LAYOUT.MARGIN, right: LAYOUT.MARGIN },
    styles: {
      font: fontName,
      fontSize: 9,
      cellPadding: 6,
      valign: "middle",
      overflow: "linebreak",
      lineColor: [230, 230, 230],
      lineWidth: 0.5,
      textColor: [50, 50, 50],
    },
    headStyles: {
      fillColor: COLORS.TABLE_HEADER,
      textColor: 255,
      fontStyle: "bold",
      halign: "left",
      cellPadding: 8,
    },
    alternateRowStyles: {
      fillColor: COLORS.TABLE_ALT_ROW,
    },
    columnStyles: {
      [headers.length - 1]: { halign: 'right' }, // Right-align the last column (Amount)
    },
    didDrawPage: (data) => {
      // --- FOOTER ---
      const pageNumber = data.pageNumber;

      // Timestamp (Bottom Left)
      doc.setFontSize(8);
      doc.setTextColor(150);
      const timestamp = new Date().toLocaleString();
      doc.text(`Generated: ${timestamp}`, LAYOUT.MARGIN, pageHeight - 20);

      // Page Number (Bottom Right)
      doc.text(
        `Page ${pageNumber}`,
        pageWidth - LAYOUT.MARGIN,
        pageHeight - 20,
        { align: "right" }
      );
    },
  });

  // Save File
  const fileTimestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, -5);
  doc.save(`${fileName}_${fileTimestamp}.pdf`);
}

/**
 * MAIN: Export data to styled Excel using ExcelJS
 */
export async function exportToExcel(
  fileName: string,
  headers: string[],
  rows: (string | number)[][],
  sheetName = "Data"
) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(sheetName);
  const clinic = await getClinicDetailsForExport().catch(() => null);

  const endColumn = String.fromCharCode(65 + headers.length - 1);
  let headerRowNumber = 1;

  if (clinic) {
    sheet.mergeCells(`A1:${endColumn}1`);
    sheet.getCell("A1").value = clinic.hname;
    sheet.getCell("A1").font = { bold: true, size: 14, color: { argb: "FF2980B9" } };
    sheet.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };

    sheet.mergeCells(`A2:${endColumn}2`);
    sheet.getCell("A2").value = clinic.tagline;
    sheet.getCell("A2").font = { bold: false, size: 10, color: { argb: "FF555555" } };
    sheet.getCell("A2").alignment = { horizontal: "center", vertical: "middle" };

    sheet.mergeCells(`A3:${endColumn}3`);
    sheet.getCell("A3").value = `${clinic.address} | Phone: ${clinic.phone}`;
    sheet.getCell("A3").font = { bold: false, size: 9, color: { argb: "FF777777" } };
    sheet.getCell("A3").alignment = { horizontal: "center", vertical: "middle", wrapText: true };

    headerRowNumber = 5;
  }

  // Add Header
  const headerRow = sheet.getRow(headerRowNumber);
  headers.forEach((header, index) => {
    headerRow.getCell(index + 1).value = header;
  });
  headerRow.commit();

  // Auto Filter
  sheet.autoFilter = `A${headerRowNumber}:${endColumn}${headerRowNumber}`;

  // Style Header
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      // Convert RGB array to Hex for ExcelJS (roughly)
      fgColor: { argb: "FF2980B9" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = {
      top: { style: "thin", color: { argb: "FFDDDDDD" } },
      left: { style: "thin", color: { argb: "FFDDDDDD" } },
      bottom: { style: "thin", color: { argb: "FFDDDDDD" } },
      right: { style: "thin", color: { argb: "FFDDDDDD" } },
    };
  });

  // Add Data
  rows.forEach((r, idx) => {
    const dataRow = sheet.getRow(headerRowNumber + idx + 1);
    r.forEach((value, colIndex) => {
      dataRow.getCell(colIndex + 1).value = value;
    });
    dataRow.commit();
    const isAlt = idx % 2 === 0;
    dataRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: isAlt ? "FFF8F9FA" : "FFFFFFFF" },
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE0E0E0" } },
        left: { style: "thin", color: { argb: "FFE0E0E0" } },
        bottom: { style: "thin", color: { argb: "FFE0E0E0" } },
        right: { style: "thin", color: { argb: "FFE0E0E0" } },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: "left",
        wrapText: true,
      };
    });
  });

  // Auto-fit Columns
  sheet.columns.forEach((col) => {
    if (col && typeof col.eachCell === "function") {
      let maxLength = 10;
      col.eachCell({ includeEmpty: true }, (cell) => {
        const val = cell.value ? cell.value.toString() : "";
        if (val.length > maxLength) maxLength = val.length;
      });
      // Cap width at 40 chars
      col.width = Math.min(maxLength + 2, 40);
    }
  });

  // Write and Download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });

  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, -5);
  link.download = `${fileName}_${timestamp}.xlsx`;
  link.click();
  URL.revokeObjectURL(link.href);
}