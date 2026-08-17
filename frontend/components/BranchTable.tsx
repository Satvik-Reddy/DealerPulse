import Link from "next/link";
import type { BranchSummary } from "@/lib/api";

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
}

export default function BranchTable({ data }: { data: BranchSummary[] }) {
  return (
    <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 sm:p-6 shadow-luxury">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EBE1] pb-4">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#1C1917]">Branch Performance Leaderboard</h3>
          <p className="text-xs text-[#78716C]">
            Select any dealership branch to review sales consultants, pipeline velocity, and target pacing
          </p>
        </div>
        <span className="rounded-full border border-[#DDD6C7] bg-[#F5F2EB] px-3 py-1 text-xs font-semibold text-[#57534E]">
          {data.length} Branches Active
        </span>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead>
            <tr className="border-b border-[#E7E1D7] bg-[#FAF8F5] text-[#78716C]">
              <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px]">Branch</th>
              <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-right">Total Leads</th>
              <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-right">Delivered</th>
              <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-right">Conversion</th>
              <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-right">Revenue Delivered</th>
              <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-right">Avg Delay</th>
              <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-center">Stale Leads</th>
              <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EBE1]">
            {data.map((b) => {
              const branchId = b.branch_id;
              const branchName = b.branch_name;
              const city = b.city;
              const totalLeads = b.total_leads || 0;
              const delivered = b.delivered || 0;
              const convRate =
                b.conversion_rate !== undefined
                  ? b.conversion_rate
                  : totalLeads
                  ? Math.round((delivered / totalLeads) * 100)
                  : 0;

              return (
                <tr key={branchId} className="group hover:bg-[#FAF8F5] transition-colors">
                  <td className="py-3.5 px-3.5">
                    <Link
                      href={`/branch/${branchId}`}
                      className="font-bold text-[#1C1917] hover:text-[#8C7355] transition-colors"
                    >
                      {branchName}
                    </Link>
                    <div className="text-[11px] text-[#78716C]">{city}</div>
                  </td>

                  <td className="py-3.5 px-3.5 text-right font-medium text-[#44403C]">{totalLeads}</td>
                  <td className="py-3.5 px-3.5 text-right font-semibold text-[#166534]">{delivered}</td>

                  <td className="py-3.5 px-3.5 text-right">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        convRate >= 30
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                          : convRate >= 20
                          ? "bg-amber-50 text-amber-800 border border-amber-200"
                          : "bg-rose-50 text-rose-800 border border-rose-200"
                      }`}
                    >
                      {convRate}%
                    </span>
                  </td>

                  <td className="py-3.5 px-3.5 text-right font-medium text-[#1C1917]">
                    {b.revenue ? formatCurrency(b.revenue) : "-"}
                  </td>

                  <td className="py-3.5 px-3.5 text-right font-medium text-[#57534E]">
                    {b.avg_delay_days ? `${b.avg_delay_days}d` : "-"}
                  </td>

                  <td className="py-3.5 px-3.5 text-center">
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold ${
                        (b.stale_leads || 0) > 5
                          ? "bg-rose-50 text-rose-800 border border-rose-200"
                          : "bg-[#F5F2EB] text-[#78716C] border border-[#E7E1D7]"
                      }`}
                    >
                      {b.stale_leads || 0}
                    </span>
                  </td>

                  <td className="py-3.5 px-3.5 text-center">
                    <Link
                      href={`/branch/${branchId}`}
                      className="inline-flex items-center rounded-xl border border-[#DCD4C7] bg-[#FAF8F5] px-3 py-1 text-xs font-semibold text-[#1C1917] hover:border-[#8C7355] hover:bg-white transition-all shadow-sm"
                    >
                      View Reps →
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
