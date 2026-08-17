"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, RepDetail, LeadItem } from "@/lib/api";
import KpiCard from "@/components/KpiCard";
import LeadModal from "@/components/LeadModal";

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
}

export default function RepPage({ params }: { params: { id: string } }) {
  const [detail, setDetail] = useState<RepDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedLead, setSelectedLead] = useState<LeadItem | null>(null);

  useEffect(() => {
    async function loadRep() {
      try {
        const res = await api.repDetail(params.id);
        setDetail(res);
      } catch (err: any) {
        console.error("Failed to load rep detail:", err);
        setError(err.message || "Failed to load consultant profile");
      } finally {
        setLoading(false);
      }
    }
    loadRep();
  }, [params.id]);

  if (loading) {
    return (
      <div className="flex h-96 flex-col items-center justify-center space-y-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#8C7355] border-t-transparent"></div>
        <p className="font-serif text-sm font-medium text-[#78716C]">Loading Sales Consultant Profile…</p>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="flex h-96 flex-col items-center justify-center space-y-4 rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-luxury">
        <h3 className="font-serif text-lg font-bold text-[#1C1917]">Consultant Profile Not Found</h3>
        <p className="text-xs text-[#78716C]">{error || "Unable to retrieve consultant details."}</p>
        <Link
          href="/"
          className="rounded-xl bg-[#1C1917] px-4 py-2 text-xs font-semibold text-white hover:bg-[#292524] transition-all"
        >
          Return to Overview
        </Link>
      </div>
    );
  }

  const { rep, kpis, lost_reasons, leads } = detail;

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
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1917]">{rep.name}</h1>
            <span className="rounded-full border border-[#DDD6C7] bg-[#F5F2EB] px-3 py-1 text-xs font-semibold text-[#57534E] capitalize">
              {rep.role.replace("_", " ")}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#78716C]">
            Assigned to <span className="font-semibold text-[#1C1917]">{rep.branch_name}</span>
            {rep.joined_date ? ` • Joined ${new Date(rep.joined_date).toLocaleDateString()}` : ""}
          </p>
        </div>
      </header>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard label="Assigned Leads" value={String(kpis.total_leads)} sublabel={`${kpis.in_progress} active in pipeline`} />
        <KpiCard label="Delivered Units" value={String(kpis.delivered)} sublabel={`${kpis.lost} lost`} tone="good" />
        <KpiCard
          label="Conversion Yield"
          value={`${kpis.conversion_rate}%`}
          tone={kpis.conversion_rate >= 25 ? "good" : "warn"}
        />
        <KpiCard label="Revenue Delivered" value={formatCurrency(kpis.revenue)} tone="good" />
        <KpiCard
          label="Stale Leads"
          value={String(kpis.stale_leads)}
          sublabel="7+ days uncontacted"
          tone={kpis.stale_leads > 0 ? "bad" : "good"}
        />
        <KpiCard label="Avg Delivery Delay" value={`${kpis.avg_delay_days}d`} tone="good" />
      </div>

      {/* Main Content: Leads List + Lost Reasons */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 sm:p-6 shadow-luxury lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EBE1] pb-4">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#1C1917]">Assigned Lead Queue</h3>
              <p className="text-xs text-[#78716C]">Select any lead to inspect status history timeline and customer activity notes</p>
            </div>
            <span className="rounded-full border border-[#DDD6C7] bg-[#F5F2EB] px-3 py-1 text-xs font-semibold text-[#57534E]">
              {leads.length} Leads
            </span>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[550px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7E1D7] bg-[#FAF8F5] text-[#78716C]">
                  <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px]">Customer</th>
                  <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px]">Model</th>
                  <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px]">Current Status</th>
                  <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px]">Last Activity</th>
                  <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-right">Deal Value</th>
                  <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-center">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EBE1]">
                {leads.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => setSelectedLead(lead)}
                    className="group cursor-pointer hover:bg-[#FAF8F5] transition-colors"
                  >
                    <td className="py-3.5 px-3.5">
                      <div className="font-bold text-[#1C1917] group-hover:text-[#8C7355] transition-colors">
                        {lead.customer_name || "N/A"}
                      </div>
                      <div className="text-[11px] text-[#78716C]">{lead.phone || lead.external_id}</div>
                    </td>

                    <td className="py-3.5 px-3.5 font-medium text-[#44403C]">
                      {lead.model_interested}
                    </td>

                    <td className="py-3.5 px-3.5">
                      <span className="inline-flex items-center rounded-full border border-[#DDD6C7] bg-[#F5F2EB] px-2.5 py-0.5 text-[11px] font-medium text-[#44403C] capitalize">
                        {lead.current_status.replace("_", " ")}
                      </span>
                    </td>

                    <td className="py-3.5 px-3.5 text-[#78716C]">
                      {new Date(lead.updated_at).toLocaleDateString()}
                    </td>

                    <td className="py-3.5 px-3.5 text-right font-medium text-[#1C1917]">
                      ₹{lead.estimated_value ? lead.estimated_value.toLocaleString("en-IN") : "-"}
                    </td>

                    <td className="py-3.5 px-3.5 text-center">
                      <button className="rounded-xl border border-[#DCD4C7] bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-semibold text-[#1C1917] group-hover:border-[#8C7355] group-hover:bg-white shadow-sm transition-all">
                        Timeline →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Lost Reasons Breakdown for Rep */}
        <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 sm:p-6 shadow-luxury">
          <h3 className="font-serif text-lg font-bold text-[#1C1917]">Lost Reasons for {rep.name}</h3>
          <p className="text-xs text-[#78716C] mb-4">Reasons cited for deals lost under this consultant</p>

          {lost_reasons.length === 0 ? (
            <p className="text-xs text-[#78716C]">No lost deals recorded for this consultant.</p>
          ) : (
            <div className="space-y-2.5">
              {lost_reasons.map((r, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-xl border border-[#ECE6DC] bg-[#FAF8F5] p-3 text-xs"
                >
                  <span className="font-medium text-[#1C1917]">{r.reason}</span>
                  <span className="font-mono font-bold text-rose-800">{r.count} lost</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Lead Timeline Modal */}
      <LeadModal lead={selectedLead} onClose={() => setSelectedLead(null)} />
    </div>
  );
}
