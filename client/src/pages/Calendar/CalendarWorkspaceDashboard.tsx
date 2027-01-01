import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Clock3,
  LayoutList,
  Ticket,
  Users,
} from "lucide-react";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import GroupedBarGraph from "@/components/graphs/GroupedBarGraph";
import PageShell from "@/components/page/PageShell";
import HeroBanner from "@/components/page/HeroBanner";
import MetricCardGrid, { type MetricCard } from "@/components/page/MetricCardGrid";
import ModuleGridSection from "@/components/page/ModuleGridSection";
import useModuleAccessMap from "@/hooks/useModuleAccessMap";
import useWorkspacePreferences from "@/hooks/useWorkspacePreferences";
import { getWorkspaceDateKey } from "@/lib/workspaceLocalization";
import { getMyCalendar } from "@/services/calendar";
import calendarBannerImage from "@/assets/calendar-dashboard-banner.png";
import { getStoredUser } from "@/lib/auth-session";
import UnitScopeSelector, { unitScopeQueryParam, type UnitScope } from "@/components/UnitScopeSelector";

type EventType =
  | "booking"
  | "task"
  | "ticket"
  | "leave"
  | "holiday"
  | "event"
  | "personal";

type CalendarEvent = {
  id?: string;
  type: EventType;
  title?: string;
  date?: string;
  endDate?: string;
  startTime?: string;
  time?: string;
  location?: string;
  status?: string;
  priority?: string;
  attendees?: string[];
  details?: {
    currentInviteStatus?: string;
    department?: string;
    roomName?: string;
  };
};

const normalize = (value: unknown) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-");

