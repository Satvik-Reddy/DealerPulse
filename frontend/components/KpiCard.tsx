type Props = {
  label: string;
  value: string;
  sublabel?: string;
  tone?: "neutral" | "good" | "warn" | "bad";
};

const toneClass: Record<NonNullable<Props["tone"]>, string> = {
  neutral: "text-[#1C1917]",
  good: "text-[#166534]",
  warn: "text-[#B45309]",
  bad: "text-[#991B1B]",
};

export default function KpiCard({ label, value, sublabel, tone = "neutral" }: Props) {
  return (
    <div className="min-w-0 rounded-2xl border border-[#E7E1D7] bg-white p-4 sm:p-5 shadow-luxury transition-all duration-200 hover:border-[#C8BEAB] hover:shadow-luxury-hover overflow-hidden">
      <p className="text-[11px] font-bold uppercase tracking-wider text-[#78716C] truncate">{label}</p>
      <p className={`mt-2 font-serif text-xl sm:text-2xl xl:text-3xl font-bold tracking-tight break-words leading-tight ${toneClass[tone]}`}>
        {value}
      </p>
      {sublabel && <p className="mt-1.5 text-xs text-[#78716C] truncate">{sublabel}</p>}
    </div>
  );
}
