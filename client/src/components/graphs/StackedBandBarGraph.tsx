// @ts-nocheck
import ReactApexChart from "react-apexcharts";
import useResponsiveChart from "../../hooks/useResponsiveChart";

type Band = {
  name: string;
  data: number[];
  color: string;
};

type StackedBandBarGraphProps = {
  categories: string[];
  bands: Band[];
  valueSuffix?: string;
  height?: number;
};

// Generalizes MasterPanel's "Priority Mix By Continent" chart: a 100%-stacked
// horizontal bar showing how a set of categories splits across fixed bands
// (e.g. priority, status, severity), with the raw count centered in each
// segment and the category's own share of the total in its axis label.
const StackedBandBarGraph = ({ categories, bands, valueSuffix = "", height = 320 }: StackedBandBarGraphProps) => {
  const { chartKey, containerRef } = useResponsiveChart();

  const options = {
    chart: { fontFamily: "Poppins-SemiBold", type: "bar", stacked: true, stackType: "100%", toolbar: { show: false } },
    colors: bands.map((band) => band.color),
    plotOptions: {
      bar: { borderRadius: 4, horizontal: true, barHeight: "55%", dataLabels: { position: "center" } },
    },
    dataLabels: {
      enabled: true,
      style: { fontFamily: "Poppins-SemiBold", fontSize: "9px", colors: ["#fff"] },
      formatter: (_value, opts) => {
        const count = opts.w.config.series[opts.seriesIndex].data[opts.dataPointIndex];
        return count > 0 ? count : "";
      },
    },
    xaxis: {
      categories,
      max: 100,
      labels: { style: { fontFamily: "Poppins-SemiBold", fontSize: "9px" }, formatter: (value) => `${value}%` },
    },
    yaxis: { labels: { style: { fontFamily: "Poppins-SemiBold", fontSize: "9px" } } },
    grid: { borderColor: "#E2E8F0", strokeDashArray: 3 },
    legend: { position: "bottom", fontFamily: "Poppins-SemiBold", fontSize: "9px" },
    tooltip: { y: { formatter: (value) => `${value}${valueSuffix ? ` ${valueSuffix}` : ""}` } },
  };

  return (
    <div ref={containerRef}>
      <ReactApexChart
        key={chartKey}
        options={options}
        series={bands.map((band) => ({ name: band.name, data: band.data }))}
        type="bar"
        height={height}
      />
    </div>
  );
};

export default StackedBandBarGraph;
