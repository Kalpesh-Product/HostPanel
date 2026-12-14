import { useState } from "react";
import {
  useUnitScopeOptions,
  type UnitScope,
} from "@/components/UnitScopeSelector";
import {
  isFounderScopeRole,
  unitScopeReads,
  type UnitRead,
} from "@/utils/unitScopeReads";

/**
 * Shared unit scope for department dashboards and list pages.
 *
 * Endpoints split into two read styles: some read one unit at a time by
 * passing `workspaceId`, others accept the shared `unitScope` parameter. Both
 * are returned ready to spread into the fetch params.
 */
export default function useUnitReadScope() {
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const { units, activeUnitId } = useUnitScopeOptions();
  const isFounder = isFounderScopeRole();
  const reads: UnitRead[] = unitScopeReads(
    unitScope,
    isFounder,
    units,
    activeUnitId,
  );
  // One unit at a time endpoints (?workspaceId).
  const unitParams: Record<string, string> = reads[0]?.workspaceId
    ? { workspaceId: String(reads[0].workspaceId) }
    : {};
  // Shared all-units read endpoints (?unitScope).
  const scopeParams: Record<string, string> =
    isFounder && unitScope !== "current" ? { unitScope } : {};

  return {
    unitScope,
    setUnitScope,
    isFounder,
    reads,
    unitParams,
    scopeParams,
  };
}
