import { useEffect, useMemo, useState } from "react";
import { BriefcaseBusiness, CheckCircle2, CircleDashed, Globe2, LayoutList, UserCheck, UserPlus, Users } from "lucide-react";
import ReactApexChart from "react-apexcharts";
import MetricCardGrid from "@/components/page/MetricCardGrid";
import ModuleGridSection from "@/components/page/ModuleGridSection";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import ActivityPeriodChart from "@/components/graphs/ActivityPeriodChart";
import PageFrame from "@/components/Pages/PageFrame";
import recruitmentBannerImage from "@/assets/recruitment-dashboard-banner.png";
import { getRecruitmentOverview } from "@/services/recruitment";
import UnitScopeSelector from "@/components/UnitScopeSelector";
import useHrUnitScope from "@/hooks/useHrUnitScope";
import { tagUnitRows } from "@/utils/unitScopeReads";
import { DashboardBanner, DashboardSection } from "../Administration/AdministrationModuleDashboardShared";
import { useActivityPeriods, type ActivityBand } from "@/hooks/useActivityPeriods";

type RecruitmentRecord = Record<string, any>;
type RecruitmentActivityEvent = { kind: "applied" | "progressed"; date: string };
const pretty = (value: unknown, fallback = "Pending") => String(value || fallback).replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const getRecruitmentActivityDate = (event: RecruitmentActivityEvent) => event.date;
const RECRUITMENT_ACTIVITY_BANDS: ActivityBand<RecruitmentActivityEvent>[] = [
  { key: "applied", label: "Applications", predicate: (event) => event.kind === "applied" },
  { key: "progressed", label: "Selected / converted", predicate: (event) => event.kind === "progressed" },
];

