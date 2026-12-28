import { Link } from "react-router-dom";
import useCanOpenRoute from "../../hooks/useCanOpenRoute";

export type EmptyStateAction = { label: string; to: string };

/** Points an empty screen at the module that fills it. Hidden if the member can't open that module. */
export default function EmptyStateLink({ label, to }: EmptyStateAction) {
  const canOpenRoute = useCanOpenRoute();
  if (!canOpenRoute(to)) return null;

  return (
    <Link
      to={to}
      className="mt-3 inline-flex h-10 items-center rounded-xl bg-[#2563EB] px-4 text-[10px] font-pmedium uppercase tracking-widest text-white transition hover:bg-blue-700"
    >
      {label}
    </Link>
  );
}
