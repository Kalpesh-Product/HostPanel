import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Boxes,
  Building2,
  CircleDollarSign,
  Package,
  PackageCheck,
  PackageOpen,
  TrendingDown,
  Warehouse,
} from "lucide-react";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import ActivityPeriodChart from "../../components/graphs/ActivityPeriodChart";
import PageShell from "../../components/page/PageShell";
import HeroBanner from "../../components/page/HeroBanner";
import MetricCardGrid, { type MetricCard } from "../../components/page/MetricCardGrid";
import ModuleGridSection from "../../components/page/ModuleGridSection";
import inventoryBannerImage from "../../assets/inventory-management-banner.jpg";
import { getStoredUser } from "../../lib/auth-session";
import { statusPillClass } from "../../lib/status-pill";
import { getInventory } from "../../services/inventory";
import UnitScopeSelector, { unitScopeQueryParam, type UnitScope } from "../../components/UnitScopeSelector";
import useWorkspacePreferences from "../../hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "../../lib/workspaceLocalization";
import { useActivityPeriods, type ActivityBand } from "../../hooks/useActivityPeriods";

type InventoryRecord = Record<string, any>;

const normalize = (value: unknown) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

const readable = (value: unknown, fallback = "Not recorded") => {
  const text = String(value || "").trim();
  return text
    ? text.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
    : fallback;
};

const recordLabel = (
  value: unknown,
  keys: string[],
  fallback = "Not recorded",
) => {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of keys) {
      const label = String(record[key] || "").trim();
      if (label) return label;
    }
  }
  return fallback;
};

const inventoryCategory = (item: InventoryRecord) =>
  recordLabel(item.category, ["categoryName", "name", "label"], "Uncategorised");

const inventoryDepartment = (item: InventoryRecord) =>
  recordLabel(item.department, ["departmentName", "name", "label"], "Unassigned");

const topGroups = (groups: Map<string, number>, limit = 5) => {
  const entries = [...groups.entries()].sort((left, right) => right[1] - left[1]);
  if (entries.length <= limit) return entries;
  const visible = entries.slice(0, limit);
  const remaining = entries
    .slice(limit)
    .reduce((sum, [, value]) => sum + value, 0);
  return [...visible, ["Others", remaining] as [string, number]];
};

const roleBand = (value: unknown) => {
  const role = normalize(value);
  if (["owner", "founder"].includes(role)) return "owner";
  if (["super_admin", "superadmin"].includes(role)) return "super_admin";
  if (["admin", "admin_manager"].includes(role)) return "admin";
  if (role === "manager" || role.endsWith("_manager")) return "manager";
  return "employee";
};

