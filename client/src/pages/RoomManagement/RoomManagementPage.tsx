import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Bed,
  Calendar,
  CheckCircle2,
  Clock,
  FileDown,
  Loader2,
  Percent,
  Receipt,
  Save,
  Settings2,
  Tag,
  TrendingUp,
  XCircle,
} from "lucide-react";
import PageShell from "../../components/page/PageShell";
import ModuleHeader from "../../components/page/ModuleHeader";
import MetricCardGrid from "../../components/page/MetricCardGrid";
import DataTable from "../../components/page/DataTable";
import FilterSelect from "../../components/page/FilterSelect";
import { statusPillClass } from "../../lib/status-pill";
import useWorkspacePreferences from "../../hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "../../lib/workspaceLocalization";
import { formatTime12h } from "../../utils/time";
import TimePicker12h from "../../components/ui/TimePicker12h";
import DatePickerField from "../../components/ui/DatePickerField";
import RoomReservationsPanel from "../RoomStays/RoomReservationsPanel";
import {
  getRoomBookings,
  getRoomStayAnalytics,
  getRoomStayCheckTimes,
  updateRoomStayCheckTimes,
  type GuestRoomType,
  type RoomStayBooking,
} from "../../services/roomStays";

type Tab = "reservations" | "history" | "reports" | "settings";

const LABEL = "text-[10px] font-pmedium text-slate-500 uppercase tracking-widest";
const ACTION_BUTTON_LABELLED =
  "bg-white border border-slate-200 text-slate-600 px-4 py-2.5 rounded-2xl font-pmedium text-[10px] flex items-center gap-1.5 shadow-sm hover:bg-slate-50 active:scale-95 transition-all whitespace-nowrap";
const SAVE_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest text-white shadow-sm hover:bg-blue-700 disabled:opacity-50";

const getErrorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.message || fallback;

