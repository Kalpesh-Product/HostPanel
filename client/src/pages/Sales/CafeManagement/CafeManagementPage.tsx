import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import * as XLSX from "xlsx";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import {
  Armchair,
  Receipt,
  CheckCircle2,
  Edit2,
  Eye,
  FileDown,
  ListChecks,
  Loader2,
  Plus,
  Printer,
  Settings2,
  Tag,
  Tags,
  Trash2,
  UtensilsCrossed,
  Users,
  X,
  XCircle,
} from "lucide-react";
import PageFrame from "../../../components/Pages/PageFrame";
import PageShell from "../../../components/page/PageShell";
import ModuleHeader from "../../../components/page/ModuleHeader";
import MetricCardGrid, { type MetricCard } from "../../../components/page/MetricCardGrid";
import DataTable from "../../../components/page/DataTable";
import WebsiteFormField from "../../../components/WebsiteFormField";
import UnitScopeSelector from "../../../components/UnitScopeSelector";
import useUnitReadScope from "../../../hooks/useUnitReadScope";
import DatePickerField from "../../../components/ui/DatePickerField";
import BulkUploadModal from "../../../components/BulkUploadModal";
import ReservationsPanel from "../CafeShared/ReservationsPanel";
import { useAppConfirm } from "../../../components/app/AppConfirmProvider";
import useWorkspacePreferences from "../../../hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "../../../lib/workspaceLocalization";
import {
  createCafeCategory,
  bulkCreateCafeMenuItems,
  createCafeMenuItem,
  createCafeTable,
  deleteCafeCategory,
  deleteCafeMenuItem,
  deleteCafeTable,
  getCafeCategories,
  getCafeMenuItems,
  getCafeOrders,
  getCafeSettings,
  getCafeAnalytics,
  getCafeTables,
  updateCafeMenuItem,
  updateCafeOrderRoundItem,
  updateCafeOrderStatus,
  updateCafeSettings,
  updateCafeTable,
  billCafeOrder,
  type CafeCategory,
  type CafeMenuItem,
  type CafeTable,
  type CafeOrder,
  type CafeOrderLine,
  type CafeSettings,
} from "../../../services/cafe";

type Tab = "reservations" | "orders" | "tables" | "menu" | "history" | "reports" | "settings";
const TAB_KEYS: Tab[] = ["reservations", "orders", "tables", "menu", "history", "reports", "settings"];

// Titles and sub-text for the dedicated routes the Cafe Management
// dashboard's module cards open (keyed by the locked tab group).
const CAFE_VIEW_META: Record<string, { title: string; subtitle: string }> = {
  reservations: {
    title: "Cafe Reservations",
    subtitle: "Book tables in advance and manage today's seating.",
  },
  orders: {
    title: "Orders Management",
    subtitle: "Track floor orders live — take, serve, and settle bills.",
  },
  "tables-menu": {
    title: "Tables & Menu Items",
    subtitle: "Floor inventory and menu availability, side by side.",
  },
  history: {
    title: "Order History",
    subtitle: "Every settled and cancelled bill, ready to review.",
  },
  "reports-settings": {
    title: "Reports & Settings",
    subtitle: "Cafe performance reports and outlet configuration in one place.",
  },
};
type TableFilter = "All" | "Free" | "Occupied" | "Inactive";
type MenuFilter = "All" | "Available" | "Unavailable";

const selectClass =
  "h-10 cursor-pointer rounded-xl border border-slate-200 bg-white px-3 text-[11px] font-pmedium text-slate-600 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20";
const FIELD =
  "w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-700 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all";
const LABEL = "mb-1.5 block text-[10px] font-pmedium uppercase tracking-widest text-slate-400";
const ACTION_BUTTON =
  "rounded-lg border border-slate-200 bg-white p-2 text-slate-600 shadow-sm transition-all hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600";
const DELETE_BUTTON =
  "rounded-lg border border-slate-200 bg-white p-2 text-slate-600 shadow-sm transition-all hover:border-red-200 hover:bg-red-50 hover:text-red-600";
const ACTION_BUTTON_LABELLED =
  "bg-white border border-slate-200 text-slate-600 px-4 py-2.5 rounded-2xl font-pmedium text-[10px] flex items-center gap-1.5 shadow-sm hover:bg-slate-50 active:scale-95 transition-all whitespace-nowrap";
const ADD_BUTTON =
  "bg-[#2563EB] text-white px-4 py-2.5 rounded-2xl font-pmedium text-[10px] flex items-center gap-1.5 shadow-sm hover:bg-blue-700 active:scale-95 transition-all whitespace-nowrap";
const SAVE_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest text-white shadow-sm hover:bg-blue-700 disabled:opacity-50";
const CANCEL_BUTTON =
  "inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest text-slate-600 hover:bg-slate-50";

const getErrorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.message || fallback;

type DateScope = "today" | "yesterday" | "custom";