export default function HRRecruitmentWorkspaceDashboard() {
  const [candidates, setCandidates] = useState<RecruitmentRecord[]>([]);
  const [jobOpenings, setJobOpenings] = useState<RecruitmentRecord[]>([]);
  const [summary, setSummary] = useState<RecruitmentRecord>({});
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const { unitScope, setUnitScope, isFounder, reads } = useHrUnitScope();

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    Promise.allSettled(
      reads.map((read) =>
        getRecruitmentOverview(
          read.workspaceId ? { workspaceId: read.workspaceId } : undefined,
        ),
      ),
    )
      .then((results) => {
        if (cancelled) return;
        const payloads = results.map((result) =>
          result.status === "fulfilled" ? (result.value as RecruitmentRecord) || {} : {},
        );
        setCandidates(
          results.flatMap((result, index) => {
            if (result.status !== "fulfilled") return [];
            const list = Array.isArray(payloads[index]?.candidates)
              ? payloads[index].candidates
              : [];
            return tagUnitRows(list, reads[index]?.unitName);
          }),
        );
        setJobOpenings(
          results.flatMap((result, index) => {
            if (result.status !== "fulfilled") return [];
            const list = Array.isArray(payloads[index]?.jobOpenings)
              ? payloads[index].jobOpenings
              : [];
            return tagUnitRows(list, reads[index]?.unitName);
          }),
        );
        setSummary(reads.length === 1 ? payloads[0]?.summary || {} : {});
        setLoadError(
          results.some((result) => result.status === "rejected")
            ? "Recruitment data could not be refreshed just now."
            : "",
        );
      })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [unitScope, isFounder, reads.length]);

  const stats = useMemo(() => {
    const activeJobs = jobOpenings.filter((job) => job.isActive !== false && Number(job.remainingVacancies ?? job.vacancyTotal ?? 0) > 0).length;
    const totalVacancies = jobOpenings.reduce((total, job) => total + Number(job.vacancyTotal || 0), 0);
    const remainingVacancies = jobOpenings.reduce((total, job) => total + Math.max(0, Number(job.remainingVacancies ?? Number(job.vacancyTotal || 0) - Number(job.vacancyFilled || 0))), 0);
    const websiteJobs = jobOpenings.filter((job) => job.isPostedOnWebsite === true).length;
    const screening = candidates.filter((candidate) => ["Applied", "Screening"].includes(candidate.status)).length;
    return { candidates: Number(summary.totalCandidates ?? candidates.length), activeJobs: Number(summary.activeJobs ?? activeJobs), selected: Number(summary.selectedCount ?? candidates.filter((candidate) => candidate.status === "Selected").length), onboarded: Number(summary.onboardedCount ?? candidates.filter((candidate) => candidate.status === "Converted to Employee").length), totalVacancies, remainingVacancies, websiteJobs, screening };
  }, [candidates, jobOpenings, summary]);

  const statusRows = useMemo(() => { const groups = new Map<string, number>(); candidates.forEach((candidate) => { const key = pretty(candidate.status); groups.set(key, (groups.get(key) || 0) + 1); }); return [...groups.entries()].sort((left, right) => right[1] - left[1]); }, [candidates]);
  const sourceRows = useMemo(() => { const groups = new Map<string, number>(); candidates.forEach((candidate) => { const key = pretty(candidate.source || candidate.sourceType, "Direct"); groups.set(key, (groups.get(key) || 0) + 1); }); return [...groups.entries()].sort((left, right) => right[1] - left[1]); }, [candidates]);
  const candidateDepartmentRows = useMemo(() => { const groups = new Map<string, number>(); candidates.forEach((candidate) => { const key = String(candidate.department || "Not assigned"); groups.set(key, (groups.get(key) || 0) + 1); }); return [...groups.entries()].sort((left, right) => right[1] - left[1]).slice(0, 6); }, [candidates]);
  const recruitmentActivityEvents = useMemo(() => {
    const events: RecruitmentActivityEvent[] = [];
    candidates.forEach((candidate) => {
      events.push({ kind: "applied", date: candidate.createdAt || "" });
      const timeline = Array.isArray(candidate.timeline) ? candidate.timeline : [];
      timeline.forEach((entry: RecruitmentRecord) => {
        if (["Selected", "Converted to Employee"].includes(String(entry.status || ""))) {
          events.push({ kind: "progressed", date: entry.createdAt || "" });
        }
      });
    });
    return events;
  }, [candidates]);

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
  } = useActivityPeriods<RecruitmentActivityEvent>({
    records: recruitmentActivityEvents,
    getDate: getRecruitmentActivityDate,
    bands: RECRUITMENT_ACTIVITY_BANDS,
  });
  const vacancyProgress = useMemo(() => jobOpenings.map((job) => { const total = Math.max(0, Number(job.vacancyTotal || 0)); const filled = Math.max(0, Number(job.vacancyFilled || 0)); return { title: String(job.title || job.designation || job.jobCode || "Job opening"), progress: total ? Math.min(100, Math.round((filled / total) * 100)) : 0 }; }).sort((left, right) => right.progress - left.progress).slice(0, 8), [jobOpenings]);
  const hiringPriorities = useMemo(() => jobOpenings.filter((job) => job.isActive !== false && Number(job.remainingVacancies ?? Math.max(0, Number(job.vacancyTotal || 0) - Number(job.vacancyFilled || 0))) > 0).sort((left, right) => Number(right.remainingVacancies ?? 0) - Number(left.remainingVacancies ?? 0)).slice(0, 6), [jobOpenings]);
  const vacancyChartOptions = useMemo(() => ({ chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold, sans-serif" }, colors: ["#0D9488"], plotOptions: { bar: { horizontal: true, borderRadius: 5, barHeight: "48%" } }, dataLabels: { enabled: true, formatter: (value: number) => `${Math.round(value)}%`, style: { colors: ["#FFFFFF"], fontSize: "10px" } }, grid: { borderColor: "#E2E8F0", strokeDashArray: 4 }, xaxis: { categories: vacancyProgress.map((row) => row.title), min: 0, max: 100, tickAmount: 4, labels: { style: { colors: "#64748B", fontSize: "10px" }, formatter: (value: string) => `${Math.round(Number(value))}%` } }, yaxis: { labels: { maxWidth: 145, style: { colors: "#475569", fontSize: "10px" } } }, tooltip: { y: { formatter: (value: number) => `${Math.round(value)}% vacancies filled` } } }), [vacancyProgress]);
  const recentCandidates = useMemo(() => [...candidates].sort((left, right) => new Date(right.updatedAt || right.createdAt || 0).getTime() - new Date(left.updatedAt || left.createdAt || 0).getTime()).slice(0, 10), [candidates]);

  return (
    <div className="min-h-full font-pmedium text-[12px] text-slate-900">
      <PageFrame>
        <DashboardBanner dataTour="hr-recruitment-banner" title="Recruitment" description="A live hiring view across job openings, vacancies, candidate stages, sourcing, public careers listings, and onboarding progress." tags={["Openings", "Candidates", "Pipeline", "Careers"]}           image={recruitmentBannerImage}
          rightSlot={
            isFounder ? (
              <div data-tour="hr-recruitment-unit-scope">
                <UnitScopeSelector
                  value={unitScope}
                  onChange={setUnitScope}
                  variant="banner"
                />
              </div>
            ) : undefined
          } moduleCount={2} />
        {loadError && !isLoading ? <div data-tour="hr-recruitment-load-error" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">{loadError}</div> : null}
        {isLoading ? <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }, (_, index) => <div key={index} className="h-[112px] animate-pulse rounded-xl bg-slate-100" />)}</div> : (
          <div className="mb-6">
            <MetricCardGrid
              tourId="hr-recruitment-stats"
              columns={4}
              cards={[
                { label: "Candidates", value: stats.candidates, note: "Applicants in the hiring pipeline", badge: "Pipeline", progress: stats.candidates ? 100 : 0, icon: Users, tone: "blue" },
                { label: "Active Jobs", value: stats.activeJobs, note: "Open roles accepting candidates", badge: "Open", progress: stats.activeJobs ? 100 : 0, icon: BriefcaseBusiness, tone: "violet" },
                { label: "Selected", value: stats.selected, note: "Candidates selected for hiring", badge: "Selected", progress: stats.candidates ? Math.round((stats.selected / stats.candidates) * 100) : 0, icon: UserCheck, tone: "emerald" },
                { label: "Onboarded", value: stats.onboarded, note: "Candidates converted to employees", badge: "Joined", progress: stats.candidates ? Math.round((stats.onboarded / stats.candidates) * 100) : 0, icon: CheckCircle2, tone: "cyan" },
                { label: "In Screening", value: stats.screening, note: "Applied or screening candidates", badge: "Screening", progress: stats.candidates ? Math.round((stats.screening / stats.candidates) * 100) : 0, icon: CircleDashed, tone: "amber" },
                { label: "Total Vacancies", value: stats.totalVacancies, note: "Positions across all job openings", badge: "Total", progress: 100, icon: LayoutList, tone: "slate" },
                { label: "Open Vacancies", value: stats.remainingVacancies, note: "Roles still available to fill", badge: "To fill", progress: stats.totalVacancies ? Math.round((stats.remainingVacancies / stats.totalVacancies) * 100) : 0, icon: UserPlus, tone: "rose" },
                { label: "On Website", value: stats.websiteJobs, note: "Jobs visible on the careers page", badge: "Careers", progress: stats.activeJobs ? Math.round((stats.websiteJobs / stats.activeJobs) * 100) : 0, icon: Globe2, tone: "blue" },
              ]}
            />
          </div>
        )}

        <div className="mb-6">
          <ModuleGridSection
            tourId="hr-recruitment-modules"
            title="Recruitment modules"
            description="Open job publishing or candidate tracking directly from the dashboard."
            columns={2}
            items={[
              { icon: <BriefcaseBusiness size={19} />, title: "Job Openings", route: "/department-accesses/hr-department/recruitment/job-openings", description: "Create roles, manage vacancies, and control careers-page visibility", color: "#0D9488", meta: `${stats.activeJobs} open jobs` },
              { icon: <UserPlus size={19} />, title: "Candidates Tracking", route: "/department-accesses/hr-department/recruitment/candidates", description: "Review applicants, update hiring stages, and convert selected candidates", color: "#2563EB", meta: `${stats.candidates} candidates` },
            ]}
          />
        </div>

        {!isLoading ? <>
          <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <DashboardSection dataTour="hr-recruitment-pipeline" title="Candidate pipeline" subtitle="Applicants grouped by their current recruitment stage.">{statusRows.length ? <DonutChart centerLabel="Candidates" labels={statusRows.map(([name]) => name)} series={statusRows.map(([, value]) => value)} colors={["#2563EB", "#F59E0B", "#7C3AED", "#0D9488", "#10B981", "#EF4444", "#94A3B8"]} tooltipValue={statusRows.map(([, value]) => `${value} candidates`)} wrapLabels /> : <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No candidates recorded yet.</div>}</DashboardSection>
            <DashboardSection dataTour="hr-recruitment-sources" title="Candidate sources" subtitle="Where current recruitment applications originated.">{sourceRows.length ? <DonutChart centerLabel="Candidates" labels={sourceRows.map(([name]) => name)} series={sourceRows.map(([, value]) => value)} colors={["#0D9488", "#2563EB", "#7C3AED", "#F59E0B", "#06B6D4", "#94A3B8"]} tooltipValue={sourceRows.map(([, value]) => `${value} candidates`)} wrapLabels /> : <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No candidate source data recorded yet.</div>}</DashboardSection>
          </div>
          <div className="mb-4">
            <DashboardSection dataTour="hr-recruitment-movement" title="Applicant movement" subtitle="Switch between fiscal-year, month, and week views to see applications versus candidates selected or converted.">
              <ActivityPeriodChart
                period={activityPeriod}
                onPeriodChange={setActivityPeriod}
                onMove={moveActivityPeriod}
                canMovePrevious={canMovePrevious}
                canMoveNext={canMoveNext}
                periodLabel={activityPeriodLabel}
                categories={activityCategories}
                total={activityTotal}
                totalLabel="applications"
                height={310}
                series={[
                  { name: "Applications", data: activitySeriesMap.applied, color: "#2563EB" },
                  { name: "Selected / converted", data: activitySeriesMap.progressed, color: "#10B981" },
                ]}
              />
            </DashboardSection>
          </div>
          <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <DashboardSection dataTour="hr-recruitment-vacancies" title="Vacancy fill progress" subtitle="Filled share of each current job opening.">
              {vacancyProgress.length ? <ReactApexChart type="bar" height={310} options={vacancyChartOptions} series={[{ name: "Vacancies filled", data: vacancyProgress.map((row) => row.progress) }]} /> : <div className="flex h-[310px] items-center justify-center text-[11px] text-slate-500">No job-opening vacancy data is available yet.</div>}
            </DashboardSection>
            <DashboardSection dataTour="hr-recruitment-departments" title="Candidates by department" subtitle="Applicants grouped by the department they're applying to.">
              {candidateDepartmentRows.length ? <DonutChart centerLabel="Candidates" labels={candidateDepartmentRows.map(([name]) => name)} series={candidateDepartmentRows.map(([, value]) => value)} colors={["#2563EB", "#0D9488", "#7C3AED", "#F59E0B", "#06B6D4", "#94A3B8"]} tooltipValue={candidateDepartmentRows.map(([, value]) => `${value} candidates`)} wrapLabels /> : <div className="flex h-[310px] items-center justify-center text-[11px] text-slate-500">No department candidate data recorded yet.</div>}
            </DashboardSection>
          </div>
          <DashboardSection dataTour="hr-recruitment-priorities" title="Hiring priorities" subtitle="Active job openings with vacancies still available to fill." bodyClassName="p-0">
            {hiringPriorities.length ? <div className="divide-y divide-slate-100">{hiringPriorities.map((job, index) => { const total = Math.max(0, Number(job.vacancyTotal || 0)); const filled = Math.max(0, Number(job.vacancyFilled || 0)); const remaining = Math.max(0, Number(job.remainingVacancies ?? total - filled)); const progress = total ? Math.min(100, Math.round((filled / total) * 100)) : 0; return <div key={job.id || job.jobCode || index} className="grid gap-4 px-5 py-4 transition-colors hover:bg-slate-50/70 md:grid-cols-[minmax(0,1fr)_minmax(220px,1fr)_150px] md:items-center"><div className="min-w-0"><p className="truncate text-[11px] font-pmedium text-slate-900">{job.title || job.designation || "Job opening"}</p><p className="mt-1 truncate text-[9px] text-slate-500">{job.department || "Not assigned"} · {job.jobCode || "Opening"}</p></div><div><div className="mb-1.5 flex items-center justify-between text-[9px] text-slate-500"><span>Vacancy progress</span><span className="font-pmedium text-slate-700">{filled}/{total || remaining}</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#0D9488] transition-all duration-500" style={{ width: `${progress}%` }} /></div></div><div className="md:text-right"><span className="inline-flex rounded-full bg-rose-50 px-2.5 py-1 text-[9px] font-pmedium uppercase text-rose-700">{remaining} open</span></div></div>; })}</div> : <div className="flex min-h-[145px] items-center justify-center px-5 py-10 text-[11px] text-slate-500">No active hiring priorities are currently open.</div>}
          </DashboardSection>
          <div className="mt-4">
          <DashboardSection dataTour="hr-recruitment-recent" title="Recent candidates" subtitle="Latest applicants and their current recruitment stage." bodyClassName="max-h-[420px] overflow-auto p-0 max-lg:max-h-none">
            <table className="phone-cards w-full lg:min-w-[760px] table-fixed border-collapse text-left"><thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500"><tr><th className="w-[28%] px-5 py-3 font-pmedium">Candidate</th><th className="w-[26%] px-3 py-3 font-pmedium">Position</th><th className="w-[18%] px-3 py-3 font-pmedium">Department</th><th className="w-[13%] px-3 py-3 font-pmedium">Source</th><th className="w-[15%] px-3 py-3 text-center font-pmedium">Stage</th></tr></thead><tbody className="divide-y divide-slate-100">
              {recentCandidates.length ? recentCandidates.map((candidate, index) => <tr key={candidate.id || candidate.code || index} className="bg-white text-[11px] text-slate-600"><td data-label="Candidate" className="px-5 py-3"><p className="truncate font-pmedium text-slate-900">{candidate.fullName || candidate.name || "Candidate"}</p><p className="mt-0.5 truncate text-[9px] text-slate-400">{candidate.email || candidate.code || "Applicant record"}</p></td><td data-label="Position" className="truncate px-3 py-3">{candidate.position || candidate.designation || "Not assigned"}</td><td data-label="Department" className="truncate px-3 py-3">{candidate.department || "Not assigned"}</td><td data-label="Source" className="px-3 py-3">{candidate.source || candidate.sourceType || "Direct"}</td><td data-label="Stage" className="px-3 py-3 text-center"><span className="rounded-full bg-slate-100 px-2 py-1 text-[9px] font-pmedium uppercase text-slate-600">{candidate.status || "Applied"}</span></td></tr>) : <tr><td colSpan={5} className="px-5 py-12 text-center text-[11px] text-slate-500">No candidates recorded yet.</td></tr>}
            </tbody></table>
          </DashboardSection>
          </div>
        </> : null}
      </PageFrame>
    </div>
  );
}
