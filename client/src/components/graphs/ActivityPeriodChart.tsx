// @ts-nocheck
import ReactApexChart from "react-apexcharts";
import { ChevronLeft, ChevronRight } from "lucide-react";
import useResponsiveChart from "../../hooks/useResponsiveChart";
import type { ActivityPeriod } from "../../hooks/useActivityPeriods";

const PERIODS: ActivityPeriod[] = ["Yearly", "Monthly", "Weekly"];
const DEFAULT_COLORS = ["#2563EB", "#10B981", "#EF4444", "#F59E0B", "#7C3AED", "#06B6D4"];

type ActivityPeriodChartProps = {
  period: ActivityPeriod;
  onPeriodChange: (period: ActivityPeriod) => void;
  onMove: (direction: -1 | 1) => void;
  canMovePrevious: boolean;
  canMoveNext: boolean;
  periodLabel: string;
  categories: string[];
  series: Array<{ name: string; data: number[]; color?: string }>;
  total: number;
  totalLabel?: string;
  height?: number;
};

// Generalizes the Tickets dashboard's Yearly/Monthly/Weekly "Ticket activity"
// chart (period pills + prev/next nav + area chart) so any module can reuse
// it with useActivityPeriods for the bucketing.
const ActivityPeriodChart = ({
  period,
  onPeriodChange,
  onMove,
  canMovePrevious,
  canMoveNext,
  periodLabel,
  categories,
  series,
  total,
  totalLabel = "records",
  height = 350,
}: ActivityPeriodChartProps) => {
  const { chartKey, containerRef } = useResponsiveChart();

  const options = {
    chart: { toolbar: { show: false }, zoom: { enabled: false }, fontFamily: "Poppins-SemiBold" },
    dataLabels: { enabled: false },
    stroke: { curve: "smooth", width: 3 },
    fill: { type: "gradient", gradient: { opacityFrom: 0.26, opacityTo: 0.04, stops: [0, 95, 100] } },
    grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
    legend: { position: "top", horizontalAlign: "right" },
    xaxis: {
      categories,
      labels: { style: { colors: "#64748B", fontSize: "10px" } },
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    yaxis: {
      min: 0,
      forceNiceScale: true,
      labels: { style: { colors: "#64748B", fontSize: "10px" }, formatter: (value) => String(Math.round(value)) },
    },
    colors: series.map((item, index) => item.color || DEFAULT_COLORS[index % DEFAULT_COLORS.length]),
    tooltip: { shared: true, intersect: false },
  };

  return (
    <div>
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit rounded-lg border border-slate-200 bg-slate-50 p-1">
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onPeriodChange(p)}
              className={`rounded-md px-3.5 py-2 text-[10px] font-pmedium transition ${
                period === p ? "bg-[#2563EB] text-white shadow-sm" : "text-slate-600 hover:bg-white hover:text-slate-900"
              }`}
            >
              {p}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-[10px] text-slate-500">
          <span className="rounded-full bg-blue-50 px-2.5 py-1 font-pmedium text-blue-700">
            {total} {totalLabel}
          </span>
          <span>in selected period</span>
        </div>
      </div>

      <div ref={containerRef}>
        <ReactApexChart
          key={chartKey}
          type="area"
          height={height}
          options={options}
          series={series.map(({ name, data }) => ({ name, data }))}
        />
      </div>

      <div className="mt-2 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => onMove(-1)}
          disabled={!canMovePrevious}
          aria-label="Previous period"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:pointer-events-none disabled:opacity-40"
        >
          <ChevronLeft size={16} />
        </button>
        <span className="min-w-[160px] text-center text-[10px] font-pmedium text-[#1E3D73]">{periodLabel}</span>
        <button
          type="button"
          onClick={() => onMove(1)}
          disabled={!canMoveNext}
          aria-label="Next period"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:pointer-events-none disabled:opacity-40"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};

export default ActivityPeriodChart;
