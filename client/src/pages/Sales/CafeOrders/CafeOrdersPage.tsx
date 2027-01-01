import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  Armchair,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Minus,
  Plus,
  Printer,
  Receipt,
  Search,
  Tag,
  Users,
  X,
} from "lucide-react";
import PageShell from "../../../components/page/PageShell";
import ModuleHeader from "../../../components/page/ModuleHeader";
import MetricCardGrid, { type MetricCard } from "../../../components/page/MetricCardGrid";
import DataTable from "../../../components/page/DataTable";
import EmptyStateLink from "../../../components/page/EmptyStateLink";
import { useAppConfirm } from "../../../components/app/AppConfirmProvider";
import useWorkspacePreferences from "../../../hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "../../../lib/workspaceLocalization";
import { getStoredUser } from "../../../lib/auth-session";
import UnitScopeSelector, { unitScopeQueryParam, type UnitScope } from "../../../components/UnitScopeSelector";
import DatePickerField from "../../../components/ui/DatePickerField";
import ReservationsPanel from "../CafeShared/ReservationsPanel";
import {
  billCafeOrder,
  CAFE_OPEN_STATUSES,
  createCafeOrder,
  getCafeAnalytics,
  getCafeMenuItems,
  getCafeOrders,
  getCafeReservations,
  getCafeSettings,
  getCafeTables,
  updateCafeOrderDetails,
  updateCafeOrderRoundItem,
  updateCafeOrderStatus,
  type CafeMenuItem,
  type CafeOrder,
  type CafeOrderLine,
  type CafeOrderStatus,
  type CafeReservation,
  type CafeSettings,
  type CafeTable,
} from "../../../services/cafe";

type Tab = "live" | "reservations" | "insights" | "history";

const CAFE_ORDER_TABS: Tab[] = ["live", "reservations", "insights", "history"];

const todayInput = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const TONE: Record<CafeOrderStatus, "sky" | "amber" | "violet" | "emerald" | "slate" | "rose"> = {
  Placed: "sky",
  Preparing: "amber",
  Ready: "violet",
  Served: "emerald",
  Paid: "emerald",
  Cancelled: "rose",
};

const TONE_CLASS: Record<string, string> = {
  sky: "border-sky-200 bg-sky-50 text-sky-700",
  amber: "border-amber-200 bg-amber-50 text-amber-700",
  violet: "border-violet-200 bg-violet-50 text-violet-700",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
  slate: "border-slate-200 bg-slate-100 text-slate-600",
  rose: "border-rose-200 bg-rose-50 text-rose-700",
  blue: "border-blue-200 bg-blue-50 text-blue-700",
};

const pill = (tone: string) =>
  `inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-pmedium uppercase tracking-widest ${TONE_CLASS[tone]}`;

const TONE_BORDER: Record<string, string> = {
  sky: "border-l-sky-500",
  amber: "border-l-amber-500",
  violet: "border-l-violet-500",
  emerald: "border-l-emerald-500",
  slate: "border-l-slate-400",
  rose: "border-l-rose-500",
};

const TONE_ICON: Record<string, string> = {
  sky: "bg-sky-50 text-sky-600",
  amber: "bg-amber-50 text-amber-600",
  violet: "bg-violet-50 text-violet-600",
  emerald: "bg-emerald-50 text-emerald-600",
  slate: "bg-slate-100 text-slate-500",
  rose: "bg-rose-50 text-rose-600",
};

const FIELD =
  "w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-700 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all";
const LABEL = "mb-1.5 block text-[10px] font-pmedium uppercase tracking-widest text-slate-400";
const SEARCH_INPUT =
  "w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] outline-none transition-all placeholder:text-slate-500";
const PRIMARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-widest text-white shadow-sm transition-all hover:bg-blue-700 active:scale-95 disabled:opacity-50";
const SECONDARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-widest text-slate-600 shadow-sm transition-all hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50";
const TOOLBAR =
  "filter-row p-3 sm:p-4 lg:p-5 border-b border-slate-100/60 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-2 sm:gap-4 bg-slate-50/50 max-sm:[&>button]:w-full";

const getErrorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.message || fallback;

const isOpenStatus = (status: CafeOrderStatus) => CAFE_OPEN_STATUSES.includes(status);

// Seated guests get an "Order" action on Reservations; the order dialog opens
// with the booking's own details so the front desk doesn't retype them (and so
// the order can be matched back to the reservation later).
const reservationOrderNote = (reservation: CafeReservation) =>
  [
    `Reservation #${reservation.reservationNumber}`,
    `Party of ${reservation.partySize}`,
    new Date(reservation.reservationAt).toLocaleString([], { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }),
    reservation.guestPhone,
    reservation.notes,
  ]
    .filter(Boolean)
    .join(" · ");