function SectionCard({
  title,
  subtitle,
  children,
  bodyClassName = "p-3 sm:p-5",
  tourId,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  bodyClassName?: string;
  tourId?: string;
}) {
  return (
    <section
      data-tour={tourId}
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      <div className="border-b border-slate-100 px-4 py-3 sm:px-5 sm:py-4">
        <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">
          {title}
        </h2>
        <p className="mt-1 text-[11px] text-slate-500">{subtitle}</p>
      </div>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

const ledgerDelta = (entry: InventoryRecord) => {
  const quantity = Math.abs(Number(entry.qty || entry.quantity) || 0);
  const text = normalize(entry.type || entry.action);
  if (/initial|purchase|transfer_in|return|received|increase/.test(text))
    return quantity;
  if (
    /consumption|consumed|allocate|transfer_out|utilized|issued|decrease/.test(
      text,
    )
  )
    return -quantity;
  return 0;
};

type InventoryMovementEvent = { kind: "in" | "out"; date: string; qty: number };

const getInventoryMovementDate = (event: InventoryMovementEvent) => event.date;

const INVENTORY_MOVEMENT_BANDS: ActivityBand<InventoryMovementEvent>[] = [
  { key: "stockIn", label: "Stock In", predicate: (event) => event.kind === "in", value: (event) => event.qty },
  { key: "stockOut", label: "Stock Out", predicate: (event) => event.kind === "out", value: (event) => event.qty },
];

const shareOf = (value: number, total: number) => (total ? Math.round((value / total) * 100) : 0);

export default function InventoryWorkspaceDashboard() {
  const [inventory, setInventory] = useState<InventoryRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const user = useMemo(() => getStoredUser(), []);
  const band = roleBand(user?.workspaceMembership?.role || user?.role);
  const workspacePreferences = useWorkspacePreferences();

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    getInventory(unitScopeQueryParam(unitScope))
      .then((response) => {
        if (cancelled) return;
        setInventory(
          Array.isArray(response?.inventory)
            ? response.inventory
            : Array.isArray(response?.data?.inventory)
              ? response.data.inventory
              : [],
        );
        setLoadError("");
      })
      .catch(() => {
        if (!cancelled) {
          setInventory([]);
          setLoadError("Inventory data could not be refreshed just now.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [unitScope]);

  const stats = useMemo(() => {
    const totalStock = inventory.reduce(
      (sum, item) => sum + (Number(item.totalQuantity) || 0),
      0,
    );
    const available = inventory.reduce(
      (sum, item) => sum + (Number(item.availableQuantity) || 0),
      0,
    );
    const allocated = inventory.reduce((sum, item) => {
      const explicit = Number(item.allocatedQuantity);
      return (
        sum +
        (Number.isFinite(explicit)
          ? explicit
          : Math.max(
              0,
              (Number(item.totalQuantity) || 0) -
                (Number(item.availableQuantity) || 0),
            ))
      );
    }, 0);
    const activeInventory = inventory.filter(
      (item) => !["maintenance", "retired"].includes(normalize(item.status)),
    );
    const lowStock = activeInventory.filter(
      (item) =>
        Number(item.availableQuantity) > 0 &&
        Number(item.availableQuantity) <= 10,
    ).length;
    const outOfStock = activeInventory.filter(
      (item) => Number(item.availableQuantity) <= 0,
    ).length;
    const totalValue = inventory.reduce((sum, item) => {
      const explicit = Number(item.totalValue);
      if (Number.isFinite(explicit) && explicit > 0) return sum + explicit;
      return (
        sum + (Number(item.unitPrice) || 0) * (Number(item.totalQuantity) || 0)
      );
    }, 0);
    return {
      sku: inventory.length,
      totalStock,
      available,
      allocated,
      lowStock,
      outOfStock,
      departments: new Set(
        inventory.map((item) => item.department).filter(Boolean),
      ).size,
      totalValue,
    };
  }, [inventory]);

  const moduleTitle =
    band === "owner" || band === "super_admin"
      ? "Overall Inventory"
      : band === "admin"
        ? "Assigned Dept Inventory"
        : band === "manager"
          ? "Department Inventory"
          : "My Department Inventory";

  const statusRows = useMemo(
    () =>
      [
        [
          "Healthy stock",
          inventory.filter((item) => Number(item.availableQuantity) > 10)
            .length,
        ],
        ["Low stock", stats.lowStock],
        ["Out of stock", stats.outOfStock],
        [
          "Maintenance / retired",
          inventory.filter((item) =>
            ["maintenance", "retired"].includes(normalize(item.status)),
          ).length,
        ],
      ] as Array<[string, number]>,
    [inventory, stats.lowStock, stats.outOfStock],
  );

  const stockBalanceRows = useMemo(
    () => [
      ["Available", stats.available] as [string, number],
      ["Allocated / used", stats.allocated] as [string, number],
    ],
    [stats.allocated, stats.available],
  );

  const departmentRows = useMemo(() => {
    const groups = new Map<string, number>();
    inventory.forEach((item) => {
      const label = inventoryDepartment(item);
      groups.set(
        label,
        (groups.get(label) || 0) + (Number(item.totalQuantity) || 0),
      );
    });
    return topGroups(groups);
  }, [inventory]);

  const categoryRows = useMemo(() => {
    const groups = new Map<string, number>();
    inventory.forEach((item) => {
      const label = inventoryCategory(item);
      groups.set(
        label,
        (groups.get(label) || 0) + (Number(item.totalQuantity) || 0),
      );
    });
    return topGroups(groups);
  }, [inventory]);

  const inventoryMovementEvents = useMemo(() => {
    const events: InventoryMovementEvent[] = [];
    inventory.forEach((item) => {
      (Array.isArray(item.ledger) ? item.ledger : []).forEach((entry: InventoryRecord) => {
        const delta = ledgerDelta(entry);
        if (delta === 0) return;
        events.push({
          kind: delta > 0 ? "in" : "out",
          date: entry.date || entry.dateLabel || item.createdAt || "",
          qty: Math.abs(delta),
        });
      });
    });
    return events;
  }, [inventory]);

  const {
    period: activityPeriod,
    setPeriod: setActivityPeriod,
    movePeriod: moveActivityPeriod,
    canMovePrevious,
    canMoveNext,
    categories: activityCategories,
    series: activitySeriesMap,
    total: activityTotal,
    periodLabel: activityPeriodLabel,
  } = useActivityPeriods<InventoryMovementEvent>({
    records: inventoryMovementEvents,
    getDate: getInventoryMovementDate,
    bands: INVENTORY_MOVEMENT_BANDS,
  });

  const recentInventory = useMemo(
    () =>
      [...inventory]
        .sort(
          (left, right) =>
            new Date(right.lastUpdated || right.createdAt || 0).getTime() -
            new Date(left.lastUpdated || left.createdAt || 0).getTime(),
        )
        .slice(0, 10),
    [inventory],
  );

  const formatCurrency = (value: number) =>
    formatWorkspaceCurrency(value, workspacePreferences.currency, {
      maximumFractionDigits: 0,
    });

  const metricCards: MetricCard[] = [
    { label: "Stock items", value: stats.sku, note: "Inventory records visible to your role", badge: "All", progress: 100, icon: Package, tone: "blue" },
    { label: "Total stock", value: stats.totalStock, note: "Total recorded units across inventory", badge: `${stats.totalStock} units`, progress: 100, icon: Boxes, tone: "violet" },
    { label: "Available", value: stats.available, note: "Units currently ready for use", badge: stats.available ? "Ready" : "None", progress: shareOf(stats.available, stats.totalStock), icon: PackageOpen, tone: "emerald" },
    { label: "Allocated / used", value: stats.allocated, note: "Units issued, allocated, or consumed", badge: `${shareOf(stats.allocated, stats.totalStock)}%`, progress: shareOf(stats.allocated, stats.totalStock), icon: PackageCheck, tone: "cyan" },
    { label: "Low stock", value: stats.lowStock, note: "Items at or below the reorder threshold", badge: stats.lowStock ? "Watch" : "Clear", progress: shareOf(stats.lowStock, stats.sku), icon: TrendingDown, tone: "amber" },
    { label: "Out of stock", value: stats.outOfStock, note: "Items with no available units", badge: stats.outOfStock ? "Action" : "Clear", progress: shareOf(stats.outOfStock, stats.sku), icon: AlertTriangle, tone: "rose" },
    { label: "Departments", value: stats.departments, note: "Departments represented in inventory", badge: "Scope", progress: 100, icon: Building2, tone: "slate" },
    { label: "Stock value", value: formatCurrency(stats.totalValue), note: "Recorded value of visible inventory", badge: "Value", progress: 100, icon: CircleDollarSign, tone: "emerald" },
  ];

  return (
    <PageShell>
      <div className="relative">
        {(band === "owner" || band === "super_admin") ? (
          <div data-tour="inventory-dashboard-unit-scope" className="absolute right-6 top-5 z-10">
            <UnitScopeSelector value={unitScope} onChange={setUnitScope} variant="banner" />
          </div>
        ) : null}
        <HeroBanner
          tourId="inventory-dashboard-banner"
          image={inventoryBannerImage}
          titlePrimary="Inventory"
          titleAccent="Dashboard"
          description="Live stock, availability, allocation, value, and movement within your role and department scope."
          tags={["Stock", "Availability", "Movement", "Departments"]}
        />
      </div>

      {loadError && !isLoading ? (
        <div data-tour="inventory-dashboard-load-error" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">
          <AlertTriangle size={16} /> {loadError}
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div
              key={index}
              className="h-[112px] animate-pulse rounded-xl bg-slate-100"
            />
          ))}
        </div>
      ) : (
        <div className="mb-6">
          <MetricCardGrid tourId="inventory-dashboard-stats" columns={4} cards={metricCards} />
        </div>
      )}

      <ModuleGridSection
        tourId="inventory-dashboard-modules"
        title="Manage inventory"
        description="Open the inventory workspace curated for your role and department scope."
        items={[
          {
            icon: <Warehouse size={19} />,
            title: moduleTitle,
            route: "/extra-common-modules/inventory/manage",
            description: "Manage stock, availability, transfers, pricing, and inventory history",
            color: "#2563EB",
            state: { fromSection: "inventory-dashboard", moduleTitle },
          },
        ]}
      />

      {!isLoading ? (
        <>
          <div>
            <SectionCard
              tourId="inventory-dashboard-movement"
              title="Inventory movement"
              subtitle="Switch between fiscal-year, month, and week views to see stock received versus issued."
            >
              {inventory.length ? (
                <ActivityPeriodChart
                  period={activityPeriod}
                  onPeriodChange={setActivityPeriod}
                  onMove={moveActivityPeriod}
                  canMovePrevious={canMovePrevious}
                  canMoveNext={canMoveNext}
                  periodLabel={activityPeriodLabel}
                  categories={activityCategories}
                  total={activityTotal}
                  totalLabel="units in"
                  height={320}
                  series={[
                    { name: "Stock In", data: activitySeriesMap.stockIn, color: "#10B981" },
                    { name: "Stock Out", data: activitySeriesMap.stockOut, color: "#F59E0B" },
                  ]}
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                  No inventory movement recorded yet.
                </div>
              )}
            </SectionCard>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <SectionCard
              tourId="inventory-dashboard-balance"
              title="Stock balance"
              subtitle="Available units compared with inventory already allocated or used."
            >
              {stats.totalStock ? (
                <DonutChart
                  centerLabel="Units"
                  labels={stockBalanceRows.map(([label]) => label)}
                  series={stockBalanceRows.map(([, value]) => value)}
                  colors={["#10B981", "#2563EB"]}
                  tooltipValue={stockBalanceRows.map(
                    ([, value]) => `${value} units`,
                  )}
                  wrapLabels
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                  No stock balance data yet.
                </div>
              )}
            </SectionCard>

            <SectionCard
              tourId="inventory-dashboard-health"
              title="Stock health"
              subtitle="Current inventory items grouped by availability state."
            >
              {statusRows.some(([, value]) => value > 0) ? (
                <DonutChart
                  centerLabel="Items"
                  labels={statusRows.map(([label]) => label)}
                  series={statusRows.map(([, value]) => value)}
                  colors={["#10B981", "#F59E0B", "#EF4444", "#64748B"]}
                  tooltipValue={statusRows.map(
                    ([, value]) => `${value} items`,
                  )}
                  wrapLabels
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                  No stock health data yet.
                </div>
              )}
            </SectionCard>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <SectionCard
              tourId="inventory-dashboard-departments"
              title="Department-wise stock"
              subtitle="Recorded inventory units distributed across departments in your scope."
            >
              {departmentRows.length ? (
                <DonutChart
                  centerLabel="Units"
                  labels={departmentRows.map(([label]) => label)}
                  series={departmentRows.map(([, value]) => value)}
                  colors={["#1E3D73", "#2563EB", "#60A5FA", "#10B981", "#F59E0B", "#94A3B8"]}
                  tooltipValue={departmentRows.map(
                    ([, value]) => `${value} units`,
                  )}
                  wrapLabels
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                  No department distribution data yet.
                </div>
              )}
            </SectionCard>

            <SectionCard
              tourId="inventory-dashboard-categories"
              title="Inventory categories"
              subtitle="Stock-unit mix across the most-used inventory categories."
            >
              {categoryRows.length ? (
                <DonutChart
                  centerLabel="Units"
                  labels={categoryRows.map(([label]) => label)}
                  series={categoryRows.map(([, value]) => value)}
                  colors={["#7C3AED", "#2563EB", "#06B6D4", "#10B981", "#F59E0B", "#94A3B8"]}
                  tooltipValue={categoryRows.map(
                    ([, value]) => `${value} units`,
                  )}
                  wrapLabels
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                  No inventory category data yet.
                </div>
              )}
            </SectionCard>
          </div>

          <SectionCard
            tourId="inventory-dashboard-recent"
            title="Recent inventory"
            subtitle="Latest stock records visible within your current role scope."
            bodyClassName="max-h-[390px] overflow-y-auto p-0 max-lg:max-h-none"
          >
            <table className="phone-cards w-full table-fixed border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                <tr>
                  <th className="w-[17%] px-5 py-3 font-pmedium">Item name</th>
                  <th className="w-[11%] px-3 py-3 font-pmedium">Inventory ID</th>
                  <th className="w-[13%] px-3 py-3 font-pmedium">Category</th>
                  <th className="w-[14%] px-3 py-3 font-pmedium">Department</th>
                  <th className="w-[12%] px-3 py-3 font-pmedium">Location</th>
                  <th className="w-[12%] px-3 py-3 text-center font-pmedium">Available</th>
                  <th className="w-[11%] px-3 py-3 font-pmedium">Unit value</th>
                  <th className="w-[10%] px-3 py-3 font-pmedium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentInventory.length ? (
                  recentInventory.map((item, index) => {
                    const available = Number(item.availableQuantity) || 0;
                    const status =
                      available <= 0
                        ? "Out of Stock"
                        : available <= 10
                          ? "Low Stock"
                          : readable(item.status, "Available");
                    return (
                      <tr
                        key={
                          item.recordId ||
                          item.id ||
                          item._id ||
                          `${item.name}-${index}`
                        }
                        className="bg-white text-[11px] text-slate-600"
                      >
                        <td data-label="Item name"
                          className="truncate px-5 py-3 font-pmedium text-slate-900"
                          title={item.name || "Unnamed item"}
                        >
                          {item.name || "Unnamed item"}
                        </td>
                        <td data-label="Inventory ID"
                          className="truncate px-3 py-3 text-[#2563EB]"
                          title={String(item.inventoryCode || item.id || "Not set")}
                        >
                          {item.inventoryCode || item.id || "Not set"}
                        </td>
                        <td data-label="Category"
                          className="truncate px-3 py-3"
                          title={inventoryCategory(item)}
                        >
                          {inventoryCategory(item)}
                        </td>
                        <td data-label="Department"
                          className="truncate px-3 py-3"
                          title={inventoryDepartment(item)}
                        >
                          {inventoryDepartment(item)}
                        </td>
                        <td data-label="Location"
                          className="truncate px-3 py-3"
                          title={String(item.location || "Not set")}
                        >
                          {item.location || "Not set"}
                        </td>
                        <td data-label="Available" className="px-3 py-3 text-center font-pmedium text-slate-800">
                          {available}
                          <span className="text-slate-400">
                            /{Number(item.totalQuantity) || 0}
                          </span>{" "}
                          <span className="text-[9px] text-slate-400">
                            {item.unit || "units"}
                          </span>
                        </td>
                        <td data-label="Unit value" className="truncate px-3 py-3 font-pmedium text-slate-700">
                          {formatCurrency(Number(item.unitPrice) || 0)}
                        </td>
                        <td data-label="Status" className="px-3 py-3">
                          <span className={statusPillClass(status)}>
                            {status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-5 py-12 text-center text-[11px] text-slate-500"
                    >
                      No inventory records are available yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </SectionCard>
        </>
      ) : null}
    </PageShell>
  );
}
