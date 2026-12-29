import React, { useMemo, useState } from "react";
import { Cake, CalendarDays, Gift, Users, Sparkles, Clock, UserCheck } from "lucide-react";
import MetricCardGrid, { type MetricCard } from "@/components/page/MetricCardGrid";
import DataTable, { type DataColumn } from "@/components/page/DataTable";
import FilterSelect from "@/components/page/FilterSelect";

/* ───────────────────────────── Types ───────────────────────────── */

export interface BirthdayEmployee {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  department: string;
  role: string;
  dateOfBirth: string;
  statusKey: string;
}

interface MonthWiseBirthdaysTabProps {
  employees: BirthdayEmployee[];
}

/* ───────────────────────────── Constants ───────────────────────────── */

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const MONTH_TABS = [
  { key: "all", label: "All Months" },
  ...MONTH_NAMES.map((name, index) => ({ key: String(index + 1), label: name })),
];

/* ───────────────────────────── Helpers ───────────────────────────── */

interface ParsedBirthday {
  employee: BirthdayEmployee;
  month: number;
  day: number;
  year: number;
  age: number;
  status: "today" | "upcoming" | "completed";
}

function parseBirthday(employee: BirthdayEmployee, now: Date): ParsedBirthday | null {
  const dob = String(employee.dateOfBirth || "").trim();
  if (!dob) return null;
  const date = new Date(dob.length <= 10 ? `${dob}T00:00:00` : dob);
  if (Number.isNaN(date.getTime())) return null;

  const month = date.getMonth() + 1;
  const day = date.getDate();
  const year = date.getFullYear();

  const nowMonth = now.getMonth() + 1;
  const nowDay = now.getDate();
  const nowYear = now.getFullYear();

  let age = nowYear - year;
  if (nowMonth < month || (nowMonth === month && nowDay < day)) age -= 1;

  let status: ParsedBirthday["status"] = "completed";
  if (nowMonth === month && nowDay === day) status = "today";
  else if (month > nowMonth || (month === nowMonth && day > nowDay)) status = "upcoming";

  return { employee, month, day, year, age, status };
}

function formatDateLabel(month: number, day: number, year: number): string {
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatMonthLabel(month: number, day: number): string {
  return `${MONTH_NAMES[month - 1].slice(0, 3)} ${day}`;
}

function getRoleBadgeClass(role: string): string {
  if (role === "Founder" || role === "Super Admin" || role === "Admin") return "bg-purple-100 text-purple-700";
  if (role === "Manager") return "bg-blue-100 text-blue-600";
  return "bg-slate-100 text-slate-500";
}

function getStatusBadge(status: ParsedBirthday["status"]): React.ReactNode {
  switch (status) {
    case "today":
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-pmedium uppercase tracking-wider text-emerald-600 bg-emerald-50 border border-emerald-200">
          <Gift size={12} /> Today
        </span>
      );
    case "upcoming":
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-pmedium uppercase tracking-wider text-blue-600 bg-blue-50 border border-blue-200">
          <Sparkles size={12} /> Upcoming
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-pmedium uppercase tracking-wider text-slate-500 bg-slate-50 border border-slate-200">
          <Clock size={12} /> Completed
        </span>
      );
  }
}

/* ───────────────────────────── Component ───────────────────────────── */

