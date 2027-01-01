import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  LayoutGrid,
  LayoutList,
  MapPinned,
  ShieldAlert,
  Tags,
  Users,
  Wrench,
} from "lucide-react";
import MetricCardGrid from "@/components/page/MetricCardGrid";
import ModuleGridSection from "@/components/page/ModuleGridSection";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import GroupedBarGraph from "@/components/graphs/GroupedBarGraph";
import PageFrame from "@/components/Pages/PageFrame";
import { getResources } from "@/services/resources";
import UnitScopeSelector, {
  useUnitScopeOptions,
  type UnitScope,
} from "@/components/UnitScopeSelector";
import {
  isFounderScopeRole,
  tagUnitRows,
  unitScopeReads,
} from "@/utils/unitScopeReads";
import resourceBannerImage from "@/assets/resource-management-dashboard-banner.png";
import {
  DashboardBanner,
  DashboardSection,
} from "../AdministrationModuleDashboardShared";
import { normalizeDashboardLabel } from "../AdministrationDashboardUtils";

type ResourceRecord = Record<string, any>;

const resourceCategory = (resource: ResourceRecord) =>
  resource.resourceCategory || resource.type || "Uncategorised";

const resourceStatus = (resource: ResourceRecord) =>
  resource.status || "Unknown";

const resourceLocation = (resource: ResourceRecord) =>
  [resource.location, resource.floor, resource.wing]
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .filter((value, index, values) => values.indexOf(value) === index)
    .join(" • ") || "Not assigned";

