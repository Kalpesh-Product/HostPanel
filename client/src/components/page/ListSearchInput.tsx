import { Search } from "lucide-react";

export default function ListSearchInput({
  value,
  onChange,
  placeholder,
  tourId,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  tourId?: string;
}) {
  return (
    <div className="relative min-w-0 flex-1 max-lg:min-w-56">
      <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        data-tour={tourId}
        aria-label={placeholder}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-200/60 bg-white py-2.5 pl-9 pr-4 text-[12px] font-pmedium text-[#0F172A] outline-none placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
      />
    </div>
  );
}