export default function MonthWiseBirthdaysTab({ employees }: MonthWiseBirthdaysTabProps): React.ReactElement {
  const currentMonthKey = useMemo(() => String(new Date().getMonth() + 1), []);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);
  const [searchQuery, setSearchQuery] = useState("");

  const now = useMemo(() => new Date(), []);

  const parsed = useMemo(() => {
    return employees
      .map((employee) => parseBirthday(employee, now))
      .filter((item): item is ParsedBirthday => item !== null);
  }, [employees, now]);

  const stats = useMemo(() => {
    const todayMonth = now.getMonth() + 1;
    const total = parsed.length;
    const thisMonth = parsed.filter((item) => item.month === todayMonth).length;
    const today = parsed.filter((item) => item.status === "today").length;
    const upcoming = parsed.filter((item) => item.status === "upcoming").length;
    return { total, thisMonth, today, upcoming };
  }, [parsed, now]);

  const visible = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return parsed
      .filter((item) => selectedMonth === "all" || String(item.month) === selectedMonth)
      .filter((item) => {
        if (!query) return true;
        return (
          item.employee.name.toLowerCase().includes(query) ||
          item.employee.email.toLowerCase().includes(query) ||
          item.employee.employeeId.toLowerCase().includes(query) ||
          item.employee.department.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        const dateKey = (x: ParsedBirthday) => `${String(x.month).padStart(2, "0")}${String(x.day).padStart(2, "0")}`;
        return dateKey(a).localeCompare(dateKey(b));
      });
  }, [parsed, selectedMonth, searchQuery]);

  const share = (value: number) => (stats.total ? Math.round((value / stats.total) * 100) : 0);
  const statCards: MetricCard[] = [
    { label: "Total Birthdays", value: stats.total, note: "With a birth date on record", icon: Users, tone: "blue", progress: stats.total ? 100 : 0 },
    { label: "This Month", value: stats.thisMonth, note: MONTH_NAMES[now.getMonth()], icon: CalendarDays, tone: "violet", progress: share(stats.thisMonth) },
    { label: "Today", value: stats.today, note: "Celebrating today", icon: Cake, tone: "emerald", progress: share(stats.today) },
    { label: "Upcoming", value: stats.upcoming, note: "Still to come this year", icon: Gift, tone: "amber", progress: share(stats.upcoming) },
  ];

  const columns: DataColumn<ParsedBirthday>[] = [
    { key: "id", header: "Employee ID", render: ({ employee }) => <span className="text-slate-800">{employee.employeeId || employee.id}</span> },
    {
      key: "employee",
      header: "Employee",
      render: ({ employee }) => (
        <>
          <div className="flex items-center gap-2 text-slate-800">
            <UserCheck size={14} className="text-slate-400" />
            {employee.name}
          </div>
          {employee.email ? <p className="mt-0.5 text-[10px] text-slate-400">{employee.email}</p> : null}
        </>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: ({ employee }) => (
        <span className={`inline-flex w-fit rounded px-2 py-0.5 text-[9px] uppercase tracking-wider ${getRoleBadgeClass(employee.role)}`}>
          {employee.role || "-"}
        </span>
      ),
    },
    { key: "department", header: "Department", render: ({ employee }) => employee.department || "-" },
    { key: "dob", header: "Date of Birth", render: (item) => formatDateLabel(item.month, item.day, item.year) },
    { key: "age", header: "Age", className: "text-center", render: (item) => item.age },
    {
      key: "birthday",
      header: "Birthday",
      render: (item) => (
        <div className="flex items-center gap-2">
          <span className="w-[72px]">{formatMonthLabel(item.month, item.day)}</span>
          {getStatusBadge(item.status)}
        </div>
      ),
    },
  ];

  return (
    <>
      <MetricCardGrid tourId="hr-birthdays-summary" cards={statCards} />
      <DataTable
        tableTourId="hr-birthdays-table"
        searchTourId="hr-birthdays-search"
        columns={columns}
        rows={visible}
        rowKey={({ employee }) => employee.id}
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search by name, email or employee ID..."
        emptyText="No birthdays found for this selection."
        emptyIcon={Cake}
        filters={
          <FilterSelect
            data-tour="hr-birthdays-month-filter"
            aria-label="Filter by month"
            value={selectedMonth}
            onChange={(event) => setSelectedMonth(event.target.value)}
          >
            {MONTH_TABS.map((tab) => (
              <option key={tab.key} value={tab.key}>{tab.label}</option>
            ))}
          </FilterSelect>
        }
      />
    </>
  );
}
