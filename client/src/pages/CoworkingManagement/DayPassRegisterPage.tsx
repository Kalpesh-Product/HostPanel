import { useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  BadgeCheck,
  Loader2,
  Plus,
  Printer,
  Ticket,
  UserCheck,
  Users,
} from "lucide-react";
import PageShell from "../../components/page/PageShell";
import ModuleHeader from "../../components/page/ModuleHeader";
import MetricCardGrid, { type MetricCard } from "../../components/page/MetricCardGrid";
import DataTable from "../../components/page/DataTable";
import FilterSelect from "../../components/page/FilterSelect";
import {
  getDayPassAvailability,
  getDayPassBookings,
  updateDayPassStatus,
  type DayPassAvailability,
  type DayPassRecord,
} from "../../services/day-passes";
import DayPassBookingModal, { printDayPassBadge } from "../../components/DayPassBookingModal";
import useAuth from "../../hooks/useAuth";
import { toast } from "sonner";

const STATUS_TABS = ["All", "Booked", "Checked-in", "Completed", "Cancelled"] as const;
type StatusTab = (typeof STATUS_TABS)[number];

const DATE_PILLS = ["Today", "Upcoming", "All"] as const;
type DatePill = (typeof DATE_PILLS)[number];

const dateKey = (value?: string | Date) => {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const dateLabel = (value?: string) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "Not recorded";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
};

const readableLabel = (value?: string) =>
  String(value || "Not recorded")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const statusPillClass = (value?: string) => {
  const normalized = String(value || "").toLowerCase();
  if (normalized === "checked-in")
    return "rounded-md bg-blue-50 px-2 py-1 text-[9px] font-pmedium text-blue-700";
  if (normalized === "booked")
    return "rounded-md bg-emerald-50 px-2 py-1 text-[9px] font-pmedium text-emerald-700";
  if (normalized === "completed")
    return "rounded-md bg-slate-100 px-2 py-1 text-[9px] font-pmedium text-slate-600";
  if (normalized === "cancelled")
    return "rounded-md bg-rose-50 px-2 py-1 text-[9px] font-pmedium text-rose-700";
  return "rounded-md bg-slate-100 px-2 py-1 text-[9px] font-pmedium text-slate-600";
};

const paymentPillClass = (value?: string) => {
  const normalized = String(value || "").toLowerCase();
  if (normalized === "paid")
    return "rounded-md bg-emerald-50 px-2 py-1 text-[9px] font-pmedium text-emerald-700";
  if (normalized === "failed")
    return "rounded-md bg-rose-50 px-2 py-1 text-[9px] font-pmedium text-rose-700";
  return "rounded-md bg-amber-50 px-2 py-1 text-[9px] font-pmedium text-amber-700";
};

