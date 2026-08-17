"use client";

import { useState, useEffect } from "react";
import { api, AiChatResponse } from "@/lib/api";

const PRESET_QUERIES = [
  "Which branch is performing worst on delivery delays and why?",
  "Who are the top 3 sales reps across all branches?",
  "What are the primary reasons leads are being lost in Highway Toyota?",
  "Summarize Fortuner vs Innova Hycross demand and conversion rates",
];

export default function FloatingAiAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<AiChatResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setIsOpen(false);
    }
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [isOpen]);

  async function handleSearch(textToSearch?: string) {
    const q = textToSearch || query;
    if (!q.trim()) return;

    setLoading(true);
    setError(null);
    try {
      const res = await api.aiChat(q);
      setResponse(res);
    } catch (err: any) {
      setError(err.message || "Failed to reach AI Assistant. Please ensure the backend is running.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* Floating Action Trigger Button (Bottom-Right) */}
      <div className="fixed bottom-5 right-5 z-40 sm:bottom-6 sm:right-6">
        <button
          onClick={() => setIsOpen(true)}
          className="group flex items-center space-x-2.5 rounded-full border border-[#DCD4C7] bg-[#1C1917] px-4 py-3 text-white shadow-luxury-lg transition-all duration-300 hover:scale-105 hover:bg-[#292524] hover:shadow-luxury-hover active:scale-95"
          aria-label="Open DealerPulse AI Assistant"
        >
          <div className="relative flex h-6 w-6 items-center justify-center rounded-full bg-[#8C7355] text-white shadow-sm">
            <span className="text-xs font-bold">✨</span>
            <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#D4AF37] opacity-75"></span>
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#D4AF37]"></span>
            </span>
          </div>
          <span className="font-body text-xs font-semibold tracking-wide text-[#FAF8F5]">
            Ask AI Assistant
          </span>
        </button>
      </div>

      {/* Slide-over Drawer / Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-stone-900/40 backdrop-blur-sm transition-opacity"
            onClick={() => setIsOpen(false)}
          />

          {/* Drawer Panel */}
          <div className="relative z-50 flex h-full w-full flex-col border-l border-[#E7E1D7] bg-[#FAF8F5] shadow-2xl sm:max-w-xl md:max-w-2xl">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-[#E7E1D7] bg-white px-6 py-4">
              <div className="flex items-center space-x-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DDD6C7] bg-[#F7F4EE] text-[#8C7355]">
                  <span className="text-base font-bold">✨</span>
                </div>
                <div>
                  <h2 className="font-serif text-lg font-bold tracking-tight text-[#1C1917]">
                    DealerPulse AI
                  </h2>
                  <p className="text-[11px] text-[#78716C]">
                    Instant RAG intelligence across all dealership leads & operations
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">

                <button
                  onClick={() => setIsOpen(false)}
                  className="rounded-full p-2 text-[#78716C] hover:bg-[#F5F2EB] hover:text-[#1C1917] transition-colors"
                  aria-label="Close Assistant"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {/* Preset Suggested Questions */}
              <div className="rounded-xl border border-[#E7E1D7] bg-white p-4 shadow-sm">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#78716C] mb-2.5">
                  Suggested Executive Inquiries
                </p>
                <div className="flex flex-wrap gap-2">
                  {PRESET_QUERIES.map((preset, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setQuery(preset);
                        handleSearch(preset);
                      }}
                      className="text-left rounded-lg border border-[#E7E1D7] bg-[#FAF8F5] px-3 py-1.5 text-xs text-[#44403C] transition-all hover:border-[#8C7355] hover:bg-white hover:text-[#1C1917] hover:shadow-sm"
                    >
                      💡 {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Error Message */}
              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800">
                  ⚠️ {error}
                </div>
              )}

              {/* Response Section */}
              {response && (
                <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 shadow-luxury">
                  <div className="flex items-center justify-between border-b border-[#F0EBE1] pb-3">
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[#8C7355]">
                      Query Analysis
                    </span>
                    <span className="text-[10px] text-[#A8A29E]">Executive Synthesis</span>
                  </div>

                  <p className="mt-2 text-xs font-medium italic text-[#78716C]">
                    &quot;{response.query}&quot;
                  </p>

                  <div className="mt-3.5 text-xs leading-relaxed text-[#292524] whitespace-pre-line space-y-2">
                    {response.answer}
                  </div>

                  {/* Sources & Action Items */}
                  <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#F0EBE1] pt-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#ECE6DC] bg-[#FAF8F5] p-3">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#78716C]">
                        Data Sources Queried
                      </span>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {response.sources.map((src, i) => (
                          <span
                            key={i}
                            className="rounded border border-[#DDD6C7] bg-white px-2 py-0.5 text-[10px] font-medium text-[#44403C]"
                          >
                            📁 {src}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#DCE8DF] bg-[#F2F7F4] p-3">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#166534]">
                        Recommended Actions
                      </span>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {response.suggested_actions.map((act, i) => (
                          <span
                            key={i}
                            className="rounded border border-[#C2DEC8] bg-white px-2 py-0.5 text-[10px] font-medium text-[#166534]"
                          >
                            👉 {act}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Loading State */}
              {loading && (
                <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 shadow-luxury animate-pulse">
                  <div className="flex items-center justify-between border-b border-[#F0EBE1] pb-3">
                    <div className="h-3 w-24 rounded bg-[#E7E1D7]"></div>
                    <div className="h-3 w-16 rounded bg-[#E7E1D7]"></div>
                  </div>
                  <div className="mt-5 space-y-3">
                    <div className="h-2.5 w-3/4 rounded bg-[#F5F2EB]"></div>
                    <div className="h-2.5 w-full rounded bg-[#F5F2EB]"></div>
                    <div className="h-2.5 w-5/6 rounded bg-[#F5F2EB]"></div>
                  </div>
                  <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="h-16 rounded-xl bg-[#FAF8F5] border border-[#ECE6DC]"></div>
                    <div className="h-16 rounded-xl bg-[#F2F7F4] border border-[#DCE8DF]"></div>
                  </div>
                </div>
              )}

              {/* Initial Empty State */}
              {!response && !loading && !error && (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#DCD4C7] bg-[#FAF8F5]/50 py-12 px-6 text-center shadow-sm">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F5F2EB] text-[#8C7355] shadow-inner mb-4">
                    <span className="font-serif text-xl font-bold tracking-tight">DP</span>
                  </div>
                  <h3 className="font-serif text-lg font-bold text-[#1C1917]">
                    Executive Intelligence Agent
                  </h3>
                  <p className="mt-2 max-w-sm text-xs text-[#78716C] leading-relaxed">
                    Instantly query dealership data across all connected branches. Ask about <strong className="text-[#57534E]">bottlenecks</strong>, <strong className="text-[#57534E]">top consultants</strong>, or <strong className="text-[#57534E]">conversion trends</strong>.
                  </p>
                </div>
              )}
            </div>

            {/* Input Bar at Bottom */}
            <div className="border-t border-[#E7E1D7] bg-white p-4">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  placeholder="Ask any question about sales, reps, or delays..."
                  className="flex-1 rounded-xl border border-[#DCD4C7] bg-[#FAF8F5] px-4 py-3 text-xs text-[#1C1917] placeholder-[#A8A29E] focus:border-[#8C7355] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8C7355] transition-all"
                />
                <button
                  onClick={() => handleSearch()}
                  disabled={loading || !query.trim()}
                  className="flex items-center justify-center rounded-xl bg-[#1C1917] px-5 py-3 text-xs font-semibold text-white transition-all hover:bg-[#292524] disabled:opacity-40"
                >
                  {loading ? (
                    <span className="flex items-center space-x-1.5">
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
                      <span>Analyzing</span>
                    </span>
                  ) : (
                    <span>Ask AI</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
