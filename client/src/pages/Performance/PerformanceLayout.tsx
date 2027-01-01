import { Outlet } from "react-router-dom";

const PerformanceLayout = () => {
  return (
    <div className="lg:p-4">
      <Outlet />
    </div>
  );
};

export default PerformanceLayout;