import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Archive,
  Boxes,
  CircleDollarSign,
  ClipboardList,
  PackageCheck,
  PackageOpen,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import ActivityPeriodChart from "../../components/graphs/ActivityPeriodChart";
import PageShell from "../../components/page/PageShell";
import HeroBanner from "../../components/page/HeroBanner";
import MetricCardGrid, { type MetricCard } from "../../components/page/MetricCardGrid";
import ModuleGridSection from "../../components/page/ModuleGridSection";
import assetBannerImage from "../../assets/assets-management-banner.jpg";
import { getStoredUser } from "../../lib/auth-session";
import { statusPillClass } from "../../lib/status-pill";
import { getAssetRequests, getAssets } from "../../services/assets";
import UnitScopeSelector, { unitScopeQueryParam, type UnitScope } from "../../components/UnitScopeSelector";
import useWorkspacePreferences from "../../hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "../../lib/workspaceLocalization";
import { useActivityPeriods, type ActivityBand } from "../../hooks/useActivityPeriods";

type AssetRecord = Record<string, any>;
type RequestRecord = Record<string, any>;

type AssetActivityEvent = { kind: "registered" | "assigned"; date: string; qty: number };

const getAssetActivityDate = (event: AssetActivityEvent) => event.date;

const ASSET_ACTIVITY_BANDS: ActivityBand<AssetActivityEvent>[] = [
  { key: "registered", label: "Registered", predicate: (event) => event.kind === "registered", value: (event) => event.qty },
  { key: "assigned", label: "Assigned", predicate: (event) => event.kind === "assigned", value: (event) => event.qty },
];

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

