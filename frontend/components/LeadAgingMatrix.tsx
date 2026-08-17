"use client";

import { useState } from "react";
import { LeadAgingData } from "@/lib/api";

interface LeadAgingMatrixProps {
  data: LeadAgingData;
  onSelectLead?: (leadId: number) => void;
}

export default function LeadAgingMatrix({ data, onSelectLead }: LeadAgingMatrixProps) {
  const [filterBucket, setFilterBucket] = useState<string>("all");
  const [contactedStatus, setContactedStatus] = useState<Record<number, boolean>>({});

  const { aging_buckets, watchlist } = data;

  const toggleContacted = (id: number) => {
    setContactedStatus((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredWatchlist = watchlist.filter((item) => {
    if (filterBucket === "8_14") return item.days_inactive >= 8 && item.days_inactive <= 14;
    if (filterBucket === "15_plus") return item.days_inactive >= 15;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Bucket Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 shadow-luxury">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#166534]">0 - 3 Days</span>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
              Active Pace
            </span>
          </div>
          <p className="mt-2 font-serif text-3xl font-bold text-[#1C1917]">{aging_buckets["0_3_days"]}</p>
          <p className="mt-1 text-xs text-[#78716C]">Leads contacted recently</p>
        </div>

        <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 shadow-luxury">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#57534E]">4 - 7 Days</span>
            <span className="rounded-full border border-[#DDD6C7] bg-[#F5F2EB] px-2 py-0.5 text-[10px] font-semibold text-[#57534E]">
              Normal Pace
            </span>
          </div>
          <p className="mt-2 font-serif text-3xl font-bold text-[#1C1917]">{aging_buckets["4_7_days"]}</p>
          <p className="mt-1 text-xs text-[#78716C]">Follow-up due soon</p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-luxury">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800">8 - 14 Days</span>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
              Stale Alert
            </span>
          </div>
          <p className="mt-2 font-serif text-3xl font-bold text-amber-900">{aging_buckets["8_14_days"]}</p>
          <p className="mt-1 text-xs text-amber-800/80">Requires consultant contact</p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-white p-5 shadow-luxury">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-800">15+ Days</span>
            <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
              Severely Cold
            </span>
          </div>
          <p className="mt-2 font-serif text-3xl font-bold text-rose-900">{aging_buckets["15_plus_days"]}</p>
          <p className="mt-1 text-xs text-rose-800/80">High probability of drop-off</p>
        </div>
      </div>

      {/* Watchlist Section */}
      <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 sm:p-6 shadow-luxury">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F0EBE1] pb-4">
          <div>
            <h3 className="font-serif text-lg font-bold text-[#1C1917]">Cold Lead Action Center</h3>
            <p className="text-xs text-[#78716C]">
              Active opportunities requiring immediate follow-up by assigned sales consultants
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setFilterBucket("all")}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                filterBucket === "all"
                  ? "bg-[#1C1917] text-white shadow-sm"
                  : "border border-[#DCD4C7] bg-[#FAF8F5] text-[#57534E] hover:bg-white"
              }`}
            >
              All Inactive ({watchlist.length})
            </button>
            <button
              onClick={() => setFilterBucket("8_14")}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                filterBucket === "8_14"
                  ? "bg-amber-800 text-white shadow-sm"
                  : "border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100"
              }`}
            >
              8-14 Days ({aging_buckets["8_14_days"]})
            </button>
            <button
              onClick={() => setFilterBucket("15_plus")}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                filterBucket === "15_plus"
                  ? "bg-rose-800 text-white shadow-sm"
                  : "border border-rose-200 bg-rose-50 text-rose-900 hover:bg-rose-100"
              }`}
            >
              15+ Days ({aging_buckets["15_plus_days"]})
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#E7E1D7] bg-[#FAF8F5] text-[#78716C]">
                <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px]">Customer & Model</th>
                <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px]">Branch / Consultant</th>
                <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px]">Current Stage</th>
                <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-center">Days Inactive</th>
                <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-right">Estimated Value</th>
                <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-center">Action Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EBE1]">
              {filteredWatchlist.map((item) => {
                const isSeverelyCold = item.days_inactive >= 15;
                const contacted = contactedStatus[item.id];

                return (
                  <tr key={item.id} className="hover:bg-[#FAF8F5] transition-colors">
                    <td className="py-3.5 px-3.5">
                      <div className="font-bold text-[#1C1917]">{item.customer_name}</div>
                      <div className="text-[11px] text-[#78716C]">
                        {item.model_interested} • {item.phone || item.external_id}
                      </div>
                    </td>

                    <td className="py-3.5 px-3.5">
                      <div className="font-semibold text-[#44403C]">{item.branch_name}</div>
                      <div className="text-[11px] text-[#78716C]">{item.rep_name || "Unassigned"}</div>
                    </td>

                    <td className="py-3.5 px-3.5">
                      <span className="inline-flex items-center rounded-full border border-[#DDD6C7] bg-[#F5F2EB] px-2.5 py-0.5 text-[11px] font-medium text-[#44403C] capitalize">
                        {item.current_status.replace("_", " ")}
                      </span>
                    </td>

                    <td className="py-3.5 px-3.5 text-center">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          isSeverelyCold
                            ? "bg-rose-50 text-rose-800 border border-rose-200"
                            : "bg-amber-50 text-amber-800 border border-amber-200"
                        }`}
                      >
                        {item.days_inactive} days idle
                      </span>
                    </td>

                    <td className="py-3.5 px-3.5 text-right font-medium text-[#1C1917]">
                      ₹{item.estimated_value ? item.estimated_value.toLocaleString("en-IN") : "-"}
                    </td>

                    <td className="py-3.5 px-3.5 text-center">
                      <button
                        onClick={() => toggleContacted(item.id)}
                        className={`rounded-xl border px-3 py-1 text-xs font-semibold transition-all ${
                          contacted
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                            : "border-[#DCD4C7] bg-white text-[#1C1917] hover:border-[#8C7355] hover:bg-[#FAF8F5]"
                        }`}
                      >
                        {contacted ? "✓ Contact Initiated" : "Mark Re-engaged"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