const getLocalDateInput = (offsetDays = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const pillClass = (tone: "emerald" | "amber" | "red" | "slate" | "blue") => {
  const tones = {
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
    red: "border-red-200 bg-red-50 text-red-700",
    slate: "border-slate-200 bg-slate-100 text-slate-600",
    blue: "border-blue-200 bg-blue-50 text-blue-700",
  };
  return `inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-pmedium uppercase tracking-widest ${tones[tone]}`;
};

const emptyRow = (colSpan: number, message: string) => (
  <tr>
    <td colSpan={colSpan} className="bg-slate-50/50 py-20 text-center text-slate-400">
      <p className="text-sm font-pmedium">{message}</p>
    </td>
  </tr>
);

export default function CafeManagementPage({ lockedTabs }: { lockedTabs?: Tab[] }) {
  const workspacePreferences = useWorkspacePreferences();
  const formatCurrency = (value = 0) =>
    formatWorkspaceCurrency(Number(value || 0), workspacePreferences.currency, { maximumFractionDigits: 2 });

  // Dedicated routes from the management dashboard lock the page to one tab
  // or a pair (Tables & Menu Items, Reports & Settings); every other entry
  // point falls back to router state or the orders tab.
  const location = useLocation();
  const requestedTab = (location.state as { tab?: string } | null)?.tab;
  const [tab, setTab] = useState<Tab>(
    lockedTabs?.[0] ||
      (requestedTab && TAB_KEYS.includes(requestedTab as Tab) ? (requestedTab as Tab) : "orders"),
  );
  const { confirm } = useAppConfirm();
  const viewMeta = lockedTabs ? CAFE_VIEW_META[lockedTabs.join("-")] : undefined;
  const [tableFilter, setTableFilter] = useState<TableFilter>("All");
  const [menuFilter, setMenuFilter] = useState<MenuFilter>("All");
  const [menuCategory, setMenuCategory] = useState("All Categories");
  const [searchQuery, setSearchQuery] = useState("");
  const [tables, setTables] = useState<CafeTable[]>([]);
  const [menuItems, setMenuItems] = useState<CafeMenuItem[]>([]);
  const [categoryList, setCategoryList] = useState<CafeCategory[]>([]);
  const [openOrders, setOpenOrders] = useState<CafeOrder[]>([]);
  const [settings, setSettings] = useState<CafeSettings>({ companyName: "", googleReviewUrl: "", showReviewQr: false, taxPercent: 0, cafeStartTime: "06:00", reservationPolicy: { allowOnlineReservations: true, type: "free", chargeBasis: "per_table", coverChargeAmount: 0, minimumSpend: true } });
  const [isLoading, setIsLoading] = useState(true);
  const [dialog, setDialog] = useState<{ kind: "tables" | "menu" | "categories" | "bulk" | "order"; table?: CafeTable; item?: CafeMenuItem; order?: CafeOrder } | null>(null);

  const [floorOrders, setFloorOrders] = useState<CafeOrder[]>([]);
  const [isFloorLoading, setIsFloorLoading] = useState(true);
  const [floorDateScope, setFloorDateScope] = useState<DateScope>("today");
  const [floorCustomDate, setFloorCustomDate] = useState(getLocalDateInput());
  const { unitScope, setUnitScope, isFounder, scopeParams } = useUnitReadScope();

  const loadAll = async () => {
    try {
      const [tablesRes, menuRes, categoriesRes, openRes, settingsRes] = await Promise.all([getCafeTables(scopeParams), getCafeMenuItems(), getCafeCategories(), getCafeOrders({ scope: "open", ...scopeParams }), getCafeSettings()]);
      setTables(Array.isArray(tablesRes?.data?.data) ? tablesRes.data.data : []);
      setMenuItems(Array.isArray(menuRes?.data?.data) ? menuRes.data.data : []);
      setCategoryList(Array.isArray(categoriesRes?.data?.data) ? categoriesRes.data.data : []);
      setOpenOrders(Array.isArray(openRes?.data?.data) ? openRes.data.data : []);
      setSettings(settingsRes?.data?.data || settings);
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to load cafe management data."));
    } finally {
      setIsLoading(false);
    }
  };

  const loadFloorOrders = async () => {
    setIsFloorLoading(true);
    try {
      const dateInput = floorDateScope === "today" ? getLocalDateInput() : floorDateScope === "yesterday" ? getLocalDateInput(-1) : floorCustomDate;
      const res = await getCafeOrders({
        from: new Date(`${dateInput}T00:00:00`).toISOString(),
        to: new Date(`${dateInput}T23:59:59`).toISOString(),
        ...scopeParams,
      });
      setFloorOrders(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to load floor orders."));
    } finally {
      setIsFloorLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [unitScope, isFounder]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void loadFloorOrders();
  }, [floorDateScope, floorCustomDate, unitScope, isFounder]); // eslint-disable-line react-hooks/exhaustive-deps

  const refreshAfterOrderChange = async () => {
    setDialog(null);
    await Promise.all([loadAll(), loadFloorOrders()]);
  };

  const refreshListsOnly = async () => {
    await Promise.all([loadAll(), loadFloorOrders()]);
  };

  const switchTab = (next: Tab) => {
    setTab(next);
    setSearchQuery("");
  };

  const search = searchQuery.trim().toLowerCase();

  const tableStatus = (table: CafeTable): "Inactive" | "Occupied" | "Free" =>
    !table.isActive ? "Inactive" : table.openOrder ? "Occupied" : "Free";

  const filteredTables = tables.filter((table) => {
    if (search && !table.name.toLowerCase().includes(search)) return false;
    return tableFilter === "All" || tableStatus(table) === tableFilter;
  });

  const categoryNames = useMemo(
    () => Array.from(new Set([...categoryList.map((category) => category.name), ...menuItems.map((item) => item.category).filter(Boolean)])),
    [categoryList, menuItems],
  );
  const categories = ["All Categories", ...categoryNames];

  const filteredMenu = menuItems.filter((item) => {
    if (search && !`${item.name} ${item.category}`.toLowerCase().includes(search)) return false;
    if (menuCategory !== "All Categories" && (item.category || "Uncategorised") !== menuCategory) return false;
    if (menuFilter === "Available") return item.isAvailable;
    if (menuFilter === "Unavailable") return !item.isAvailable;
    return true;
  });

  const tablesFree = tables.filter((t) => tableStatus(t) === "Free").length;
  const tablesOccupied = tables.filter((t) => tableStatus(t) === "Occupied").length;
  const tablesInactive = tables.filter((t) => tableStatus(t) === "Inactive").length;
  const menuAvailable = menuItems.filter((i) => i.isAvailable).length;
  const menuUnavailable = menuItems.filter((i) => !i.isAvailable).length;

  const summaryCards: MetricCard[] =
    tab === "tables"
      ? [
          { label: "Total Tables", value: tables.length, note: "Every table on the floor", icon: Armchair, tone: "blue" },
          { label: "Free", value: tablesFree, note: "Ready to seat", badge: "Free", progress: tables.length ? Math.round((tablesFree / tables.length) * 100) : 0, icon: CheckCircle2, tone: "emerald" },
          { label: "Occupied", value: tablesOccupied, note: "Currently serving", badge: "Occupied", progress: tables.length ? Math.round((tablesOccupied / tables.length) * 100) : 0, icon: Users, tone: "amber" },
          { label: "Inactive", value: tablesInactive, note: "Disabled tables", badge: tablesInactive ? "Disabled" : "Clear", progress: tables.length ? Math.round((tablesInactive / tables.length) * 100) : 0, icon: XCircle, tone: "rose" },
        ]
      : [
          { label: "Total Items", value: menuItems.length, note: "Every item on the menu", icon: UtensilsCrossed, tone: "blue" },
          { label: "Available", value: menuAvailable, note: "Ready to order", badge: "Available", progress: menuItems.length ? Math.round((menuAvailable / menuItems.length) * 100) : 0, icon: CheckCircle2, tone: "emerald" },
          { label: "Unavailable", value: menuUnavailable, note: "Off the menu for now", badge: menuUnavailable ? "Off" : "Clear", progress: menuItems.length ? Math.round((menuUnavailable / menuItems.length) * 100) : 0, icon: XCircle, tone: "rose" },
          { label: "Categories", value: Math.max(0, categories.length - 1), note: "Menu categories in use", icon: Tag, tone: "violet" },
        ];

  const handleToggleTable = async (table: CafeTable) => {
    if (table.isActive && table.openOrder) {
      toast.error("An occupied table cannot be disabled. Settle its order first.");
      return;
    }
    try {
      await updateCafeTable(table._id, { isActive: !table.isActive });
      await loadAll();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to update the table."));
    }
  };

  const handleDeleteTable = async (table: CafeTable) => {
    const approved = await confirm({ title: "Delete table?", message: `Remove ${table.name}? This cannot be undone.`, confirmLabel: "Delete" });
    if (!approved) return;
    try {
      await deleteCafeTable(table._id);
      toast.success("Table removed.");
      await loadAll();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to remove the table."));
    }
  };

  const handleToggleItem = async (item: CafeMenuItem) => {
    try {
      await updateCafeMenuItem(item._id, { isAvailable: !item.isAvailable });
      await loadAll();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to update availability."));
    }
  };

  const handleDeleteItem = async (item: CafeMenuItem) => {
    const approved = await confirm({ title: "Delete menu item?", message: `Remove “${item.name}” from the menu? This cannot be undone.`, confirmLabel: "Delete" });
    if (!approved) return;
    try {
      await deleteCafeMenuItem(item._id);
      toast.success("Menu item removed.");
      await loadAll();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to remove the menu item."));
    }
  };

  return (
    <div data-active-tab={tab} className="min-h-full text-[#0F172A] font-sans text-[12px]">
      <PageShell>
        <ModuleHeader
          tourId="cafe-header"
          icon={UtensilsCrossed}
          title={viewMeta?.title ?? "Cafe Management"}
          subtitle={
            viewMeta?.subtitle ??
            "Track floor orders, payments, menu, reports, and cafe controls."
          }
          actions={
            isFounder ? (
              <div data-tour="sales-cafe-page-unit-scope">
                <UnitScopeSelector value={unitScope} onChange={setUnitScope} allowAllUnits={false} />
              </div>
            ) : null
          }
        />

        {/* Tab strip — hidden on single-view dedicated routes; paired views
            (Tables & Menu Items, Reports & Settings) show only their tabs. */}
        {(lockedTabs ?? TAB_KEYS).length > 1 ? (
        <div data-tour="cafe-tabs" data-active-tab={tab} className="tab-strip flex flex-wrap gap-1.5 rounded-2xl border border-slate-100 bg-white p-1 shadow-sm">
          {(
            [
              { key: "reservations", label: "Reservations" },
              { key: "orders", label: "Orders Management" },
              { key: "tables", label: "Tables" },
              { key: "menu", label: "Menu Items" },
              { key: "history", label: "Order History" },
              { key: "reports", label: "Reports" },
              { key: "settings", label: "Settings" },
            ] as Array<{ key: Tab; label: string }>
          )
            .filter((item) => (lockedTabs ?? TAB_KEYS).includes(item.key))
            .map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => switchTab(item.key)}
              className={`flex-1 rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all ${
                tab === item.key ? "bg-[#2563EB] text-white shadow-sm" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        ) : null}

        {tab === "orders" && (
          <FloorOrdersPanel
            orders={floorOrders}
            isLoading={isFloorLoading}
            dateScope={floorDateScope}
            customDate={floorCustomDate}
            onDateScopeChange={setFloorDateScope}
            onCustomDateChange={setFloorCustomDate}
            tables={tables}
            formatCurrency={formatCurrency}
            onView={(order) => setDialog({ kind: "order", order })}
          />
        )}
        {tab === "reservations" && <ReservationsPanel tables={tables} allowCreate />}
        {tab === "history" && <OrderHistoryPanel tables={tables} formatCurrency={formatCurrency} onView={(order) => setDialog({ kind: "order", order })} />}
        {tab === "reports" && <CafeReportsPanel formatCurrency={formatCurrency} />}
        {tab === "settings" && <CafeSettingsPanel value={settings} onSaved={async () => { await loadAll(); }} />}

        {(tab === "tables" || tab === "menu") && <>
        <MetricCardGrid tourId="cafe-tables-menu-summary" cards={summaryCards} />

        {tab === "tables" ? (
          <DataTable
            tableTourId="cafe-tables-table"
            searchTourId="cafe-search"
            rows={filteredTables}
            rowKey={(table) => table._id}
            loading={isLoading}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search tables..."
            emptyText={tables.length === 0 ? "No tables yet. Add your first table to start taking orders." : "No tables match these filters."}
            filters={
              <select data-tour="cafe-table-status-filter" className={selectClass} value={tableFilter} onChange={(event) => setTableFilter(event.target.value as TableFilter)} aria-label="Filter by table status">
                {(["All", "Free", "Occupied", "Inactive"] as const).map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            }
            toolbarActions={
              <button data-tour="cafe-tables-create" type="button" onClick={() => setDialog({ kind: "tables" })} className={ADD_BUTTON}>
                <Plus size={13} strokeWidth={3} /> ADD TABLE
              </button>
            }
            columns={[
              { key: "name", header: "Table", render: (table) => table.name },
              { key: "seats", header: "Seats", className: "text-center", render: (table) => table.seats },
              { key: "order", header: "Current Order", render: (table) => (table.openOrder ? `#${table.openOrder.orderNumber} · ${table.openOrder.itemCount} items · ${formatCurrency(table.openOrder.total)}` : "—") },
              {
                key: "status",
                header: "Status",
                className: "text-center",
                render: (table) => {
                  const status = tableStatus(table);
                  const tone = status === "Free" ? "emerald" : status === "Occupied" ? "amber" : "slate";
                  return <span className={pillClass(tone)}>{status}</span>;
                },
              },
            ]}
            actions={(table) => (
              <>
                {table.openOrder && (
                  <button type="button" onClick={() => {
                    const current = openOrders.find((entry) => entry._id === table.openOrder?._id);
                    if (current) setDialog({ kind: "order", order: current });
                  }} className={ACTION_BUTTON} title="View Order">
                    <Eye size={14} />
                  </button>
                )}
                <button type="button" onClick={() => setDialog({ kind: "tables", table })} className={ACTION_BUTTON} title="Edit Table">
                  <Edit2 size={14} />
                </button>
                {(!table.isActive || !table.openOrder) && (
                  <button type="button" onClick={() => handleToggleTable(table)} className={table.isActive ? DELETE_BUTTON : ACTION_BUTTON} title={table.isActive ? "Disable Table" : "Enable Table"}>
                    {table.isActive ? <XCircle size={14} /> : <CheckCircle2 size={14} />}
                  </button>
                )}
                <button type="button" onClick={() => handleDeleteTable(table)} className={DELETE_BUTTON} title="Remove Table">
                  <Trash2 size={14} />
                </button>
              </>
            )}
          />
        ) : (
          <DataTable
            tableTourId="cafe-menu-table"
            searchTourId="cafe-search"
            rows={filteredMenu}
            rowKey={(item) => item._id}
            loading={isLoading}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search menu items..."
            emptyText={menuItems.length === 0 ? "No menu items yet. Add your first item to start taking orders." : "No menu items match these filters."}
            filters={
              <div data-tour="cafe-menu-filters" className="flex flex-wrap items-center gap-2">
                <select className={selectClass} value={menuFilter} onChange={(event) => setMenuFilter(event.target.value as MenuFilter)} aria-label="Filter by availability">
                  {(["All", "Available", "Unavailable"] as const).map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
                <select className={selectClass} value={menuCategory} onChange={(event) => setMenuCategory(event.target.value)} aria-label="Filter by category">
                  {categories.map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setMenuCategory("All Categories");
                    setMenuFilter("All");
                    setSearchQuery("");
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[10px] font-pmedium uppercase tracking-widest text-slate-600 shadow-sm transition-all hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                  title="Reset filters"
                >
                  <X size={14} />
                </button>
              </div>
            }
            toolbarActions={
              <>
                <button type="button" onClick={() => setDialog({ kind: "bulk" })} className={ACTION_BUTTON_LABELLED} title="Bulk add menu items">
                  <ListChecks size={13} /> BULK ADD
                </button>
                <button type="button" onClick={() => setDialog({ kind: "categories" })} className={ACTION_BUTTON_LABELLED} title="Manage Categories">
                  <Tags size={13} /> CATEGORIES
                </button>
                <button data-tour="cafe-menu-create" type="button" onClick={() => setDialog({ kind: "menu" })} className={ADD_BUTTON}>
                  <Plus size={13} strokeWidth={3} /> ADD MENU ITEM
                </button>
              </>
            }
            columns={[
              {
                key: "name",
                header: "Item",
                render: (item) => (
                  <div>
                    <p className="text-[12px] font-pmedium text-slate-900">{item.name}</p>
                    {item.description && <p className="text-[11px] text-slate-500">{item.description}</p>}
                  </div>
                ),
              },
              { key: "category", header: "Category", render: (item) => item.category },
              { key: "price", header: "Price", className: "text-right", render: (item) => formatCurrency(item.price) },
              {
                key: "availability",
                header: "Availability",
                className: "text-center",
                render: (item) => (
                  <button type="button" onClick={() => handleToggleItem(item)}>
                    <span className={pillClass(item.isAvailable ? "emerald" : "slate")}>{item.isAvailable ? "Available" : "Unavailable"}</span>
                  </button>
                ),
              },
            ]}
            actions={(item) => (
              <>
                <button type="button" onClick={() => setDialog({ kind: "menu", item })} className={ACTION_BUTTON} title="Edit Item">
                  <Edit2 size={14} />
                </button>
                <button type="button" onClick={() => handleDeleteItem(item)} className={DELETE_BUTTON} title="Remove Item">
                  <Trash2 size={14} />
                </button>
              </>
            )}
          />
        )}
        </>}
      </PageShell>

      {dialog?.kind === "tables" && (
        <TableDialog
          table={dialog.table}
          onClose={() => setDialog(null)}
          onSaved={async () => {
            setDialog(null);
            await loadAll();
          }}
        />
      )}
      {dialog?.kind === "menu" && (
        <MenuItemDialog
          item={dialog.item}
          categoryNames={categoryNames}
          onClose={() => setDialog(null)}
          onSaved={async () => {
            setDialog(null);
            await loadAll();
          }}
        />
      )}
      {dialog?.kind === "categories" && (
        <CategoriesDialog
          categories={categoryList}
          usage={(name) => menuItems.filter((item) => item.category === name).length}
          onClose={() => setDialog(null)}
          onChanged={loadAll}
        />
      )}
      {dialog?.kind === "bulk" && (
        <BulkMenuSheetModal categories={categoryNames} onClose={() => setDialog(null)} onSaved={async () => { await loadAll(); }} />
      )}
      {dialog?.kind === "order" && dialog.order && (
        <OwnerOrderDialog order={dialog.order} table={tables.find((entry) => entry._id === dialog.order?.tableId)} settings={settings} formatCurrency={formatCurrency} onClose={() => setDialog(null)} onChanged={refreshAfterOrderChange} onSilentChange={refreshListsOnly} />
      )}
    </div>
  );
}

function ModalShell({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="fixed inset-0 z-[10000] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[2rem] bg-white shadow-2xl sm:max-w-lg sm:rounded-[2rem]">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4">
          <h3 className="text-[13px] font-pmedium uppercase tracking-widest text-slate-900">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-700">
            <X size={18} />
          </button>
        </div>
        <div className="flex flex-col gap-4 overflow-y-auto p-6">{children}</div>
        <div className="flex shrink-0 justify-end gap-2 border-t border-slate-100 px-6 py-4">{footer}</div>
      </div>
    </div>
  );
}

function TableDialog({ table, onClose, onSaved }: { table?: CafeTable; onClose: () => void; onSaved: () => Promise<void> }) {
  const [name, setName] = useState(table?.name || "");
  const [seats, setSeats] = useState(String(table?.seats ?? 4));
  const [busy, setBusy] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) return toast.error("Table name is required.");
    const numericSeats = Number(seats);
    if (!Number.isInteger(numericSeats) || numericSeats < 1) return toast.error("Seats must be at least 1.");

    setBusy(true);
    try {
      if (table) {
        await updateCafeTable(table._id, { name: name.trim(), seats: numericSeats });
        toast.success("Table updated.");
      } else {
        await createCafeTable({ name: name.trim(), seats: numericSeats });
        toast.success("Table added.");
      }
      await onSaved();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to save the table."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      title={table ? "Edit Table" : "Add Table"}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={CANCEL_BUTTON}>Cancel</button>
          <button type="button" onClick={handleSave} disabled={busy} className={SAVE_BUTTON}>
            {busy && <Loader2 size={13} className="animate-spin" />} Save
          </button>
        </>
      }
    >
      <div>
        <label className={LABEL}>Table name</label>
        <input className={FIELD} placeholder="e.g. T1, Window 2" value={name} onChange={(event) => setName(event.target.value)} />
      </div>
      <div>
        <label className={LABEL}>Seats</label>
        <input className={FIELD} type="number" min="1" value={seats} onChange={(event) => setSeats(event.target.value)} />
      </div>
    </ModalShell>
  );
}

