import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Clock3,
  DoorOpen,
  Globe,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import GroupedBarGraph from "../../components/graphs/GroupedBarGraph";
import HeatMap from "../../components/graphs/HeatMap";
import PageShell from "../../components/page/PageShell";
import HeroBanner from "../../components/page/HeroBanner";
import MetricCardGrid, { type MetricCard } from "../../components/page/MetricCardGrid";
import ModuleGridSection from "../../components/page/ModuleGridSection";
import meetingRoomBanner from "../../assets/meeting-room-banner.jpg";
import {
  canAccessAdministrationDashboard,
  canAccessSalesDashboard,
  getStoredUser,
} from "../../lib/auth-session";
import { statusPillClass } from "../../lib/status-pill";
import { getMeetingRoomBookings } from "../../services/meeting-room-bookings";
import UnitScopeSelector, { unitScopeQueryParam, type UnitScope } from "../../components/UnitScopeSelector";

type BookingRecord = Record<string, any>;

const normalize = (value: unknown) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

const titleCase = (value: unknown, fallback = "Not recorded") => {
  const text = String(value || "").trim();
  if (!text) return fallback;
  return text.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const bookingType = (booking: BookingRecord) => {
  const type = normalize(booking.bookingType || booking.type || booking.bookingScope);
  if (type.includes("tenant")) return "Tenant";
  if (type.includes("external") || type.includes("walk_in") || type.includes("client")) return "External";
  return "Internal";
};

const bookingDate = (booking: BookingRecord) =>
  String(booking.date || booking.bookingDate || booking.startDate || "").slice(0, 10);

const bookingStatus = (booking: BookingRecord) =>
  normalize(booking.status || booking.bookingStatus || "booked");

const timeToMinutes = (value: unknown) => {
  const match = String(value || "").match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
};

// The backend never persists a "completed" status on a booking — it only
// ever stores pending/confirmed/cancelled/rescheduled. Completion is a
// derived, time-based fact: a booking is completed once its end date/time
// has passed, unless it was cancelled. MeetingRoomsPage.tsx derives this the
// same way (deriveLiveMeetingStatus) using timezone-aware clock parts; this
// dashboard already works in local time elsewhere (todayKey below), so this
// keeps the same simpler local-time comparison instead of duplicating that
// timezone machinery.
const isBookingCompleted = (booking: BookingRecord, now: Date = new Date()) => {
  if (bookingStatus(booking) === "cancelled") return false;

  const endDateKey = String(booking.endDate || booking.date || booking.bookingDate || booking.startDate || "").slice(0, 10);
  if (!endDateKey) return false;

  const endMinutes = timeToMinutes(booking.endTime || booking.checkOut);
  const nowKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  if (endDateKey < nowKey) return true;
  if (endDateKey > nowKey) return false;
  // Same day: completed once the end time has passed. If there's no parsable
  // end time, fall back to treating a same-day booking as not yet completed.
  if (endMinutes === null) return false;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return nowMinutes >= endMinutes;
};

const bookingDurationMinutes = (booking: BookingRecord) => {
  const explicitMinutes = Number(booking.durationMinutes || booking.totalMinutes || 0);
  if (Number.isFinite(explicitMinutes) && explicitMinutes > 0) return explicitMinutes;

  const durationText = String(booking.duration || "").trim().toLowerCase();
  const hoursMatch = durationText.match(/([\d.]+)\s*h/);
  const minutesMatch = durationText.match(/([\d.]+)\s*m/);
  const parsedDuration =
    Number(hoursMatch?.[1] || 0) * 60 + Number(minutesMatch?.[1] || 0);
  if (parsedDuration > 0) return parsedDuration;

  const start = timeToMinutes(booking.startTime || booking.checkIn);
  const end = timeToMinutes(booking.endTime || booking.checkOut);
  if (start === null || end === null) return 0;
  return Math.max(0, end >= start ? end - start : 24 * 60 - start + end);
};

const formatDate = (value: unknown) => {
  const text = String(value || "");
  const date = new Date(text.length === 10 ? `${text}T00:00:00` : text);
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
    <section
      data-tour={tourId}
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      <div className="border-b border-slate-100 px-4 py-3 sm:px-5 sm:py-4">
        <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">{title}</h2>
        <p className="mt-1 text-[11px] text-slate-500">{subtitle}</p>
      </div>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export default function MeetingRoomBookingDashboard() {
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [roomCount, setRoomCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const user = useMemo(() => getStoredUser(), []);

  const role = normalize(user?.workspaceMembership?.role || user?.role || "owner");
  const isFounderScope = role === "owner" || role === "founder" || role === "super_admin" || role === "super-admin";
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const departmentNames = [
    ...(Array.isArray(user?.workspaceMembership?.departments)
      ? user.workspaceMembership.departments
      : []),
    user?.workspaceMembership?.department,
    user?.department,
    user?.workspace?.department,
  ]
    .map((department) =>
      typeof department === "string"
        ? department
        : department?.name || department?.departmentName || department?.label,
    )
    .map(normalize)
    .filter(Boolean);
  const hasExternalAndTenantAccess =
    role === "owner" ||
    role === "founder" ||
    role === "super_admin" ||
    canAccessAdministrationDashboard(user) ||
    canAccessSalesDashboard(user) ||
    departmentNames.some((department) =>
      department === "administration" || department === "admin" || department === "sales",
    );

  useEffect(() => {
    let cancelled = false;
    const workspaceId =
      user?.workspaceMembership?.workspaceId ||
      user?.workspaceMembership?.workspace ||
      user?.primaryWorkspace ||
      user?.workspace?.id ||
      user?.workspaceId ||
      user?.accessibleWorkspaces?.[0]?.id;

    if (!workspaceId) {
      setLoadError("Meeting-room data could not be loaded because no active unit was found.");
      setIsLoading(false);
      return undefined;
    }

    getMeetingRoomBookings(isFounderScope ? unitScopeQueryParam(unitScope) : {})
      .then((response) => {
        if (cancelled) return;
        const data = response?.data?.data || response?.data || response || {};
        const records = Array.isArray(data)
          ? data
          : data?.bookings || data?.data?.bookings || [];
        const rooms = Array.isArray(data?.roomDetails)
          ? data.roomDetails
          : Array.isArray(data?.rooms)
            ? data.rooms
            : [];
        setBookings(Array.isArray(records) ? records : []);
        setRoomCount(rooms.filter((room: BookingRecord) => room?.isActive !== false).length);
        setLoadError("");
      })
      .catch(() => {
        if (!cancelled) {
          setBookings([]);
          setRoomCount(0);
          setLoadError("Meeting-room activity could not be refreshed just now.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isFounderScope, unitScope, user]);

  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const stats = useMemo(() => {
    const typeCount = (type: string) => bookings.filter((booking) => bookingType(booking) === type).length;
    return {
      total: bookings.length,
      today: bookings.filter((booking) => bookingDate(booking) === todayKey).length,
      upcoming: bookings.filter((booking) => {
        const status = bookingStatus(booking);
        return (
          bookingDate(booking) >= todayKey &&
          !["cancelled", "rejected"].includes(status) &&
          !isBookingCompleted(booking)
        );
      }).length,
      completed: bookings.filter((booking) => isBookingCompleted(booking)).length,
      cancelled: bookings.filter((booking) => bookingStatus(booking) === "cancelled").length,
      internal: typeCount("Internal"),
      external: typeCount("External"),
      tenant: typeCount("Tenant"),
    };
  }, [bookings, todayKey]);

  const monthSeries = useMemo(() => {
    const anchorDate = new Date(`${todayKey}T00:00:00`);
    const months = Array.from({ length: 12 }, (_, offset) => {
      const date = new Date(anchorDate.getFullYear(), anchorDate.getMonth() - 11 + offset, 1);
      return {
        key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
        label: date.toLocaleDateString("en-IN", { month: "short" }),
      };
    });
    return {
      labels: months.map((month) => month.label),
      total: months.map((month) => bookings.filter((booking) => bookingDate(booking).startsWith(month.key)).length),
      completed: months.map((month) => bookings.filter((booking) => bookingDate(booking).startsWith(month.key) && isBookingCompleted(booking)).length),
    };
  }, [bookings, todayKey]);

  const typeMix = [
    { label: "Internal", value: stats.internal, color: "#2563EB" },
    { label: "External", value: stats.external, color: "#7C3AED" },
    { label: "Tenant", value: stats.tenant, color: "#0F766E" },
  ].filter((item) => item.value > 0);

  const bookingAnalytics = useMemo(() => {
    const roomMinutes = new Map<string, number>();
    const durationBuckets = [
      { label: "Up to 30 min", value: 0 },
      { label: "31-60 min", value: 0 },
      { label: "1-2 hours", value: 0 },
      { label: "Over 2 hours", value: 0 },
    ];
    const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const timeBands = ["Morning", "Midday", "Afternoon", "Evening"];
    const busyMap = new Map(dayNames.map((day) => [day, new Map(timeBands.map((band) => [band, 0]))]));

    bookings.forEach((booking) => {
      if (bookingStatus(booking) === "cancelled") return;
      const minutes = bookingDurationMinutes(booking);
      const roomName = String(booking.roomName || booking.resourceName || "Unspecified room").trim();
      if (minutes > 0) {
        roomMinutes.set(roomName, (roomMinutes.get(roomName) || 0) + minutes);

        if (minutes <= 30) durationBuckets[0].value += 1;
        else if (minutes <= 60) durationBuckets[1].value += 1;
        else if (minutes <= 120) durationBuckets[2].value += 1;
        else durationBuckets[3].value += 1;
      }

      const date = new Date(`${bookingDate(booking)}T00:00:00`);
      if (Number.isNaN(date.getTime())) return;
      const dayIndex = date.getDay() === 0 ? 6 : date.getDay() - 1;
      const startMinutes = timeToMinutes(booking.startTime || booking.checkIn) || 0;
      const band = startMinutes < 11 * 60
        ? "Morning"
        : startMinutes < 14 * 60
          ? "Midday"
          : startMinutes < 18 * 60
            ? "Afternoon"
            : "Evening";
      const dayMap = busyMap.get(dayNames[dayIndex]);
      if (dayMap) dayMap.set(band, (dayMap.get(band) || 0) + 1);
    });

    const topRooms = [...roomMinutes.entries()]
      .sort((left, right) => right[1] - left[1])
      .slice(0, 8);
    return {
      roomLabels: topRooms.map(([room]) => room),
      roomHours: topRooms.map(([, minutes]) => Number((minutes / 60).toFixed(1))),
      durationBuckets: durationBuckets.filter((bucket) => bucket.value > 0),
      busySeries: dayNames.map((day) => ({
        name: day,
        data: timeBands.map((band) => ({ x: band, y: busyMap.get(day)?.get(band) || 0 })),
      })),
      totalBookedHours: Number(
        ([...roomMinutes.values()].reduce((sum, minutes) => sum + minutes, 0) / 60).toFixed(1),
      ),
    };
  }, [bookings]);

  const recentBookings = useMemo(
    () => [...bookings]
      .sort((left, right) => `${bookingDate(right)} ${right.startTime || ""}`.localeCompare(`${bookingDate(left)} ${left.startTime || ""}`))
      .slice(0, 8),
    [bookings],
  );

  const modules = [
    {
      id: "my_bookings",
      label: "My Bookings",
      description: "Reserve rooms and manage your meetings",
      icon: CalendarCheck,
      color: "#2563EB",
      meta: `${stats.total} visible`,
      enabled: true,
    },
    {
      id: "internal_booking",
      label: "Internal Booking",
      description: "Book meeting rooms for workspace members",
      icon: UserPlus,
      color: "#4F46E5",
      meta: `${stats.internal} member bookings`,
      enabled: true,
    },
    {
      id: "external_booking",
      label: "External Booking",
      description: "Handle client and walk-in room bookings",
      icon: Globe,
      color: "#7C3AED",
      meta: `${stats.external} client bookings`,
      enabled: hasExternalAndTenantAccess,
    },
    {
      id: "tenant_bookings",
      label: "Tenant Bookings",
      description: "Manage room bookings for tenant companies",
      icon: Building2,
      color: "#0F766E",
      meta: `${stats.tenant} tenant bookings`,
      enabled: hasExternalAndTenantAccess,
    },
  ];

  const share = (value: number) =>
    stats.total ? Math.round((value / stats.total) * 100) : 0;

  const metricCards: MetricCard[] = [
    {
      label: "Total bookings",
      value: stats.total,
      note: `${roomCount} active room${roomCount === 1 ? "" : "s"}`,
      badge: stats.upcoming ? `${stats.upcoming} upcoming` : "No upcoming",
      progress: stats.total ? 100 : 0,
      icon: CalendarCheck,
      tone: "blue",
    },
    {
      label: "Today",
      value: stats.today,
      note: "Bookings scheduled today",
      badge: stats.today ? "Today's schedule" : "Clear",
      progress: share(stats.today),
      icon: Clock3,
      tone: "amber",
    },
    {
      label: "Upcoming",
      value: stats.upcoming,
      note: "Current and future bookings",
      badge: stats.upcoming ? "Reserved" : "None",
      progress: share(stats.upcoming),
      icon: DoorOpen,
      tone: "violet",
    },
    {
      label: "Completed",
      value: stats.completed,
      note: "Bookings completed successfully",
      badge: `${share(stats.completed)}% done`,
      progress: share(stats.completed),
      icon: CheckCircle2,
      tone: "emerald",
    },
    {
      label: "Cancelled",
      value: stats.cancelled,
      note: "Cancelled room bookings",
      badge: stats.cancelled ? "Needs review" : "None",
      progress: share(stats.cancelled),
      icon: XCircle,
      tone: "rose",
    },
    {
      label: "Internal",
      value: stats.internal,
      note: "Workspace member bookings",
      badge: `${share(stats.internal)}% of total`,
      progress: share(stats.internal),
      icon: Users,
      tone: "blue",
    },
    {
      label: "External",
      value: stats.external,
      note: "Client and walk-in bookings",
      badge: `${share(stats.external)}% of total`,
      progress: share(stats.external),
      icon: Globe,
      tone: "violet",
    },
    {
      label: "Tenant",
      value: stats.tenant,
      note: "Tenant company bookings",
      badge: `${share(stats.tenant)}% of total`,
      progress: share(stats.tenant),
      icon: Building2,
      tone: "slate",
    },
  ];

  const chartOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    plotOptions: { bar: { borderRadius: 4, columnWidth: "52%" } },
    dataLabels: { enabled: false },
    grid: { borderColor: "#EEF2F7" },
    xaxis: { categories: monthSeries.labels },
    colors: ["#2563EB", "#10B981"],
    stroke: { show: true, width: 2, colors: ["transparent"] },
    tooltip: { theme: "light" },
  };

  const roomUtilizationOptions = {
    ...chartOptions,
    xaxis: { categories: bookingAnalytics.roomLabels },
    colors: ["#2563EB"],
    yaxis: { title: { text: "Booked hours" } },
  };

  const busyTimeOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    dataLabels: { enabled: false },
    stroke: { width: 2, colors: ["#FFFFFF"] },
    plotOptions: {
      heatmap: {
        radius: 4,
        colorScale: {
          ranges: [
            { from: 0, to: 0, color: "#F1F5F9", name: "No bookings" },
            { from: 1, to: 2, color: "#BFDBFE", name: "Low" },
            { from: 3, to: 5, color: "#60A5FA", name: "Moderate" },
            { from: 6, to: 999, color: "#2563EB", name: "Busy" },
          ],
        },
      },
    },
    legend: { position: "bottom" },
    tooltip: { theme: "light" },
  };

  return (
    <PageShell tourId="meetings-dashboard-page">
      <div className="relative">
        {isFounderScope ? (
          <div
            data-tour="meetings-dashboard-unit-scope"
            className="absolute right-6 top-5 z-10"
          >
            <UnitScopeSelector value={unitScope} onChange={setUnitScope} variant="banner" />
          </div>
        ) : null}
        <HeroBanner
          tourId="meetings-dashboard-banner"
          image={meetingRoomBanner}
          titlePrimary="Meeting Room Booking"
          titleAccent="Dashboard"
          description="Live room demand, booking activity, completion, and booking-source visibility."
          tags={["Rooms", "Bookings", "Clients", "Tenants"]}
        />
      </div>

      {loadError && !isLoading ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">
          <AlertTriangle size={16} /> {loadError}
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="h-[112px] animate-pulse rounded-2xl bg-slate-100" />
          ))}
        </div>
      ) : (
        <div className="mb-6">
          <MetricCardGrid
            tourId="meetings-dashboard-stats"
            columns={4}
            cards={metricCards}
          />
        </div>
      )}

      <ModuleGridSection
        tourId="meetings-dashboard-modules"
        title="Manage booking operations"
        description="Open a booking module to access its tabs, summary cards, filters, and records."
        items={modules.map((module) => {
          const Icon = module.icon;
          const locked = !module.enabled;
          return {
            icon: <Icon size={19} />,
            title: module.label,
            route: `/common-modules/meeting-room-booking/list?module=${module.id}`,
            description: module.description,
            color: module.color,
            meta: module.meta,
            state: { moduleTitle: module.label },
            locked,
            lockedReason: locked ? "This booking module is not enabled for your role or department." : undefined,
          };
        })}
      />

      {!isLoading ? (
        <>
          <div className="mb-4">
            <SectionCard tourId="meetings-dashboard-activity" title="Booking activity" subtitle="Bookings created versus completed across the last 12 calendar months.">
              {bookings.length ? (
                <GroupedBarGraph
                  options={chartOptions}
                  series={[
                    { name: "Bookings", data: monthSeries.total },
                    { name: "Completed", data: monthSeries.completed },
                  ]}
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No booking activity recorded yet.</div>
              )}
            </SectionCard>
          </div>

          <div className="mb-4">
            <SectionCard
              tourId="meetings-dashboard-utilization"
              title="Room utilization"
              subtitle={`Booked hours by meeting room from active and completed bookings. ${bookingAnalytics.totalBookedHours} hours recorded.`}
            >
              {bookingAnalytics.roomLabels.length ? (
                <GroupedBarGraph
                  options={roomUtilizationOptions}
                  series={[{ name: "Booked hours", data: bookingAnalytics.roomHours }]}
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                  No room-utilization data recorded yet.
                </div>
              )}
            </SectionCard>
          </div>

          <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SectionCard
              tourId="meetings-dashboard-busy-time"
              title="Busy time during the week"
              subtitle="Booking demand by weekday and time of day, helping teams identify peak room usage."
            >
              {bookings.length ? (
                <HeatMap
                  data={bookingAnalytics.busySeries}
                  options={busyTimeOptions}
                  height={320}
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                  No weekly booking demand recorded yet.
                </div>
              )}
            </SectionCard>

            <SectionCard
              tourId="meetings-dashboard-duration"
              title="Meeting duration breakdown"
              subtitle="Distribution of bookings by reserved meeting length."
            >
              {bookingAnalytics.durationBuckets.length ? (
                <DonutChart
                  centerLabel="Bookings"
                  labels={bookingAnalytics.durationBuckets.map((bucket) => bucket.label)}
                  series={bookingAnalytics.durationBuckets.map((bucket) => bucket.value)}
                  colors={["#2563EB", "#60A5FA", "#7C3AED", "#0F766E"]}
                  tooltipValue={bookingAnalytics.durationBuckets.map((bucket) => `${bucket.value} bookings`)}
                  wrapLabels
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                  No meeting-duration data recorded yet.
                </div>
              )}
            </SectionCard>
          </div>

          <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SectionCard tourId="meetings-dashboard-sources" title="Booking sources" subtitle="Current booking volume grouped by internal, external, and tenant activity.">
              {typeMix.length ? (
                <DonutChart
                  centerLabel="Bookings"
                  labels={typeMix.map((item) => item.label)}
                  series={typeMix.map((item) => item.value)}
                  colors={typeMix.map((item) => item.color)}
                  tooltipValue={typeMix.map((item) => `${item.value} bookings`)}
                  wrapLabels
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No booking-source data yet.</div>
              )}
            </SectionCard>
            <SectionCard tourId="meetings-dashboard-status" title="Operational status" subtitle="Bookings grouped by their latest recorded status.">
              {bookings.length ? (
                <DonutChart
                  centerLabel="Bookings"
                  labels={["Upcoming", "Completed", "Cancelled"]}
                  series={[stats.upcoming, stats.completed, stats.cancelled]}
                  colors={["#2563EB", "#10B981", "#EF4444"]}
                  tooltipValue={[`${stats.upcoming} upcoming`, `${stats.completed} completed`, `${stats.cancelled} cancelled`]}
                  wrapLabels
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No booking-status data yet.</div>
              )}
            </SectionCard>
          </div>

          <SectionCard
            tourId="meetings-dashboard-recent"
            title="Recent bookings"
            subtitle="Latest meeting-room bookings across the available booking modules."
            bodyClassName="max-h-[390px] overflow-y-auto p-0 max-lg:max-h-none"
          >
            <table className="phone-cards w-full table-fixed border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                <tr>
                  <th className="w-[24%] px-5 py-3">Room</th>
                  <th className="w-[20%] px-5 py-3">Booked for</th>
                  <th className="w-[17%] px-5 py-3">Type</th>
                  <th className="w-[21%] px-5 py-3">Schedule</th>
                  <th className="w-[18%] px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[11px]">
                {recentBookings.length ? recentBookings.map((booking, index) => {
                  const status = titleCase(bookingStatus(booking), "Booked");
                  return (
                    <tr key={booking._id || booking.id || booking.recordId || index} className="hover:bg-slate-50/70">
                      <td data-label="Room" className="truncate px-5 py-3 font-pmedium text-slate-900">{booking.roomName || booking.resourceName || "Meeting room"}</td>
                      <td data-label="Booked for" className="truncate px-5 py-3 text-slate-600">{booking.bookedForName || booking.bookedByName || booking.clientCompany || "Not recorded"}</td>
                      <td data-label="Type" className="truncate px-5 py-3 text-slate-600">{bookingType(booking)}</td>
                      <td data-label="Schedule" className="truncate px-5 py-3 text-slate-600">{formatDate(bookingDate(booking))}{booking.startTime ? `, ${booking.startTime}` : ""}</td>
                      <td data-label="Status" className="px-5 py-3"><span className={statusPillClass(status)}>{status}</span></td>
                    </tr>
                  );
                }) : (
                  <tr><td colSpan={5} className="px-5 py-12 text-center text-[11px] text-slate-500">No meeting-room bookings are recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </SectionCard>
        </>
      ) : null}
    </PageShell>
  );
}
