import type { Finding } from "@/lib/api";

const severityStyle: Record<Finding["severity"], { card: string; badge: string; text: string; action: string }> = {
  critical: {
    card: "border border-rose-200 bg-rose-50/70 text-rose-950",
    badge: "bg-rose-100 text-rose-800 border border-rose-300",
    text: "text-rose-900",
    action: "text-rose-800 hover:text-rose-950",
  },
  warning: {
    card: "border border-amber-200 bg-amber-50/70 text-amber-950",
    badge: "bg-amber-100 text-amber-800 border border-amber-300",
    text: "text-amber-900",
    action: "text-amber-800 hover:text-amber-950",
  },
};

export default function InsightFeed({ findings }: { findings: Finding[] }) {
  return (
    <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 sm:p-6 shadow-luxury">
      <div className="flex items-center justify-between border-b border-[#F0EBE1] pb-4">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#1C1917]">Executive Alerts & Signals</h3>
          <p className="text-xs text-[#78716C]">Automated operational notices requiring management intervention</p>
        </div>
        <span className="rounded-full border border-[#DDD6C7] bg-[#F5F2EB] px-2.5 py-1 text-xs font-semibold text-[#57534E]">
          {findings.length} Items
        </span>
      </div>

      {findings.length === 0 ? (
        <p className="mt-4 text-xs text-[#78716C]">
          Operations are optimal — all branches are currently pacing on target and no unassigned leads have aged past thresholds.
        </p>
      ) : (
        <div className="mt-4 space-y-3 max-h-[380px] overflow-y-auto pr-1">
          {findings.map((f, i) => {
            const styles = severityStyle[f.severity] || severityStyle.warning;
            return (
              <div key={i} className={`rounded-xl p-4 text-xs transition-all ${styles.card}`}>
                <div className="flex items-center justify-between">
                  <span className={`font-bold uppercase tracking-wider text-[10px] px-2 py-0.5 rounded ${styles.badge}`}>
                    {f.severity} Alert
                  </span>
                  {f.branch_name && (
                    <span className="font-semibold text-[#44403C]">{f.branch_name}</span>
                  )}
                </div>
                <p className={`mt-2 font-medium leading-relaxed ${styles.text}`}>
                  {f.message}
                </p>
                {f.action && (
                  <div className={`mt-2.5 flex items-center space-x-1 text-[11px] font-semibold ${styles.action}`}>
                    <span>👉</span>
                    <span>{f.action}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
