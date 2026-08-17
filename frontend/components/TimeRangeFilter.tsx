"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";

const MONTHS = [
  { label: "All Operating Months (Jun-Dec 2025)", val: "" },
  { label: "June 2025", val: "2025-06" },
  { label: "July 2025", val: "2025-07" },
  { label: "August 2025", val: "2025-08" },
  { label: "September 2025", val: "2025-09" },
  { label: "October 2025", val: "2025-10" },
  { label: "November 2025", val: "2025-11" },
  { label: "December 2025", val: "2025-12" },
];

export default function TimeRangeFilter() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeMonth = searchParams.get("month") || "";

  function handleMonthChange(monthVal: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (monthVal) {
      params.set("month", monthVal);
      params.delete("start");
      params.delete("end");
    } else {
      params.delete("month");
      params.delete("start");
      params.delete("end");
    }
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[11px] font-bold uppercase tracking-wider text-[#78716C]">
        Period:
      </span>
      <select
        value={activeMonth}
        onChange={(e) => handleMonthChange(e.target.value)}
        className="rounded-xl border border-[#DCD4C7] bg-white px-3 py-2 text-xs font-medium text-[#1C1917] shadow-sm hover:border-[#8C7355] focus:border-[#8C7355] focus:outline-none focus:ring-1 focus:ring-[#8C7355] transition-all cursor-pointer"
      >
        {MONTHS.map((m) => (
          <option key={m.val} value={m.val}>
            {m.label}
          </option>
        ))}
      </select>
    </div>
  );
}
