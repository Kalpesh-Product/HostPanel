import { Fragment, useState, type ReactNode } from "react";
import UnitScopeSelector, { useUnitScopeOptions } from "@/components/UnitScopeSelector";
import { getStoredUser } from "@/lib/auth-session";
import { isFounderFinanceRole } from "./FinanceManagementWorkspaceDashboard";

export type FinanceWorkingPageProps = {
  workspaceId?: string;
  unitSelector: ReactNode;
};

export default function FinanceWorkingPageScope({
  children,
}: {
  children: (props: FinanceWorkingPageProps) => ReactNode;
}) {
  const [scope, setScope] = useState("current");
  const { activeUnitId, units } = useUnitScopeOptions();
  const user = getStoredUser();
  const isFounder = isFounderFinanceRole(user?.workspaceMembership?.role || user?.role);
  const selected = isFounder ? units.find((unit) => unit.id === scope) : undefined;
  const workspaceId = selected?.id;
  const unitSelector = isFounder ? (
    <UnitScopeSelector
      tourId="finance-unit-scope"
      value={workspaceId ?? "current"}
      onChange={setScope}
      allowAllUnits={false}
    />
  ) : null;

  // Remount the register when its scope changes so open dialogs, exports and
  // in-flight responses cannot act on rows carried over from another unit.
  return (
    <Fragment key={workspaceId ?? activeUnitId}>
      {children({ workspaceId, unitSelector })}
    </Fragment>
  );
}