function CategoriesDialog({
  categories,
  usage,
  onClose,
  onChanged,
}: {
  categories: CafeCategory[];
  usage: (name: string) => number;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const { confirm } = useAppConfirm();
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);

  const handleAdd = async () => {
    if (!newName.trim()) return toast.error("Enter a category name.");
    setBusy(true);
    try {
      await createCafeCategory(newName.trim());
      toast.success("Category added.");
      setNewName("");
      await onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to add the category."));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (category: CafeCategory) => {
    const approved = await confirm({ title: "Delete category?", message: `Remove “${category.name}”? Existing menu items keep their category text.`, confirmLabel: "Delete" });
    if (!approved) return;
    try {
      await deleteCafeCategory(category._id);
      toast.success("Category removed.");
      await onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to remove the category."));
    }
  };

  return (
    <ModalShell
      title="Menu Categories"
      onClose={onClose}
      footer={
        <button type="button" onClick={onClose} className={CANCEL_BUTTON}>
          Done
        </button>
      }
    >
      <div className="flex gap-2">
        <input
          className={FIELD}
          placeholder="Add a category (e.g. Breakfast Specials)"
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") void handleAdd();
          }}
        />
        <button type="button" onClick={handleAdd} disabled={busy} className={SAVE_BUTTON}>
          {busy ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />} Add
        </button>
      </div>
      <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-100">
        {categories.length === 0 ? (
          <p className="p-6 text-center text-[12px] font-pmedium text-slate-400">No categories yet.</p>
        ) : (
          <div className="divide-y divide-slate-50">
            {categories.map((category) => {
              const count = usage(category.name);
              return (
                <div key={category._id} className="flex items-center justify-between px-4 py-2.5">
                  <div>
                    <p className="text-[12px] font-pmedium text-slate-900">{category.name}</p>
                    <p className="text-[10px] font-pmedium text-slate-400">
                      {count} menu item{count === 1 ? "" : "s"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(category)}
                    aria-label={`Remove ${category.name}`}
                    className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 shadow-sm transition-all hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ModalShell>
  );
}

function MenuItemDialog({
  item,
  categoryNames,
  onClose,
  onSaved,
}: {
  item?: CafeMenuItem;
  categoryNames: string[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(item?.name || "");
  const [category, setCategory] = useState(item?.category || categoryNames[0] || "");
  const [description, setDescription] = useState(item?.description || "");
  const [price, setPrice] = useState(item ? String(item.price) : "");
  const [isAvailable, setIsAvailable] = useState(item?.isAvailable ?? true);
  const [busy, setBusy] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) return toast.error("Item name is required.");
    if (price === "" || Number(price) < 0) return toast.error("Enter a valid price.");

    const payload = {
      name: name.trim(),
      category: category.trim() || "Uncategorised",
      description: description.trim(),
      price: Number(price),
      isAvailable,
    };

    setBusy(true);
    try {
      if (item) {
        await updateCafeMenuItem(item._id, payload);
        toast.success("Menu item updated.");
      } else {
        await createCafeMenuItem(payload);
        toast.success("Menu item added.");
      }
      await onSaved();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to save the menu item."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      title={item ? "Edit Menu Item" : "Add Menu Item"}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={CANCEL_BUTTON}>Cancel</button>
          <button type="button" onClick={handleSave} disabled={busy} className={SAVE_BUTTON}>
            {busy && <Loader2 size={13} className="animate-spin" />} Save
          </button>
        </>
      }
    >
      <div>
        <label className={LABEL}>Item name</label>
        <input className={FIELD} placeholder="e.g. Flat white" value={name} onChange={(event) => setName(event.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={LABEL}>Category</label>
          <select className={`${FIELD} cursor-pointer`} value={category} onChange={(event) => setCategory(event.target.value)}>
            {categoryNames.length === 0 && <option value="">No categories yet</option>}
            {categoryNames.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={LABEL}>Price</label>
          <input className={FIELD} type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} />
        </div>
      </div>
      <div>
        <label className={LABEL}>Description</label>
        <textarea className={FIELD} rows={2} placeholder="Optional" value={description} onChange={(event) => setDescription(event.target.value)} />
      </div>
      <label className="flex items-center gap-2 text-[12px] font-pmedium text-slate-700">
        <input type="checkbox" checked={isAvailable} onChange={(event) => setIsAvailable(event.target.checked)} />
        Available to order
      </label>
    </ModalShell>
  );
}

function FloorOrdersPanel({
  orders,
  isLoading,
  dateScope,
  customDate,
  onDateScopeChange,
  onCustomDateChange,
  tables,
  formatCurrency,
  onView,
}: {
  orders: CafeOrder[];
  isLoading: boolean;
  dateScope: DateScope;
  customDate: string;
  onDateScopeChange: (scope: DateScope) => void;
  onCustomDateChange: (value: string) => void;
  tables: CafeTable[];
  formatCurrency: (value?: number) => string;
  onView: (order: CafeOrder) => void;
}) {
  const [filter, setFilter] = useState("All");
  const visible = orders.filter((order) => filter === "All" || order.status === filter);
  const open = orders.filter((order) => !["Paid", "Cancelled"].includes(order.status));
  const floorCards: MetricCard[] = [
    { label: "Open orders", value: open.length, note: "Still on the floor", icon: ListChecks, tone: "blue" },
    { label: "Ready", value: orders.filter((order) => order.status === "Ready").length, note: "Waiting to be served", icon: CheckCircle2, tone: "violet" },
    { label: "Served", value: orders.filter((order) => order.status === "Served").length, note: "Served, awaiting settlement", icon: UtensilsCrossed, tone: "emerald" },
    { label: "Open value", value: formatCurrency(open.reduce((sum, order) => sum + order.total, 0)), note: "Value of every open order", icon: Tag, tone: "amber" },
  ];
  return (
    <>
      <MetricCardGrid tourId="cafe-orders-summary" cards={floorCards} />
      <DataTable
        tableTourId="cafe-orders-table"
        rows={visible}
        rowKey={(order) => order._id}
        loading={isLoading}
        emptyText={orders.length === 0 ? "No orders for this day." : "No orders match these filters."}
        filters={
          <div data-tour="cafe-orders-filters" className="flex flex-wrap items-center gap-2">
            <select className={selectClass} value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter by order status">
              {["All", "Placed", "Served", "Paid", "Cancelled"].map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
            <select
              className={selectClass}
              value={dateScope === "custom" ? "custom" : dateScope}
              onChange={(event) => {
                const scope = event.target.value as DateScope;
                if (scope === "custom") return;
                onDateScopeChange(scope);
                onCustomDateChange(getLocalDateInput(scope === "yesterday" ? -1 : 0));
              }}
              aria-label="Select day"
            >
              <option value="today">Today</option>
              <option value="yesterday">Yesterday</option>
              {dateScope === "custom" ? <option value="custom">Custom date</option> : null}
            </select>
            <DatePickerField
              value={customDate}
              onChange={(nextDate) => {
                onCustomDateChange(nextDate);
                onDateScopeChange("custom");
              }}
              ariaLabel="Custom order date"
              placeholder="Custom date"
              size="compact"
              className="w-[146px]"
            />
          </div>
        }
        columns={[
          { key: "order", header: "Order", render: (order) => `#${order.orderNumber}` },
          { key: "table", header: "Table", render: (order) => tables.find((table) => table._id === order.tableId)?.name || order.tableLabel || "Walk-in" },
          { key: "waiter", header: "Waiter", render: (order) => order.waiterName || "—" },
          { key: "rounds", header: "Rounds", render: (order) => order.rounds?.length || 1 },
          {
            key: "status",
            header: "Status",
            render: (order) => (
              <span className={pillClass(order.status === "Cancelled" ? "red" : order.status === "Paid" ? "emerald" : order.status === "Served" ? "blue" : "amber")}>{order.status}</span>
            ),
          },
          { key: "total", header: "Total", className: "text-right", render: (order) => formatCurrency(order.total) },
        ]}
        actions={(order) =>
          order.status === "Served" ? (
            <button data-tour="cafe-orders-row-action" type="button" onClick={() => onView(order)} className="inline-flex items-center rounded-xl bg-[#2563EB] px-3 py-2 text-[9px] font-pmedium uppercase tracking-widest text-white shadow-sm hover:bg-blue-700">
              Discount &amp; settle
            </button>
          ) : (
            <button data-tour="cafe-orders-row-action" type="button" onClick={() => onView(order)} className={ACTION_BUTTON} title="View order">
              <Eye size={14} />
            </button>
          )
        }
      />
    </>
  );
}

function OrderHistoryPanel({
  tables,
  formatCurrency,
  onView,
}: {
  tables: CafeTable[];
  formatCurrency: (value?: number) => string;
  onView: (order: CafeOrder) => void;
}) {
  const [orders, setOrders] = useState<CafeOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    getCafeOrders({
      scope: "history",
      from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
      to: to ? new Date(`${to}T23:59:59`).toISOString() : undefined,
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
  }, [from, to]);

  const tableName = (tableId: string | null) => tables.find((table) => table._id === tableId)?.name || "Walk-in";

  const filtered = orders.filter((order) => {
    if (status !== "All" && order.status !== status) return false;
    if (!query.trim()) return true;
    const needle = query.trim().toLowerCase();
    return (
      String(order.orderNumber).includes(needle) ||
      (order.customerName || "").toLowerCase().includes(needle) ||
      tableName(order.tableId).toLowerCase().includes(needle)
    );
  });

  const revenue = filtered.filter((order) => order.status === "Paid").reduce((sum, order) => sum + order.total, 0);

  const historyCards: MetricCard[] = [
    { label: "Orders", value: filtered.length, note: "Matching this filter", icon: Receipt, tone: "blue" },
    { label: "Paid", value: filtered.filter((o) => o.status === "Paid").length, note: "Settled bills", icon: CheckCircle2, tone: "emerald" },
    { label: "Cancelled", value: filtered.filter((o) => o.status === "Cancelled").length, note: "Voided orders", icon: XCircle, tone: "rose" },
    { label: "Revenue", value: formatCurrency(revenue), note: "From paid orders in range", icon: Tag, tone: "violet" },
  ];

  return (
    <>
      <MetricCardGrid tourId="cafe-history-summary" cards={historyCards} />
      <DataTable
        tableTourId="cafe-history-table"
        searchTourId="cafe-history-search"
        rows={filtered}
        rowKey={(order) => order._id}
        loading={isLoading}
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder="Search order #, customer or table..."
        emptyText="No orders match these filters."
        filters={
          <div data-tour="cafe-history-filters" className="flex flex-wrap items-center gap-2">
            <select className={selectClass} value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status">
              {["All", "Paid", "Cancelled"].map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
            <DatePickerField value={from} onChange={setFrom} ariaLabel="From date" placeholder="From date" size="compact" className="w-[146px]" />
            <DatePickerField value={to} onChange={setTo} ariaLabel="To date" placeholder="To date" size="compact" className="w-[146px]" />
          </div>
        }
        columns={[
          { key: "order", header: "Order", render: (order) => `#${order.orderNumber}` },
          { key: "table", header: "Table", render: (order) => tableName(order.tableId) },
          { key: "customer", header: "Customer", render: (order) => order.customerName || "—" },
          { key: "items", header: "Items", className: "text-center", render: (order) => order.items.reduce((sum, line) => sum + line.quantity, 0) },
          { key: "date", header: "Date", render: (order) => new Date(order.billedAt || order.createdAt || "").toLocaleString() },
          { key: "total", header: "Total", className: "text-right", render: (order) => formatCurrency(order.total) },
          {
            key: "status",
            header: "Status",
            className: "text-center",
            render: (order) => (
              <span className={pillClass(order.status === "Cancelled" ? "red" : "emerald")} title={order.status === "Cancelled" && order.cancelReason ? `Void reason: ${order.cancelReason}` : undefined}>{order.status}</span>
            ),
          },
        ]}
        actions={(order) => (
          <button data-tour="cafe-history-row-action" type="button" onClick={() => onView(order)} className={ACTION_BUTTON} title="View order"><Eye size={14} /></button>
        )}
      />
    </>
  );
}

function CafeReportsPanel({ formatCurrency }: { formatCurrency: (value?: number) => string }) {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<any>(null);
  useEffect(() => { getCafeAnalytics(days).then((response) => setData(response?.data?.data)).catch((error) => toast.error(getErrorMessage(error, "Unable to load reports."))); }, [days]);
  const download = () => {
    if (!data) return;
    const rows = [["Date", "Paid orders", "Revenue"], ...data.daily.map((row: any) => [row.date, row.orders, row.revenue])];
    const blob = new Blob([rows.map((row: any[]) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = `cafe-report-${days}-days.csv`; anchor.click(); URL.revokeObjectURL(url);
  };
  if (!data) return <div className="flex items-center gap-2 p-6 text-sm text-slate-500"><Loader2 size={16} className="animate-spin" /> Loading reports...</div>;

  const cards: MetricCard[] = [
    { label: "Revenue", value: formatCurrency(data.summary.revenue), note: `Over the last ${days} days`, icon: Receipt, tone: "blue" },
    { label: "Paid orders", value: data.summary.billedOrders, note: "Settled in range", icon: CheckCircle2, tone: "emerald" },
    { label: "Average bill", value: formatCurrency(data.summary.averageBill), note: "Per settled order", icon: Tag, tone: "violet" },
  ];

  return (
    <>
      <MetricCardGrid tourId="cafe-reports-summary" columns={3} cards={cards} />
      <DataTable
        tableTourId="cafe-reports-table"
        rows={[...data.daily].reverse()}
        rowKey={(row: any) => row.date}
        emptyText="No settled bills in this period."
        filters={
          <div data-tour="cafe-reports-filters" className="flex gap-1.5">
            {[7, 30, 90].map((value) => (
              <button key={value} type="button" onClick={() => setDays(value)} className={`rounded-lg px-3 py-1.5 text-[11px] font-pmedium ${days === value ? "bg-[#2563EB] text-white" : "bg-slate-100 text-slate-500"}`}>
                {value} days
              </button>
            ))}
          </div>
        }
        toolbarActions={
          <button data-tour="cafe-reports-download" type="button" onClick={download} className={ACTION_BUTTON_LABELLED}>
            <FileDown size={14} /> Download CSV
          </button>
        }
        columns={[
          { key: "date", header: "Date", render: (row: any) => row.date },
          { key: "orders", header: "Paid orders", className: "text-center", render: (row: any) => row.orders },
          { key: "revenue", header: "Revenue", className: "text-right", render: (row: any) => formatCurrency(row.revenue) },
        ]}
      />
    </>
  );
}

function CafeSettingsPanel({ value, onSaved }: { value: CafeSettings; onSaved: () => Promise<void> }) {
  const normalize = (settings: CafeSettings): CafeSettings => ({
    ...settings,
    reservationPolicy: settings.reservationPolicy || {
      allowOnlineReservations: true,
      type: "free",
      chargeBasis: "per_table",
      coverChargeAmount: 0,
      minimumSpend: true,
    },
  });
  const [form, setForm] = useState(normalize(value));
  const [busy, setBusy] = useState(false);
  useEffect(() => setForm(normalize(value)), [value]);

  const setPolicy = (patch: Partial<CafeSettings["reservationPolicy"]>) =>
    setForm((current) => ({ ...current, reservationPolicy: { ...current.reservationPolicy, ...patch } }));

  const save = async () => {
    setBusy(true);
    try {
      await updateCafeSettings(form);
      toast.success("Cafe settings saved.");
      await onSaved();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to save settings."));
    } finally {
      setBusy(false);
    }
  };

  const policy = form.reservationPolicy;

  return (
    <div data-tour="cafe-settings" className="mt-8 overflow-hidden rounded-[2rem] border border-slate-100 bg-white shadow-sm">
      <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50/50 p-5">
        <div className="rounded-2xl bg-blue-50 p-2 text-blue-600"><Settings2 size={18} /></div>
        <div>
          <h3 className="font-pmedium text-slate-900">Cafe controls</h3>
          <p className="text-[11px] text-slate-500">Bill identity, tax, review QR, order start time, and table-reservation policy.</p>
        </div>
      </div>
      <div className="grid gap-5 p-6 md:grid-cols-2">
        <WebsiteFormField label="Company name on bill" value={form.companyName} onChange={(event: any) => setForm({ ...form, companyName: event.target.value })} placeholder="Cafe or company name" />
        <WebsiteFormField label="Cafe start time" type="time" value={form.cafeStartTime} onChange={(event: any) => setForm({ ...form, cafeStartTime: event.target.value })} />
        <WebsiteFormField label="Tax percentage" type="number" value={String(form.taxPercent)} onChange={(event: any) => setForm({ ...form, taxPercent: Number(event.target.value) })} />
        <WebsiteFormField label="Google review link" value={form.googleReviewUrl} onChange={(event: any) => setForm({ ...form, googleReviewUrl: event.target.value })} placeholder="https://g.page/r/..." />
        <label className="flex items-center gap-2 text-[12px] font-pmedium text-slate-700">
          <input type="checkbox" checked={form.showReviewQr} onChange={(event) => setForm({ ...form, showReviewQr: event.target.checked })} />
          Show Google review QR on printed bills
        </label>
      </div>
      <div className="border-t border-slate-100 p-6">
        <h4 className="text-[13px] font-semibold text-slate-900">Table reservation policy</h4>
        <p className="mt-1 text-[11px] text-slate-500">This is mirrored to the public website so guests see the charge before booking.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="flex items-center gap-2 text-[12px] font-pmedium text-slate-700">
            <input type="checkbox" checked={policy.allowOnlineReservations} onChange={(event) => setPolicy({ allowOnlineReservations: event.target.checked })} />
            Allow online table reservations
          </label>
          <label className="flex items-center gap-2 text-[12px] font-pmedium text-slate-700">
            <input type="checkbox" checked={policy.minimumSpend} onChange={(event) => setPolicy({ minimumSpend: event.target.checked })} />
            Cover charge is adjustable against the food bill
          </label>
          <div>
            <label className="mb-1.5 block text-[11px] font-pmedium text-slate-600">Reservation type</label>
            <select className={`${FIELD} cursor-pointer`} value={policy.type} onChange={(event) => setPolicy({ type: event.target.value as CafeSettings["reservationPolicy"]["type"] })}>
              <option value="free">Free reservation</option>
              <option value="cover_charge">Advance cover charge / deposit</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-pmedium text-slate-600">Charge basis</label>
            <select className={`${FIELD} cursor-pointer`} value={policy.chargeBasis} onChange={(event) => setPolicy({ chargeBasis: event.target.value as CafeSettings["reservationPolicy"]["chargeBasis"] })} disabled={policy.type !== "cover_charge"}>
              <option value="per_table">Per table</option>
              <option value="per_person">Per person</option>
            </select>
          </div>
          {policy.type === "cover_charge" && (
            <WebsiteFormField label="Cover charge amount" type="number" value={String(policy.coverChargeAmount)} onChange={(event: any) => setPolicy({ coverChargeAmount: Number(event.target.value) })} placeholder="0" />
          )}
        </div>
      </div>
      <div className="flex justify-end border-t border-slate-100 p-5">
        <button type="button" onClick={save} disabled={busy} className={SAVE_BUTTON}>
          {busy && <Loader2 size={13} className="animate-spin" />} Save settings
        </button>
      </div>
    </div>
  );
}

function BulkMenuSheetModal({ categories, onClose, onSaved }: { categories: string[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<Array<Partial<CafeMenuItem>>>([]);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<{ created: number; failed: number; fileName: string; errors: string[] } | null>(null);

  const downloadTemplate = () => {
    const workbook = XLSX.utils.book_new();
    const menuSheet = XLSX.utils.aoa_to_sheet([
      ["Item Name", "Category", "Price", "Description", "Available", "Sort Order"],
      ["Classic Cappuccino", categories[0] || "Beverages", 180, "Double espresso with steamed milk", "Yes", 1],
    ]);
    const instructions = XLSX.utils.aoa_to_sheet([
      ["Field", "Required", "Instructions"],
      ["Item Name", "Yes", "Unique display name, maximum 120 characters."],
      ["Category", "Yes", "Use an existing category or enter a new category name."],
      ["Price", "Yes", "Number greater than or equal to zero."],
      ["Description", "No", "Optional description, maximum 500 characters."],
      ["Available", "No", "Yes or No. Defaults to Yes."],
      ["Sort Order", "No", "Whole number controlling display order."],
    ]);
    const categorySheet = XLSX.utils.aoa_to_sheet([["Existing Categories"], ...categories.map((category) => [category])]);
    XLSX.utils.book_append_sheet(workbook, menuSheet, "Menu Items");
    XLSX.utils.book_append_sheet(workbook, instructions, "Instructions");
    XLSX.utils.book_append_sheet(workbook, categorySheet, "Category Reference");
    XLSX.writeFile(workbook, "cafe-menu-items-bulk-template.xlsx");
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name); setRows([]); setError(""); setErrors([]); setSummary(null);
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
      const sheetName = workbook.SheetNames.includes("Menu Items") ? "Menu Items" : workbook.SheetNames[0];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(workbook.Sheets[sheetName], { defval: "" });
      const issues: string[] = [];
      const parsed = rawRows.map((row, index) => {
        const line = index + 2;
        const name = String(row["Item Name"] || row.name || "").trim();
        const category = String(row.Category || row.category || "").trim();
        const rawPrice = row.Price ?? row.price;
        const price = Number(rawPrice);
        const availableText = String(row.Available ?? row.isAvailable ?? "Yes").trim().toLowerCase();
        const sortOrderText = row["Sort Order"] ?? row.sortOrder ?? index;
        if (!name) issues.push(`Row ${line}: Item Name is required.`);
        if (!category) issues.push(`Row ${line}: Category is required.`);
        if (rawPrice === "" || !Number.isFinite(price) || price < 0) issues.push(`Row ${line}: Price must be zero or more.`);
        if (availableText && !["yes", "no", "true", "false", "1", "0"].includes(availableText)) issues.push(`Row ${line}: Available must be Yes or No.`);
        return { name, category, price, description: String(row.Description || row.description || "").trim(), isAvailable: !["no", "false", "0"].includes(availableText), sortOrder: Number.isFinite(Number(sortOrderText)) ? Number(sortOrderText) : index };
      });
      if (!rawRows.length) setError("No menu rows were found in the spreadsheet.");
      setRows(parsed); setErrors(issues);
    } catch {
      setError("The spreadsheet could not be read. Use the downloaded template and keep its column names unchanged.");
    }
  };

  const importRows = async () => {
    if (!rows.length || errors.length) return;
    setBusy(true);
    try {
      await bulkCreateCafeMenuItems(rows);
      setSummary({ created: rows.length, failed: 0, fileName, errors: [] });
      toast.success(`${rows.length} menu items added.`);
      await onSaved();
    } catch (uploadError) {
      setError(getErrorMessage(uploadError, "Unable to import the menu spreadsheet."));
    } finally { setBusy(false); }
  };

  return <BulkUploadModal open title="Bulk Upload Menu Items" description="Download the workbook, complete the required columns, then upload it for validation." fileInputRef={inputRef} accept=".xlsx,.xls,.csv" onClose={onClose} onFileChange={handleFile} onDownloadTemplate={downloadTemplate} downloadLabel="Download Sheets Template" rules={["Required: Item Name, Category, and Price.", "Available accepts Yes or No and defaults to Yes.", "Do not rename the Menu Items sheet or its column headers.", "Up to 500 menu items can be imported at once."]} fileName={fileName} isImporting={busy} staged={Boolean(fileName) && rows.length > 0 && !summary} stagedInfo={errors.length ? `${rows.length} rows detected · ${errors.length} issue${errors.length === 1 ? "" : "s"}` : `${rows.length} validated row${rows.length === 1 ? "" : "s"}`} onConfirmImport={importRows} onChangeFile={() => { setFileName(""); setRows([]); setError(""); setErrors([]); if (inputRef.current) inputRef.current.value = ""; }} importLabel={`Import ${rows.length} Item${rows.length === 1 ? "" : "s"}`} summary={summary} error={error} errors={errors} />;
}

function OwnerOrderDialog({
  order,
  table,
  settings,
  formatCurrency,
  onClose,
  onChanged,
  onSilentChange,
}: {
  order: CafeOrder;
  table?: CafeTable;
  settings: CafeSettings;
  formatCurrency: (value?: number) => string;
  onClose: () => void;
  onChanged: () => Promise<void>;
  onSilentChange: () => Promise<void>;
}) {
  const { prompt } = useAppConfirm();
  const [liveOrder, setLiveOrder] = useState(order);
  const [busy, setBusy] = useState(false);
  const [discountType, setDiscountType] = useState<"none" | "percentage" | "fixed">("none");
  const [discountValue, setDiscountValue] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("Cash");

  useEffect(() => {
    setLiveOrder(order);
  }, [order._id]);

  const safeDiscountValue = Math.max(0, Number(discountValue || 0) || 0);
  const discountAmount =
    discountType === "percentage"
      ? Math.min(liveOrder.subtotal, (liveOrder.subtotal * Math.min(100, safeDiscountValue)) / 100)
      : discountType === "fixed"
        ? Math.min(liveOrder.subtotal, safeDiscountValue)
        : 0;
  const taxableAmount = Math.max(0, liveOrder.subtotal - discountAmount);
  const taxAmount = taxableAmount * (liveOrder.taxPercent / 100);
  const advanceDeduction = Math.min(liveOrder.advanceDeduction || 0, taxableAmount + taxAmount);
  const settlementTotal = taxableAmount + taxAmount - advanceDeduction;
  const discountLabel = liveOrder.discountType === "percentage" ? `Discount (${liveOrder.discountValue}%)` : "Discount";

  const markPaid = async () => {
    const numericDiscount = Number(discountValue || 0);
    if (!Number.isFinite(numericDiscount) || numericDiscount < 0) return toast.error("Enter a valid discount.");
    if (discountType === "percentage" && numericDiscount > 100) return toast.error("Percentage discount cannot exceed 100%.");
    if (discountType === "fixed" && numericDiscount > (liveOrder.subtotal || 0)) return toast.error("Discount cannot be more than the subtotal.");
    setBusy(true);
    try {
      await billCafeOrder(liveOrder._id, { discountType, discountValue: discountType === "none" ? 0 : numericDiscount, paymentMethod });
      toast.success("Payment settled. Table is now free.");
      await onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to settle payment."));
    } finally {
      setBusy(false);
    }
  };

  const print = () => {
    const popup = window.open("", "_blank", "width=420,height=720");
    if (!popup) return toast.error("Allow pop-ups to print the bill.");
    const qr = settings.showReviewQr && settings.googleReviewUrl
      ? `<p style="text-align:center">Review us on Google</p><img style="display:block;width:120px;margin:auto" src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(settings.googleReviewUrl)}">`
      : "";
    popup.document.write(`<h2 style="text-align:center">${settings.companyName || "Cafe Bill"}</h2><p style="text-align:center">Order #${liveOrder.orderNumber} · ${table?.name || liveOrder.tableLabel || "Walk-in"}<br>Waiter: ${liveOrder.waiterName || "—"}</p>${liveOrder.items.map((line) => `<p style="display:flex;justify-content:space-between"><span>${line.quantity} × ${line.name}</span><span>${formatCurrency(line.lineTotal)}</span></p>`).join("")}<hr><p style="display:flex;justify-content:space-between"><span>Subtotal</span><span>${formatCurrency(liveOrder.subtotal)}</span></p>${liveOrder.discountAmount ? `<p style="display:flex;justify-content:space-between"><span>${discountLabel}</span><span>−${formatCurrency(liveOrder.discountAmount)}</span></p>` : ""}${liveOrder.taxAmount ? `<p style="display:flex;justify-content:space-between"><span>Tax (${liveOrder.taxPercent}%)</span><span>${formatCurrency(liveOrder.taxAmount)}</span></p>` : ""}${liveOrder.advanceDeduction ? `<p style="display:flex;justify-content:space-between"><span>Advance deposit</span><span>−${formatCurrency(liveOrder.advanceDeduction)}</span></p>` : ""}<h3 style="display:flex;justify-content:space-between"><span>Total</span><span>${formatCurrency(liveOrder.total)}</span></h3>${qr}`);
    popup.document.close();
    popup.print();
  };

  const printKot = (round: { roundNumber: number; label: string; items: CafeOrder["items"] }) => {
    const popup = window.open("", "_blank", "width=420,height=720");
    if (!popup) return toast.error("Allow pop-ups to print this receipt.");
    popup.document.write(`<!doctype html><html><head><title>KOT ${liveOrder.orderNumber}-${round.roundNumber}</title><style>body{font-family:Arial,sans-serif;padding:20px;color:#111}h1{font-size:18px;text-align:center;margin:0 0 4px}.meta{text-align:center;font-size:12px;color:#555;margin-bottom:16px}.line{display:flex;justify-content:space-between;border-bottom:1px dashed #bbb;padding:6px 0}</style></head><body><h1>KITCHEN ORDER TICKET</h1><div class="meta">Order #${liveOrder.orderNumber} · ${table?.name || liveOrder.tableLabel || "Walk-in"}<br>${round.label} · ${liveOrder.waiterName || "Waiter"}</div>${round.items.map((line) => `<div class="line"><span>${line.quantity} × ${line.name}</span></div>`).join("")}${liveOrder.notes ? `<p><strong>Notes:</strong> ${liveOrder.notes}</p>` : ""}</body></html>`);
    popup.document.close();
    popup.focus();
    popup.print();
  };

  const canVoidOrder = !["Served", "Paid"].includes(liveOrder.status);

  const voidOrder = async () => {
    const result = await prompt({
      title: "Void order",
      message: `Void order #${liveOrder.orderNumber}? This cannot be undone.`,
      fields: [{ name: "reason", label: "Reason", placeholder: "e.g. Customer walked out" }],
      confirmLabel: "Void order",
    });
    if (!result) return;
    setBusy(true);
    try {
      await updateCafeOrderStatus(liveOrder._id, "Cancelled", result.reason);
      toast.success("Order voided.");
      await onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to void the order."));
    } finally {
      setBusy(false);
    }
  };

  const voidRoundItem = async (roundNumber: number, line: CafeOrderLine) => {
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

    setBusy(true);
    try {
      const response = await updateCafeOrderRoundItem(liveOrder._id, roundNumber, line.menuItemId, line.quantity - voidQty, result.reason);
      const updated = response?.data?.data as CafeOrder;
      if (updated) setLiveOrder(updated);
      toast.success(`Voided ${voidQty} × ${line.name}.`);
      void onSilentChange();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to void this item."));
    } finally {
      setBusy(false);
    }
  };

  const displayRounds = liveOrder.rounds?.length
    ? liveOrder.rounds
    : [{ roundNumber: 1, label: "Round 1", status: liveOrder.status, items: liveOrder.items }];
  const canVoidItems = !["Served", "Paid", "Cancelled"].includes(liveOrder.status) && Boolean(liveOrder.rounds?.length);

  return (
    <ModalShell
      title={`Order #${liveOrder.orderNumber}`}
      onClose={onClose}
      footer={
        <>
          <button onClick={print} className={CANCEL_BUTTON}>
            <Printer size={13} /> Print bill
          </button>
          {canVoidOrder && (
            <button onClick={voidOrder} disabled={busy} className="inline-flex items-center rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest text-rose-600 hover:bg-rose-50">
              Void order
            </button>
          )}
          {liveOrder.status === "Served" && (
            <button onClick={markPaid} disabled={busy} data-readonly-write className={SAVE_BUTTON}>
              {busy && <Loader2 size={13} className="animate-spin" />} Discount &amp; settle bill
            </button>
          )}
          <button onClick={onClose} className={CANCEL_BUTTON}>
            Close
          </button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-4">
        <div><p className={LABEL}>Table</p><p className="font-pmedium text-slate-900">{table?.name || liveOrder.tableLabel || "Walk-in"}</p></div>
        <div><p className={LABEL}>Waiter</p><p className="font-pmedium text-slate-900">{liveOrder.waiterName || "—"}</p></div>
        <div><p className={LABEL}>Status</p><p className="font-pmedium text-slate-900">{liveOrder.status}</p></div>
        <div><p className={LABEL}>Total</p><p className="font-pmedium text-slate-900">{formatCurrency(liveOrder.total)}</p></div>
      </div>

      <div className="max-h-72 space-y-2 overflow-y-auto">
        {displayRounds.map((round) => (
          <div key={round.roundNumber} className="rounded-xl border border-slate-100 p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="font-pmedium text-slate-900">{round.label}</p>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">{round.status}</span>
                {round.status !== "Served" && (
                  <button type="button" onClick={() => printKot(round)} aria-label={`Print KOT for ${round.label}`} className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700">
                    <Printer size={12} />
                  </button>
                )}
              </div>
            </div>
            {round.items.map((line) => (
              <div key={line.menuItemId} className="flex items-center justify-between py-1 text-[11px] font-pmedium text-slate-900">
                <span>{line.quantity} × {line.name}</span>
                <div className="flex items-center gap-2">
                  <span>{formatCurrency(line.lineTotal)}</span>
                  {canVoidItems && round.status !== "Served" && (
                    <button
                      type="button"
                      onClick={() => voidRoundItem(round.roundNumber, line)}
                      disabled={busy}
                      aria-label={`Void ${line.name}`}
                      title="Void quantity"
                      className="rounded border border-slate-200 p-1 text-rose-600 hover:border-rose-200 hover:bg-rose-50"
                    >
                      <X size={11} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      {liveOrder.status === "Paid" && (
        <div className="space-y-1 rounded-xl border border-slate-200 bg-white p-3 text-[12px] font-pmedium">
          <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{formatCurrency(liveOrder.subtotal)}</span></div>
          {liveOrder.discountAmount > 0 && <div className="flex justify-between text-emerald-700"><span>{discountLabel}</span><span>−{formatCurrency(liveOrder.discountAmount)}</span></div>}
          {liveOrder.taxAmount > 0 && <div className="flex justify-between text-slate-600"><span>Tax ({liveOrder.taxPercent}%)</span><span>{formatCurrency(liveOrder.taxAmount)}</span></div>}
          {(liveOrder.advanceDeduction || 0) > 0 && <div className="flex justify-between text-emerald-700"><span>Advance deposit</span><span>−{formatCurrency(liveOrder.advanceDeduction)}</span></div>}
          <div className="flex justify-between border-t border-slate-100 pt-1 text-slate-900"><span>Total paid</span><span className="text-[15px]">{formatCurrency(liveOrder.total)}</span></div>
        </div>
      )}

      {liveOrder.status === "Served" && (
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-blue-100 bg-blue-50/40 p-4">
          <WebsiteFormField label="Discount type" select value={discountType} onChange={(event: any) => setDiscountType(event.target.value)}>
            <option value="none">No discount</option>
            <option value="percentage">Percentage</option>
            <option value="fixed">Fixed amount</option>
          </WebsiteFormField>
          <WebsiteFormField
            label={discountType === "percentage" ? "Discount %" : "Discount amount"}
            type="number"
            min={0}
            max={discountType === "percentage" ? 100 : undefined}
            disabled={discountType === "none"}
            value={discountValue}
            onChange={(event: any) => setDiscountValue(Number(event.target.value) < 0 ? "0" : event.target.value)}
          />
          <WebsiteFormField label="Payment method" select value={paymentMethod} onChange={(event: any) => setPaymentMethod(event.target.value)}>
            <option>Cash</option>
            <option>Card</option>
            <option>UPI</option>
            <option>Bank Transfer</option>
            <option>Other</option>
          </WebsiteFormField>
          <div className="col-span-2 space-y-1 rounded-xl border border-slate-200 bg-white p-3 text-[12px]">
            <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{formatCurrency(liveOrder.subtotal)}</span></div>
            {discountAmount > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>−{formatCurrency(discountAmount)}</span></div>}
            <div className="flex justify-between text-slate-600"><span>Tax ({liveOrder.taxPercent}%)</span><span>{formatCurrency(taxAmount)}</span></div>
            {advanceDeduction > 0 && <div className="flex justify-between text-emerald-700"><span>Advance deposit</span><span>−{formatCurrency(advanceDeduction)}</span></div>}
            <div className="flex justify-between border-t border-slate-100 pt-1 font-pmedium text-slate-900"><span>Amount to collect</span><span className="text-[15px]">{formatCurrency(settlementTotal)}</span></div>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
