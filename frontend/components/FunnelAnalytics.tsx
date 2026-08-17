"use client";

import { FunnelAnalyticsData } from "@/lib/api";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, PieChart, Pie, Legend } from "recharts";

interface FunnelAnalyticsProps {
  data: FunnelAnalyticsData;
}

const STAGE_COLORS = ["#A8A29E", "#8C7355", "#A48A6C", "#4A6B5D", "#2D4A3E", "#166534"];
const REASON_COLORS = ["#991B1B", "#B45309", "#C06C54", "#8C7355", "#57534E", "#3E5C76", "#2D4A3E", "#78716C"];

export default function FunnelAnalytics({ data }: FunnelAnalyticsProps) {
  const { stages, lost_reasons, total_leads, total_lost } = data;

  return (
    <div className="space-y-6">
      {/* Top Overview Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 shadow-luxury">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#78716C]">Total Ingestion Pipeline</span>
          <p className="mt-2 font-serif text-3xl font-bold text-[#1C1917]">{total_leads.toLocaleString("en-IN")}</p>
          <p className="mt-1 text-xs text-[#78716C]">Gross lead opportunities recorded across network</p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-white p-5 shadow-luxury">
          <span className="text-[11px] font-bold uppercase tracking-wider text-rose-800">Lost Opportunities</span>
          <p className="mt-2 font-serif text-3xl font-bold text-rose-900">{total_lost.toLocaleString("en-IN")}</p>
          <p className="mt-1 text-xs text-rose-800/80">
            {total_leads ? Math.round((total_lost / total_leads) * 100) : 0}% total drop-off rate
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-luxury">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#166534]">Delivered Units</span>
          <p className="mt-2 font-serif text-3xl font-bold text-emerald-900">
            {stages.find((s) => s.stage === "delivered")?.active_in_stage || 0}
          </p>
          <p className="mt-1 text-xs text-emerald-800/80">
            {stages.find((s) => s.stage === "delivered")?.overall_conversion_pct || 0}% overall conversion yield
          </p>
        </div>
      </div>

      {/* Conversion Funnel Bar Chart */}
      <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 sm:p-6 shadow-luxury">
        <div className="border-b border-[#F0EBE1] pb-4">
          <h3 className="font-serif text-lg font-bold text-[#1C1917]">Multi-Stage Conversion Velocity</h3>
          <p className="text-xs text-[#78716C]">
            Volume of leads reaching each milestone stage and stage-to-stage retention %
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="h-72 lg:col-span-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stages} layout="vertical" margin={{ left: 10, right: 30, top: 10, bottom: 10 }}>
                <XAxis type="number" stroke="#A8A29E" tickLine={false} axisLine={{ stroke: "#E7E1D7" }} />
                <YAxis
                  dataKey="label"
                  type="category"
                  stroke="#44403C"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#44403C", fontSize: 12, fontWeight: 500 }}
                  width={100}
                />
                <Tooltip
                  cursor={{ fill: "rgba(140, 115, 85, 0.05)" }}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E7E1D7",
                    borderRadius: "12px",
                    color: "#1C1917",
                    boxShadow: "0 4px 20px -2px rgba(28, 25, 23, 0.08)",
                    fontSize: "12px",
                  }}
                  formatter={(value: any) => [`${value} leads`, "Reached Stage"]}
                />
                <Bar dataKey="reached_stage" radius={[0, 8, 8, 0]}>
                  {stages.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={STAGE_COLORS[index % STAGE_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Stage Step-by-Step Breakdown List */}
          <div className="space-y-2.5 overflow-y-auto max-h-72 pr-1">
            {stages.map((stg) => (
              <div key={stg.stage} className="rounded-xl border border-[#ECE6DC] bg-[#FAF8F5] p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#1C1917]">{stg.label}</span>
                  <span className="font-mono font-bold text-[#8C7355]">{stg.reached_stage} leads</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[#78716C]">
                  <span>Step Conversion:</span>
                  <span className="font-semibold text-[#166534]">{stg.conversion_from_prev_pct}%</span>
                </div>
                <div className="mt-0.5 flex items-center justify-between text-[#78716C]">
                  <span>Drop-off Count:</span>
                  <span className="font-semibold text-rose-800">{stg.drop_off_count} dropped</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Lost Reasons Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 sm:p-6 shadow-luxury">
          <h3 className="font-serif text-lg font-bold text-[#1C1917]">Root Causes for Lost Deals</h3>
          <p className="text-xs text-[#78716C] mb-4">Breakdown of customer drop-off rationale</p>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={lost_reasons}
                  dataKey="count"
                  nameKey="reason"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  innerRadius={45}
                  paddingAngle={3}
                  label={({ reason, count, percent }: any) => {
                    const shortReason =
                      reason.length > 18 ? reason.slice(0, 16) + "…" : reason;
                    return `${shortReason} (${(percent * 100).toFixed(0)}%)`;
                  }}
                  labelLine={{ stroke: "#A8A29E", strokeWidth: 1 }}
                >
                  {lost_reasons.map((_, index) => (
                    <Cell key={`reason-${index}`} fill={REASON_COLORS[index % REASON_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E7E1D7",
                    borderRadius: "12px",
                    color: "#1C1917",
                    boxShadow: "0 4px 20px -2px rgba(28, 25, 23, 0.08)",
                    fontSize: "12px",
                  }}
                  formatter={(value: any, name: string) => [`${value} leads`, name]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 sm:p-6 shadow-luxury">
          <h3 className="font-serif text-lg font-bold text-[#1C1917]">Lost Reasons Leaderboard</h3>
          <p className="text-xs text-[#78716C] mb-4">Volume and percentage share by cancellation category</p>

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {lost_reasons.map((r, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-xl border border-[#ECE6DC] bg-[#FAF8F5] p-3 text-xs"
              >
                <div className="flex items-center space-x-2.5">
                  <span
                    className="h-3 w-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: REASON_COLORS[idx % REASON_COLORS.length] }}
                  />
                  <span className="font-medium text-[#1C1917]">{r.reason}</span>
                </div>
                <div className="flex items-center space-x-3">
                  <span className="font-mono font-bold text-rose-800">{r.count} leads</span>
                  <span className="rounded bg-[#F5F2EB] px-2 py-0.5 text-[10px] font-semibold text-[#57534E]">
                    {total_lost ? Math.round((r.count / total_lost) * 100) : 0}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
