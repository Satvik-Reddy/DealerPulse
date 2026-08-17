import Link from "next/link";
import { api } from "@/lib/api";
import KpiCard from "@/components/KpiCard";
import InsightFeed from "@/components/InsightFeed";

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
}

export default async function BranchPage({ params }: { params: { id: string } }) {
  const [detail, insights] = await Promise.all([
    api.branchDetail(params.id),
    api.insights(params.id),
  ]);

  const { branch, kpis, reps, latest_target, lost_reasons, delay_reasons } = detail;
  const targetPct = latest_target?.unit_target
    ? Math.round((kpis.delivered / latest_target.unit_target) * 100)
    : null;

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div>
        <Link
          href="/"
          className="inline-flex items-center space-x-1.5 rounded-xl border border-[#DCD4C7] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1C1917] hover:border-[#8C7355] hover:bg-[#FAF8F5] shadow-sm transition-all"
        >
          <span>← Back to Executive Overview</span>
        </Link>
      </div>

      <header className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 border-b border-[#E7E1D7] pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1917]">{branch.name}</h1>
            <span className="rounded-full border border-[#DDD6C7] bg-[#F5F2EB] px-3 py-1 text-xs font-semibold text-[#57534E]">
              {branch.city} Region
            </span>
          </div>
          <p className="mt-1 text-xs text-[#78716C]">
            Branch operations drill-down • Sales consultant velocity, target pacing & delivery bottleneck analysis
          </p>
        </div>
      </header>

      {/* KPIs Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <KpiCard label="Branch Leads" value={String(kpis.total_leads)} sublabel={`${kpis.in_progress} active in funnel`} />
        <KpiCard label="Delivered Units" value={String(kpis.delivered)} sublabel={`${kpis.lost} lost`} tone="good" />
        <KpiCard
          label="Conversion Yield"
          value={`${kpis.conversion_rate}%`}
          tone={kpis.conversion_rate >= 25 ? "good" : "warn"}
        />
        <KpiCard label="Revenue Delivered" value={formatCurrency(kpis.revenue)} tone="good" />

        <KpiCard
          label="Avg Delivery Delay"
          value={`${kpis.avg_delay_days}d`}
          tone={kpis.avg_delay_days <= 10 ? "good" : "bad"}
        />
      </div>

      {/* Main Grid: Reps Table + Insights Feed */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 sm:p-6 shadow-luxury lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EBE1] pb-4">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#1C1917]">Sales Consultant Roster</h3>
              <p className="text-xs text-[#78716C]">Select any consultant to review their lead portfolio and timeline</p>
            </div>
            <span className="rounded-full border border-[#DDD6C7] bg-[#F5F2EB] px-3 py-1 text-xs font-semibold text-[#57534E]">
              {reps.length} Consultants
            </span>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[550px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7E1D7] bg-[#FAF8F5] text-[#78716C]">
                  <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px]">Sales Consultant</th>
                  <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px]">Role</th>
                  <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-right">Leads</th>
                  <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-right">Delivered</th>
                  <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-right">Conversion %</th>
                  <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-center">Stale Leads</th>
                  <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EBE1]">
                {reps.map((r) => (
                  <tr key={r.id} className="hover:bg-[#FAF8F5] transition-colors">
                    <td className="py-3.5 px-3.5 font-bold text-[#1C1917]">
                      <Link href={`/rep/${r.id}`} className="hover:text-[#8C7355] transition-colors">
                        {r.name}
                      </Link>
                    </td>
                    <td className="py-3.5 px-3.5 capitalize text-[#57534E]">{r.role.replace("_", " ")}</td>
                    <td className="py-3.5 px-3.5 text-right font-medium text-[#44403C]">{r.total_leads}</td>
                    <td className="py-3.5 px-3.5 text-right font-semibold text-[#166534]">{r.delivered}</td>
                    <td className="py-3.5 px-3.5 text-right font-medium text-[#1C1917]">{r.conversion_rate}%</td>
                    <td className="py-3.5 px-3.5 text-center">
                      <span
                        className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-bold ${
                          r.stale_leads > 0
                            ? "bg-amber-50 text-amber-800 border border-amber-200"
                            : "bg-[#F5F2EB] text-[#78716C] border border-[#E7E1D7]"
                        }`}
                      >
                        {r.stale_leads}
                      </span>
                    </td>
                    <td className="py-3.5 px-3.5 text-center">
                      <Link
                        href={`/rep/${r.id}`}
                        className="rounded-xl border border-[#DCD4C7] bg-[#FAF8F5] px-3 py-1 text-xs font-semibold text-[#1C1917] hover:border-[#8C7355] hover:bg-white shadow-sm transition-all"
                      >
                        View Queue →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <InsightFeed findings={insights.findings} />
      </div>

      {/* Lost Reasons & Delay Reasons */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 sm:p-6 shadow-luxury">
          <h3 className="font-serif text-lg font-bold text-[#1C1917]">Top Lost Deal Reasons in {branch.name}</h3>
          <p className="text-xs text-[#78716C] mb-4">Root causes for customer drop-offs in this dealership</p>
          <div className="space-y-2.5">
            {lost_reasons.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-xl border border-[#ECE6DC] bg-[#FAF8F5] p-3 text-xs"
              >
                <span className="font-medium text-[#1C1917]">{item.reason}</span>
                <span className="font-mono font-bold text-rose-800">{item.count} leads lost</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 sm:p-6 shadow-luxury">
          <h3 className="font-serif text-lg font-bold text-[#1C1917]">Delivery Delay Drivers</h3>
          <p className="text-xs text-[#78716C] mb-4">Operational impediments causing delivery timeline extensions</p>
          <div className="space-y-2.5">
            {delay_reasons.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-xl border border-[#ECE6DC] bg-[#FAF8F5] p-3 text-xs"
              >
                <span className="font-medium text-[#1C1917]">{item.reason}</span>
                <div className="flex items-center space-x-3">
                  <span className="text-[#78716C]">{item.count} cases</span>
                  <span className="font-mono font-bold text-amber-800">{item.avg_days}d avg</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