export default function DayPassRegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { auth } = useAuth();
  const workspaceId = String(
    auth?.user?.workspaceMembership?.workspaceId ||
      auth?.user?.workspaceMembership?.workspace ||
      auth?.user?.primaryWorkspace ||
      auth?.user?.workspaceId ||
      "",
  ).trim();

  const [selectedDate, setSelectedDate] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("date") ?? dateKey();
  });
  const [availability, setAvailability] = useState<DayPassAvailability | null>(null);
  const [rows, setRows] = useState<DayPassRecord[]>([]);
  const [rowsLoading, setRowsLoading] = useState(false);
  const [search, setSearch] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("search") || "";
  });
  const [statusTab, setStatusTab] = useState<StatusTab>("All");
  const [datePill, setDatePill] = useState<DatePill>("Today");
  const [modalOpen, setModalOpen] = useState(false);
  const [actionId, setActionId] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  // Read URL search params (e.g. from CompanyLeads "View in Coworking Register")
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const dateParam = params.get("date");
    const searchParam = params.get("search");
    if (dateParam !== null) setSelectedDate(dateParam);
    if (searchParam !== null) setSearch(searchParam);
    if (params.get("action") === "day-pass") {
      setModalOpen(true);
      navigate(location.pathname, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  useEffect(() => {
    getDayPassAvailability({ workspaceId: workspaceId || undefined, date: selectedDate || dateKey() })
      .then((result) => setAvailability(result || null))
      .catch(() => setAvailability(null));
  }, [workspaceId, selectedDate, refreshKey]);

  // The register's own feed — never date-scoped, so a future online booking
  // stays visible instead of hiding until its date arrives. The date picker
  // above only drives the availability tiles; Today/Upcoming/All here is a
  // client-side filter over this same list.
  useEffect(() => {
    setRowsLoading(true);
    getDayPassBookings({ workspaceId: workspaceId || undefined })
      .then((result: any) => {
        const list = Array.isArray(result?.bookings) ? result.bookings : [];
        setRows(list);
      })
      .catch(() => setRows([]))
      .finally(() => setRowsLoading(false));
  }, [workspaceId, refreshKey]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    const today = dateKey();
    return rows.filter((row) => {
      const rowDateKey = dateKey(row.date);
      if (datePill === "Today" && rowDateKey !== today) return false;
      if (datePill === "Upcoming" && rowDateKey < today) return false;
      if (statusTab !== "All" && String(row.status || "") !== statusTab) return false;
      if (!query) return true;
      return [row.guestName, row.guestPhone, row.guestEmail, row.company, row.bookingCode]
        .some((value) => String(value || "").toLowerCase().includes(query));
    });
  }, [rows, search, statusTab, datePill]);

  // Guests already paid/booked for today or any future date — independent of
  // the availability date picker, so a payment for e.g. Nov 17 still shows up
  // here while the tiles above are checking a different date (today).
  const upcomingPasses = useMemo(() => {
    const today = dateKey();
    return rows.reduce((sum, row) => {
      if (String(row.status) === "Cancelled") return sum;
      if (dateKey(row.date) < today) return sum;
      return sum + (Number(row.attendees) || 1);
    }, 0);
  }, [rows]);

  const handleLifecycle = async (row: DayPassRecord, status: "Checked-in" | "Completed") => {
    const bookingId = row._id;
    if (!bookingId || actionId) return;
    setActionId(bookingId);
    try {
      await updateDayPassStatus(bookingId, status);
      toast.success(`Day pass ${row.bookingCode || ""} ${status === "Checked-in" ? "checked in" : "completed"}.`);
      setRefreshKey((value) => value + 1);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || "Could not update this day pass.");
    } finally {
      setActionId("");
    }
  };

  const summaryCards: MetricCard[] = [
    { label: "Total Open Desks", value: availability?.totalCapacity ?? "—", note: "Floor capacity for this unit", icon: Ticket, tone: "blue" },
    { label: "Leased by Tenants", value: availability?.tenantAssignedDesks ?? "—", note: "Already assigned to tenant companies", icon: Users, tone: "blue" },
    { label: `Booked for ${dateLabel(selectedDate)}`, value: availability?.bookedPassesCount ?? "—", note: "Day passes booked for the selected date", icon: BadgeCheck, tone: "blue" },
    {
      label: "Upcoming Day Passes",
      value: upcomingPasses,
      note: "Paid or booked for today or later",
      icon: Users,
      tone: upcomingPasses > 0 ? "amber" : "slate",
    },
    {
      label: availability?.isSoldOut
        ? "Sold Out"
        : availability?.isLimited
          ? "Limited Availability"
          : `Available for ${dateLabel(selectedDate)}`,
      value: availability?.availableCount ?? "—",
      note: "Open desks still free for the selected date",
      icon: Ticket,
      tone: availability?.isSoldOut ? "rose" : availability?.isLimited ? "amber" : "emerald",
    },
  ];

  return (
    <PageShell>
      <ModuleHeader
        tourId="coworking-day-passes-header"
        icon={Ticket}
        title="Day Pass & Daily Flexi Register"
        subtitle="Live open desk floor availability, daily flexi bookings, walk-in passes, and guest badges."
      />

      <MetricCardGrid tourId="coworking-day-passes-summary" columns={5} cards={summaryCards} />

      <DataTable
        tableTourId="coworking-day-passes-table"
        searchTourId="coworking-day-passes-search"
        rows={filteredRows}
        rowKey={(row) => row._id || row.bookingCode || ""}
        loading={rowsLoading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search guest, phone, email, company, or DP- code…"
        emptyText={`No ${datePill === "All" ? "" : datePill.toLowerCase() + " "}day passes found${search ? " for this search" : ""}.`}
        stickyFirstColumn
        filters={
          <>
            <div data-tour="coworking-day-passes-date" className="flex items-center gap-1.5">
              <span className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">For</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value || dateKey())}
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-[11px] font-pmedium text-slate-700 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>
            <FilterSelect data-tour="coworking-day-passes-range" aria-label="Filter by date range" value={datePill} onChange={(e) => setDatePill(e.target.value as DatePill)}>
              {DATE_PILLS.map((pill) => (
                <option key={pill} value={pill}>{pill}</option>
              ))}
            </FilterSelect>
            <FilterSelect data-tour="coworking-day-passes-status-filter" aria-label="Filter by status" value={statusTab} onChange={(e) => setStatusTab(e.target.value as StatusTab)}>
              {STATUS_TABS.map((tab) => (
                <option key={tab} value={tab}>{tab}</option>
              ))}
            </FilterSelect>
          </>
        }
        toolbarActions={
          <button
            data-tour="coworking-day-passes-create"
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-widest text-white shadow-sm transition-all hover:bg-blue-700 active:scale-95 whitespace-nowrap"
          >
            <Plus size={13} strokeWidth={3} /> Issue Day Pass
          </button>
        }
        columns={[
          {
            key: "passCode",
            header: "Pass Code",
            render: (row) => (
              <span className="inline-flex items-center gap-1.5 text-[#1E3D73]">
                <BadgeCheck size={13} className="text-blue-600" />
                {row.bookingCode || "DP-----"}
              </span>
            ),
          },
          {
            key: "guest",
            header: "Guest Details",
            render: (row) => (
              <>
                <p className="text-[12px] text-slate-900">{row.guestName || "Day Pass Guest"}</p>
                <p className="mt-0.5 text-[9px] text-slate-400">
                  {[row.guestPhone, row.guestEmail, row.company || "Individual"].filter(Boolean).join(" · ") || "No contact recorded"}
                </p>
              </>
            ),
          },
          {
            key: "passType",
            header: "Pass Type & Date",
            render: (row) => (
              <>
                {row.passType || "Full-Day"} ·{" "}
                <span className="text-slate-500">{dateLabel(row.date)}</span>
              </>
            ),
          },
          { key: "attendees", header: "Attendees / Desks", className: "text-right", render: (row) => <span className="text-slate-900">{Number(row.attendees) || 1}</span> },
          {
            key: "payment",
            header: "Payment",
            render: (row) => (
              <>
                <span className={paymentPillClass(row.paymentStatus)}>{row.paymentStatus || "Pending"}</span>
                <p className="mt-1 text-[9px] text-slate-400">
                  {[row.paymentMode || "Walk-in", row.totalAmount ? `₹${row.totalAmount}` : ""]
                    .filter(Boolean)
                    .join(" · ") || "Amount not recorded"}
                </p>
              </>
            ),
          },
          { key: "status", header: "Status", render: (row) => <span className={statusPillClass(row.status)}>{readableLabel(row.status)}</span> },
        ]}
        actions={(row) => {
          const statusLabel = String(row.status || "");
          const isCheckedIn = statusLabel === "Checked-in";
          return (
            <div data-tour="coworking-day-passes-row-actions" className="flex items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => printDayPassBadge(row)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[9px] font-pmedium uppercase tracking-wider text-slate-600 transition hover:bg-slate-50"
              >
                <Printer size={11} /> Print Badge
              </button>
              {statusLabel === "Booked" ? (
                <button
                  type="button"
                  disabled={actionId === row._id}
                  onClick={() => handleLifecycle(row, "Checked-in")}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[9px] font-pmedium uppercase tracking-wider text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  {actionId === row._id ? <Loader2 size={11} className="animate-spin" /> : <UserCheck size={11} />}
                  Check In
                </button>
              ) : null}
              {isCheckedIn ? (
                <button
                  type="button"
                  disabled={actionId === row._id}
                  onClick={() => handleLifecycle(row, "Completed")}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-700 px-2.5 py-1.5 text-[9px] font-pmedium uppercase tracking-wider text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {actionId === row._id ? <Loader2 size={11} className="animate-spin" /> : <UserCheck size={11} />}
                  Complete / Check Out
                </button>
              ) : null}
            </div>
          );
        }}
      />

      <DayPassBookingModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        workspaceId={workspaceId}
        onSuccess={() => setRefreshKey((value) => value + 1)}
      />
    </PageShell>
  );
}
