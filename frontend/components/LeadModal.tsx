"use client";

import { LeadItem } from "@/lib/api";

interface LeadModalProps {
  lead: LeadItem | null;
  onClose: () => void;
}

export default function LeadModal({ lead, onClose }: LeadModalProps) {
  if (!lead) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl rounded-2xl border border-[#E7E1D7] bg-white p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-[#78716C] hover:bg-[#F5F2EB] hover:text-[#1C1917] transition-colors"
          aria-label="Close"
        >
          ✕
        </button>

        <div className="flex items-center space-x-3 border-b border-[#F0EBE1] pb-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#DDD6C7] bg-[#F7F4EE] text-[#8C7355] font-serif font-bold text-lg">
            {lead.customer_name ? lead.customer_name.charAt(0) : "L"}
          </div>
          <div>
            <h3 className="font-serif text-xl font-bold text-[#1C1917]">
              {lead.customer_name || "Lead Details"}
            </h3>
            <p className="text-xs text-[#78716C]">
              ID: {lead.external_id} • Ingestion Source: <span className="capitalize font-medium text-[#44403C]">{lead.source}</span>
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 text-xs">
          <div className="rounded-xl border border-[#ECE6DC] bg-[#FAF8F5] p-3.5">
            <span className="text-[10px] uppercase font-bold text-[#78716C]">Branch & Sales Consultant:</span>
            <p className="font-bold text-[#1C1917] mt-1">{lead.branch_name || "N/A"}</p>
            <p className="text-[#8C7355] font-medium">{lead.rep_name || "Unassigned"}</p>
          </div>

          <div className="rounded-xl border border-[#ECE6DC] bg-[#FAF8F5] p-3.5">
            <span className="text-[10px] uppercase font-bold text-[#78716C]">Vehicle & Deal Value:</span>
            <p className="font-bold text-[#1C1917] mt-1">{lead.model_interested}</p>
            <p className="font-semibold text-[#166534]">
              ₹{lead.estimated_value ? lead.estimated_value.toLocaleString("en-IN") : "-"}
            </p>
          </div>
        </div>

        <div className="mt-6">
          <h4 className="font-bold text-[11px] uppercase tracking-wider text-[#78716C] mb-3">
            Milestone Status Transition Timeline
          </h4>

          <div className="space-y-4 border-l-2 border-[#E7E1D7] pl-4 max-h-48 overflow-y-auto pr-1">
            {lead.status_history && lead.status_history.length > 0 ? (
              lead.status_history.map((ev, idx) => (
                <div key={idx} className="relative">
                  <div className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-[#8C7355] ring-4 ring-white" />
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#1C1917] capitalize">
                      {ev.status.replace("_", " ")}
                    </span>
                    <span className="text-[11px] text-[#78716C]">
                      {new Date(ev.timestamp).toLocaleString()}
                    </span>
                  </div>
                  {ev.note && (
                    <p className="mt-1 text-xs text-[#57534E] italic bg-[#FAF8F5] rounded-lg p-2.5 border border-[#ECE6DC]">
                      &quot;{ev.note}&quot;
                    </p>
                  )}
                </div>
              ))
            ) : (
              <p className="text-xs text-[#78716C]">No previous status history logged.</p>
            )}
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-xl border border-[#DCD4C7] bg-[#FAF8F5] px-5 py-2 text-xs font-semibold text-[#1C1917] hover:bg-white hover:border-[#8C7355] shadow-sm transition-all"
          >
            Close Window
          </button>
        </div>
      </div>
    </div>
  );
}
