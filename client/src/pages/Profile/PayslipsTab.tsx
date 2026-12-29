import React, { useEffect, useMemo, useState } from "react";
import { Calendar, CheckCircle2, Download, Eye, FileText, Wallet } from "lucide-react";
import { getMyPayslips } from "../../services/finance";
import PageShell from "@/components/page/PageShell";
import ModuleHeader from "@/components/page/ModuleHeader";
import MetricCardGrid, { type MetricCard } from "@/components/page/MetricCardGrid";
import DataTable from "@/components/page/DataTable";
import FilterSelect from "@/components/page/FilterSelect";
import { STATUS_PILL_BASE } from "@/lib/status-pill";

function formatCurrency(value = 0, currency = "INR"): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: String(currency || "INR").trim().toUpperCase() || "INR",
      maximumFractionDigits: 0,
    }).format(Number(value || 0));
  } catch {
    return `${currency} ${Number(value || 0).toLocaleString("en-IN")}`;
  }
}

function formatDate(value: string | undefined): string {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function ordinal(day: number): string {
  if (day % 10 === 1 && day !== 11) return `${day}st`;
  if (day % 10 === 2 && day !== 12) return `${day}nd`;
  if (day % 10 === 3 && day !== 13) return `${day}rd`;
  return `${day}th`;
}

function formatPeriodRange(p: PayslipRecord): string {
  const match = /^(\d{4})-(\d{2})$/.exec(String(p.cycleKey || ""));
  const year = match ? Number(match[1]) : Number(p.year);
  const monthIndex = match ? Number(match[2]) - 1 : new Date(`${p.monthLabel} 1, ${p.year}`).getMonth();
  if (!year || Number.isNaN(monthIndex) || monthIndex < 0) {
    return p.cycleKey || `${p.monthLabel || ""} ${p.year || ""}`.trim() || "-";
  }
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const monthShort = new Date(year, monthIndex, 1).toLocaleDateString("en-IN", { month: "short" });
  return `${ordinal(1)} to ${ordinal(lastDay)} ${monthShort} ${year}`;
}

interface PayslipRecord {
  id?: string;
  fileName?: string;
  amount?: number;
  currency?: string;
  grossPay?: number;
  totalDeductions?: number;
  netPay?: number;
  monthLabel?: string;
  year?: string;
  cycleKey?: string;
  generatedAt?: string;
  sentToEmployeeAt?: string;
  fileUrl?: string;
  emailDeliveryStatus?: string;
}

function StatusBadge({ p }: { p: PayslipRecord }) {
  const [label, tone] =
    p.emailDeliveryStatus === "Sent"
      ? ["Sent", "bg-emerald-50 text-emerald-700"]
      : p.generatedAt
        ? ["Generated", "bg-blue-50 text-blue-700"]
        : ["Pending", "bg-amber-50 text-amber-700"];
  return <span className={`${STATUS_PILL_BASE} ${tone}`}>{label}</span>;
}

export function PayslipsTab() {
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [payslips, setPayslips] = useState<PayslipRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [yearFilter, setYearFilter] = useState(String(new Date().getFullYear()));

  useEffect(() => {
    let mounted = true;
    setIsLoading(true);

    (async () => {
      try {
        const response = await getMyPayslips();
        if (!mounted) return;
        const data = response || {};
        const list = Array.isArray(data.payslips) ? data.payslips : Array.isArray(data) ? data : [];
        setPayslips(list);
      } catch (err: unknown) {
        if (mounted) {
          setErrorMessage((err as Error)?.message || "Failed to load payslips");
          setPayslips([]);
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();

    return () => { mounted = false; };
  }, []);

  const availableYears = useMemo(() => {
    const years = new Set(payslips.map((p) => String(p.year || "")).filter(Boolean));
    years.add(String(new Date().getFullYear()));
    return Array.from(years).sort((a, b) => Number(b) - Number(a));
  }, [payslips]);

  const yearScoped = useMemo(() => {
    if (yearFilter === "All") return payslips;
    return payslips.filter((p) => String(p.year || "") === yearFilter);
  }, [payslips, yearFilter]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return yearScoped;
    return yearScoped.filter((p) =>
      (p.cycleKey || "").toLowerCase().includes(q) ||
      (p.monthLabel || "").toLowerCase().includes(q) ||
      String(p.year || "").toLowerCase().includes(q) ||
      (p.fileName || "").toLowerCase().includes(q)
    );
  }, [yearScoped, searchQuery]);

  const statCards = useMemo<MetricCard[]>(() => {
    const generated = yearScoped.filter((p) => Boolean(p.generatedAt)).length;
    const totalNet = yearScoped.reduce((sum, p) => sum + Number(p.netPay ?? p.amount ?? 0), 0);
    const currency = yearScoped[0]?.currency || "INR";
    const period = yearFilter === "All" ? "Across all years" : `In ${yearFilter}`;
    return [
      { label: "Payslips Generated", value: generated, note: period, icon: CheckCircle2, tone: "blue" },
      { label: "Total Net Pay", value: formatCurrency(totalNet, currency), note: period, icon: Wallet, tone: "emerald" },
    ];
  }, [yearScoped, yearFilter]);

  const openPayslip = (p: PayslipRecord) => {
    if (!p.fileUrl) return;
    window.open(p.fileUrl, "_blank", "noopener,noreferrer");
  };

  const downloadPayslip = (p: PayslipRecord) => {
    if (!p.fileUrl) return;
    const link = document.createElement("a");
    link.href = p.fileUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.download = p.fileName || "Payslip.pdf";
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <PageShell>
      <ModuleHeader
        tourId="payslips-header"
        icon={FileText}
        title="My Payslips"
        subtitle="All payslips generated for you, in one place"
        actions={
          <div data-tour="payslips-year-filter">
            <FilterSelect
              aria-label="Payslip year"
              leadingIcon={<Calendar size={13} />}
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
            >
              <option value="All">All Years</option>
              {availableYears.map((year) => (
                <option key={year} value={year}>{year}</option>
              ))}
            </FilterSelect>
          </div>
        }
      />

      {errorMessage && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {errorMessage}
        </div>
      )}

      <MetricCardGrid tourId="payslips-summary" columns={2} cards={statCards} />

      <DataTable
        tableTourId="payslips-table"
        searchTourId="payslips-search"
        rowActionsTourId="payslips-row-actions"
        rows={filtered}
        rowKey={(p) => p.id || p.cycleKey || p.fileName || ""}
        loading={isLoading}
        pageSize={15}
        emptyIcon={FileText}
        emptyText={payslips.length === 0 ? "No payslips yet. They will appear here once generated." : "No payslips match this year or search."}
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search payslips by month or year..."
        columns={[
          { key: "period", header: "Period", render: (p) => <span className="text-slate-900">{formatPeriodRange(p)}</span> },
          { key: "file", header: "File Name", render: (p) => p.fileName || "-" },
          { key: "amount", header: "Amount", className: "text-right", render: (p) => <span className="text-slate-900">{formatCurrency(p.netPay ?? p.amount, p.currency)}</span> },
          { key: "status", header: "Status", render: (p) => <StatusBadge p={p} /> },
          { key: "generated", header: "Generated", render: (p) => formatDate(p.generatedAt) },
          { key: "sent", header: "Sent", render: (p) => formatDate(p.sentToEmployeeAt) },
        ]}
        actions={(p) => (
          <>
            <button
              type="button"
              onClick={() => openPayslip(p)}
              disabled={!p.fileUrl}
              className="p-1.5 bg-slate-100 text-slate-600 hover:bg-primary/10 hover:text-primary rounded-lg transition-all disabled:opacity-40 disabled:pointer-events-none"
              title="View Payslip"
            >
              <Eye size={15} strokeWidth={2.5} />
            </button>
            <button
              type="button"
              onClick={() => downloadPayslip(p)}
              disabled={!p.fileUrl}
              className="p-1.5 bg-slate-100 text-slate-600 hover:bg-primary/10 hover:text-primary rounded-lg transition-all disabled:opacity-40 disabled:pointer-events-none"
              title="Download PDF"
            >
              <Download size={15} strokeWidth={2.5} />
            </button>
          </>
        )}
      />
    </PageShell>
  );
}

export default PayslipsTab;
