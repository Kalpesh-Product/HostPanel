// @ts-nocheck
import PDFDocument from "pdfkit";

/**
 * Client-invoice PDF.
 *
 * An invoice is a legal document, so this renderer is deliberately plain and
 * deterministic: no logo fetch, no remote font, no network call. It prints what
 * the invoice record already stores (server-recomputed line items and totals)
 * so the paper can never disagree with the ledger.
 */

const PAGE = { width: 595.28, height: 841.89, margin: 40 };
const INK = "#0F172A";
const MUTED = "#64748B";
const BORDER = "#E2E8F0";
const BRAND = "#1D4ED8";
const SOFT = "#F8FAFC";

function text(value, fallback = "") {
  const raw = value === null || value === undefined ? "" : String(value);
  const trimmed = raw.trim();
  return trimmed || fallback;
}

function money(value, symbol) {
  const amount = Number(value || 0);
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${symbol}${safe.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function dateLabel(value) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export async function buildInvoicePdfBuffer(payload) {
  const invoice = payload?.invoice || {};
  const symbol = text(payload?.currencySymbol, "₹");
  const companyName = text(payload?.workspaceName, "Host Panel");
  const companyAddress = text(payload?.workspaceAddress);
  const items = Array.isArray(invoice?.lineItems) ? invoice.lineItems : [];
  const allPayments = Array.isArray(invoice?.payments) ? invoice.payments : [];
  const payments = allPayments.filter((payment) => payment?.voided !== true);
  const voidedPayments = allPayments.filter((payment) => payment?.voided === true);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: PAGE.margin });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const leftX = PAGE.margin;
    const rightX = PAGE.width - PAGE.margin;
    const contentWidth = rightX - leftX;
    const pageBottom = PAGE.height - 70;
    let y = 0;

    // ── Header band ────────────────────────────────────────────────────────
    doc.rect(0, 0, PAGE.width, 104).fill(BRAND);
    doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(18).text(companyName, leftX, 30, { width: contentWidth * 0.55 });
    if (companyAddress) {
      doc.font("Helvetica").fontSize(8).fillColor("#DCE7FB").text(companyAddress, leftX, 54, { width: contentWidth * 0.55 });
    }
    doc.font("Helvetica-Bold").fontSize(20).fillColor("#FFFFFF").text("TAX INVOICE", leftX, 30, { width: contentWidth, align: "right" });
    doc
      .font("Helvetica")
      .fontSize(9.5)
      .fillColor("#DCE7FB")
      .text(text(invoice?.invoiceNumber, "Draft"), leftX, 58, { width: contentWidth, align: "right" });
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#DCE7FB")
      .text(text(invoice?.displayStatus, text(invoice?.status, "Draft")), leftX, 74, { width: contentWidth, align: "right" });

    y = 128;

    // ── Meta + bill-to ────────────────────────────────────────────────────
    const metaFields = [
      { label: "ISSUE DATE", value: text(invoice?.issueDateLabel, dateLabel(invoice?.issueDate)) },
      { label: "DUE DATE", value: text(invoice?.dueDateLabel, dateLabel(invoice?.dueDate)) },
      { label: "PERIOD", value: text(invoice?.periodLabel, "—") },
      { label: "PLACE OF SUPPLY", value: text(invoice?.placeOfSupply, "—") },
    ];
    const metaWidth = contentWidth / 4;
    metaFields.forEach((field, index) => {
      doc.font("Helvetica").fontSize(7).fillColor(MUTED).text(field.label, leftX + index * metaWidth, y, { width: metaWidth - 6 });
      doc.font("Helvetica-Bold").fontSize(9).fillColor(INK).text(field.value, leftX + index * metaWidth, y + 11, { width: metaWidth - 6 });
    });

    y += 40;
    doc.moveTo(leftX, y).lineTo(rightX, y).lineWidth(0.7).strokeColor(BORDER).stroke();
    y += 14;

    doc.font("Helvetica").fontSize(7).fillColor(MUTED).text("BILL TO", leftX, y);
    doc.font("Helvetica-Bold").fontSize(11).fillColor(INK).text(text(invoice?.customerName, "Customer"), leftX, y + 12, {
      width: contentWidth * 0.55,
    });
    let billToY = y + 28;
    const billLines = [
      invoice?.billingAddress,
      invoice?.customerGstin ? `GSTIN: ${invoice.customerGstin}` : "",
    ].filter((line) => text(line));
    billLines.forEach((line) => {
      doc.font("Helvetica").fontSize(8.5).fillColor(MUTED).text(text(line), leftX, billToY, { width: contentWidth * 0.55 });
      billToY += 12;
    });

    // Balance box on the right of the bill-to block.
    const boxWidth = contentWidth * 0.34;
    const boxX = rightX - boxWidth;
    doc.rect(boxX, y, boxWidth, 54).fill(SOFT);
    doc.rect(boxX, y, boxWidth, 54).lineWidth(0.7).strokeColor(BORDER).stroke();
    doc.font("Helvetica").fontSize(7).fillColor(MUTED).text("AMOUNT DUE", boxX + 12, y + 10);
    doc
      .font("Helvetica-Bold")
      .fontSize(15)
      .fillColor(Number(invoice?.balance || 0) > 0 ? INK : "#047857")
      .text(money(invoice?.balance, symbol), boxX + 12, y + 24, { width: boxWidth - 24 });

    y = Math.max(billToY, y + 62) + 12;

    // ── Line item table ───────────────────────────────────────────────────
    const columns = [
      { key: "description", label: "DESCRIPTION", width: contentWidth * 0.40, align: "left" },
      { key: "hsnSac", label: "HSN/SAC", width: contentWidth * 0.11, align: "left" },
      { key: "quantity", label: "QTY", width: contentWidth * 0.08, align: "right" },
      { key: "rate", label: "RATE", width: contentWidth * 0.14, align: "right" },
      { key: "taxPercent", label: "TAX %", width: contentWidth * 0.08, align: "right" },
      { key: "amount", label: "AMOUNT", width: contentWidth * 0.19, align: "right" },
    ];

    const drawTableHead = () => {
      doc.rect(leftX, y, contentWidth, 22).fill("#EFF4FF");
      let cursorX = leftX;
      columns.forEach((column) => {
        doc
          .font("Helvetica-Bold")
          .fontSize(7.2)
          .fillColor(BRAND)
          .text(column.label, cursorX + 6, y + 8, { width: column.width - 12, align: column.align });
        cursorX += column.width;
      });
      y += 22;
    };

    drawTableHead();

    if (!items.length) {
      doc.font("Helvetica").fontSize(9).fillColor(MUTED).text("No line items recorded on this invoice.", leftX + 6, y + 8);
      y += 26;
    }

    items.forEach((item, index) => {
      const description = text(item?.description, "Item");
      const descriptionHeight = doc.font("Helvetica").fontSize(8.5).heightOfString(description, { width: columns[0].width - 12 });
      const rowHeight = Math.max(22, descriptionHeight + 10);
      if (y + rowHeight > pageBottom) {
        doc.addPage();
        y = PAGE.margin;
        drawTableHead();
      }
      if (index % 2 === 1) doc.rect(leftX, y, contentWidth, rowHeight).fill(SOFT);
      const values = [
        description,
        text(item?.hsnSac, "—"),
        String(Number(item?.quantity || 0)),
        money(item?.rate, symbol),
        `${Number(item?.taxPercent || 0)}%`,
        money(item?.amount, symbol),
      ];
      let cursorX = leftX;
      columns.forEach((column, columnIndex) => {
        doc
          .font(columnIndex === 0 ? "Helvetica-Bold" : "Helvetica")
          .fontSize(8.5)
          .fillColor(INK)
          .text(values[columnIndex], cursorX + 6, y + 7, { width: column.width - 12, align: column.align });
        cursorX += column.width;
      });
      y += rowHeight;
    });

    y += 6;
    doc.moveTo(leftX, y).lineTo(rightX, y).lineWidth(0.7).strokeColor(BORDER).stroke();
    y += 16;

    // ── Totals ────────────────────────────────────────────────────────────
    if (y + 96 > pageBottom) {
      doc.addPage();
      y = PAGE.margin;
    }
    const totalsX = rightX - contentWidth * 0.42;
    const totalsWidth = contentWidth * 0.42;
    const totalRows = [
      { label: "Subtotal", value: money(invoice?.subtotal, symbol) },
      { label: "Tax", value: money(invoice?.taxTotal, symbol) },
      { label: "Total", value: money(invoice?.total, symbol), strong: true },
      { label: "Collected", value: money(invoice?.paidAmount, symbol) },
      { label: "Balance due", value: money(invoice?.balance, symbol), strong: true },
    ];
    totalRows.forEach((row) => {
      doc.font(row.strong ? "Helvetica-Bold" : "Helvetica").fontSize(row.strong ? 9.5 : 8.5).fillColor(row.strong ? INK : MUTED);
      doc.text(row.label, totalsX, y, { width: totalsWidth * 0.55 });
      doc.text(row.value, totalsX + totalsWidth * 0.55, y, { width: totalsWidth * 0.45, align: "right" });
      y += row.strong ? 16 : 13;
    });

    // ── Payments received ─────────────────────────────────────────────────
    y += 10;
    if (payments.length) {
      if (y + 40 + payments.length * 14 > pageBottom) {
        doc.addPage();
        y = PAGE.margin;
      }
      doc.font("Helvetica-Bold").fontSize(8).fillColor(BRAND).text("PAYMENTS RECEIVED", leftX, y);
      y += 13;
      payments.forEach((payment) => {
        doc.font("Helvetica").fontSize(8).fillColor(INK);
        const label = `${text(payment?.paidOnLabel, dateLabel(payment?.paidOn))}  ·  ${text(payment?.method, "—")}${
          text(payment?.reference) ? `  ·  Ref ${text(payment?.reference)}` : ""
        }`;
        doc.text(label, leftX, y, { width: contentWidth * 0.7 });
        doc.text(money(payment?.amount, symbol), rightX - contentWidth * 0.22, y, { width: contentWidth * 0.22, align: "right" });
        y += 13;
      });
    }
    if (voidedPayments.length) {
      doc.font("Helvetica").fontSize(7).fillColor(MUTED).text(`${voidedPayments.length} voided payment(s) excluded from the balance.`, leftX, y);
      y += 12;
    }

    // ── Notes + footer ────────────────────────────────────────────────────
    if (text(invoice?.notes)) {
      y += 6;
      if (y + 40 > pageBottom) {
        doc.addPage();
        y = PAGE.margin;
      }
      doc.font("Helvetica-Bold").fontSize(7.5).fillColor(MUTED).text("NOTES", leftX, y);
      doc.font("Helvetica").fontSize(8).fillColor(INK).text(text(invoice.notes), leftX, y + 11, { width: contentWidth * 0.62 });
      y += 30;
    }

    doc
      .font("Helvetica")
      .fontSize(7)
      .fillColor(MUTED)
      .text(
        `Generated ${new Date().toLocaleString("en-GB")} · ${
          text(invoice?.createdByName) ? `Raised by ${text(invoice.createdByName)}` : companyName
        } · Amounts in ${symbol}`,
        leftX,
        PAGE.height - 52,
        { width: contentWidth, align: "center" },
      );

    doc.end();
  });
}
