import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getAnalyticsUnits } from "../services/analytics";

export const ALL_UNITS_VALUE = "all";

/**
 * Drives the "All units" dashboard filter: lets an owner/super_admin compare
 * data across every unit they own instead of just the active one. Hidden
 * entirely (canSwitchUnits=false) for everyone else and for single-unit
 * accounts, same gate the Analytics page's unit switcher already uses.
 */
export default function useUnitScope(fallbackWorkspaceId?: string) {
  const { data } = useQuery({
    queryKey: ["analytics-units"],
    queryFn: getAnalyticsUnits,
    staleTime: 5 * 60 * 1000,
  });

  const [rawSelection, setSelectedUnitId] = useState("");

  const units = data?.units ?? [];
  const canSwitchUnits = Boolean(data?.canSwitchUnits);
  const ownWorkspaceId = data?.workspaceId || fallbackWorkspaceId || "";
  const isAllUnits = canSwitchUnits && rawSelection === ALL_UNITS_VALUE;
  const selectedUnitId = isAllUnits ? ALL_UNITS_VALUE : rawSelection || ownWorkspaceId;

  return { canSwitchUnits, units, ownWorkspaceId, selectedUnitId, setSelectedUnitId, isAllUnits };
}