const formatDate = (value: unknown) => {
  if (!value) return "Not recorded";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export default function ResourceManagementWorkspaceDashboard() {
  const [resources, setResources] = useState<ResourceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const { units: accessibleUnits, activeUnitId } = useUnitScopeOptions();
  const isFounder = isFounderScopeRole();

  useEffect(() => {
    let cancelled = false;
    const reads = unitScopeReads(
      unitScope,
      isFounder,
      accessibleUnits,
      activeUnitId,
    );
    setIsLoading(true);
    Promise.allSettled(
      reads.map((read) =>
        getResources(read.workspaceId ? { workspaceId: read.workspaceId } : undefined),
      ),
    )
      .then((results) => {
        if (cancelled) return;
        const merged = results.flatMap((result, index) => {
          if (result.status !== "fulfilled") return [];
          const payload =
            result.value?.data?.data || result.value?.data || {};
          return tagUnitRows(
            Array.isArray(payload.resources) ? payload.resources : [],
            reads[index]?.unitName,
          );
        });
        setResources(merged);
        setLoadError(
          results.some((result) => result.status === "rejected")
            ? "Resource data could not be refreshed just now."
            : "",
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [unitScope, isFounder, accessibleUnits.length, activeUnitId]);

  const stats = useMemo(() => {
    const active = resources.filter(
      (resource) => resourceStatus(resource) === "Active",
    ).length;
    const maintenance = resources.filter(
      (resource) => resourceStatus(resource) === "Under Maintenance",
    ).length;
    const disabled = resources.filter(
      (resource) => resourceStatus(resource) === "Disabled",
    ).length;
    const capacity = resources.reduce(
      (total, resource) => total + Math.max(1, Number(resource.capacity || 1)),
      0,
    );
    const booked = resources.filter(
      (resource) => resource.currentlyBooked === true,
    ).length;
    const assigned = resources.filter(
      (resource) =>
        resource.assignedTenantCompanyId || resource.assignedTenantCompanyName,
    ).length;
    const locations = new Set(
      resources
        .map((resource) => resource.location || resource.floor)
        .filter(Boolean),
    ).size;
    return {
      total: resources.length,
      active,
      maintenance,
      disabled,
      capacity,
      booked,
      assigned,
      locations,
    };
  }, [resources]);

  const categoryRows = useMemo(() => {
    const groups = new Map<string, number>();
    resources.forEach((resource) => {
      const label = normalizeDashboardLabel(resourceCategory(resource));
      groups.set(label, (groups.get(label) || 0) + 1);
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [resources]);

  const statusRows = useMemo(() => {
    const groups = new Map<string, number>();
    resources.forEach((resource) => {
      const label = resourceStatus(resource);
      groups.set(label, (groups.get(label) || 0) + 1);
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [resources]);

  const capacityRows = useMemo(() => {
    const groups = new Map<string, number>();
    resources.forEach((resource) => {
      const label = normalizeDashboardLabel(resourceCategory(resource));
      groups.set(
        label,
        (groups.get(label) || 0) + Math.max(1, Number(resource.capacity || 1)),
      );
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [resources]);

  const recentResources = useMemo(
    () =>
      [...resources]
        .sort(
          (left, right) =>
            new Date(right.createdAt || 0).getTime() -
            new Date(left.createdAt || 0).getTime(),
        )
        .slice(0, 10),
    [resources],
  );

  return (
    <div className="min-h-full font-pmedium text-[12px] text-slate-900">
      <PageFrame>
        <DashboardBanner
          title="Resource Management"
          description="Resource availability, operational status, capacity, tenant allocation, locations, and maintenance visibility."
          tags={["Resources", "Capacity", "Allocation", "Maintenance"]}
          image={resourceBannerImage}
          dataTour="admin-resource-management-dashboard-banner"
          rightSlot={
            isFounder ? (
              <div data-tour="admin-resource-management-unit-scope">
                <UnitScopeSelector
                  value={unitScope}
                  onChange={setUnitScope}
                  variant="banner"
                />
              </div>
            ) : undefined
          }
        />

        {loadError && !isLoading ? (
          <div data-tour="admin-resource-management-load-error" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">
            {loadError}
          </div>
        ) : null}

        {isLoading ? (
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => (
              <div
                key={index}
                className="h-[112px] animate-pulse rounded-2xl bg-slate-100"
              />
            ))}
          </div>
        ) : (
          <div className="mb-6">
            <MetricCardGrid
              tourId="admin-resource-management-stats"
              columns={4}
              cards={[
                {
                  label: "Total resources",
                  value: stats.total,
                  note: "Resources registered in the workspace",
                  badge: "Register",
                  icon: LayoutGrid,
                  tone: "blue",
                },
                {
                  label: "Active",
                  value: stats.active,
                  note: "Resources currently available",
                  badge: "Available",
                  progress: stats.total
                    ? Math.round((stats.active / stats.total) * 100)
                    : 0,
                  icon: CheckCircle2,
                  tone: "emerald",
                },
                {
                  label: "Maintenance",
                  value: stats.maintenance,
                  note: "Resources requiring attention",
                  badge: stats.maintenance ? "Action" : "Clear",
                  progress: stats.total
                    ? Math.round((stats.maintenance / stats.total) * 100)
                    : 0,
                  icon: Wrench,
                  tone: "amber",
                },
                {
                  label: "Disabled",
                  value: stats.disabled,
                  note: "Resources unavailable for use",
                  badge: "Out of use",
                  progress: stats.total
                    ? Math.round((stats.disabled / stats.total) * 100)
                    : 0,
                  icon: ShieldAlert,
                  tone: "rose",
                },
                {
                  label: "Total capacity",
                  value: stats.capacity,
                  note: "Combined resource capacity",
                  badge: "Seats",
                  icon: Users,
                  tone: "violet",
                },
                {
                  label: "Currently booked",
                  value: stats.booked,
                  note: "Resources in active use",
                  badge: "In use",
                  progress: stats.total
                    ? Math.round((stats.booked / stats.total) * 100)
                    : 0,
                  icon: Building2,
                  tone: "cyan",
                },
                {
                  label: "Tenant assigned",
                  value: stats.assigned,
                  note: "Resources allocated to tenant companies",
                  badge: "Allocated",
                  progress: stats.total
                    ? Math.round((stats.assigned / stats.total) * 100)
                    : 0,
                  icon: Tags,
                  tone: "blue",
                },
                {
                  label: "Locations",
                  value: stats.locations,
                  note: "Distinct resource locations",
                  badge: "Sites",
                  icon: MapPinned,
                  tone: "slate",
                },
              ]}
            />
          </div>
        )}

        <div className="mb-6">
          <ModuleGridSection
            tourId="admin-resource-management-modules"
            title="Manage resources"
            description="Open the resource register to add, update, allocate, maintain, or export workspace resources."
            items={[
              {
                icon: <LayoutList size={19} />,
                title: "Resource Management",
                route:
                  "/department-accesses/administration-department/resource-management/manage",
                description:
                  "Manage resource inventory, capacity, locations, status, and tenant assignments",
                color: "#2563EB",
                meta: `${stats.total} resources`,
              },
            ]}
          />
        </div>

        {!isLoading ? (
          <>
            <div className="mb-4">
              <DashboardSection
                dataTour="admin-resource-management-capacity-chart"
                title="Capacity by resource category"
                subtitle="Combined operational capacity available across each resource category."
              >
                {capacityRows.length ? (
                  <GroupedBarGraph
                    options={{
                      chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
                      xaxis: {
                        categories: capacityRows.map(([label]) => label),
                      },
                      colors: ["#2563EB"],
                      dataLabels: { enabled: false },
                      legend: { show: false },
                    }}
                    series={[
                      {
                        name: "Capacity",
                        data: capacityRows.map(([, value]) => value),
                      },
                    ]}
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No resource capacity recorded yet.
                  </div>
                )}
              </DashboardSection>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <DashboardSection
                dataTour="admin-resource-management-category-chart"
                title="Resource categories"
                subtitle="Registered resources grouped by operational category."
              >
                {categoryRows.length ? (
                  <DonutChart
                    centerLabel="Resources"
                    labels={categoryRows.map(([label]) => label)}
                    series={categoryRows.map(([, value]) => value)}
                    colors={[
                      "#2563EB",
                      "#10B981",
                      "#7C3AED",
                      "#F59E0B",
                      "#06B6D4",
                      "#94A3B8",
                    ]}
                    tooltipValue={categoryRows.map(
                      ([, value]) => `${value} resources`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No resource categories recorded yet.
                  </div>
                )}
              </DashboardSection>
              <DashboardSection
                dataTour="admin-resource-management-status-chart"
                title="Operational status"
                subtitle="Availability, maintenance, and disabled resource mix."
              >
                {statusRows.length ? (
                  <DonutChart
                    centerLabel="Resources"
                    labels={statusRows.map(([label]) => label)}
                    series={statusRows.map(([, value]) => value)}
                    colors={[
                      "#10B981",
                      "#F59E0B",
                      "#94A3B8",
                      "#EF4444",
                      "#2563EB",
                    ]}
                    tooltipValue={statusRows.map(
                      ([, value]) => `${value} resources`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No resource status data recorded yet.
                  </div>
                )}
              </DashboardSection>
            </div>

            <DashboardSection
              dataTour="admin-resource-management-recent"
              title="Recent resources"
              subtitle="Latest resources added to the workspace inventory."
              bodyClassName="max-h-[420px] overflow-auto p-0 max-lg:max-h-none"
            >
              <table className="phone-cards w-full lg:min-w-[860px] table-fixed border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                  <tr>
                    <th className="w-[28%] px-5 py-3 font-pmedium">Resource</th>
                    <th className="w-[18%] px-3 py-3 font-pmedium">Category</th>
                    <th className="w-[24%] px-3 py-3 font-pmedium">Location</th>
                    <th className="w-[12%] px-3 py-3 text-center font-pmedium">
                      Capacity
                    </th>
                    <th className="w-[18%] px-3 py-3 text-center font-pmedium">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentResources.length ? (
                    recentResources.map((resource, index) => (
                      <tr
                        key={
                          resource.recordId ||
                          resource._id ||
                          resource.id ||
                          index
                        }
                        className="bg-white text-[11px] text-slate-600"
                      >
                        <td data-label="Resource" className="px-5 py-3">
                          <p className="truncate font-pmedium text-slate-900">
                            {resource.name ||
                              resource.resourceCode ||
                              "Resource"}
                          </p>
                          <p className="mt-0.5 truncate text-[9px] text-slate-400">
                            {resource.resourceCode ||
                              resource.id ||
                              formatDate(resource.createdAt)}
                          </p>
                        </td>
                        <td data-label="Category" className="px-3 py-3">
                          {normalizeDashboardLabel(resourceCategory(resource))}
                        </td>
                        <td data-label="Location"
                          className="truncate px-3 py-3"
                          title={resourceLocation(resource)}
                        >
                          {resourceLocation(resource)}
                        </td>
                        <td data-label="Capacity" className="px-3 py-3 text-center">
                          {Math.max(1, Number(resource.capacity || 1))}
                        </td>
                        <td data-label="Status" className="px-3 py-3 text-center">
                          <span className="rounded-full bg-slate-100 px-2 py-1 text-[9px] font-pmedium uppercase text-slate-600">
                            {resourceStatus(resource)}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-12 text-center text-[11px] text-slate-500"
                      >
                        No resources recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </DashboardSection>
          </>
        ) : null}
      </PageFrame>
    </div>
  );
}
