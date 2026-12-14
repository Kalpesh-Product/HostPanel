import type { UnitOption, UnitScope } from "@/components/UnitScopeSelector";
import { getStoredUser } from "@/lib/auth-session";

/** One workspace read a dashboard should run for the unit scope the viewer
 * picked, plus the unit's display name so merged rows can be labelled. */
export type UnitRead = { workspaceId?: string; unitName?: string };

export function getStoredScopeRole(): string {
  const user = getStoredUser() as any;
  return String(
    user?.workspaceMembership?.role || user?.role || user?.designation || "",
  );
}

/** Same founder split the department dashboards use: only an owner, founder,
 * or super admin may read another unit (the server enforces the same rule). */
export function isFounderScopeRole(rawRole?: string): boolean {
  const role = String(rawRole || getStoredScopeRole() || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return (
    role === "owner" ||
    role === "founder" ||
    role === "super_admin" ||
    role === "superadmin"
  );
}

/**
 * Resolves the unit scope a dashboard should read.
 *
 * "current" reads the viewer's own unit, any other value reads that one unit,
 * and "all" reads every unit the founder belongs to (one request per unit,
 * merged by the caller). Everyone below founder always reads their own unit.
 */
export function unitScopeReads(
  scope: UnitScope,
  isFounder: boolean,
  units: UnitOption[],
  activeUnitId: string,
): UnitRead[] {
  const active = units.find((unit) => unit.id === activeUnitId);
  if (!isFounder || units.length <= 1) return [{ unitName: active?.workspaceName }];
  if (scope === "all") {
    return units.map((unit) => ({
      workspaceId: unit.id,
      unitName: unit.workspaceName,
    }));
  }
  const selected =
    scope === "current"
      ? active || units[0]
      : units.find((unit) => unit.id === scope) || active;
  return [{ workspaceId: selected?.id, unitName: selected?.workspaceName }];
}

/** Tags merged rows with the unit they came from, so an "All Units" view can
 * still tell two units' records apart. */
export function tagUnitRows<T extends Record<string, any>>(
  rows: T[],
  unitName?: string,
): T[] {
  if (!unitName) return rows;
  return rows.map((row) => ({ ...row, unitName }));
}
