import { useNavigate } from "react-router-dom";
import useCanOpenRoute from "./useCanOpenRoute";

const REPORTS_ROUTE = "/extra-common-modules/reports/manage";

/** Opens a freshly saved report. Members without the Reports module stay where they are. */
export default function useOpenReport() {
  const navigate = useNavigate();
  const canOpenRoute = useCanOpenRoute();

  return (reportId?: string) => {
    if (!canOpenRoute(REPORTS_ROUTE)) return;
    navigate(reportId ? `${REPORTS_ROUTE}?reportId=${reportId}` : REPORTS_ROUTE);
  };
}