export default function RoomManagementPage({ roomType, title, noun }: { roomType: GuestRoomType; title: string; noun: string }) {
  const workspacePreferences = useWorkspacePreferences();
  const formatCurrency = (value = 0) =>
    formatWorkspaceCurrency(Number(value || 0), workspacePreferences.currency, { maximumFractionDigits: 2 });

  const [tab, setTab] = useState<Tab>("reservations");
  const tourPrefix = roomType === "Dorm" ? "hostel-management" : "co-living-management";

  return (
    <PageShell>
      <ModuleHeader
        tourId={`${tourPrefix}-header`}
        icon={Bed}
        title={title}
        subtitle={`Manage ${noun.toLowerCase()} inventory, booking history, reports, and controls.`}
      />

      <div data-tour={`${tourPrefix}-tabs`} data-active-tab={tab} className="tab-strip flex flex-wrap gap-1.5 rounded-2xl border border-slate-100 bg-white p-1 shadow-sm">
        {(
          [
            { key: "reservations", label: "Reservations" },
            { key: "history", label: "Booking History" },
            { key: "reports", label: "Reports" },
            { key: "settings", label: "Settings" },
          ] as Array<{ key: Tab; label: string }>
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`flex-1 rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all ${
              tab === item.key ? "bg-[#2563EB] text-white shadow-sm" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "reservations" && <RoomReservationsPanel roomType={roomType} noun={noun} formatCurrency={formatCurrency} />}
      {tab === "history" && <BookingHistoryPanel roomType={roomType} noun={noun} formatCurrency={formatCurrency} />}
      {tab === "reports" && <ReportsPanel roomType={roomType} formatCurrency={formatCurrency} />}
      {tab === "settings" && <SettingsPanel roomType={roomType} />}
    </PageShell>
  );
}

function BookingHistoryPanel({ roomType, noun, formatCurrency }: { roomType: GuestRoomType; noun: string; formatCurrency: (value?: number) => string }) {
  const tourPrefix = roomType === "Dorm" ? "hostel-management" : "co-living-management";
  const [bookings, setBookings] = useState<RoomStayBooking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    getRoomBookings({
      scope: "history",
      roomType,
      from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
      to: to ? new Date(`${to}T23:59:59`).toISOString() : undefined,
    })
      .then((res) => {
        if (!cancelled) setBookings(Array.isArray(res?.data?.data) ? res.data.data : []);
      })
      .catch((error) => {
        if (!cancelled) toast.error(getErrorMessage(error, "Unable to load booking history."));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [roomType, from, to]);

  const filtered = bookings.filter((booking) => {
    if (!query.trim()) return true;
    const needle = query.trim().toLowerCase();
    return String(booking.bookingNumber).includes(needle) || booking.guestName.toLowerCase().includes(needle);
  });

  const checkedOut = bookings.filter((booking) => booking.status === "Checked-out").length;
  const cancelled = bookings.filter((booking) => booking.status === "Cancelled").length;
  const revenue = bookings
    .filter((booking) => booking.status === "Checked-out")
    .reduce((sum, booking) => sum + Number(booking.total || 0), 0);

  return (
    <>
      <MetricCardGrid
        tourId={`${tourPrefix}-history-summary`}
        columns={4}
        cards={[
          { label: "Total Bookings", value: bookings.length, note: "Resolved bookings in this period", icon: Bed, tone: "blue" },
          { label: "Checked-out", value: checkedOut, note: "Completed stays", icon: CheckCircle2, tone: "slate" },
          { label: "Cancelled", value: cancelled, note: "Closed before arrival", icon: XCircle, tone: "rose" },
          { label: "Revenue", value: formatCurrency(revenue), note: "From checked-out stays", icon: TrendingUp, tone: "violet" },
        ]}
      />

      <DataTable
        tableTourId={`${tourPrefix}-history-table`}
        searchTourId={`${tourPrefix}-history-search`}
        rows={filtered}
        rowKey={(booking) => booking._id}
        loading={isLoading}
        pageSize={15}
        emptyIcon={Bed}
        emptyText="No bookings match these filters."
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder="Search booking # or guest..."
        filters={
          <div data-tour={`${tourPrefix}-history-filters`} className="flex items-center gap-2">
            <DatePickerField value={from} onChange={setFrom} ariaLabel="From date" placeholder="From date" size="compact" className="w-[146px]" />
            <DatePickerField value={to} onChange={setTo} ariaLabel="To date" placeholder="To date" size="compact" className="w-[146px]" />
          </div>
        }
        columns={[
          { key: "booking", header: "Booking", render: (booking) => <span className="text-slate-900">#{booking.bookingNumber}</span> },
          { key: "guest", header: "Guest", render: (booking) => <span className="text-slate-900">{booking.guestName}</span> },
          { key: "noun", header: noun, render: (booking) => (booking.bedNumber ? `Bed ${booking.bedNumber}` : "—") },
          { key: "dates", header: "Dates", render: (booking) => `${booking.checkIn.slice(0, 10)} → ${booking.checkOut.slice(0, 10)}` },
          { key: "total", header: "Total", className: "text-right", render: (booking) => <span className="text-slate-900">{formatCurrency(booking.total)}</span> },
          {
            key: "status",
            header: "Status",
            render: (booking) => (
              <span className={statusPillClass(booking.status)} title={booking.status === "Cancelled" && booking.cancelReason ? `Reason: ${booking.cancelReason}` : undefined}>
                {booking.status}
              </span>
            ),
          },
        ]}
      />
    </>
  );
}

function ReportsPanel({ roomType, formatCurrency }: { roomType: GuestRoomType; formatCurrency: (value?: number) => string }) {
  const tourPrefix = roomType === "Dorm" ? "hostel-management" : "co-living-management";
  const [days, setDays] = useState(30);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    getRoomStayAnalytics(roomType, days)
      .then((response) => setData(response?.data?.data))
      .catch((error) => toast.error(getErrorMessage(error, "Unable to load reports.")));
  }, [roomType, days]);

  const download = () => {
    if (!data) return;
    const rows = [["Date", "Checked-out bookings", "Revenue"], ...data.daily.map((row: any) => [row.date, row.bookings, row.revenue])];
    const blob = new Blob([rows.map((row: any[]) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${roomType.toLowerCase()}-report-${days}-days.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  if (!data) return <div className="flex items-center gap-2 p-6 text-sm text-slate-500"><Loader2 size={16} className="animate-spin" /> Loading reports...</div>;

  return (
    <>
      <MetricCardGrid
        tourId={`${tourPrefix}-reports-summary`}
        columns={4}
        cards={[
          { label: "Revenue", value: formatCurrency(data.summary.revenue), note: "From checked-out stays", icon: Receipt, tone: "blue" },
          { label: "Checked-out", value: data.summary.bookings, note: "Completed stays", icon: CheckCircle2, tone: "emerald" },
          { label: "Occupancy Rate", value: `${data.summary.occupancyRate}%`, note: "Share of capacity used", icon: Percent, tone: "violet" },
          { label: "Avg Nights / Stay", value: data.summary.avgNights, note: "Average stay length", icon: Tag, tone: "amber" },
        ]}
      />

      <DataTable<any>
        tableTourId={`${tourPrefix}-reports-table`}
        rows={[...data.daily].reverse()}
        rowKey={(row) => row.date}
        pageSize={15}
        emptyIcon={Calendar}
        emptyText="No checked-out stays in this period."
        filters={
          <div data-tour={`${tourPrefix}-reports-filters`}>
            <FilterSelect aria-label="Report period" value={days} onChange={(event) => setDays(Number(event.target.value))}>
              {[7, 30, 90].map((value) => (
                <option key={value} value={value}>Last {value} days</option>
              ))}
            </FilterSelect>
          </div>
        }
        toolbarActions={
          <button data-tour={`${tourPrefix}-reports-download`} type="button" onClick={download} className={ACTION_BUTTON_LABELLED}>
            <FileDown size={14} /> Download CSV
          </button>
        }
        columns={[
          { key: "date", header: "Date", render: (row) => <span className="text-slate-900">{row.date}</span> },
          { key: "bookings", header: "Checked-out", render: (row) => row.bookings },
          { key: "revenue", header: "Revenue", className: "text-right", render: (row) => <span className="text-slate-900">{formatCurrency(row.revenue)}</span> },
        ]}
      />
    </>
  );
}

function SettingsPanel({ roomType }: { roomType: GuestRoomType }) {
  const tourPrefix = roomType === "Dorm" ? "hostel-management" : "co-living-management";
  const [form, setForm] = useState({ checkInTime: "12:00", checkOutTime: "11:00" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getRoomStayCheckTimes()
      .then((res) => {
        if (res?.data?.data) setForm(res.data.data);
      })
      .catch(() => {
        // keep defaults
      });
  }, []);

  const save = async () => {
    setBusy(true);
    try {
      await updateRoomStayCheckTimes(form);
      toast.success("Check-in/check-out time updated.");
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to save check-in/check-out time."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-tour={`${tourPrefix}-settings`} className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
      <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50/50 p-5">
        <div className="rounded-2xl bg-blue-50 p-2 text-blue-600"><Settings2 size={18} /></div>
        <div>
          <h3 className="font-pmedium text-slate-900">Standard check-in / check-out time</h3>
          <p className="text-[11px] text-slate-500">Every booking uses these fixed times — guests pick dates only, and the time of day stays the same across all bookings.</p>
        </div>
      </div>
      <div className="grid gap-5 p-6 md:grid-cols-2 max-w-xl">
        <div className="space-y-1">
          <label className={LABEL}><Clock size={10} className="mr-1 inline" />Check-in time ({formatTime12h(form.checkInTime)})</label>
          <TimePicker12h value={form.checkInTime} onChange={(value) => setForm((prev) => ({ ...prev, checkInTime: value }))} />
        </div>
        <div className="space-y-1">
          <label className={LABEL}><Clock size={10} className="mr-1 inline" />Check-out time ({formatTime12h(form.checkOutTime)})</label>
          <TimePicker12h value={form.checkOutTime} onChange={(value) => setForm((prev) => ({ ...prev, checkOutTime: value }))} />
        </div>
      </div>
      <div className="flex justify-end border-t border-slate-100 p-5">
        <button type="button" onClick={save} disabled={busy} className={SAVE_BUTTON}>
          {busy ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Save settings
        </button>
      </div>
    </div>
  );
}
