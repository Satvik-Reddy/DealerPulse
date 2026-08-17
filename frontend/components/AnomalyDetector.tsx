"use client";

import { Anomaly } from "@/lib/api";

interface AnomalyDetectorProps {
  anomalies: Anomaly[];
}

export default function AnomalyDetector({ anomalies }: AnomalyDetectorProps) {
  if (!anomalies || anomalies.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E7E1D7] bg-white p-8 text-center shadow-luxury">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h4 className="mt-3 font-serif text-base font-bold text-[#1C1917]">
          No Critical Statistical Anomalies Detected
        </h4>
        <p className="mt-1 text-xs text-[#78716C]">
          Operations across all 5 branches are tracking comfortably within standard deviation baselines.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EBE1] pb-3">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#1C1917]">Automated Statistical Anomaly Engine</h3>
          <p className="text-xs text-[#78716C]">
            Live outlier detection across lost lead reasons, delivery delays, and lead velocity
          </p>
        </div>
        <span className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-800">
          {anomalies.length} Outliers Detected
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {anomalies.map((anom) => {
          const isCritical = anom.severity === "critical";
          return (
            <div
              key={anom.id}
              className={`group relative rounded-2xl border p-5 sm:p-6 transition-all duration-200 ${
                isCritical
                  ? "border-rose-200 bg-white hover:border-rose-300 shadow-luxury"
                  : "border-amber-200 bg-white hover:border-amber-300 shadow-luxury"
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-2">
                  <span
                    className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-bold ${
                      isCritical
                        ? "bg-rose-100 text-rose-800 border border-rose-300"
                        : "bg-amber-100 text-amber-800 border border-amber-300"
                    }`}
                  >
                    {isCritical ? "CRITICAL OUTLIER" : "WARNING VARIANCE"}
                  </span>
                  <span className="text-xs font-medium text-[#78716C] capitalize">
                    {anom.category.replace("_", " ")}
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-[#1C1917] bg-[#F5F2EB] px-2 py-0.5 rounded border border-[#E7E1D7]">
                  {anom.deviation}
                </span>
              </div>

              <h4 className="mt-3 font-serif text-base font-bold text-[#1C1917]">
                {anom.title}
              </h4>

              <p className="mt-2 text-xs text-[#44403C] leading-relaxed">
                {anom.impact_description}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-[#ECE6DC] bg-[#FAF8F5] p-3 text-xs">
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#78716C]">Observed Metric:</span>
                  <p className="font-bold text-rose-700 mt-0.5">{anom.observed_value}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#78716C]">Network Baseline:</span>
                  <p className="font-medium text-[#1C1917] mt-0.5">{anom.baseline_value}</p>
                </div>
              </div>

              <div className="mt-3.5 flex items-start space-x-2 rounded-xl border border-[#C2DEC8] bg-[#F2F7F4] p-3 text-xs text-[#166534]">
                <span className="mt-0.5">💡</span>
                <div>
                  <span className="font-bold uppercase tracking-wider text-[10px] text-[#166534]">
                    Recommended Action:
                  </span>
                  <p className="text-xs text-[#1E3A2F] mt-0.5">{anom.recommendation}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