const nestedLabel = (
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

const assetCategory = (asset: AssetRecord) =>
  nestedLabel(
    asset.category || asset.categoryId,
    ["categoryName", "name", "label"],
    "Uncategorised",
  );

const assetDepartment = (asset: AssetRecord) =>
  nestedLabel(
    asset.department || asset.departmentId,
    ["departmentName", "name", "label"],
    "Unassigned",
  );

const assetAssignee = (asset: AssetRecord) => {
  const directAssignee = nestedLabel(
    asset.assignedTo,
    ["fullName", "name", "label"],
    "",
  );
  if (directAssignee && normalize(directAssignee) !== "unassigned") {
    return directAssignee;
  }

  const allocations = Array.isArray(asset.allocations) ? asset.allocations : [];
  const allocation = allocations.find(
    (item: AssetRecord) => Number(item?.quantity) > 0,
  );
  return nestedLabel(
    allocation?.user || allocation?.department,
    ["fullName", "name", "label"],
    "Unassigned",
  );
};

const shareOf = (value: number, total: number) => (total ? Math.round((value / total) * 100) : 0);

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

export default function AssetsWorkspaceDashboard() {
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [requests, setRequests] = useState<RequestRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const workspacePreferences = useWorkspacePreferences();
  const user = useMemo(() => getStoredUser(), []);
  const band = roleBand(user?.workspaceMembership?.role || user?.role);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    const scopeParam = unitScopeQueryParam(unitScope);
    Promise.allSettled([
      getAssets({ page: 1, limit: 1000, ...scopeParam }),
      getAssetRequests({ page: 1, limit: 1000, ...scopeParam }),
    ])
      .then(([assetResult, requestResult]) => {
        if (cancelled) return;
        if (assetResult.status === "fulfilled") {
          const payload = assetResult.value;
          setAssets(
            Array.isArray(payload?.assets)
              ? payload.assets
              : Array.isArray(payload?.data?.assets)
                ? payload.data.assets
                : [],
          );
        }
        if (requestResult.status === "fulfilled") {
          const payload = requestResult.value;
          setRequests(
            Array.isArray(payload?.requests)
              ? payload.requests
              : Array.isArray(payload?.data?.requests)
                ? payload.data.requests
                : [],
          );
        }
        setLoadError(
          assetResult.status === "rejected"
            ? "Asset data could not be refreshed just now."
            : "",
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [unitScope]);

  const stats = useMemo(() => {
    const totalUnits = assets.reduce(
      (sum, asset) => sum + (Number(asset.quantity) || 1),
      0,
    );
    const allocatedUnits = assets.reduce(
      (sum, asset) => sum + (Number(asset.allocatedQuantity) || 0),
      0,
    );
    const availableUnits = assets.reduce((sum, asset) => {
      const quantity = Number(asset.quantity) || 1;
      const available = Number(asset.availableQuantity);
      return (
        sum +
        (Number.isFinite(available)
          ? available
          : Math.max(0, quantity - (Number(asset.allocatedQuantity) || 0)))
      );
    }, 0);
    const statusCount = (status: string) =>
      assets
        .filter((asset) => normalize(asset.status) === normalize(status))
        .reduce((sum, asset) => sum + (Number(asset.quantity) || 1), 0);
    const totalValue = assets.reduce((sum, asset) => {
      const unitPrice = Number(
        String(asset.unitPrice || asset.value || 0).replace(/,/g, ""),
      );
      return (
        sum +
        (Number.isFinite(unitPrice) ? unitPrice : 0) *
          (Number(asset.quantity) || 1)
      );
    }, 0);
    return {
      totalUnits,
      allocatedUnits,
      availableUnits,
      utilisation: totalUnits
        ? Math.round((allocatedUnits / totalUnits) * 100)
        : 0,
      maintenance: statusCount("maintenance") + statusCount("repair"),
      decommissioned: statusCount("decommissioned") + statusCount("disposed"),
      pendingRequests: requests.filter(
        (request) => normalize(request.status) === "pending",
      ).length,
      totalValue,
    };
  }, [assets, requests]);

  const overallAssetsTitle =
    band === "owner" || band === "super_admin"
      ? "Overall Assets"
      : band === "admin"
        ? "Assigned Dept Assets"
        : band === "manager"
          ? "Department Assets"
          : "My Department Assets";
  const modules = [
    {
      id: "overall-assets",
      title: overallAssetsTitle,
      description:
        "Review asset identity, ownership, location, quantity, and availability within your role scope",
      icon: Boxes,
      color: "#2563EB",
      route: "/extra-common-modules/assets/overall-assets",
    },
    {
      id: "asset-requests",
      title: "Asset Requests",
      description:
        "Raise, review, approve, and fulfil department asset requirements",
      icon: ClipboardList,
      color: "#7C3AED",
      route: "/extra-common-modules/assets/asset-requests",
    },
  ];

  const statusRows = useMemo(() => {
    const groups = new Map<string, number>();
    assets.forEach((asset) => {
      const label = readable(asset.status, "Active");
      groups.set(
        label,
        (groups.get(label) || 0) + (Number(asset.quantity) || 1),
      );
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [assets]);

  const allocationRows = useMemo(
    () => [
      ["Allocated", stats.allocatedUnits] as [string, number],
      ["Available", stats.availableUnits] as [string, number],
    ],
    [stats.allocatedUnits, stats.availableUnits],
  );

  const departmentRows = useMemo(() => {
    const groups = new Map<string, number>();
    assets.forEach((asset) => {
      const label = assetDepartment(asset);
      groups.set(label, (groups.get(label) || 0) + (Number(asset.quantity) || 1));
    });
    return topGroups(groups);
  }, [assets]);

  const categoryRows = useMemo(() => {
    const groups = new Map<string, number>();
    assets.forEach((asset) => {
      const label = assetCategory(asset);
      groups.set(label, (groups.get(label) || 0) + (Number(asset.quantity) || 1));
    });
    return topGroups(groups);
  }, [assets]);

  const assetActivityEvents = useMemo(() => {
    const events: AssetActivityEvent[] = [];
    assets.forEach((asset) => {
      events.push({
        kind: "registered",
        date: asset.createdAt || asset.purchaseDate || asset.updatedAt || "",
        qty: Number(asset.quantity) || 1,
      });
      (Array.isArray(asset.allocations) ? asset.allocations : []).forEach((allocation: AssetRecord) => {
        events.push({ kind: "assigned", date: allocation.assignedAt || "", qty: Number(allocation.quantity) || 1 });
      });
    });
    return events;
  }, [assets]);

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
  } = useActivityPeriods<AssetActivityEvent>({
    records: assetActivityEvents,
    getDate: getAssetActivityDate,
    bands: ASSET_ACTIVITY_BANDS,
  });

  const recentAssets = useMemo(
    () =>
      [...assets]
        .sort(
          (left, right) =>
            new Date(right.updatedAt || right.createdAt || 0).getTime() -
            new Date(left.updatedAt || left.createdAt || 0).getTime(),
        )
        .slice(0, 10),
    [assets],
  );

  const formatCurrency = (value: number) =>
    formatWorkspaceCurrency(value, workspacePreferences.currency, {
      maximumFractionDigits: 0,
    });

  const metricCards: MetricCard[] = [
    { label: "Total units", value: stats.totalUnits, note: "Asset units visible within your role scope", badge: "All", progress: 100, icon: Boxes, tone: "blue" },
    { label: "Allocated", value: stats.allocatedUnits, note: "Units assigned to departments or people", badge: `${stats.utilisation}%`, progress: stats.utilisation, icon: PackageCheck, tone: "emerald" },
    { label: "Available", value: stats.availableUnits, note: "Units currently ready for allocation", badge: stats.availableUnits ? "Ready" : "None", progress: shareOf(stats.availableUnits, stats.totalUnits), icon: PackageOpen, tone: "cyan" },
    { label: "Utilisation", value: `${stats.utilisation}%`, note: "Share of inventory currently allocated", badge: "Share", progress: stats.utilisation, icon: ShieldCheck, tone: "violet" },
    { label: "In maintenance", value: stats.maintenance, note: "Units requiring repair or maintenance", badge: stats.maintenance ? "Action" : "Clear", progress: shareOf(stats.maintenance, stats.totalUnits), icon: Wrench, tone: "amber" },
    { label: "Decommissioned", value: stats.decommissioned, note: "Retired and disposed inventory units", badge: stats.decommissioned ? "Retired" : "None", progress: shareOf(stats.decommissioned, stats.totalUnits), icon: Archive, tone: "slate" },
    { label: "Pending requests", value: stats.pendingRequests, note: "Asset requests awaiting a decision", badge: stats.pendingRequests ? "Pending" : "Clear", progress: shareOf(stats.pendingRequests, requests.length), icon: ClipboardList, tone: "rose" },
    { label: "Recorded value", value: formatCurrency(stats.totalValue), note: "Total recorded value of visible inventory", badge: "Value", progress: 100, icon: CircleDollarSign, tone: "emerald" },
  ];

  return (
    <PageShell>
      <div className="relative">
        {(band === "owner" || band === "super_admin") ? (
          <div data-tour="assets-dashboard-unit-scope" className="absolute right-6 top-5 z-10">
            <UnitScopeSelector value={unitScope} onChange={setUnitScope} variant="banner" />
          </div>
        ) : null}
        <HeroBanner
          tourId="assets-dashboard-banner"
          image={assetBannerImage}
          titlePrimary="Assets"
          titleAccent="Dashboard"
          description="Live inventory, allocation, maintenance, requests, and asset value within your role scope."
          tags={["Inventory", "Allocations", "Maintenance", "Requests"]}
        />
      </div>

      {loadError && !isLoading ? (
        <div data-tour="assets-dashboard-load-error" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">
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
          <MetricCardGrid tourId="assets-dashboard-stats" columns={4} cards={metricCards} />
        </div>
      )}

      <ModuleGridSection
        tourId="assets-dashboard-modules"
        title="Manage assets"
        description="Open the asset views available for your role and department scope."
        items={modules.map((module) => {
          const Icon = module.icon;
          return {
            icon: <Icon size={19} />,
            title: module.title,
            route: module.route,
            description: module.description,
            color: module.color,
            state: { fromSection: "assets-dashboard", moduleTitle: module.title },
          };
        })}
      />

      {!isLoading ? (
        <>
          <div>
            <SectionCard
                tourId="assets-dashboard-activity"
                title="Asset activity"
                subtitle="Switch between fiscal-year, month, and week views to see units registered versus assigned."
              >
                {assets.length ? (
                  <ActivityPeriodChart
                    period={activityPeriod}
                    onPeriodChange={setActivityPeriod}
                    onMove={moveActivityPeriod}
                    canMovePrevious={canMovePrevious}
                    canMoveNext={canMoveNext}
                    periodLabel={activityPeriodLabel}
                    categories={activityCategories}
                    total={activityTotal}
                    totalLabel="units registered"
                    height={320}
                    series={[
                      { name: "Registered", data: activitySeriesMap.registered, color: "#2563EB" },
                      { name: "Assigned", data: activitySeriesMap.assigned, color: "#10B981" },
                    ]}
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No asset activity recorded yet.
                  </div>
                )}
              </SectionCard>
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <SectionCard
                tourId="assets-dashboard-allocation"
                title="Allocation availability"
                subtitle="Assigned inventory compared with units still ready to allocate."
              >
                {stats.totalUnits ? (
                  <DonutChart
                    centerLabel="Units"
                    labels={allocationRows.map(([label]) => label)}
                    series={allocationRows.map(([, value]) => value)}
                    colors={["#10B981", "#2563EB"]}
                    tooltipValue={allocationRows.map(
                      ([, value]) => `${value} units`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No allocation data yet.
                  </div>
                )}
              </SectionCard>

              <SectionCard
                tourId="assets-dashboard-status"
                title="Asset status"
                subtitle="Current inventory units grouped by operational status."
              >
                {statusRows.length ? (
                  <DonutChart
                    centerLabel="Units"
                    labels={statusRows.map(([label]) => label)}
                    series={statusRows.map(([, value]) => value)}
                    colors={[
                      "#2563EB",
                      "#F59E0B",
                      "#10B981",
                      "#64748B",
                      "#EF4444",
                    ].slice(0, statusRows.length)}
                    tooltipValue={statusRows.map(
                      ([, value]) => `${value} units`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No asset status data yet.
                  </div>
                )}
              </SectionCard>
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <SectionCard
                tourId="assets-dashboard-departments"
                title="Department-wise assets"
                subtitle="Visible asset units distributed across owning departments."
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
                tourId="assets-dashboard-categories"
                title="Asset categories"
                subtitle="Inventory mix across the most-used asset categories."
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
                    No category distribution data yet.
                  </div>
                )}
              </SectionCard>
            </div>

            <SectionCard
              tourId="assets-dashboard-recent"
              title="Recent assets"
              subtitle="Latest asset records visible within your current role scope."
              bodyClassName="max-h-[390px] overflow-y-auto p-0 max-lg:max-h-none"
            >
              <table className="phone-cards w-full table-fixed border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                  <tr>
                    <th className="w-[17%] px-5 py-3 font-pmedium">Asset name</th>
                    <th className="w-[11%] px-3 py-3 font-pmedium">Asset ID</th>
                    <th className="w-[13%] px-3 py-3 font-pmedium">Category</th>
                    <th className="w-[13%] px-3 py-3 font-pmedium">Department</th>
                    <th className="w-[15%] px-3 py-3 font-pmedium">Assigned to</th>
                    <th className="w-[12%] px-3 py-3 font-pmedium">Location</th>
                    <th className="w-[9%] px-3 py-3 text-center font-pmedium">Available</th>
                    <th className="w-[10%] px-3 py-3 font-pmedium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentAssets.length ? (
                    recentAssets.map((asset, index) => (
                      <tr
                        key={
                          asset.recordId ||
                          asset._id ||
                          asset.id ||
                          `${asset.name}-${index}`
                        }
                        className="bg-white text-[11px] text-slate-600"
                      >
                        <td data-label="Asset name"
                          className="truncate px-5 py-3 font-pmedium text-slate-900"
                          title={asset.name || "Unnamed asset"}
                        >
                          {asset.name || "Unnamed asset"}
                        </td>
                        <td data-label="Asset ID"
                          className="truncate px-3 py-3 text-[#2563EB]"
                          title={String(asset.assetCode || asset.id || "Not set")}
                        >
                          {asset.assetCode || asset.id || "Not set"}
                        </td>
                        <td data-label="Category" className="truncate px-3 py-3" title={assetCategory(asset)}>
                          {assetCategory(asset)}
                        </td>
                        <td data-label="Department" className="truncate px-3 py-3" title={assetDepartment(asset)}>
                          {assetDepartment(asset)}
                        </td>
                        <td data-label="Assigned to" className="truncate px-3 py-3" title={assetAssignee(asset)}>
                          {assetAssignee(asset)}
                        </td>
                        <td data-label="Location"
                          className="truncate px-3 py-3"
                          title={String(asset.location || "Not set")}
                        >
                          {asset.location || "Not set"}
                        </td>
                        <td data-label="Available" className="px-3 py-3 text-center font-pmedium text-slate-800">
                          {Number.isFinite(Number(asset.availableQuantity))
                            ? Number(asset.availableQuantity)
                            : Math.max(
                                0,
                                (Number(asset.quantity) || 1) -
                                  (Number(asset.allocatedQuantity) || 0),
                              )}
                          <span className="text-slate-400">
                            /{Number(asset.quantity) || 1}
                          </span>
                        </td>
                        <td data-label="Status" className="px-3 py-3">
                          <span
                            className={statusPillClass(
                              asset.status || "Active",
                            )}
                          >
                            {readable(asset.status, "Active")}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-5 py-12 text-center text-[11px] text-slate-500"
                      >
                        No asset records are available yet.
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
