import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Clock3,
  Coffee,
  Eye,
  RefreshCw,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import GroupedBarGraph from "../../components/graphs/GroupedBarGraph";
import PageShell from "../../components/page/PageShell";
import HeroBanner from "../../components/page/HeroBanner";
import MetricCardGrid, { type MetricCard } from "../../components/page/MetricCardGrid";
import ModuleGridSection from "../../components/page/ModuleGridSection";
import attendanceBannerImage from "../../assets/module-banners/attendance-management-banner.webp";
import {
  canAccessAdminDashboard,
  canAccessAdministrationDashboard,
  canAccessFinanceDashboard,
  canAccessHRDashboard,
  canAccessITDashboard,
  canAccessMaintenanceDashboard,
  canAccessSalesDashboard,
  canAccessTechDashboard,
  getStoredUser,
} from "../../lib/auth-session";
import { statusPillClass } from "../../lib/status-pill";
import { getMyAttendance, getTeamAttendance } from "../../services/attendance";
import useWorkspacePreferences from "../../hooks/useWorkspacePreferences";
import { getWorkspaceDateKey } from "../../lib/workspaceLocalization";
import { formatTime12h } from "../../utils/time";
import UnitScopeSelector, {
  unitScopeQueryParam,
  type UnitScope,
} from "../../components/UnitScopeSelector";

type AttendanceRecord = Record<string, any>;

const shareOf = (value: number, total: number) => (total ? Math.round((value / total) * 100) : 0);

const normalize = (value: unknown) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

