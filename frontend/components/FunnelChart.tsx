"use client";

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import type { FunnelStage } from "@/lib/api";

const STAGE_LABELS: Record<string, string> = {
  new: "New",
  contacted: "Contacted",
  test_drive: "Test Drive",
  negotiation: "Negotiation",
  order: "Order",
  delivered: "Delivered",
};

// Old-money refined palette: warm slate -> bronze -> racing green
const COLORS = ["#A8A29E", "#8C7355", "#A48A6C", "#4A6B5D", "#2D4A3E", "#166534"];

export default function FunnelChart({ data }: { data: FunnelStage[] }) {
  const chartData = data.map((d) => ({ ...d, label: STAGE_LABELS[d.stage] ?? d.stage }));

  return (
    <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 sm:p-6 shadow-luxury">
      <div className="border-b border-[#F0EBE1] pb-3">
        <h3 className="font-serif text-lg font-bold text-[#1C1917]">Active Lead Pipeline Velocity</h3>
        <p className="text-xs text-[#78716C]">Current lead distribution across stages</p>
      </div>

      <div className="mt-4 h-64 sm:h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 20, top: 10, bottom: 10 }}>
            <XAxis type="number" stroke="#A8A29E" tickLine={false} axisLine={{ stroke: "#E7E1D7" }} />
            <YAxis
              type="category"
              dataKey="label"
              width={85}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#44403C", fontSize: 12, fontWeight: 500 }}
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
              formatter={(value: any) => [`${value} leads`, "Volume"]}
            />
            <Bar dataKey="count" radius={[0, 6, 6, 0]}>
              {chartData.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
