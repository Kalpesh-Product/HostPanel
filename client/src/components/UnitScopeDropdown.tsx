import { Building2 } from "lucide-react";
import { ALL_UNITS_VALUE } from "../hooks/useUnitScope";

interface UnitScopeDropdownProps {
  units: { id: string; name: string }[];
  ownWorkspaceId: string;
  selectedUnitId: string;
  onChange: (value: string) => void;
}

export default function UnitScopeDropdown({
  units,
  ownWorkspaceId,
  selectedUnitId,
  onChange,
}: UnitScopeDropdownProps) {
  return (
    <label
      data-tour="unit-scope-dropdown"
      className="flex items-center gap-2 rounded-xl border border-blue-100 bg-white px-3 py-2 text-[11px] font-pmedium text-slate-600 shadow-sm"
    >
      <Building2 className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
      <select
        value={selectedUnitId}
        onChange={(event) => onChange(event.target.value)}
        className="bg-transparent text-[12px] font-pmedium text-slate-700 outline-none"
      >
        <option value={ALL_UNITS_VALUE}>All units</option>
        {units.map((unit) => (
          <option key={unit.id} value={unit.id}>
            {unit.id === ownWorkspaceId ? `${unit.name} (Your unit)` : unit.name}
          </option>
        ))}
      </select>
    </label>
  );
}