const readable = (value: unknown, fallback = "Not recorded") => {
  const text = String(value || "").trim();
  if (!text) return fallback;
  return text
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const recordDateKey = (record: AttendanceRecord) =>
  String(record.date || record.attendanceDate || record.createdAt || "").slice(
    0,
    10,
  );

const employeeKey = (record: AttendanceRecord) =>
  String(
    record.userId ||
      record.employeeId ||
      record.employeeName ||
      record.name ||
      "",
  ).trim();

const employeeName = (record: AttendanceRecord) =>
  String(
    record.employeeName || record.userName || record.name || "Employee",
  ).trim();

const recordStatus = (record: AttendanceRecord) =>
  normalize(record.status || "absent");

const formatDate = (value: unknown) => {
  const text = String(value || "");
  const date = new Date(text.length === 10 ? `${text}T12:00:00` : text);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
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
    <section data-tour={tourId} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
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

export default function AttendanceDashboard() {
  const navigate = useNavigate();
  const workspacePreferences = useWorkspacePreferences();
  const [myRecords, setMyRecords] = useState<AttendanceRecord[]>([]);
  const [teamRecords, setTeamRecords] = useState<AttendanceRecord[]>([]);
  const [allRecords, setAllRecords] = useState<AttendanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const user = useMemo(() => getStoredUser(), []);
  const role = normalize(user?.workspaceMembership?.role || user?.role);
  const isFounderScope =
    role === "owner" || role === "founder" || role === "super_admin";
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const canManageAttendance =
    role === "owner" ||
    role === "founder" ||
    role === "super_admin" ||
    role === "admin" ||
    role === "admin_manager" ||
    role === "manager" ||
    role.endsWith("_manager") ||
    canAccessAdminDashboard(user) ||
    canAccessHRDashboard(user) ||
    canAccessAdministrationDashboard(user) ||
    canAccessSalesDashboard(user) ||
    canAccessFinanceDashboard(user) ||
    canAccessTechDashboard(user) ||
    canAccessITDashboard(user) ||
    canAccessMaintenanceDashboard(user);

  const todayKey = getWorkspaceDateKey(
    new Date(),
    workspacePreferences.timezone,
  );
  const monthKey = todayKey.slice(0, 7);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    Promise.allSettled([
      getMyAttendance({ month: monthKey, ...(isFounderScope ? unitScopeQueryParam(unitScope) : {}) }),
      getTeamAttendance({ month: monthKey, ...(isFounderScope ? unitScopeQueryParam(unitScope) : {}) }),
    ])
      .then(([myResult, teamResult]) => {
        if (cancelled) return;

        if (myResult.status === "fulfilled") {
          const payload = myResult.value || {};
          setMyRecords(Array.isArray(payload.records) ? payload.records : []);
        } else {
          setMyRecords([]);
        }

        if (teamResult.status === "fulfilled") {
          const payload = teamResult.value || {};
          const records = Array.isArray(payload.records) ? payload.records : [];
          setTeamRecords(records);
          setAllRecords(
            Array.isArray(payload.allRecords) ? payload.allRecords : records,
          );
        } else {
          setTeamRecords([]);
          setAllRecords([]);
        }

        setLoadError(
          myResult.status === "rejected" && teamResult.status === "rejected"
            ? "Attendance data could not be refreshed just now."
            : "",
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isFounderScope, monthKey, unitScope]);

  const visibleRecords = useMemo(() => {
    const source =
      canManageAttendance && allRecords.length ? allRecords : myRecords;
    const seen = new Set<string>();
    return source.filter((record) => {
      const key = String(
        record.recordId ||
          record.id ||
          `${employeeKey(record)}-${recordDateKey(record)}`,
      );
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [allRecords, canManageAttendance, myRecords]);

  const todayRecords = useMemo(() => {
    const records = visibleRecords.filter(
      (record) => recordDateKey(record) === todayKey,
    );
    if (records.length || !canManageAttendance) return records;
    return teamRecords.filter(
      (record) => !recordDateKey(record) || recordDateKey(record) === todayKey,
    );
  }, [canManageAttendance, teamRecords, todayKey, visibleRecords]);

  const correctionRecords = useMemo(
    () => visibleRecords.filter((record) => record.correction),
    [visibleRecords],
  );

  const stats = useMemo(() => {
    const statusCount = (statuses: string[]) =>
      todayRecords.filter((record) => statuses.includes(recordStatus(record)))
        .length;
    const employeeSource = teamRecords.length ? teamRecords : visibleRecords;
    const totalEmployees = new Set(
      employeeSource.map(employeeKey).filter(Boolean),
    ).size;
    const present = statusCount(["present"]);
    const absent = statusCount(["absent"]);
    const late = statusCount(["late"]);
    const halfDay = statusCount(["half_day"]);
    const considered = present + absent + late + halfDay;
    const attended = present + late + halfDay;

    return {
      totalEmployees:
        totalEmployees || (canManageAttendance ? todayRecords.length : 1),
      present,
      absent,
      late,
      checkedIn: todayRecords.filter(
        (record) => record.checkIn && !record.checkOut,
      ).length,
      onBreak: todayRecords.filter((record) => Boolean(record.isActiveBreak))
        .length,
      attendanceRate: considered
        ? Math.round((attended / considered) * 100)
        : 0,
      pendingCorrections: correctionRecords.filter(
        (record) => normalize(record.correction?.status) === "pending",
      ).length,
    };
  }, [
    canManageAttendance,
    correctionRecords,
    teamRecords,
    todayRecords,
    visibleRecords,
  ]);

  const statusBreakdown = useMemo(() => {
    const groups = new Map<string, number>();
    todayRecords.forEach((record) => {
      const label = readable(recordStatus(record), "Absent");
      groups.set(label, (groups.get(label) || 0) + 1);
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [todayRecords]);

  const correctionBreakdown = useMemo(() => {
    const groups = new Map<string, number>();
    correctionRecords.forEach((record) => {
      const label = readable(record.correction?.status, "Pending");
      groups.set(label, (groups.get(label) || 0) + 1);
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [correctionRecords]);

  const weekLabels = ["Week 1", "Week 2", "Week 3", "Week 4", "Week 5"];
  const monthlyTrend = useMemo(() => {
    const present = new Array(5).fill(0);
    const exception = new Array(5).fill(0);
    visibleRecords.forEach((record) => {
      const dateKey = recordDateKey(record);
      if (!dateKey.startsWith(monthKey)) return;
      const day = Number(dateKey.slice(8, 10));
      const week = Math.min(4, Math.max(0, Math.floor((day - 1) / 7)));
      const status = recordStatus(record);
      if (["present", "half_day"].includes(status)) present[week] += 1;
      if (["late", "absent"].includes(status)) exception[week] += 1;
    });
    return { present, exception };
  }, [monthKey, visibleRecords]);

  const departmentBreakdown = useMemo(() => {
    const groups = new Map<string, { present: number; exceptions: number }>();
    visibleRecords.forEach((record) => {
      const department = readable(record.department, "Unassigned");
      const entry = groups.get(department) || { present: 0, exceptions: 0 };
      const status = recordStatus(record);
      if (["present", "half_day"].includes(status)) entry.present += 1;
      if (["late", "absent"].includes(status)) entry.exceptions += 1;
      groups.set(department, entry);
    });
    return [...groups.entries()]
      .sort(
        (left, right) =>
          right[1].present +
          right[1].exceptions -
          (left[1].present + left[1].exceptions),
      )
      .slice(0, 8);
  }, [visibleRecords]);

  const recentRecords = useMemo(
    () =>
      [...visibleRecords]
        .sort((left, right) =>
          recordDateKey(right).localeCompare(recordDateKey(left)),
        )
        .slice(0, 10),
    [visibleRecords],
  );

  const trendOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    plotOptions: { bar: { borderRadius: 4, columnWidth: "52%" } },
    dataLabels: { enabled: false },
    grid: { borderColor: "#EEF2F7" },
    xaxis: { categories: weekLabels },
    colors: ["#10B981", "#F59E0B"],
    stroke: { show: true, width: 2, colors: ["transparent"] },
    tooltip: { theme: "light" },
  };

  const departmentOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    plotOptions: { bar: { borderRadius: 4, columnWidth: "50%" } },
    dataLabels: { enabled: false },
    grid: { borderColor: "#EEF2F7" },
    xaxis: { categories: departmentBreakdown.map(([label]) => label) },
    colors: ["#2563EB", "#F59E0B"],
    stroke: { show: true, width: 2, colors: ["transparent"] },
    tooltip: { theme: "light" },
  };

  const modules = [
    {
      id: "my-attendance",
      label: "My Attendance",
      icon: UserCheck,
      route: "/common-modules/attendance/my-attendance",
      description:
        "Clock in, manage breaks, and review your attendance history",
      color: "#2563EB",
      meta: `${stats.checkedIn} clocked in now`,
    },
    {
      id: "team-attendance",
      label: "Team Attendance",
      icon: Users,
      route: "/common-modules/attendance/team-attendance",
      description:
        "Review attendance and availability across your managed team",
      color: "#059669",
      meta: `${stats.present} present today`,
    },
    {
      id: "corrections",
      label: "Attendance Corrections",
      icon: RefreshCw,
      route: "/common-modules/attendance/corrections",
      description: "Request and track corrections to attendance records",
      color: "#EA580C",
      meta: `${stats.pendingCorrections} pending`,
    },
  ].filter((module) => module.id !== "team-attendance" || canManageAttendance);

  const metricCards: MetricCard[] = [
    { label: "Team members", value: stats.totalEmployees, note: "People represented in attendance data", badge: "All", progress: 100, icon: Users, tone: "violet" },
    { label: "Present today", value: stats.present, note: "On-time attendance records", badge: "Present", progress: shareOf(stats.present, stats.totalEmployees), icon: CheckCircle2, tone: "emerald" },
    { label: "Absent today", value: stats.absent, note: "People currently marked absent", badge: stats.absent ? "Review" : "Clear", progress: shareOf(stats.absent, stats.totalEmployees), icon: XCircle, tone: "rose" },
    { label: "Late today", value: stats.late, note: "Late arrivals recorded today", badge: stats.late ? "Late" : "Clear", progress: shareOf(stats.late, stats.totalEmployees), icon: AlertCircle, tone: "amber" },
    { label: "Clocked in now", value: stats.checkedIn, note: "Active attendance sessions", badge: "Active", progress: shareOf(stats.checkedIn, stats.totalEmployees), icon: Clock3, tone: "blue" },
    { label: "On break", value: stats.onBreak, note: "Active break sessions right now", badge: stats.onBreak ? "Break" : "None", progress: shareOf(stats.onBreak, stats.totalEmployees), icon: Coffee, tone: "violet" },
    { label: "Attendance rate", value: `${stats.attendanceRate}%`, note: "Present, late, and half-day attendance", badge: "Rate", progress: stats.attendanceRate, icon: CalendarCheck, tone: "emerald" },
    { label: "Pending corrections", value: stats.pendingCorrections, note: "Correction requests awaiting action", badge: stats.pendingCorrections ? "Pending" : "Clear", progress: shareOf(stats.pendingCorrections, correctionRecords.length), icon: RefreshCw, tone: "amber" },
  ];

  return (
    <PageShell>
      <div className="relative">
        {isFounderScope ? (
          <div data-tour="attendance-dashboard-unit-scope" className="absolute right-6 top-5 z-10">
            <UnitScopeSelector value={unitScope} onChange={setUnitScope} variant="banner" />
          </div>
        ) : null}
        <HeroBanner
          tourId="attendance-dashboard-banner"
          image={attendanceBannerImage}
          titlePrimary="Attendance"
          titleAccent="Dashboard"
          description="Live attendance, check-in activity, team availability, and correction status for the current workspace."
          tags={["Check-ins", "Team status", "Working hours", "Corrections"]}
        />
      </div>

        {loadError && !isLoading ? (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">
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
            <MetricCardGrid tourId="attendance-dashboard-stats" columns={4} cards={metricCards} />
          </div>
        )}

        <ModuleGridSection
          tourId="attendance-dashboard-modules"
          title="Manage attendance"
          description="Open the attendance views available for your role."
          items={modules.map((module) => {
            const Icon = module.icon;
            return {
              icon: <Icon size={19} />,
              title: module.label,
              route: module.route,
              description: module.description,
              color: module.color,
              meta: module.meta,
              state: { fromSection: "attendance-dashboard", moduleTitle: module.label },
            };
          })}
        />

        {!isLoading ? (
          <>
            <div className="mb-4">
              <SectionCard
                tourId="attendance-dashboard-trend"
                title="Monthly attendance trend"
                subtitle="Present records versus late and absent exceptions across the current month."
              >
                {visibleRecords.length ? (
                  <GroupedBarGraph
                    options={trendOptions}
                    series={[
                      { name: "Present", data: monthlyTrend.present },
                      { name: "Late / Absent", data: monthlyTrend.exception },
                    ]}
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No attendance activity recorded yet.
                  </div>
                )}
              </SectionCard>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <SectionCard
                tourId="attendance-dashboard-status"
                title="Today's attendance status"
                subtitle="Current attendance records grouped by operational status."
              >
                {statusBreakdown.length ? (
                  <DonutChart
                    centerLabel="Today"
                    labels={statusBreakdown.map(([label]) => label)}
                    series={statusBreakdown.map(([, value]) => value)}
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No status records available for today.
                  </div>
                )}
              </SectionCard>

              <SectionCard
                tourId="attendance-dashboard-correction-status"
                title="Correction status"
                subtitle="Attendance correction requests grouped by review outcome."
              >
                {correctionBreakdown.length ? (
                  <DonutChart
                    centerLabel="Requests"
                    labels={correctionBreakdown.map(([label]) => label)}
                    series={correctionBreakdown.map(([, value]) => value)}
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No correction requests recorded yet.
                  </div>
                )}
              </SectionCard>
            </div>

            {canManageAttendance ? (
              <div className="mb-4">
                <SectionCard
                  tourId="attendance-dashboard-departments"
                  title="Attendance by department"
                  subtitle="Present records compared with late and absent exceptions by department."
                >
                  {departmentBreakdown.length ? (
                    <GroupedBarGraph
                      options={departmentOptions}
                      series={[
                        {
                          name: "Present",
                          data: departmentBreakdown.map(
                            ([, values]) => values.present,
                          ),
                        },
                        {
                          name: "Late / Absent",
                          data: departmentBreakdown.map(
                            ([, values]) => values.exceptions,
                          ),
                        },
                      ]}
                    />
                  ) : (
                    <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                      No department attendance data available yet.
                    </div>
                  )}
                </SectionCard>
              </div>
            ) : null}

            <SectionCard
              tourId="attendance-dashboard-recent"
              title="Recent attendance records"
              subtitle="Latest check-in activity with employee, department, timing, and current status."
              bodyClassName="p-0"
            >
              <div className="overflow-x-auto">
                <table className="phone-cards w-full lg:min-w-[820px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] font-pmedium uppercase tracking-[0.06em] text-slate-500">
                      <th className="px-5 py-3.5">Employee</th>
                      <th className="px-5 py-3.5">Department</th>
                      <th className="px-5 py-3.5">Date</th>
                      <th className="px-5 py-3.5">Check in</th>
                      <th className="px-5 py-3.5">Check out</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">View</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentRecords.length ? (
                      recentRecords.map((record, index) => (
                        <tr
                          key={String(
                            record.recordId ||
                              record.id ||
                              `${employeeKey(record)}-${recordDateKey(record)}-${index}`,
                          )}
                          className="border-b border-slate-100 text-[11px] last:border-0 hover:bg-slate-50/60"
                        >
                          <td data-label="Employee" className="px-5 py-3.5 font-pmedium text-slate-900">
                            {employeeName(record)}
                          </td>
                          <td data-label="Department" className="px-5 py-3.5 text-slate-600">
                            {readable(record.department, "Unassigned")}
                          </td>
                          <td data-label="Date" className="px-5 py-3.5 text-slate-600">
                            {formatDate(recordDateKey(record))}
                          </td>
                          <td data-label="Check in" className="px-5 py-3.5 text-slate-600">
                            {formatTime12h(record.checkIn) || "--"}
                          </td>
                          <td data-label="Check out" className="px-5 py-3.5 text-slate-600">
                            {formatTime12h(record.checkOut) || "--"}
                          </td>
                          <td data-label="Status" className="px-5 py-3.5">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-pmedium ${statusPillClass(record.status)}`}
                            >
                              {readable(record.status, "Absent")}
                            </span>
                          </td>
                          <td data-label="View" className="px-5 py-3.5 text-right">
                            <button
                              type="button"
                              title="Open attendance details"
                              onClick={() =>
                                navigate(
                                  canManageAttendance
                                    ? "/common-modules/attendance/team-attendance"
                                    : "/common-modules/attendance/my-attendance",
                                )
                              }
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-blue-100 bg-blue-50 text-blue-600 transition hover:border-blue-200 hover:bg-blue-100"
                            >
                              <Eye size={14} />
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-5 py-12 text-center text-[11px] text-slate-500"
                        >
                          No attendance records available yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          </>
        ) : null}
    </PageShell>
  );
}
