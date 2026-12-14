/**
 * Printable payment voucher.
 *
 * Opens a self-contained print window (no app chrome, no route change) so the
 * paper copy matches the recorded expense exactly. Deliberately dependency-free
 * and driven only by data the page already loaded: a voucher is a document, not
 * a second source of truth, so nothing here recalculates or "improves" a number.
 */

export interface VoucherInvoiceLine {
  invoiceNumber?: string;
  amount?: number;
  uploadedAtLabel?: string;
}

export interface VoucherPrintPayload {
  companyName?: string;
  department?: string;
  fiscalYear?: string;
  monthLabel?: string;
  voucherNo?: string;
  title: string;
  description?: string;
  vendorName?: string;
  vendorGstin?: string;
  vendorAddress?: string;
  projectedAmount?: number;
  actualAmount?: number;
  paymentStatus?: string;
  invoices?: VoucherInvoiceLine[];
  currencySymbol?: string;
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function money(value: unknown, symbol: string): string {
  const amount = Number(value || 0);
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${symbol}${safe.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function printPaymentVoucher(payload: VoucherPrintPayload): boolean {
  const symbol = payload.currencySymbol || "₹";
  const invoices = Array.isArray(payload.invoices) ? payload.invoices : [];
  const totalInvoiced = invoices.reduce((sum, invoice) => sum + Number(invoice.amount || 0), 0);

  const row = (label: string, value: string) =>
    `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`;

  const invoiceRows = invoices.length
    ? invoices
        .map(
          (invoice, index) =>
            `<tr><td>${index + 1}</td><td>${escapeHtml(invoice.invoiceNumber || "—")}</td><td>${escapeHtml(
              invoice.uploadedAtLabel || "—",
            )}</td><td class="num">${escapeHtml(money(invoice.amount, symbol))}</td></tr>`,
        )
        .join("")
    : `<tr><td colspan="4" class="muted">No vendor invoice attached to this expense.</td></tr>`;

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(payload.voucherNo || "Payment Voucher")}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Arial, sans-serif; color: #0F172A; margin: 28px; font-size: 12px; }
  .frame { border: 1.5px solid #0F172A; padding: 18px 20px 22px; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1.5px solid #0F172A; padding-bottom: 10px; }
  .company { font-size: 16px; font-weight: 700; letter-spacing: .02em; }
  .company small { display: block; font-size: 9px; font-weight: 400; color: #475569; letter-spacing: .16em; text-transform: uppercase; margin-top: 3px; }
  .doc { text-align: right; }
  .doc strong { display: block; font-size: 14px; letter-spacing: .12em; text-transform: uppercase; }
  .doc span { font-size: 10px; color: #475569; }
  table { width: 100%; border-collapse: collapse; }
  .meta { margin-top: 14px; }
  .meta th { text-align: left; width: 130px; font-size: 9px; letter-spacing: .12em; text-transform: uppercase; color: #475569; padding: 5px 0; font-weight: 600; vertical-align: top; }
  .meta td { padding: 5px 0; font-size: 11.5px; font-weight: 600; }
  .section { margin-top: 16px; }
  .section h4 { font-size: 9px; letter-spacing: .14em; text-transform: uppercase; color: #1D4ED8; margin: 0 0 6px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .box { border: 1px solid #CBD5E1; padding: 9px 11px; }
  .box .k { font-size: 8.5px; letter-spacing: .12em; text-transform: uppercase; color: #64748B; }
  .box .v { font-size: 13px; font-weight: 700; margin-top: 3px; }
  .amounts td, .amounts th { border: 1px solid #CBD5E1; padding: 7px 9px; font-size: 10.5px; }
  .amounts th { text-align: left; background: #EFF4FF; font-size: 9px; letter-spacing: .1em; text-transform: uppercase; color: #1D4ED8; }
  .amounts .num { text-align: right; font-variant-numeric: tabular-nums; }
  .amounts tfoot td { font-weight: 700; background: #F8FAFC; }
  .muted { color: #64748B; }
  .sign { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-top: 34px; }
  .sign div { border-top: 1px solid #0F172A; padding-top: 6px; font-size: 9px; letter-spacing: .1em; text-transform: uppercase; color: #475569; }
  .foot { margin-top: 14px; font-size: 8.5px; color: #64748B; display: flex; justify-content: space-between; }
  @page { size: A4; margin: 12mm; }
</style>
</head>
<body>
  <div class="frame">
    <div class="head">
      <div class="company">
        ${escapeHtml(payload.companyName || "WONO Host Panel")}
        <small>Finance · Payment Voucher</small>
      </div>
      <div class="doc">
        <strong>Payment Voucher</strong>
        <span>${escapeHtml(payload.voucherNo || "—")}</span><br />
        <span>${escapeHtml(payload.monthLabel || "")}${payload.fiscalYear ? ` · FY ${escapeHtml(payload.fiscalYear)}` : ""}</span>
      </div>
    </div>

    <table class="meta">
      ${row("Department", payload.department || "—")}
      ${row("Expense", payload.title || "—")}
      ${row("Vendor", payload.vendorName || "—")}
      ${row("Vendor GSTIN", payload.vendorGstin || "—")}
      ${row("Payment status", payload.paymentStatus || "—")}
    </table>

    ${
      payload.description
        ? `<div class="section"><h4>Particulars</h4><div class="box">${escapeHtml(payload.description)}</div></div>`
        : ""
    }

    <div class="section">
      <h4>Amount</h4>
      <div class="grid">
        <div class="box"><div class="k">Projected budget</div><div class="v">${escapeHtml(money(payload.projectedAmount, symbol))}</div></div>
        <div class="box"><div class="k">Vendor actual</div><div class="v">${escapeHtml(money(payload.actualAmount, symbol))}</div></div>
      </div>
    </div>

    <div class="section">
      <h4>Vendor invoices</h4>
      <table class="amounts">
        <thead>
          <tr><th style="width:34px">#</th><th>Invoice no</th><th>Recorded</th><th class="num" style="width:130px">Amount</th></tr>
        </thead>
        <tbody>${invoiceRows}</tbody>
        <tfoot>
          <tr><td colspan="3">Total invoiced</td><td class="num">${escapeHtml(money(totalInvoiced, symbol))}</td></tr>
        </tfoot>
      </table>
    </div>

    <div class="sign">
      <div>Prepared by</div>
      <div>Verified by</div>
      <div>Approved by</div>
    </div>

    <div class="foot">
      <span>Generated ${escapeHtml(new Date().toLocaleString("en-GB"))}</span>
      <span>Amounts in ${escapeHtml(symbol)}</span>
    </div>
  </div>
</body>
</html>`;

  const printWindow = window.open("", "_blank", "width=880,height=1000");
  if (!printWindow) return false;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  window.setTimeout(() => {
    try {
      printWindow.print();
    } catch {
      /* The user can still print from the opened tab. */
    }
  }, 350);

  return true;
}