export default function CafeOrdersPage() {
  const workspacePreferences = useWorkspacePreferences();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const formatCurrency = (value = 0) =>
    formatWorkspaceCurrency(Number(value || 0), workspacePreferences.currency, { maximumFractionDigits: 2 });

  const [tab, setTab] = useState<Tab>(() =>
    CAFE_ORDER_TABS.includes(requestedTab as Tab) ? requestedTab as Tab : "live",
  );
  const [tables, setTables] = useState<CafeTable[]>([]);
  const [menuItems, setMenuItems] = useState<CafeMenuItem[]>([]);
  const [openOrders, setOpenOrders] = useState<CafeOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [settings, setSettings] = useState<CafeSettings>({ companyName: "", googleReviewUrl: "", showReviewQr: false, taxPercent: 0, cafeStartTime: "06:00", reservationPolicy: { allowOnlineReservations: true, type: "free", chargeBasis: "per_table", coverChargeAmount: 0, minimumSpend: true } });
  const [dialog, setDialog] = useState<{ table: CafeTable; order: CafeOrder | null; readOnly: boolean; initialCustomerName?: string; initialNotes?: string } | null>(null);
  const [reservations, setReservations] = useState<CafeReservation[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const storedUser = useMemo(() => getStoredUser(), []);
  const role = String(storedUser?.workspaceMembership?.role || storedUser?.role || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  const isFounderScope = role === "owner" || role === "founder" || role === "super_admin";
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const scopeParams = useMemo(
    () => isFounderScope ? unitScopeQueryParam(unitScope) : {},
    [isFounderScope, unitScope],
  );

  useEffect(() => {
    const nextTab = CAFE_ORDER_TABS.includes(requestedTab as Tab)
      ? requestedTab as Tab
      : "live";
    setTab(nextTab);
  }, [requestedTab]);

  const openTab = (nextTab: Tab) => {
    setTab(nextTab);
    setSearchParams({ tab: nextTab }, { replace: true });
  };

  const loadLive = useCallback(async () => {
    try {
      const [tablesRes, menuRes, openRes, settingsRes, reservationsRes] = await Promise.all([
        getCafeTables(scopeParams),
        getCafeMenuItems(),
        getCafeOrders({ scope: "open", ...scopeParams }),
        getCafeSettings(),
        getCafeReservations(todayInput(), scopeParams),
      ]);
      setTables(Array.isArray(tablesRes?.data?.data) ? tablesRes.data.data : []);
      setMenuItems(Array.isArray(menuRes?.data?.data) ? menuRes.data.data : []);
      const nextOpenOrders = Array.isArray(openRes?.data?.data) ? openRes.data.data : [];
      setOpenOrders(nextOpenOrders);
      setDialog((current) => {
        if (!current?.order) return current;
        const refreshed = nextOpenOrders.find((entry: CafeOrder) => entry._id === current.order?._id);
        return refreshed ? { ...current, order: refreshed } : null;
      });
      setSettings((current) => settingsRes?.data?.data || current);
      setReservations(Array.isArray(reservationsRes?.data?.data) ? reservationsRes.data.data : []);
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to load cafe data."));
    } finally {
      setIsLoading(false);
    }
  }, [scopeParams]);

  useEffect(() => {
    void loadLive();
  }, [loadLive]);

  // The Reservations tab keeps its own copy of today's reservations and calls
  // this after any create/seat/no-show/cancel, so the Live Tables lock map
  // (computed from this page's own `reservations` state) stays in sync
  // instead of going stale until a full reload.
  const refreshReservations = async () => {
    try {
      const res = await getCafeReservations(todayInput(), scopeParams);
      setReservations(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch {
      // Live Tables just keeps showing the previous lock state until the next reload.
    }
  };

  // Ticks every 30s purely to re-evaluate which tables have crossed into their
  // reservation lock window — the reservation list itself doesn't change just
  // because time passes.
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(interval);
  }, []);

  const openOrderByTable = useMemo(() => {
    const map = new Map<string, CafeOrder>();
    for (const order of openOrders) {
      if (order.tableId && isOpenStatus(order.status)) map.set(String(order.tableId), order);
    }
    return map;
  }, [openOrders]);

  const lockedReservationByTable = useMemo(() => {
    const map = new Map<string, CafeReservation>();
    for (const reservation of reservations) {
      if (reservation.status !== "Confirmed" || !reservation.tableId) continue;
      if (now >= new Date(reservation.lockStartsAt).getTime()) map.set(String(reservation.tableId), reservation);
    }
    return map;
  }, [reservations, now]);

  const openValue = openOrders.reduce((sum, order) => sum + (order.total || 0), 0);
  const occupiedCount = openOrderByTable.size;

  return (
    <>
      <PageShell>
        <ModuleHeader
          tourId="cafe-orders-header"
          icon={Armchair}
          title="Cafe Orders"
          subtitle="Take orders by table, track what sells, and review settled bills."
          actions={isFounderScope ? (
            <div data-tour="cafe-orders-unit-scope">
              <UnitScopeSelector value={unitScope} onChange={setUnitScope} />
            </div>
          ) : undefined}
        />

        {/* The open view is also the guide's tab scope, so replaying the tour walks only the view in front of the user. */}
        <div data-active-tab={tab} className="flex flex-col gap-4">
          {tab === "live" && (
            <LiveTablesTab
              isLoading={isLoading}
              tables={tables}
              occupiedCount={occupiedCount}
              openValue={openValue}
              openOrderByTable={openOrderByTable}
              lockedReservationByTable={lockedReservationByTable}
              formatCurrency={formatCurrency}
              onSelect={(table) => setDialog({ table, order: openOrderByTable.get(table._id) || null, readOnly: false })}
            />
          )}
          {tab === "reservations" && (
            <div data-tour="cafe-orders-reservations">
              <ReservationsPanel
                tables={tables}
                requestParams={scopeParams}
                allowCreate={false}
                onChanged={refreshReservations}
                onTakeOrder={(reservation, tableId) => {
                  const table = tables.find((entry) => entry._id === tableId);
                  if (!table) return toast.error("That table could not be found.");
                  setDialog({
                    table,
                    order: openOrderByTable.get(tableId) || null,
                    readOnly: false,
                    initialCustomerName: reservation.guestName,
                    initialNotes: reservationOrderNote(reservation),
                  });
                  openTab("live");
                }}
              />
            </div>
          )}
          {tab === "insights" && <InsightsTab formatCurrency={formatCurrency} unitScope={unitScope} isFounderScope={isFounderScope} />}
          {tab === "history" && (
            <OrderHistoryTab
              tables={tables}
              unitScope={unitScope}
              isFounderScope={isFounderScope}
              formatCurrency={formatCurrency}
              onView={(table, order) => setDialog({ table, order, readOnly: true })}
            />
          )}
        </div>
      </PageShell>

      {dialog && (
        <OrderDialog
          table={dialog.table}
          order={dialog.order}
          readOnly={dialog.readOnly}
          initialCustomerName={dialog.initialCustomerName}
          initialNotes={dialog.initialNotes}
          menuItems={menuItems}
          formatCurrency={formatCurrency}
          settings={settings}
          onClose={() => setDialog(null)}
          onChanged={loadLive}
        />
      )}
    </>
  );
}

function LiveTablesTab({
  isLoading,
  tables,
  occupiedCount,
  openValue,
  openOrderByTable,
  lockedReservationByTable,
  formatCurrency,
  onSelect,
}: {
  isLoading: boolean;
  tables: CafeTable[];
  occupiedCount: number;
  openValue: number;
  openOrderByTable: Map<string, CafeOrder>;
  lockedReservationByTable: Map<string, CafeReservation>;
  formatCurrency: (value?: number) => string;
  onSelect: (table: CafeTable) => void;
}) {
  const [status, setStatus] = useState<"All" | "Free" | "Occupied" | "Ready" | "Reserved">("All");
  const [query, setQuery] = useState("");

  const activeTableCount = tables.filter((table) => table.isActive).length;
  const availableCount = tables.filter(
    (table) => table.isActive && !openOrderByTable.has(table._id) && !lockedReservationByTable.has(table._id),
  ).length;

  const filtered = tables
    .filter((table) => {
      if (query.trim() && !table.name.toLowerCase().includes(query.trim().toLowerCase())) return false;
      const order = openOrderByTable.get(table._id);
      const reserved = lockedReservationByTable.has(table._id);
      if (status === "Free") return table.isActive && !order && !reserved;
      if (status === "Occupied") return Boolean(order);
      if (status === "Ready") return order?.status === "Ready";
      if (status === "Reserved") return reserved;
      return true;
    })
    .sort((left, right) => {
      const priority = (table: CafeTable) => {
        const order = openOrderByTable.get(table._id);
        if (order?.status === "Ready") return 0;
        if (order?.status === "Preparing") return 1;
        if (order?.status === "Placed") return 2;
        if (order?.status === "Served") return 3;
        if (lockedReservationByTable.has(table._id)) return 4;
        if (table.isActive) return 5;
        return 6;
      };
      return priority(left) - priority(right) || left.name.localeCompare(right.name);
    });

  const orderAge = (createdAt: string) => {
    const started = new Date(createdAt).getTime();
    if (Number.isNaN(started)) return "";
    const minutes = Math.max(0, Math.floor((Date.now() - started) / 60_000));
    if (minutes < 60) return `${minutes}m open`;
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m open`;
  };

  const serviceCue = (status: CafeOrderStatus) => {
    if (status === "Ready") return "Ready for service";
    if (status === "Preparing") return "Kitchen preparing";
    if (status === "Placed") return "Sent to kitchen";
    if (status === "Served") return "Service completed";
    return status;
  };

  const liveSummaryCards: MetricCard[] = [
    { label: "Active tables", value: activeTableCount, note: "Tables currently enabled for service", badge: `${availableCount} available`, progress: tables.length ? Math.round((activeTableCount / tables.length) * 100) : 0, icon: Armchair, tone: "blue" },
    { label: "Available", value: availableCount, note: "Free and unreserved right now", badge: availableCount ? "Ready to seat" : "Full", progress: activeTableCount ? Math.round((availableCount / activeTableCount) * 100) : 0, icon: CheckCircle2, tone: "emerald" },
    { label: "Occupied", value: `${occupiedCount} / ${activeTableCount}`, note: "Tables with an open order", badge: occupiedCount ? "In service" : "Clear", progress: activeTableCount ? Math.round((occupiedCount / activeTableCount) * 100) : 0, icon: Users, tone: "amber" },
    { label: "Open bill value", value: formatCurrency(openValue), note: "Across every open order", badge: `${occupiedCount} bills`, progress: occupiedCount ? 100 : 0, icon: Receipt, tone: "violet" },
  ];

  return (
    <>
      <MetricCardGrid tourId="cafe-orders-live-summary" columns={4} cards={liveSummaryCards} />

      <div className="flex min-h-110 flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm md:rounded-[2rem]">
        <div data-tour="cafe-orders-live-toolbar" className={TOOLBAR}>
          <div className="relative w-full flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
            <input className={SEARCH_INPUT} placeholder="Search tables..." value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
          <div className="flex items-center gap-2">
            <div className="relative flex items-center">
              <select
                aria-label="Filter live tables by status"
                value={status}
                onChange={(event) => setStatus(event.target.value as typeof status)}
                className="h-10 cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-[11px] font-pmedium text-slate-600 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
              >
                <option value="All">All table statuses</option>
                <option value="Free">Free</option>
                <option value="Occupied">Occupied</option>
                <option value="Ready">Ready</option>
                <option value="Reserved">Reserved</option>
              </select>
              <ChevronDown size={13} aria-hidden="true" className="pointer-events-none absolute right-3 text-slate-400" />
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-auto p-2.5 sm:p-4">
          {isLoading ? (
            <div className="flex items-center gap-2 p-6 text-sm text-slate-500">
              <Loader2 size={16} className="animate-spin" /> Loading tables...
            </div>
          ) : tables.length === 0 ? (
            <div className="flex flex-col items-center gap-3 p-10 text-center">
              <p className="text-sm font-pmedium text-slate-400">No tables yet. Add tables in Cafe Management first.</p>
              <Link
                to="/key-apps/cafe-management/tables-menu"
                className="inline-flex h-10 items-center rounded-xl bg-[#2563EB] px-4 text-[10px] font-pmedium uppercase tracking-widest text-white transition hover:bg-blue-700"
              >
                Open Cafe Management
              </Link>
            </div>
          ) : filtered.length === 0 ? (
            <p className="p-10 text-center text-sm font-pmedium text-slate-400">No tables match these filters.</p>
          ) : (
            <div data-tour="cafe-orders-live-grid" className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-3 lg:grid-cols-4">
              {filtered.map((table) => {
                const order = openOrderByTable.get(table._id);
                const lockedReservation = !order ? lockedReservationByTable.get(table._id) : undefined;
                const tone = !table.isActive ? "slate" : order ? TONE[order.status] : "emerald";
                const borderClass = lockedReservation ? "border-l-orange-500" : TONE_BORDER[tone];
                const iconClass = lockedReservation ? "bg-orange-50 text-orange-600" : TONE_ICON[tone];
                return (
                  <button
                    key={table._id}
                    type="button"
                    disabled={!table.isActive || Boolean(lockedReservation)}
                    onClick={() => onSelect(table)}
                    title={lockedReservation ? `Reserved ${new Date(lockedReservation.reservationAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} — ${lockedReservation.guestName}, party of ${lockedReservation.partySize}` : undefined}
                    className={`flex flex-col gap-2 rounded-2xl border border-slate-100 border-l-4 ${borderClass} bg-white p-3 md:gap-3 md:rounded-[2rem] md:p-5 text-left shadow-sm transition-all hover:shadow-md disabled:opacity-50`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm font-pmedium text-slate-900">{table.name}</p>
                        <p className="text-[11px] font-pmedium text-slate-500">{table.seats} seats</p>
                      </div>
                      <div className={`rounded-2xl p-2 shrink-0 ${iconClass}`}>
                        <Armchair size={16} />
                      </div>
                    </div>
                    <div>
                      {!table.isActive ? (
                        <span className={pill("slate")}>Inactive</span>
                      ) : lockedReservation ? (
                        <span className="inline-flex items-center rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-[10px] font-pmedium uppercase tracking-widest text-orange-700">
                          Reserved {new Date(lockedReservation.reservationAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      ) : order ? (
                        <span className={pill(TONE[order.status])}>{order.status}</span>
                      ) : (
                        <span className={pill("emerald")}>Free</span>
                      )}
                    </div>
                    {order ? (
                      <div className="space-y-2">
                        <div className="flex items-end justify-between gap-1 text-[11px] font-pmedium text-slate-500 max-md:flex-col max-md:items-start">
                          <span>Order #{order.orderNumber} · {order.items.reduce((sum, line) => sum + line.quantity, 0)} items</span>
                          <span className="text-sm font-pmedium text-slate-900">{formatCurrency(order.total)}</span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-x-2 border-t border-slate-100 pt-2 text-[10px] font-pmedium">
                          <span className={order.status === "Ready" ? "text-violet-600" : "text-slate-500"}>{serviceCue(order.status)}</span>
                          <span className="text-slate-400">{orderAge(order.createdAt)}</span>
                        </div>
                      </div>
                    ) : lockedReservation ? (
                      <span className="text-[11px] font-pmedium text-slate-500">{lockedReservation.guestName} · party of {lockedReservation.partySize}</span>
                    ) : (
                      <span className="text-[11px] font-pmedium text-slate-400">Tap to take an order</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function OrderDialog({
  table,
  order,
  readOnly,
  initialCustomerName,
  initialNotes,
  menuItems,
  formatCurrency,
  settings,
  onClose,
  onChanged,
}: {
  table: CafeTable;
  order: CafeOrder | null;
  readOnly: boolean;
  initialCustomerName?: string;
  initialNotes?: string;
  menuItems: CafeMenuItem[];
  formatCurrency: (value?: number) => string;
  settings: CafeSettings;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const { prompt } = useAppConfirm();
  const [customerName, setCustomerName] = useState(order?.customerName || initialCustomerName || "");
  const [notes, setNotes] = useState(order?.notes || initialNotes || "");
  const [category, setCategory] = useState("Popular");
  const [draft, setDraft] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  // One sheet, three views: order -> review -> bill. Previously each step was
  // its own full-screen overlay nested inside this one, so the bill was drawn
  // a third time on top of a blurred copy of itself.
  const [view, setView] = useState<"order" | "review" | "bill">("order");
  const [itemPopularity, setItemPopularity] = useState<Record<string, number>>({});
  const [discountType, setDiscountType] = useState<"none" | "percentage" | "fixed">("none");
  const [discountValue, setDiscountValue] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("Cash");

  // Escape steps back one view (bill/review -> order) and only closes the
  // dialog from the order view, so a stray Escape can't drop a half-settled
  // bill. The page behind is scroll-locked while the sheet is open.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (view !== "order") {
        setView("order");
        return;
      }
      onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [view, onClose]);

  const writeReceipt = (printWindow: Window, title: string, body: string) => {
    printWindow.document.write(`<!doctype html><html><head><title>${title}</title><style>body{font-family:Arial,sans-serif;padding:20px;color:#111}h1{font-size:18px;text-align:center;margin:0 0 4px}.meta{text-align:center;font-size:12px;color:#555;margin-bottom:16px}.line{display:flex;justify-content:space-between;border-bottom:1px dashed #bbb;padding:6px 0}.total{font-weight:700;border-top:2px solid #111;margin-top:10px;padding-top:8px}.qr{text-align:center;margin-top:18px}.qr img{width:120px;height:120px}</style></head><body>${body}</body></html>`);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  const printReceipt = (title: string, body: string) => {
    const printWindow = window.open("", "_blank", "width=420,height=720");
    if (!printWindow) return toast.error("Allow pop-ups to print this receipt.");
    writeReceipt(printWindow, title, body);
  };

  useEffect(() => {
    setCustomerName(order?.customerName || initialCustomerName || "");
    setNotes(order?.notes || initialNotes || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?._id]);

  useEffect(() => {
    let cancelled = false;
    getCafeOrders({ scope: "history" })
      .then((response) => {
        if (cancelled) return;
        const history = Array.isArray(response?.data?.data) ? response.data.data as CafeOrder[] : [];
        const popularity: Record<string, number> = {};
        history
          .filter((entry) => entry.status === "Paid")
          .forEach((entry) => {
            entry.items.forEach((line) => {
              popularity[line.menuItemId] = (popularity[line.menuItemId] || 0) + Number(line.quantity || 0);
            });
          });
        setItemPopularity(popularity);
      })
      .catch(() => {
        if (!cancelled) setItemPopularity({});
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const categories = useMemo(() => {
    const categoryPriority = (value: string) => {
      const normalized = value.toLowerCase();
      if (/starter|appetizer/.test(normalized)) return 0;
      if (/snack|quick bite/.test(normalized)) return 1;
      if (/tea|coffee|hot beverage/.test(normalized)) return 2;
      if (/drink|beverage|juice|shake|smoothie|mocktail/.test(normalized)) return 3;
      if (/breakfast/.test(normalized)) return 4;
      if (/main|meal|lunch|dinner/.test(normalized)) return 5;
      if (/dessert|sweet/.test(normalized)) return 6;
      return 7;
    };
    const menuCategories = Array.from(
      new Set(menuItems.map((item) => item.category || "Uncategorised")),
    ).sort((left, right) => categoryPriority(left) - categoryPriority(right) || left.localeCompare(right));
    return ["Popular", "Top Drinks", ...menuCategories];
  }, [menuItems]);

  const availableItems = useMemo(
    () => menuItems.filter((item) => item.isAvailable),
    [menuItems],
  );

  const byPopularity = useCallback(
    (left: CafeMenuItem, right: CafeMenuItem) =>
      (itemPopularity[right._id] || 0) - (itemPopularity[left._id] || 0) ||
      Number(left.sortOrder || 0) - Number(right.sortOrder || 0) ||
      left.name.localeCompare(right.name),
    [itemPopularity],
  );

  const popularItems = useMemo(
    () => [...availableItems].sort(byPopularity).slice(0, 10),
    [availableItems, byPopularity],
  );

  const topDrinkItems = useMemo(
    () => availableItems
      .filter((item) => /drink|beverage|juice|tea|coffee|shake|smoothie|water|soda|mocktail/i.test(`${item.category} ${item.name}`))
      .sort(byPopularity)
      .slice(0, 10),
    [availableItems, byPopularity],
  );

  const visibleItems = category === "Popular"
    ? popularItems
    : category === "Top Drinks"
      ? topDrinkItems
      : availableItems.filter((item) => (item.category || "Uncategorised") === category);

  const draftLines = menuItems
    .filter((item) => (draft[item._id] || 0) > 0)
    .map((item) => ({ item, quantity: draft[item._id], lineTotal: item.price * draft[item._id] }));
  const draftTotal = draftLines.reduce((sum, line) => sum + line.lineTotal, 0);

  const adjust = (itemId: string, delta: number) =>
    setDraft((prev) => ({ ...prev, [itemId]: Math.max(0, (prev[itemId] || 0) + delta) }));

  const run = async (action: () => Promise<any>, successMessage: string, closeAfter = false) => {
    setBusy(true);
    try {
      await action();
      toast.success(successMessage);
      await onChanged();
      if (closeAfter) onClose();
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error, "Something went wrong."));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleAddItems = async () => {
    if (draftLines.length === 0) return;
    setBusy(true);
    try {
      const response = await createCafeOrder({
        tableId: table._id,
        customerName,
        notes,
        items: draftLines.map((line) => ({ menuItemId: line.item._id, quantity: line.quantity })),
      });
      toast.success(response?.data?.message || "Round sent to the kitchen.");
      setDraft({});
      await onChanged();
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to send this round."));
    } finally {
      setBusy(false);
    }
  };

  const handlePrintKot = (round: { roundNumber: number; label: string; items: CafeOrder["items"] }) => {
    if (!order) return;
    printReceipt(
      `KOT ${order.orderNumber}-${round.roundNumber}`,
      `<h1>KITCHEN ORDER TICKET</h1><div class="meta">Order #${order.orderNumber} · ${table.name}<br>${round.label} · ${order.waiterName || "Waiter"}</div>${round.items.map((line) => `<div class="line"><span>${line.quantity} × ${line.name}</span></div>`).join("")}${order.notes ? `<p><strong>Notes:</strong> ${order.notes}</p>` : ""}`,
    );
  };

  const handleVoidItem = async (roundNumber: number, line: CafeOrderLine) => {
    if (!order) return;
    const result = await prompt({
      title: "Void item",
      message: `Void units of "${line.name}" from this order.`,
      fields: [
        { name: "quantity", label: `Quantity to void (1–${line.quantity})`, type: "number", min: 1, max: line.quantity, defaultValue: String(line.quantity) },
        { name: "reason", label: "Reason", placeholder: "e.g. Customer changed order" },
      ],
      confirmLabel: "Void item",
    });
    if (!result) return;
    const voidQty = Number(result.quantity);
    if (!Number.isInteger(voidQty) || voidQty < 1 || voidQty > line.quantity) {
      toast.error(`Enter a whole number between 1 and ${line.quantity}.`);
      return;
    }
    void run(
      () => updateCafeOrderRoundItem(order._id, roundNumber, line.menuItemId, line.quantity - voidQty, result.reason),
      `Voided ${voidQty} × ${line.name}.`,
    );
  };

  const handleSaveDetails = () => {
    if (!order) return;
    void run(() => updateCafeOrderDetails(order._id, { customerName, notes }), "Order details saved.");
  };

  const handleStatus = (status: CafeOrderStatus) => {
    if (!order) return;
    void run(() => updateCafeOrderStatus(order._id, status), `Marked ${status}.`);
  };

  const billReceiptBody = (billOrder: CafeOrder) => {
    const qr = settings.showReviewQr && settings.googleReviewUrl
      ? `<div class="qr"><p>Review us on Google</p><img src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(settings.googleReviewUrl)}"></div>`
      : "";
    return `<h1>${settings.companyName || "Cafe Bill"}</h1><div class="meta">Order #${billOrder.orderNumber} · ${table.name}<br>${new Date().toLocaleString()}${billOrder.waiterName ? `<br>Waiter: ${billOrder.waiterName}` : ""}</div>${billOrder.items.map((line) => `<div class="line"><span>${line.quantity} × ${line.name}</span><span>${formatCurrency(line.lineTotal)}</span></div>`).join("")}<div class="line"><span>Subtotal</span><span>${formatCurrency(billOrder.subtotal)}</span></div>${billOrder.discountAmount ? `<div class="line"><span>Discount</span><span>−${formatCurrency(billOrder.discountAmount)}</span></div>` : ""}${billOrder.taxAmount ? `<div class="line"><span>Tax (${billOrder.taxPercent}%)</span><span>${formatCurrency(billOrder.taxAmount)}</span></div>` : ""}${billOrder.advanceDeduction ? `<div class="line"><span>Advance deposit${billOrder.advanceAdjustment?.reservationCode ? ` (${billOrder.advanceAdjustment.reservationCode})` : ""}</span><span>−${formatCurrency(billOrder.advanceDeduction)}</span></div>` : ""}<div class="line total"><span>Net due</span><span>${formatCurrency(billOrder.total)}</span></div>${billOrder.paymentMethod ? `<div class="meta">Paid via ${billOrder.paymentMethod}</div>` : ""}${qr}`;
  };

  const handlePrintBill = () => {
    if (!order) return;
    printReceipt(
      `Bill ${order.orderNumber}`,
      billReceiptBody(order),
    );
  };

  const handleVoid = async () => {
    if (!order) return;
    const result = await prompt({
      title: "Void order",
      message: `Void order #${order.orderNumber}? This cannot be undone.`,
      fields: [{ name: "reason", label: "Reason", placeholder: "e.g. Customer walked out" }],
      confirmLabel: "Void order",
    });
    if (!result) return;
    void run(() => updateCafeOrderStatus(order._id, "Cancelled", result.reason), "Order voided.", true);
  };

  const handlePaidAndDone = async () => {
    if (!order) return;
    const numericDiscount = Number(discountValue || 0);
    if (!Number.isFinite(numericDiscount) || numericDiscount < 0) return toast.error("Enter a valid discount.");
    if (discountType === "percentage" && numericDiscount > 100) return toast.error("Percentage discount cannot exceed 100%.");
    if (discountType === "fixed" && numericDiscount > (order.subtotal || 0)) return toast.error("Discount cannot be more than the subtotal.");
    const printWindow = window.open("", "_blank", "width=420,height=720");
    setBusy(true);
    try {
      const response = await billCafeOrder(order._id, {
        discountType,
        discountValue: discountType === "none" ? 0 : numericDiscount,
        paymentMethod,
      });
      const settledOrder = (response?.data?.data || order) as CafeOrder;
      toast.success("Payment settled. Table is free.");
      await onChanged();
      if (printWindow) {
        writeReceipt(printWindow, `Bill ${settledOrder.orderNumber}`, billReceiptBody(settledOrder));
      } else {
        toast.error("Payment was collected, but the bill pop-up was blocked. Print it from Order History.");
      }
      onClose();
    } catch (error) {
      printWindow?.close();
      toast.error(getErrorMessage(error, "Unable to settle this payment."));
    } finally {
      setBusy(false);
    }
  };

  const safeDiscountValue = Math.max(0, Number(discountValue || 0) || 0);
  const previewDiscount = discountType === "percentage"
    ? Math.min(order?.subtotal || 0, (order?.subtotal || 0) * Math.min(100, safeDiscountValue) / 100)
    : discountType === "fixed"
      ? Math.min(order?.subtotal || 0, safeDiscountValue)
      : 0;
  const previewTax = Math.max(0, (order?.subtotal || 0) - previewDiscount) * (order?.taxPercent || 0) / 100;
  const previewAdvanceDeduction = Math.min(order?.advanceDeduction || 0, Math.max(0, (order?.subtotal || 0) - previewDiscount) + previewTax);
  const previewTotal = Math.max(0, Math.max(0, (order?.subtotal || 0) - previewDiscount) + previewTax - previewAdvanceDeduction);

  return (
    <div className="fixed inset-0 z-[10000] flex items-end justify-center sm:items-center sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className={`flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[2rem] bg-white shadow-2xl sm:rounded-[2rem] ${readOnly ? "sm:max-w-2xl" : view === "review" ? "sm:max-w-lg" : view === "bill" ? "sm:max-w-3xl" : "sm:max-w-4xl"}`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h3 className="text-[13px] font-pmedium uppercase tracking-widest text-slate-900">
              {view === "bill" ? "Settle bill" : table.name}
            </h3>
            <p className="text-[11px] font-pmedium text-slate-500">
              {view === "bill"
                ? `${table.name} · Order #${order?.orderNumber ?? ""}`
                : order
                  ? `Order #${order.orderNumber} · ${table.seats} seats`
                  : `No open order · ${table.seats} seats`}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {order && <span className={pill(TONE[order.status])}>{order.status}</span>}
            <button type="button" onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-700">
              <X size={18} />
            </button>
          </div>
        </div>

        {view === "order" && (
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:grid-cols-5">
          <div className={`flex flex-col gap-4 border-b border-slate-100 p-4 sm:p-6 md:border-b-0 ${readOnly ? "md:col-span-5" : "md:col-span-2 md:border-r"}`}>
            <div>
              <label className={LABEL}>Customer</label>
              <input className={FIELD} disabled={readOnly} placeholder="Customer name (optional)" value={customerName} onChange={(event) => setCustomerName(event.target.value)} />
            </div>
            <div>
              <label className={LABEL}>Notes</label>
              <textarea className={FIELD} disabled={readOnly} rows={2} placeholder="Allergies, seating, special requests" value={notes} onChange={(event) => setNotes(event.target.value)} />
            </div>
            {order && !readOnly && (
              <button type="button" onClick={handleSaveDetails} disabled={busy} data-readonly-write className={SECONDARY_BUTTON}>
                Save details
              </button>
            )}

            <div>
              <p className={LABEL}>Order rounds</p>
              {!order || order.items.length === 0 ? (
                <p className="text-[11px] font-pmedium text-slate-400">No items yet.</p>
              ) : (
                <div className="space-y-2">
                  {(order.rounds?.length ? order.rounds : [{ roundNumber: 1, label: "Round 1", status: order.status === "Served" ? "Served" : "Sent", items: order.items }]).map((round) => (
                    <div key={round.roundNumber} className="overflow-hidden rounded-xl border border-slate-100">
                      <div className="flex items-center justify-between bg-slate-50 px-3 py-2">
                        <div>
                          <p className="text-[11px] font-pmedium text-slate-900">{round.label || `Round ${round.roundNumber}`}</p>
                          <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">{round.status}</p>
                        </div>
                        {round.status !== "Served" && (
                          <button type="button" onClick={() => handlePrintKot(round)} aria-label={`Print KOT for ${round.label || `Round ${round.roundNumber}`}`} className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700">
                            <Printer size={12} />
                          </button>
                        )}
                      </div>
                      <div className="divide-y divide-slate-50">
                        {round.items.map((line) => {
                          const canVoidLine = !readOnly && Boolean(order?.rounds?.length) && round.status !== "Served";
                          return (
                            <div key={`${round.roundNumber}-${line.menuItemId}`} className="flex items-center justify-between px-3 py-2 text-[11px] font-pmedium">
                              <span>{line.quantity} × {line.name}</span>
                              <div className="flex items-center gap-2">
                                <span>{formatCurrency(line.lineTotal)}</span>
                                {canVoidLine && (
                                  <button
                                    type="button"
                                    onClick={() => handleVoidItem(round.roundNumber, line)}
                                    disabled={busy}
                                    data-readonly-write
                                    aria-label={`Void ${line.name}`}
                                    title="Void quantity"
                                    className="rounded border border-slate-200 p-1 text-rose-600 hover:border-rose-200 hover:bg-rose-50"
                                  >
                                    <X size={11} />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {order && (readOnly || order.status === "Paid") && (
              <div className="rounded-2xl border border-dashed border-slate-300 p-4 text-[12px]">
                <p className="text-center font-pmedium text-slate-900">{settings.companyName || "Cafe Bill"}</p>
                <p className="text-center font-pmedium text-[11px] text-slate-500">Bill · Order #{order.orderNumber}</p>
                <p className="text-center font-pmedium text-[11px] text-slate-500">
                  {table.name} · {new Date(order.billedAt || order.createdAt).toLocaleString()}
                  {order.customerName ? ` · ${order.customerName}` : ""}
                </p>
                <div className="my-2 divide-y divide-slate-100 border-y font-pmedium border-slate-100">
                  {order.items.map((line) => (
                    <div key={line.menuItemId} className="flex justify-between py-1">
                      <span>
                        {line.quantity} × {line.name}
                      </span>
                      <span>{formatCurrency(line.lineTotal)}</span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between font-pmedium text-slate-900">
                  <span>Subtotal</span>
                  <span>{formatCurrency(order.subtotal)}</span>
                </div>
                {order.discountAmount > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>−{formatCurrency(order.discountAmount)}</span></div>}
                {order.taxAmount > 0 && <div className="flex justify-between font-pmedium text-slate-600"><span>Tax ({order.taxPercent}%)</span><span>{formatCurrency(order.taxAmount)}</span></div>}
                {(order.advanceDeduction || 0) > 0 && <div className="flex justify-between text-emerald-700"><span>Advance deposit{order.advanceAdjustment?.reservationCode ? ` (${order.advanceAdjustment.reservationCode})` : ""}</span><span>−{formatCurrency(order.advanceDeduction || 0)}</span></div>}
                <div className="flex justify-between font-pmedium text-slate-900">
                  <span>Net due</span>
                  <span>{formatCurrency(order.total)}</span>
                </div>
                {order.waiterName && <p className="mt-2 text-center font-pmedium text-[10px] text-slate-500">Waiter: {order.waiterName}</p>}
                {order.paymentMethod && <p className="text-center font-pmedium text-[10px] text-slate-500">Paid via {order.paymentMethod}</p>}
              </div>
            )}

            {/* While ordering, the sheet shows totals only: the itemised bill
                lives in the bill view instead of being drawn twice in the same
                scroll column as the round list. */}
            {order && !readOnly && order.status !== "Paid" && (
              <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 text-[11px] font-pmedium">
                <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{formatCurrency(order.subtotal)}</span></div>
                {order.discountAmount > 0 && <div className="mt-1 flex justify-between text-emerald-700"><span>Discount</span><span>−{formatCurrency(order.discountAmount)}</span></div>}
                {order.taxAmount > 0 && <div className="mt-1 flex justify-between text-slate-600"><span>Tax ({order.taxPercent}%)</span><span>{formatCurrency(order.taxAmount)}</span></div>}
                {(order.advanceDeduction || 0) > 0 && <div className="mt-1 flex justify-between text-emerald-700"><span>Advance deposit{order.advanceAdjustment?.reservationCode ? ` (${order.advanceAdjustment.reservationCode})` : ""}</span><span>−{formatCurrency(order.advanceDeduction || 0)}</span></div>}
                {/* order.total is subtotal + tax until the bill is settled —
                    it excludes the advance deposit, so showing it under a
                    deposit line printed "Subtotal 3000 · −500 · Net due 3000". */}
                <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-[13px] text-slate-900"><span>Net due</span><span>{formatCurrency(previewTotal)}</span></div>
                {order.status === "Served" && (
                  <button type="button" onClick={() => setView("bill")} className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-pmedium uppercase tracking-widest text-[#2563EB] hover:text-blue-700">
                    <Receipt size={12} /> View itemised bill
                  </button>
                )}
              </div>
            )}

            {order && ["Served", "Paid"].includes(order.status) && (
              <button type="button" onClick={handlePrintBill} className={`${SECONDARY_BUTTON} w-full`}>
                <Printer size={13} /> Print bill
              </button>
            )}

            {order && !readOnly && (
              <div className="mt-auto flex justify-center flex-wrap gap-2">
                {!["Served", "Paid"].includes(order.status) && (
                  <button type="button" onClick={() => handleStatus("Served")} disabled={busy} data-readonly-write className={PRIMARY_BUTTON}>
                    Mark as served
                  </button>
                )}
                {!["Served", "Paid"].includes(order.status) && (
                  <button type="button" onClick={handleVoid} disabled={busy} data-readonly-write className="inline-flex items-center rounded-2xl px-3 py-2.5 text-[10px] font-pmedium uppercase tracking-widest text-rose-600 hover:bg-rose-50">Void order</button>
                )}
              </div>
            )}
          </div>

          <div className={`flex flex-col gap-3 p-4 sm:p-6 md:col-span-3 ${readOnly ? "hidden" : ""}`}>
            <div className="flex items-center justify-between rounded-xl bg-blue-50 px-3 py-2 text-[11px] font-pmedium text-blue-700">
              <span>Next kitchen ticket</span><span>Round {(order?.rounds?.length || 0) + 1}</span>
            </div>
            <div className="flex items-end justify-between gap-3">
              <div className="w-full sm:max-w-xs">
                <label className={LABEL}>Menu category</label>
                <select className={FIELD} value={category} onChange={(event) => setCategory(event.target.value)}>
                  {categories.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </div>
              <p className="hidden pb-2 text-right text-[9px] font-pmedium uppercase tracking-wider text-slate-400 sm:block">
                {category === "Popular" ? "Top 10 by settled quantity" : category === "Top Drinks" ? "Most ordered drinks" : `${visibleItems.length} available`}
              </p>
            </div>

            <div className="grid flex-1 content-start grid-cols-1 gap-2 pr-1 sm:grid-cols-2">
              {visibleItems.length === 0 && (
                <div className="col-span-full rounded-2xl bg-slate-50 p-6 text-center text-[11px] font-pmedium text-slate-400">
                  <p>{menuItems.length === 0 ? "No menu items yet. Add them in Cafe Management first." : "No available items in this category."}</p>
                  {menuItems.length === 0 && <EmptyStateLink label="Open Cafe Management" to="/key-apps/cafe-management/tables-menu" />}
                </div>
              )}
              {visibleItems.map((item) => {
                const quantity = draft[item._id] || 0;
                const orderedQuantity = itemPopularity[item._id] || 0;
                return (
                  <div key={item._id} className="flex items-center justify-between rounded-2xl border border-slate-200 p-3">
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-pmedium text-slate-900">{item.name}</p>
                      <p className="text-[11px] font-pmedium text-slate-500">{formatCurrency(item.price)}</p>
                      {category === "Popular" || category === "Top Drinks" ? (
                        <p className="mt-1 text-[9px] font-pmedium uppercase tracking-wider text-blue-500">
                          {orderedQuantity > 0 ? `${orderedQuantity} ordered` : "New menu item"}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => adjust(item._id, -1)} disabled={quantity === 0} aria-label={`Remove one ${item.name}`} className="rounded-lg border border-slate-200 p-1 disabled:opacity-40">
                        <Minus size={13} />
                      </button>
                      <span className="w-5 text-center text-[12px] font-pmedium">{quantity}</span>
                      <button type="button" onClick={() => adjust(item._id, 1)} aria-label={`Add one ${item.name}`} className="rounded-lg border border-slate-200 p-1">
                        <Plus size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <span className="text-[11px] font-pmedium text-slate-500">
                {draftLines.length === 0 ? "Pick items to add" : `${draftLines.length} item(s) · ${formatCurrency(draftTotal)}`}
              </span>
              <button type="button" onClick={() => setView("review")} disabled={busy || draftLines.length === 0} className={PRIMARY_BUTTON}>
                Review order
              </button>
            </div>
          </div>
        </div>

        )}
        <div className={`flex flex-wrap justify-end gap-2 border-t border-slate-100 px-6 py-4 ${view === "order" ? "" : "hidden"}`}>
          {/* <button type="button" onClick={onClose} className={SECONDARY_BUTTON}>
            Close
          </button> */}
          {order && !readOnly && order.status === "Served" && (
            <button type="button" onClick={() => setView("bill")} disabled={busy} className={PRIMARY_BUTTON}>
              Discount &amp; settle
            </button>
          )}
        </div>

      {view === "review" && (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-[13px] font-pmedium uppercase tracking-widest text-slate-900">Review kitchen order</h3>
                <p className="mt-1 text-[11px] font-pmedium text-slate-500">
                  {table.name} · {order ? `Round ${(order.rounds?.length || 0) + 1}` : "Round 1"}
                </p>
              </div>
              <button type="button" onClick={() => setView("order")} aria-label="Close order review" className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-6">
              <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3">
                <div className="flex justify-between gap-4 text-[10px] font-pmedium">
                  <span className="uppercase tracking-wider text-blue-600">Customer</span>
                  <span className="truncate text-slate-800">{customerName || "Walk-in customer"}</span>
                </div>
                {notes ? <p className="mt-2 border-t border-blue-100 pt-2 text-[10px] text-slate-600"><span className="font-pmedium">Notes:</span> {notes}</p> : null}
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="grid grid-cols-[1fr_auto_auto] gap-3 border-b border-slate-100 bg-slate-50 px-4 py-2 text-[9px] font-pmedium uppercase tracking-widest text-slate-400">
                  <span>Selected item</span><span>Quantity</span><span>Amount</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {draftLines.map((line) => (
                    <div key={line.item._id} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-pmedium text-slate-900">{line.item.name}</p>
                        <button type="button" onClick={() => setDraft((current) => ({ ...current, [line.item._id]: 0 }))} className="mt-1 text-[9px] font-pmedium uppercase tracking-wider text-rose-500 hover:text-rose-700">Remove</button>
                      </div>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => adjust(line.item._id, -1)} aria-label={`Reduce ${line.item.name}`} className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"><Minus size={12} /></button>
                        <span className="w-5 text-center text-[12px] font-pmedium text-slate-900">{line.quantity}</span>
                        <button type="button" onClick={() => adjust(line.item._id, 1)} aria-label={`Add ${line.item.name}`} className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"><Plus size={12} /></button>
                      </div>
                      <span className="min-w-20 text-right text-[11px] font-pmedium text-slate-900">{formatCurrency(line.lineTotal)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-950 px-4 py-3 text-white">
                <div><p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Selected quantity</p><p className="mt-1 text-[13px] font-pmedium">{draftLines.reduce((sum, line) => sum + line.quantity, 0)} items</p></div>
                <div className="text-right"><p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Round value</p><p className="mt-1 text-[16px] font-pmedium">{formatCurrency(draftTotal)}</p></div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-6 py-4">
              <button type="button" onClick={() => setView("order")} className={SECONDARY_BUTTON}>Back to menu</button>
              <button type="button" onClick={handleAddItems} disabled={busy || draftLines.length === 0} data-readonly-write className={PRIMARY_BUTTON}>
                {busy && <Loader2 size={13} className="animate-spin" />}
                {order ? "Send next round" : "Send round 1"}
              </button>
            </div>
          </div>
        </div>
      )}

      {view === "bill" && order && order.status === "Served" && (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-3">
            <button type="button" onClick={() => setView("order")} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-[10px] font-pmedium uppercase tracking-widest text-slate-600 transition hover:bg-slate-50">
              <ArrowLeft size={13} /> Back to order
            </button>
            <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Order #{order.orderNumber} · {table.name}</p>
          </div>

            <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-5">
              <div className="border-b border-slate-100 p-6 md:col-span-3 md:border-b-0 md:border-r">
                <div className="mb-4 flex items-start justify-between">
                  <div>
                    <p className="text-[12px] font-pmedium text-slate-900">{settings.companyName || "Cafe Bill"}</p>
                    <p className="mt-1 text-[10px] text-slate-500">{order.customerName || "Table customer"} · Waiter: {order.waiterName || "Not recorded"}</p>
                  </div>
                  <span className={pill("emerald")}>Served</span>
                </div>

                <div className="rounded-xl border border-slate-100">
                  <div className="grid grid-cols-[1fr_auto_auto] gap-3 border-b border-slate-100 bg-slate-50 px-4 py-2 text-[9px] font-pmedium uppercase tracking-widest text-slate-400">
                    <span>Item</span><span>Qty</span><span>Amount</span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {order.items.map((line) => (
                      <div key={line.menuItemId} className="grid grid-cols-[1fr_auto_auto] gap-3 px-4 py-2.5 text-[11px] font-pmedium">
                        <span className="truncate text-slate-800">{line.name}</span>
                        <span className="text-slate-500">{line.quantity}</span>
                        <span className="min-w-20 text-right text-slate-900">{formatCurrency(line.lineTotal)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 space-y-2 text-[11px] font-pmedium">
                  <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{formatCurrency(order.subtotal)}</span></div>
                  <div className="flex justify-between text-emerald-700"><span>Discount</span><span>−{formatCurrency(previewDiscount)}</span></div>
                  <div className="flex justify-between text-slate-600"><span>Tax ({order.taxPercent}%)</span><span>{formatCurrency(previewTax)}</span></div>
                  {previewAdvanceDeduction > 0 && <div className="flex justify-between text-emerald-700"><span>Advance deposit{order.advanceAdjustment?.reservationCode ? ` (${order.advanceAdjustment.reservationCode})` : ""}</span><span>−{formatCurrency(previewAdvanceDeduction)}</span></div>}
                  <div className="flex justify-between border-t border-slate-200 pt-3 text-[15px] text-slate-950"><span>Net due</span><span>{formatCurrency(previewTotal)}</span></div>
                </div>
              </div>

              <div className="flex flex-col gap-4 bg-slate-50/70 p-6 md:col-span-2">
                <div>
                  <label className={LABEL}>Discount type</label>
                  <select className={FIELD} value={discountType} onChange={(event) => setDiscountType(event.target.value as typeof discountType)}>
                    <option value="none">No discount</option>
                    <option value="percentage">Percentage</option>
                    <option value="fixed">Fixed amount</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL}>{discountType === "percentage" ? "Discount percentage" : "Discount amount"}</label>
                  <input className={FIELD} type="number" min="0" max={discountType === "percentage" ? 100 : undefined} disabled={discountType === "none"} value={discountValue} onChange={(event) => setDiscountValue(Number(event.target.value) < 0 ? "0" : event.target.value)} />
                </div>
                <div>
                  <label className={LABEL}>Payment method</label>
                  <select className={FIELD} value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}>
                    <option>Cash</option><option>Card</option><option>UPI</option><option>Bank Transfer</option><option>Other</option>
                  </select>
                </div>

                <div className="mt-auto rounded-2xl border border-blue-100 bg-white p-4 shadow-sm">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Collect from customer</p>
                  <p className="mt-1 text-[24px] font-pmedium text-slate-950">{formatCurrency(previewTotal)}</p>
                  <button type="button" onClick={handlePaidAndDone} disabled={busy} data-readonly-write className={`${PRIMARY_BUTTON} mt-4 w-full`}>
                    {busy && <Loader2 size={13} className="animate-spin" />} Confirm payment &amp; print bill
                  </button>
                </div>
              </div>
            </div>
        </div>
      )}
      </div>
    </div>
  );
}

function InsightsTab({ formatCurrency, unitScope, isFounderScope }: { formatCurrency: (value?: number) => string; unitScope: UnitScope; isFounderScope: boolean }) {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    getCafeAnalytics(days, isFounderScope ? unitScopeQueryParam(unitScope) : undefined)
      .then((res) => {
        if (!cancelled) setData(res?.data?.data || null);
      })
      .catch((error) => {
        if (!cancelled) toast.error(getErrorMessage(error, "Unable to load insights."));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [days, isFounderScope, unitScope]);

  const maxQuantity = Math.max(1, ...(data?.topItems || []).map((item: any) => item.quantity));
  const maxHourOrders = Math.max(1, ...(data?.peakHours || []).map((hour: any) => hour.orders));
  const busiestHour = [...(data?.peakHours || [])].sort((a: any, b: any) => b.orders - a.orders)[0];
  const hourBuckets = Array.from({ length: 24 }, (_, hour) => {
    const match = (data?.peakHours || []).find((entry: any) => entry.hour === hour);
    return { hour, orders: match?.orders || 0 };
  });
  const insightShare = (value: number) => data?.summary?.billedOrders
    ? Math.min(100, Math.round((value / data.summary.billedOrders) * 100))
    : 0;

  return (
    <>
      {isLoading || !data ? (
        <div className="flex items-center gap-2 p-4 text-sm text-slate-500">
          <Loader2 size={16} className="animate-spin" /> Loading insights...
        </div>
      ) : (
        <>
          <MetricCardGrid
            tourId="cafe-orders-insights-summary"
            columns={4}
            cards={[
              { label: "Revenue", value: formatCurrency(data.summary.revenue), note: "Settled bills in this period", badge: `${days} days`, progress: data.summary.revenue ? 100 : 0, icon: Receipt, tone: "blue" },
              { label: "Bills settled", value: data.summary.billedOrders, note: "Paid café orders", badge: data.summary.billedOrders ? "Settled" : "None", progress: data.summary.billedOrders ? 100 : 0, icon: CheckCircle2, tone: "emerald" },
              { label: "Average bill", value: formatCurrency(data.summary.averageBill), note: "Per settled order", badge: "Average", progress: data.summary.averageBill ? 100 : 0, icon: Tag, tone: "violet" },
              { label: "Busiest hour", value: busiestHour && busiestHour.orders > 0 ? `${String(busiestHour.hour).padStart(2, "0")}:00` : "—", note: "Highest order volume", badge: busiestHour?.orders ? `${busiestHour.orders} bills` : "No activity", progress: insightShare(busiestHour?.orders || 0), icon: Users, tone: "amber" },
            ]}
          />

          <div className="flex min-h-110 flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm md:rounded-[2rem]">
            <div data-tour="cafe-orders-insights-period" className={TOOLBAR}>
              <p className="text-[11px] font-pmedium text-slate-500">Based on settled bills in the selected period.</p>
              <div className="relative flex items-center">
                <select
                  aria-label="Choose insights period"
                  value={days}
                  onChange={(event) => setDays(Number(event.target.value) as 7 | 30 | 90)}
                  className="h-10 cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-[11px] font-pmedium text-slate-600 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                >
                  <option value={7}>Last 7 days</option>
                  <option value={30}>Last 30 days</option>
                  <option value={90}>Last 90 days</option>
                </select>
                <ChevronDown size={13} aria-hidden="true" className="pointer-events-none absolute right-3 text-slate-400" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 p-4 xl:grid-cols-2">
              <section data-tour="cafe-orders-insights-most-ordered" className="rounded-[2rem] border border-slate-100 bg-white p-5 shadow-sm">
                <h3 className="mb-4 text-[11px] font-pmedium uppercase tracking-widest text-slate-500">Most ordered</h3>
                {data.topItems.length === 0 ? (
                  <p className="text-[11px] font-pmedium text-slate-400">No settled bills in this period.</p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {data.topItems.map((item: any, index: number) => (
                      <div key={item.menuItemId} className="flex flex-col gap-1">
                        <div className="flex justify-between text-[12px] font-pmedium text-slate-900">
                          <span>
                            {index + 1}. {item.name}
                          </span>
                          <span className="text-slate-500">
                            {item.quantity} sold · {formatCurrency(item.revenue)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100">
                          <div className="h-1.5 rounded-full bg-[#2563EB]" style={{ width: `${(item.quantity / maxQuantity) * 100}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section data-tour="cafe-orders-insights-peak" className="rounded-[2rem] border border-slate-100 bg-white p-5 shadow-sm">
                <h3 className="mb-4 text-[11px] font-pmedium uppercase tracking-widest text-slate-500">Peak hours</h3>
                <div className="flex h-40 items-end gap-1">
                  {hourBuckets.map((bucket) => (
                    <div key={bucket.hour} className="flex flex-1 flex-col items-center" title={`${bucket.hour}:00 — ${bucket.orders} bills`}>
                      <div
                        className={`w-full rounded-t ${bucket.orders === maxHourOrders && bucket.orders > 0 ? "bg-[#2563EB]" : "bg-slate-200"}`}
                        style={{ height: `${(bucket.orders / maxHourOrders) * 100}%`, minHeight: bucket.orders ? 4 : 2 }}
                      />
                    </div>
                  ))}
                </div>
                <div className="mt-1 flex justify-between text-[9px] font-pmedium text-slate-400">
                  <span>00</span>
                  <span>06</span>
                  <span>12</span>
                  <span>18</span>
                  <span>23</span>
                </div>
              </section>
            </div>

            <div data-tour="cafe-orders-insights-daily" className="border-t border-slate-100">
              <DataTable
                compact
                paginate={false}
                rows={[...data.daily].reverse()}
                rowKey={(day: any) => day.date}
                emptyText="No settled bills in this period."
                emptyIcon={Receipt}
                columns={[
                  { key: "date", header: "Date", render: (day: any) => day.date },
                  { key: "bills", header: "Bills", className: "text-center", render: (day: any) => day.orders },
                  { key: "revenue", header: "Revenue", className: "text-right", render: (day: any) => formatCurrency(day.revenue) },
                ]}
              />
            </div>
          </div>
        </>
      )}
    </>
  );
}

function OrderHistoryTab({
  tables,
  formatCurrency,
  onView,
  unitScope,
  isFounderScope,
}: {
  tables: CafeTable[];
  formatCurrency: (value?: number) => string;
  onView: (table: CafeTable, order: CafeOrder) => void;
  unitScope: UnitScope;
  isFounderScope: boolean;
}) {
  const [orders, setOrders] = useState<CafeOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"All" | "Paid" | "Cancelled">("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    getCafeOrders({
      scope: "history",
      from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
      to: to ? new Date(`${to}T23:59:59`).toISOString() : undefined,
      ...(isFounderScope ? unitScopeQueryParam(unitScope) : {}),
    })
      .then((res) => {
        if (!cancelled) setOrders(Array.isArray(res?.data?.data) ? res.data.data : []);
      })
      .catch((error) => {
        if (!cancelled) toast.error(getErrorMessage(error, "Unable to load order history."));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [from, isFounderScope, to, unitScope]);

  const tableName = (tableId: string | null) => tables.find((table) => table._id === tableId)?.name || "—";

  const filtered = orders.filter((order) => {
    if (status !== "All" && order.status !== status) return false;
    if (!query.trim()) return true;
    const needle = query.trim().toLowerCase();
    return (
      String(order.orderNumber).includes(needle) ||
      order.customerName.toLowerCase().includes(needle) ||
      tableName(order.tableId).toLowerCase().includes(needle)
    );
  });

  const billedTotal = filtered.filter((order) => order.status === "Paid").reduce((sum, order) => sum + order.total, 0);
  const paidCount = filtered.filter((order) => order.status === "Paid").length;
  const cancelledCount = filtered.filter((order) => order.status === "Cancelled").length;
  const historyShare = (value: number) => filtered.length ? Math.round((value / filtered.length) * 100) : 0;

  return (
    <>
      <MetricCardGrid
        tourId="cafe-orders-history-summary"
        columns={4}
        cards={[
          { label: "Orders", value: filtered.length, note: "Matching the current filters", badge: `${paidCount} paid`, progress: filtered.length ? 100 : 0, icon: Receipt, tone: "blue" },
          { label: "Paid", value: paidCount, note: "Settled café bills", badge: `${historyShare(paidCount)}% settled`, progress: historyShare(paidCount), icon: CheckCircle2, tone: "emerald" },
          { label: "Cancelled", value: cancelledCount, note: "Voided orders", badge: cancelledCount ? "Voided" : "None", progress: historyShare(cancelledCount), icon: X, tone: "rose" },
          { label: "Revenue", value: formatCurrency(billedTotal), note: "Collected from paid orders", badge: "Paid value", progress: billedTotal ? 100 : 0, icon: Tag, tone: "violet" },
        ]}
      />

      <DataTable
        tableTourId="cafe-orders-history-table"
        rows={filtered}
        rowKey={(order) => order._id}
        loading={isLoading}
        pageSize={15}
        emptyText="No orders match these filters."
        emptyIcon={Receipt}
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder="Search order #, customer or table..."
        searchTourId="cafe-orders-history-search"
        filters={
          <div data-tour="cafe-orders-history-toolbar" className="flex flex-wrap items-center gap-2">
            <DatePickerField value={from} max={to || undefined} onChange={setFrom} ariaLabel="From date" placeholder="From date" size="compact" className="w-[146px]" />
            <DatePickerField value={to} min={from || undefined} onChange={setTo} ariaLabel="To date" placeholder="To date" size="compact" className="w-[146px]" />
            <div className="relative flex items-center">
              <select
                aria-label="Filter order history by status"
                value={status}
                onChange={(event) => setStatus(event.target.value as typeof status)}
                className="h-10 cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-[11px] font-pmedium text-slate-600 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
              >
                <option value="All">All statuses</option>
                <option value="Paid">Paid</option>
                <option value="Cancelled">Cancelled</option>
              </select>
              <ChevronDown size={13} aria-hidden="true" className="pointer-events-none absolute right-3 text-slate-400" />
            </div>
          </div>
        }
        columns={[
          { key: "order", header: "Order", render: (order) => `#${order.orderNumber}` },
          { key: "table", header: "Table", render: (order) => tableName(order.tableId) },
          { key: "customer", header: "Customer", render: (order) => order.customerName || "—" },
          { key: "items", header: "Items", render: (order) => order.items.reduce((sum, line) => sum + line.quantity, 0) },
          { key: "date", header: "Date", render: (order) => new Date(order.billedAt || order.createdAt || "").toLocaleString() },
          { key: "total", header: "Total", render: (order) => formatCurrency(order.total) },
          {
            key: "status",
            header: "Status",
            render: (order) => (
              <span className={pill(TONE[order.status])} title={order.status === "Cancelled" && order.cancelReason ? `Void reason: ${order.cancelReason}` : undefined}>{order.status}</span>
            ),
          },
        ]}
        actions={(order) => {
          const table = tables.find((entry) => entry._id === String(order.tableId));
          return table ? (
            <button type="button" onClick={() => onView(table, order)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-600 shadow-sm transition-all hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600">
              View
            </button>
          ) : null;
        }}
      />
    </>
  );
}