const readable = (value: unknown, fallback = "Not recorded") => {
  const text = String(value || "").trim();
  return text
    ? text.replace(/[-_]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
    : fallback;
};

const formatDate = (value?: string) => {
  if (!value) return "Date not recorded";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTime = (value?: string) => {
  if (!value) return "All day";
  return value.replace(/^(\d{1,2}):(\d{2})$/, (_match, hour, minute) => {
    const numericHour = Number(hour);
    const period = numericHour >= 12 ? "PM" : "AM";
    return `${numericHour % 12 || 12}:${minute} ${period}`;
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

export default function CalendarWorkspaceDashboard() {
  const { workspacePlan, isLoading: isPlanLoading, hasModuleAccess } = useModuleAccessMap();
  const tasksEnabled = hasModuleAccess("tasks");
  const workspacePreferences = useWorkspacePreferences();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const user = useMemo(() => getStoredUser(), []);
  const role = String(user?.workspaceMembership?.role || user?.role || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  const isFounderScope = role === "owner" || role === "founder" || role === "super_admin";
  const [unitScope, setUnitScope] = useState<UnitScope>("current");

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    getMyCalendar(isFounderScope ? unitScopeQueryParam(unitScope) : undefined)
      .then((response: any) => {
        if (cancelled) return;
        const payload = response?.data || response || {};
        setEvents(Array.isArray(payload?.events) ? payload.events : []);
        setLoadError("");
      })
      .catch((error: any) => {
        if (cancelled) return;
        setLoadError(error?.message || "Calendar data could not be refreshed just now.");
        setEvents([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isFounderScope, unitScope]);

  const visibleEvents = useMemo(() => {
    if (workspacePlan === "custom") return events;
    return events.filter((event) =>
      ["booking", "ticket", "personal"].includes(event.type),
    );
  }, [events, workspacePlan]);

  const todayKey = getWorkspaceDateKey(
    new Date(),
    workspacePreferences.timezone,
  );

  const nextSevenKey = useMemo(() => {
    const date = new Date(`${todayKey}T12:00:00`);
    date.setDate(date.getDate() + 7);
    return getWorkspaceDateKey(date, workspacePreferences.timezone);
  }, [todayKey, workspacePreferences.timezone]);

  const stats = useMemo(() => {
    const today = visibleEvents.filter(
      (event) =>
        event.date &&
        todayKey >= event.date &&
        todayKey <= (event.endDate || event.date),
    ).length;
    const nextSevenDays = visibleEvents.filter(
      (event) => event.date && event.date >= todayKey && event.date <= nextSevenKey,
    ).length;
    const awaitingResponse = visibleEvents.filter((event) =>
      ["pending", "invited"].includes(
        normalize(event.details?.currentInviteStatus || event.status),
      ),
    ).length;
    const withAttendees = visibleEvents.filter(
      (event) => Array.isArray(event.attendees) && event.attendees.length > 0,
    ).length;

    return {
      total: visibleEvents.length,
      today,
      nextSevenDays,
      bookings: visibleEvents.filter((event) => event.type === "booking").length,
      tasks: visibleEvents.filter((event) => event.type === "task").length,
      tickets: visibleEvents.filter((event) => event.type === "ticket").length,
      awaitingResponse,
      withAttendees,
    };
  }, [nextSevenKey, todayKey, visibleEvents]);

  const typeRows = useMemo(() => {
    const labels: Record<EventType, string> = {
      booking: "Bookings",
      task: "Tasks",
      ticket: "Tickets",
      leave: "Leave",
      holiday: "Holidays",
      event: "Company Events",
      personal: "My Events",
    };
    const groups = new Map<string, number>();
    visibleEvents.forEach((event) => {
      const label = labels[event.type] || readable(event.type);
      groups.set(label, (groups.get(label) || 0) + 1);
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [visibleEvents]);

  const statusRows = useMemo(() => {
    const groups = new Map<string, number>();
    visibleEvents.forEach((event) => {
      const label = readable(event.status, "Scheduled");
      groups.set(label, (groups.get(label) || 0) + 1);
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [visibleEvents]);

  const monthBuckets = useMemo(() => {
    const rows = Array.from({ length: 6 }, (_, index) => {
      const month = new Date();
      month.setDate(1);
      month.setMonth(month.getMonth() - (5 - index));
      const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
      return {
        key,
        label: month.toLocaleDateString("en-IN", { month: "short" }),
        value: 0,
      };
    });
    const byKey = new Map(rows.map((row) => [row.key, row]));
    visibleEvents.forEach((event) => {
      const row = event.date ? byKey.get(event.date.slice(0, 7)) : undefined;
      if (row) row.value += 1;
    });
    return rows;
  }, [visibleEvents]);

  const upcomingEvents = useMemo(
    () =>
      visibleEvents
        .filter((event) => event.date && (event.endDate || event.date) >= todayKey)
        .sort((left, right) => {
          const leftKey = `${left.date || ""} ${left.startTime || left.time || ""}`;
          const rightKey = `${right.date || ""} ${right.startTime || right.time || ""}`;
          return leftKey.localeCompare(rightKey);
        })
        .slice(0, 10),
    [todayKey, visibleEvents],
  );

  const showLoading = isLoading || isPlanLoading;
  const scheduleShare = (value: number) =>
    stats.total ? Math.round((value / stats.total) * 100) : 0;
  const metricCards: MetricCard[] = [
    { label: "Total Schedule", value: stats.total, note: "Items visible in your calendar", badge: `${stats.today} today`, progress: stats.total ? 100 : 0, icon: CalendarRange, tone: "blue" },
    { label: "Today", value: stats.today, note: "Commitments scheduled today", badge: stats.today ? "Active" : "Clear", progress: scheduleShare(stats.today), icon: CalendarCheck2, tone: "emerald" },
    { label: "Next 7 Days", value: stats.nextSevenDays, note: "Upcoming schedule workload", badge: stats.nextSevenDays ? "Upcoming" : "Clear", progress: scheduleShare(stats.nextSevenDays), icon: CalendarDays, tone: "cyan" },
    { label: "Awaiting Response", value: stats.awaitingResponse, note: "Invites or items still pending", badge: stats.awaitingResponse ? "Action needed" : "Up to date", progress: scheduleShare(stats.awaitingResponse), icon: Clock3, tone: "amber" },
    { label: "Bookings", value: stats.bookings, note: "Meeting and room bookings", badge: `${scheduleShare(stats.bookings)}% of schedule`, progress: scheduleShare(stats.bookings), icon: CalendarDays, tone: "blue" },
    { label: "Tasks", value: stats.tasks, note: "Task deadlines on the calendar", badge: `${scheduleShare(stats.tasks)}% of schedule`, progress: scheduleShare(stats.tasks), icon: CheckCircle2, tone: "emerald" },
    { label: "Tickets", value: stats.tickets, note: "Ticket activity and due dates", badge: `${scheduleShare(stats.tickets)}% of schedule`, progress: scheduleShare(stats.tickets), icon: Ticket, tone: "violet" },
    { label: "Collaborative", value: stats.withAttendees, note: "Items with invited attendees", badge: stats.withAttendees ? "Shared" : "None", progress: scheduleShare(stats.withAttendees), icon: Users, tone: "rose" },
  ].filter((card) => card.label !== "Tasks" || tasksEnabled);

  return (
    <PageShell>
        <div className="relative">
          {isFounderScope ? (
            <div data-tour="calendar-dashboard-unit-scope" className="absolute right-6 top-5 z-10">
              <UnitScopeSelector value={unitScope} onChange={setUnitScope} variant="banner" />
            </div>
          ) : null}
          <HeroBanner
            tourId="calendar-dashboard-banner"
            image={calendarBannerImage}
            titlePrimary="Calendar"
            titleAccent="Dashboard"
            description="Schedule activity, upcoming commitments, invitations, and event workload within your plan and role scope."
            tags={["Schedule", "Bookings", "Invitations", "Agenda"]}
          />
        </div>

        {loadError && !showLoading ? (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">
            {loadError}
          </div>
        ) : null}

        {showLoading ? (
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="h-[112px] animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : (
          <div className="mb-6">
            <MetricCardGrid tourId="calendar-dashboard-stats" columns={4} cards={metricCards} />
          </div>
        )}

        <ModuleGridSection
          tourId="calendar-dashboard-modules"
          title="Manage schedule"
          description="Open the complete monthly calendar to review details or create an event."
          items={[{
            icon: <LayoutList size={19} />,
            title: "Calendar",
            route: "/common-modules/calendar/manage",
            description: "Review the monthly schedule, filter events, and create calendar entries",
            color: "#2563EB",
            meta: `${stats.total} schedule items`,
            state: { fromSection: "calendar-dashboard", moduleTitle: "Calendar" },
          }]}
        />

        {!showLoading ? (
          <>
            <div className="mb-4">
              <SectionCard
                tourId="calendar-dashboard-trend"
                title="Schedule trend"
                subtitle="Calendar items recorded across the latest six months."
              >
                <GroupedBarGraph
                  options={{
                    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
                    xaxis: { categories: monthBuckets.map((row) => row.label) },
                    colors: ["#2563EB"],
                    dataLabels: { enabled: false },
                    legend: { show: false },
                  }}
                  series={[
                    {
                      name: "Calendar items",
                      data: monthBuckets.map((row) => row.value),
                    },
                  ]}
                />
              </SectionCard>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <SectionCard
                tourId="calendar-dashboard-event-mix"
                title="Event mix"
                subtitle="Calendar activity grouped by operational source."
              >
                {typeRows.length ? (
                  <DonutChart
                    centerLabel="Items"
                    labels={typeRows.map(([label]) => label)}
                    series={typeRows.map(([, value]) => value)}
                    colors={["#2563EB", "#10B981", "#7C3AED", "#F59E0B", "#EF4444", "#06B6D4", "#6366F1"]}
                    tooltipValue={typeRows.map(([, value]) => `${value} items`)}
                    wrapLabels
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No calendar activity recorded yet.
                  </div>
                )}
              </SectionCard>

              <SectionCard
                tourId="calendar-dashboard-status"
                title="Schedule status"
                subtitle="Current status distribution across visible calendar items."
              >
                {statusRows.length ? (
                  <DonutChart
                    centerLabel="Items"
                    labels={statusRows.map(([label]) => label)}
                    series={statusRows.map(([, value]) => value)}
                    colors={["#2563EB", "#10B981", "#F59E0B", "#EF4444", "#94A3B8", "#7C3AED"]}
                    tooltipValue={statusRows.map(([, value]) => `${value} items`)}
                    wrapLabels
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No schedule status data yet.
                  </div>
                )}
              </SectionCard>
            </div>

            <SectionCard
              tourId="calendar-dashboard-agenda"
              title="Upcoming agenda"
              subtitle="Next calendar commitments in chronological order."
              bodyClassName="max-h-[420px] overflow-auto p-0 max-lg:max-h-none"
            >
              <table className="phone-cards w-full lg:min-w-[760px] table-fixed border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                  <tr>
                    <th className="w-[32%] px-5 py-3 font-pmedium">Schedule Item</th>
                    <th className="w-[16%] px-3 py-3 font-pmedium">Type</th>
                    <th className="w-[20%] px-3 py-3 font-pmedium">Date</th>
                    <th className="w-[16%] px-3 py-3 font-pmedium">Time</th>
                    <th className="w-[16%] px-3 py-3 text-center font-pmedium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {upcomingEvents.length ? (
                    upcomingEvents.map((event, index) => (
                      <tr key={event.id || `calendar-${index}`} className="bg-white text-[11px] text-slate-600">
                        <td data-label="Schedule Item" className="px-5 py-3">
                          <p className="truncate font-pmedium text-slate-900" title={event.title || "Calendar item"}>
                            {event.title || "Calendar item"}
                          </p>
                          <p className="mt-0.5 truncate text-[9px] text-slate-400">
                            {event.location || event.details?.roomName || event.details?.department || "No location recorded"}
                          </p>
                        </td>
                        <td data-label="Type" className="px-3 py-3">{readable(event.type)}</td>
                        <td data-label="Date" className="px-3 py-3">{formatDate(event.date)}</td>
                        <td data-label="Time" className="px-3 py-3">{formatTime(event.startTime || event.time)}</td>
                        <td data-label="Status" className="px-3 py-3 text-center">
                          <span className="rounded-full bg-slate-100 px-2 py-1 text-[9px] font-pmedium uppercase text-slate-600">
                            {readable(event.status, "Scheduled")}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="px-5 py-12 text-center text-[11px] text-slate-500">
                        No upcoming calendar items.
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
