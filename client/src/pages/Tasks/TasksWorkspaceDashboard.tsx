import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  ListTodo,
  UserCheck,
  Users,
} from "lucide-react";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import ActivityPeriodChart from "../../components/graphs/ActivityPeriodChart";
import PageShell from "../../components/page/PageShell";
import HeroBanner from "../../components/page/HeroBanner";
import MetricCardGrid, { type MetricCard } from "../../components/page/MetricCardGrid";
import ModuleGridSection from "../../components/page/ModuleGridSection";
import taskBannerImage from "../../assets/module-banners/unit-operations-banner.webp";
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
import { getTasks } from "../../services/tasks";
import { useActivityPeriods, type ActivityBand } from "../../hooks/useActivityPeriods";
import UnitScopeSelector, { unitScopeQueryParam, type UnitScope } from "@/components/UnitScopeSelector";

type TaskRecord = Record<string, any>;

const getTaskActivityDate = (task: TaskRecord) => task.createdAt || task.startDate;

const TASK_ACTIVITY_BANDS: ActivityBand<TaskRecord>[] = [
  { key: "created", label: "Created" },
  { key: "completed", label: "Completed", predicate: (task) => ["completed", "approved"].includes(normalize(task.status)) },
];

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

const formatDate = (value: unknown) => {
  const date = new Date(String(value || ""));
  if (Number.isNaN(date.getTime())) return "Not set";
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

const TASK_METRIC_NOTES = {
  total: "Visible within your role scope",
  pending: "Waiting to be started or accepted",
  inProgress: "Currently being worked on",
  completed: "Completed and approved outcomes",
  overdue: "Open tasks past their due date",
  highPriority: "High, urgent, and critical work",
  unassigned: "Department queue without an owner",
  departments: "Departments represented in tasks",
};

export default function TasksWorkspaceDashboard() {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const user = useMemo(() => getStoredUser(), []);
  const role = normalize(user?.workspaceMembership?.role || user?.role);
  const isOwner = role === "owner" || role === "founder";
  const isSuperAdmin = role === "super_admin";
  const isFounderScope = isOwner || isSuperAdmin;
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const isAdmin = canAccessAdminDashboard(user) || role === "admin";
  const isDepartmentManager =
    !isOwner &&
    !isSuperAdmin &&
    !isAdmin &&
    (role === "manager" ||
      role.endsWith("_manager") ||
      canAccessHRDashboard(user) ||
      canAccessAdministrationDashboard(user) ||
      canAccessSalesDashboard(user) ||
      canAccessFinanceDashboard(user) ||
      canAccessTechDashboard(user) ||
      canAccessITDashboard(user) ||
      canAccessMaintenanceDashboard(user));

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    getTasks({ page: 1, limit: 1000, ...(isFounderScope ? unitScopeQueryParam(unitScope) : {}) })
      .then((response) => {
        if (cancelled) return;
        setTasks(Array.isArray(response?.tasks) ? response.tasks : []);
        setLoadError("");
      })
      .catch(() => {
        if (!cancelled) {
          setTasks([]);
          setLoadError("Task data could not be refreshed just now.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isFounderScope, unitScope]);

  const now = useMemo(() => new Date(), []);
  const stats = useMemo(() => {
    const countStatus = (statuses: string[]) =>
      tasks.filter((task) => statuses.includes(normalize(task.status))).length;
    const overdue = tasks.filter((task) => {
      const dueDate = new Date(String(task.dueDate || ""));
      return (
        !Number.isNaN(dueDate.getTime()) &&
        dueDate < now &&
        !["completed", "approved"].includes(normalize(task.status))
      );
    }).length;

    return {
      total: tasks.length,
      pending: countStatus(["pending"]),
      inProgress: countStatus(["in_progress"]),
      completed: countStatus(["completed", "approved"]),
      overdue,
      highPriority: tasks.filter((task) =>
        ["high", "urgent", "critical"].includes(normalize(task.priority)),
      ).length,
      unassigned: tasks.filter(
        (task) =>
          !task.assigneeUserId &&
          (!task.assignee || normalize(task.assignee) === "unassigned"),
      ).length,
      departments: new Set(
        tasks
          .map((task) => String(task.department || "").trim())
          .filter(Boolean),
      ).size,
    };
  }, [now, tasks]);

  const modules = useMemo(() => {
    const companyTasks = {
      id: "company-tasks",
      title: "Company Tasks",
      description: "Monitor task activity and workload across the company",
      icon: Building2,
      color: "#7C3AED",
      route: "/common-modules/tasks/company-tasks",
      meta: "Company-wide",
    };
    const myTasks = {
      id: "my-tasks",
      title: "My Tasks",
      description: "Work through tasks currently assigned to you",
      icon: UserCheck,
      color: "#2563EB",
      route: "/common-modules/tasks/my-tasks",
      meta: "Assigned to you",
    };
    const myAssignedTasks = {
      id: "my-assigned-tasks",
      title: "My Assigned Tasks",
      description: "Track tasks you raised and assigned to other people",
      icon: ClipboardCheck,
      color: "#059669",
      route: "/common-modules/tasks/my-assigned-tasks",
      meta: "Tasks you raised",
    };
    const assignedDepartmentTasks = {
      id: "assigned-department-tasks",
      title: "Assigned Department Tasks",
      description:
        "Manage work across departments assigned to your admin profile",
      icon: Users,
      color: "#EA580C",
      route: "/common-modules/tasks/assigned-department-tasks",
      meta: "Admin departments",
    };
    const departmentTasks = {
      id: "department-tasks",
      title: "Department Tasks",
      description: "Review tasks routed through your department",
      icon: ListTodo,
      color: "#D97706",
      route: "/common-modules/tasks/department-tasks",
      meta: "Your department",
    };

    if (isOwner) return [companyTasks, myAssignedTasks];
    if (isSuperAdmin) return [companyTasks, myTasks, myAssignedTasks];
    if (isAdmin) return [assignedDepartmentTasks, myTasks, myAssignedTasks];
    if (isDepartmentManager) return [departmentTasks, myTasks, myAssignedTasks];
    return [departmentTasks, myTasks];
  }, [isAdmin, isDepartmentManager, isOwner, isSuperAdmin]);

  const statusRows = useMemo(() => {
    const groups = new Map<string, number>();
    tasks.forEach((task) => {
      const label = readable(task.status, "Pending");
      groups.set(label, (groups.get(label) || 0) + 1);
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [tasks]);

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
  } = useActivityPeriods<TaskRecord>({
    records: tasks,
    getDate: getTaskActivityDate,
    bands: TASK_ACTIVITY_BANDS,
  });

  const recentTasks = useMemo(
    () =>
      [...tasks]
        .sort(
          (left, right) =>
            new Date(right.createdAt || 0).getTime() -
            new Date(left.createdAt || 0).getTime(),
        )
        .slice(0, 10),
    [tasks],
  );

  const share = (value: number) =>
    stats.total ? Math.round((value / stats.total) * 100) : 0;

  const metricCards: MetricCard[] = [
    {
      label: "Total tasks",
      value: stats.total,
      note: TASK_METRIC_NOTES.total,
      badge: `${stats.inProgress} active`,
      progress: stats.total ? 100 : 0,
      icon: ListTodo,
      tone: "blue",
    },
    {
      label: "Pending",
      value: stats.pending,
      note: TASK_METRIC_NOTES.pending,
      badge: stats.pending ? "Waiting" : "Clear",
      progress: share(stats.pending),
      icon: CalendarClock,
      tone: "amber",
    },
    {
      label: "In progress",
      value: stats.inProgress,
      note: TASK_METRIC_NOTES.inProgress,
      badge: stats.inProgress ? "Active work" : "None",
      progress: share(stats.inProgress),
      icon: Clock3,
      tone: "cyan",
    },
    {
      label: "Completed",
      value: stats.completed,
      note: TASK_METRIC_NOTES.completed,
      badge: `${share(stats.completed)}% done`,
      progress: share(stats.completed),
      icon: CheckCircle2,
      tone: "emerald",
    },
    {
      label: "Overdue",
      value: stats.overdue,
      note: TASK_METRIC_NOTES.overdue,
      badge: stats.overdue ? "Past due" : "On track",
      progress: share(stats.overdue),
      icon: AlertTriangle,
      tone: "rose",
    },
    {
      label: "High priority",
      value: stats.highPriority,
      note: TASK_METRIC_NOTES.highPriority,
      badge: stats.highPriority ? "Needs focus" : "None",
      progress: share(stats.highPriority),
      icon: ClipboardCheck,
      tone: "violet",
    },
    {
      label: "Unassigned",
      value: stats.unassigned,
      note: TASK_METRIC_NOTES.unassigned,
      badge: stats.unassigned ? "In queue" : "Covered",
      progress: share(stats.unassigned),
      icon: Users,
      tone: "slate",
    },
    {
      label: "Departments",
      value: stats.departments,
      note: TASK_METRIC_NOTES.departments,
      badge: `${stats.departments} mapped`,
      progress: stats.total ? Math.round((stats.departments / Math.max(stats.total, 1)) * 100) : 0,
      icon: Building2,
      tone: "blue",
    },
  ];

  return (
    <PageShell>
      <div className="relative">
        {isFounderScope && (
          <div
            data-tour="tasks-dashboard-unit-scope"
            className="absolute right-6 top-5 z-10"
          >
            <UnitScopeSelector
              value={unitScope}
              onChange={setUnitScope}
              variant="banner"
            />
          </div>
        )}
        <HeroBanner
          tourId="tasks-dashboard-banner"
          image={taskBannerImage}
          titlePrimary="Tasks"
          titleAccent="Dashboard"
          description="Live workload, progress, priority, overdue tasks, and assignment coverage for your current role."
          tags={["Workload", "Progress", "Priorities", "Assignments"]}
        />
      </div>

      {loadError && !isLoading ? (
        <div data-tour="tasks-dashboard-load-error" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] font-pmedium text-amber-800">
          <AlertTriangle size={16} /> {loadError}
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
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
            cards={metricCards}
            columns={4}
            tourId="tasks-dashboard-stats"
          />
        </div>
      )}

      <ModuleGridSection
        tourId="tasks-dashboard-modules"
        title="Manage tasks"
        description="Open the task workspace curated for your role and assignment scope."
        items={modules.map((module) => {
          const Icon = module.icon;
          return {
            icon: <Icon size={19} />,
            title: module.title,
            route: module.route,
            description: module.description,
            color: module.color,
            meta: module.meta,
            state: {
              fromSection: "tasks-dashboard",
              moduleTitle: module.title,
            },
          };
        })}
      />

      {!isLoading ? (
        <>
          <SectionCard
            tourId="tasks-dashboard-activity"
            title="Task activity"
            subtitle="Switch between fiscal-year, month, and week views to see tasks created versus completed."
          >
            {tasks.length ? (
              <ActivityPeriodChart
                period={activityPeriod}
                onPeriodChange={setActivityPeriod}
                onMove={moveActivityPeriod}
                canMovePrevious={canMovePrevious}
                canMoveNext={canMoveNext}
                periodLabel={activityPeriodLabel}
                categories={activityCategories}
                total={activityTotal}
                totalLabel="tasks created"
                height={320}
                series={[
                  { name: "Created", data: activitySeriesMap.created, color: "#2563EB" },
                  { name: "Completed", data: activitySeriesMap.completed, color: "#10B981" },
                ]}
              />
            ) : (
              <div className="flex h-[280px] items-center justify-center text-[11px] font-pmedium text-slate-500">
                No task activity recorded yet.
              </div>
            )}
          </SectionCard>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <SectionCard
              tourId="tasks-dashboard-status"
              title="Task status"
              subtitle="Current task workload grouped by operational status."
            >
              {statusRows.length ? (
                <DonutChart
                  centerLabel="Tasks"
                  labels={statusRows.map(([label]) => label)}
                  series={statusRows.map(([, value]) => value)}
                  colors={[
                    "#2563EB",
                    "#F59E0B",
                    "#10B981",
                    "#EF4444",
                    "#7C3AED",
                    "#64748B",
                  ].slice(0, statusRows.length)}
                  tooltipValue={statusRows.map(
                    ([, value]) => `${value} tasks`,
                  )}
                  wrapLabels
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-[11px] font-pmedium text-slate-500">
                  No task status data yet.
                </div>
              )}
            </SectionCard>

            <SectionCard
              tourId="tasks-dashboard-attention"
              title="Operational attention"
              subtitle="Work that needs assignment, prioritisation, or due-date follow-up."
            >
              <div className="space-y-3">
                {[
                  {
                    label: "Overdue tasks",
                    value: stats.overdue,
                    color: "bg-rose-500",
                  },
                  {
                    label: "High-priority tasks",
                    value: stats.highPriority,
                    color: "bg-violet-500",
                  },
                  {
                    label: "Unassigned tasks",
                    value: stats.unassigned,
                    color: "bg-amber-500",
                  },
                ].map((item) => {
                  const percentage = stats.total
                    ? Math.round((item.value / stats.total) * 100)
                    : 0;
                  return (
                    <div key={item.label}>
                      <div className="mb-1.5 flex items-center justify-between text-[11px]">
                        <span className="font-pmedium text-slate-700">
                          {item.label}
                        </span>
                        <span className="text-slate-500">
                          {item.value} · {percentage}%
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${item.color}`}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </SectionCard>
          </div>

          <SectionCard
            tourId="tasks-dashboard-recent"
            title="Recent tasks"
            subtitle="Latest task records visible within your current role scope."
            bodyClassName="max-h-[390px] overflow-y-auto p-0 max-lg:max-h-none"
          >
            <table className="phone-cards w-full table-fixed border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                <tr>
                  <th className="w-[31%] px-5 py-3 font-pmedium">Task</th>
                  <th className="w-[18%] px-4 py-3 font-pmedium">
                    Department
                  </th>
                  <th className="w-[18%] px-4 py-3 font-pmedium">Assignee</th>
                  <th className="w-[14%] px-4 py-3 font-pmedium">Due date</th>
                  <th className="w-[19%] px-4 py-3 font-pmedium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentTasks.length ? (
                  recentTasks.map((task, index) => (
                    <tr
                      key={task.id || task._id || `${task.title}-${index}`}
                      className="bg-white text-[11px] text-slate-600"
                    >
                      <td data-label="Task" className="truncate px-5 py-3 font-pmedium text-slate-900">
                        {task.title || "Untitled task"}
                      </td>
                      <td data-label="Department" className="truncate px-4 py-3">
                        {task.department || "Unassigned"}
                      </td>
                      <td data-label="Assignee" className="truncate px-4 py-3">
                        {task.assignee || "Unassigned"}
                      </td>
                      <td data-label="Due date" className="px-4 py-3">
                        {formatDate(task.dueDate)}
                      </td>
                      <td data-label="Status" className="px-4 py-3">
                        <span
                          className={statusPillClass(
                            task.status || "Pending",
                          )}
                        >
                          {readable(task.status, "Pending")}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-12 text-center text-[11px] font-pmedium text-slate-500"
                    >
                      No task records are available yet.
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
