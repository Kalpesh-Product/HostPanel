import React from "react";
import Chart from "react-apexcharts";
import useIsMobile from "../../hooks/useIsMobile";

const GroupedBarGraph = ({ options, series }) => {
  // Horizontal bars need the height for their rows, whatever the screen width.
  const isShort = useIsMobile(768) && !options?.plotOptions?.bar?.horizontal;

  return (
    <div>
      <Chart options={options} series={series} type="bar" height={isShort ? 280 : 400} />
    </div>
  );
};

export default GroupedBarGraph;
