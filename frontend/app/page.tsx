"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { api, Overview, Finding, LeadAgingData, FunnelAnalyticsData, Anomaly } from "@/lib/api";
import KpiCard from "@/components/KpiCard";
import FunnelChart from "@/components/FunnelChart";
import BranchTable from "@/components/BranchTable";
import InsightFeed from "@/components/InsightFeed";
import TimeRangeFilter from "@/components/TimeRangeFilter";
import AnomalyDetector from "@/components/AnomalyDetector";
import LeadAgingMatrix from "@/components/LeadAgingMatrix";
import FunnelAnalytics from "@/components/FunnelAnalytics";

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
}

function OverviewContent() {
  const searchParams = useSearchParams();
  const month = searchParams.get("month") || undefined;

  const [activeTab, setActiveTab] = useState<"overview" | "aging" | "funnel" | "anomalies">("overview");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [insights, setInsights] = useState<{ findings: Finding[] }>({ findings: [] });
  const [agingData, setAgingData] = useState<LeadAgingData | null>(null);
  const [funnelData, setFunnelData] = useState<FunnelAnalyticsData | null>(null);
  const [anomaliesData, setAnomaliesData] = useState<{ anomalies: Anomaly[] }>({ anomalies: [] });

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      setError(null);
      try {
        const [ovRes, insRes, agingRes, funRes, anomRes] = await Promise.all([
          api.overview({ month }),
          api.insights(),
          api.leadAging(),
          api.funnelAnalytics({ month }),
          api.anomalies(),
        ]);
        setOverview(ovRes);
        setInsights(insRes);
        setAgingData(agingRes);
        setFunnelData(funRes);
        setAnomaliesData(anomRes);
      } catch (err: any) {
        console.error("Error loading dashboard data:", err);
        setError(err.message || "Failed to load dashboard data. Please check backend connection.");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [month]);

  if (loading) {
    return (
      <div className="flex h-96 flex-col items-center justify-center space-y-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#8C7355] border-t-transparent"></div>
        <p className="font-serif text-sm font-medium text-[#78716C]">Loading DealerPulse Intelligence…</p>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="flex h-96 flex-col items-center justify-center space-y-4 rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-luxury">
        <div className="h-12 w-12 rounded-full bg-rose-50 text-rose-800 flex items-center justify-center text-xl font-bold border border-rose-200">
          !
        </div>
        <h3 className="font-serif text-lg font-bold text-[#1C1917]">Unable to Connect to DealerPulse API</h3>
        <p className="max-w-md text-xs text-[#78716C]">
          {error || "Could not retrieve dealership overview data. Please verify your Django server is running on port 8000."}
        </p>
        <button
          onClick={() => window.location.reload()}
          className="rounded-xl bg-[#1C1917] px-4 py-2 text-xs font-semibold text-white hover:bg-[#292524] transition-all shadow-sm"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  const { kpis, funnel, by_branch, models } = overview;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 border-b border-[#E7E1D7] pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
              Executive Dealership Operations
            </h1>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              5 Branches Connected
            </span>
          </div>
          <p className="mt-1 text-xs text-[#78716C]">
            Group-wide vital signs, lead aging matrices, conversion velocity & real-time pacing
          </p>
        </div>

        <TimeRangeFilter />
      </header>

      {/* Primary KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <KpiCard
          label="Total Leads"
          value={kpis.total_leads.toLocaleString("en-IN")}
          sublabel={`${kpis.in_progress} in pipeline`}
        />
        <KpiCard
          label="Delivered Units"
          value={kpis.delivered.toLocaleString("en-IN")}
          sublabel={`${kpis.lost} lost opportunities`}
          tone="good"
        />
        <KpiCard
          label="Conversion Yield"
          value={`${kpis.conversion_rate}%`}
          sublabel="Network benchmark"
          tone={kpis.conversion_rate >= 25 ? "good" : "warn"}
        />
        <KpiCard
          label="Revenue Delivered"
          value={formatCurrency(kpis.revenue)}
          sublabel={kpis.revenue_target ? `${kpis.revenue_target_pct}% of Target` : undefined}
          tone={kpis.revenue_target_pct >= 80 ? "good" : "warn"}
        />

        <KpiCard
          label="Avg Delivery Delay"
          value={`${kpis.avg_delivery_delay_days}d`}
          sublabel="Promised vs delivered"
          tone={kpis.avg_delivery_delay_days <= 10 ? "good" : "bad"}
        />
      </div>

      {/* Tab Navigation */}
      <div className="flex space-x-1.5 rounded-2xl border border-[#E7E1D7] bg-white p-1.5 shadow-luxury overflow-x-auto">
        <button
          onClick={() => setActiveTab("overview")}
          className={`flex items-center space-x-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all whitespace-nowrap ${
            activeTab === "overview"
              ? "bg-[#1C1917] text-white shadow-sm"
              : "text-[#57534E] hover:bg-[#FAF8F5] hover:text-[#1C1917]"
          }`}
        >
          <span>Overview & Leaderboard</span>
        </button>

        <button
          onClick={() => setActiveTab("aging")}
          className={`flex items-center space-x-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all whitespace-nowrap ${
            activeTab === "aging"
              ? "bg-[#1C1917] text-white shadow-sm"
              : "text-[#57534E] hover:bg-[#FAF8F5] hover:text-[#1C1917]"
          }`}
        >
          <span>Lead Aging & Alerts</span>
          {agingData && agingData.aging_buckets["15_plus_days"] > 0 && (
            <span className="rounded-full bg-rose-100 border border-rose-300 px-2 py-0.5 text-[10px] font-bold text-rose-800">
              {agingData.aging_buckets["15_plus_days"]} Cold
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("funnel")}
          className={`flex items-center space-x-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all whitespace-nowrap ${
            activeTab === "funnel"
              ? "bg-[#1C1917] text-white shadow-sm"
              : "text-[#57534E] hover:bg-[#FAF8F5] hover:text-[#1C1917]"
          }`}
        >
          <span>Conversion Funnel</span>
        </button>

        <button
          onClick={() => setActiveTab("anomalies")}
          className={`flex items-center space-x-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all whitespace-nowrap ${
            activeTab === "anomalies"
              ? "bg-[#1C1917] text-white shadow-sm"
              : "text-[#57534E] hover:bg-[#FAF8F5] hover:text-[#1C1917]"
          }`}
        >
          <span>Anomaly Detection</span>
          {anomaliesData.anomalies.length > 0 && (
            <span className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-900">
              {anomaliesData.anomalies.length}
            </span>
          )}
        </button>
      </div>

      {/* Tab 1: Overview */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <FunnelChart data={funnel} />
            </div>
            <InsightFeed findings={insights.findings} />
          </div>

          <BranchTable data={by_branch} />

          {/* Model Demand Breakdown */}
          {models && models.length > 0 && (
            <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 sm:p-6 shadow-luxury">
              <div className="border-b border-[#F0EBE1] pb-4">
                <h3 className="font-serif text-lg font-bold text-[#1C1917]">Vehicle Model Performance Breakdown</h3>
                <p className="text-xs text-[#78716C]">Demand volume, conversion rates, and revenue yield across vehicle portfolio</p>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E7E1D7] bg-[#FAF8F5] text-[#78716C]">
                      <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px]">Model</th>
                      <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-right">Total Leads</th>
                      <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-right">Delivered</th>
                      <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-right">Lost</th>
                      <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-right">Conversion %</th>
                      <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-[11px] text-right">Est Pipeline Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EBE1]">
                    {models.map((m) => (
                      <tr key={m.model} className="hover:bg-[#FAF8F5] transition-colors">
                        <td className="py-3.5 px-3.5 font-bold text-[#1C1917]">{m.model}</td>
                        <td className="py-3.5 px-3.5 text-right font-medium text-[#44403C]">{m.total_leads}</td>
                        <td className="py-3.5 px-3.5 text-right font-semibold text-[#166534]">{m.delivered}</td>
                        <td className="py-3.5 px-3.5 text-right font-medium text-rose-800">{m.lost}</td>
                        <td className="py-3.5 px-3.5 text-right">
                          <span className="inline-flex items-center rounded-full bg-[#F5F2EB] border border-[#DDD6C7] px-2.5 py-0.5 text-xs font-semibold text-[#1C1917]">
                            {m.conversion_rate}%
                          </span>
                        </td>
                        <td className="py-3.5 px-3.5 text-right font-medium text-[#1C1917]">
                          {formatCurrency(m.est_revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Lead Aging & Watchlist */}
      {activeTab === "aging" && agingData && (
        <LeadAgingMatrix data={agingData} />
      )}

      {/* Tab 3: Funnel & Lost Reasons */}
      {activeTab === "funnel" && funnelData && (
        <FunnelAnalytics data={funnelData} />
      )}

      {/* Tab 4: Anomaly Detection */}
      {activeTab === "anomalies" && (
        <AnomalyDetector anomalies={anomaliesData.anomalies} />
      )}
    </div>
  );
}

export default function OverviewPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-96 flex-col items-center justify-center space-y-4">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#8C7355] border-t-transparent"></div>
          <p className="font-serif text-sm font-medium text-[#78716C]">Initializing Executive Dashboard…</p>
        </div>
      }
    >
      <OverviewContent />
    </Suspense>
  );
}
