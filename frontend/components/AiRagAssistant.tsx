"use client";

import { useState } from "react";
import { api, AiChatResponse } from "@/lib/api";

/** Lightweight markdown renderer — handles **bold**, *italic*, bullet lists, numbered lists */
function renderMarkdown(text: string) {
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];

  const parseLine = (line: string, key: number): React.ReactNode => {
    // Split on **bold** and *italic* tokens
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return (
      <span key={key}>
        {parts.map((part, i) => {
          if (part.startsWith("**") && part.endsWith("**"))
            return <strong key={i}>{part.slice(2, -2)}</strong>;
          if (part.startsWith("*") && part.endsWith("*"))
            return <em key={i}>{part.slice(1, -1)}</em>;
          return part;
        })}
      </span>
    );
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) {
      elements.push(<div key={idx} className="h-2" />);
    } else if (/^\d+\.\s/.test(trimmed)) {
      // Numbered list
      elements.push(
        <div key={idx} className="flex gap-2">
          <span className="text-[#8C7355] font-bold shrink-0">{trimmed.match(/^(\d+\.)/)?.[1]}</span>
          <span>{parseLine(trimmed.replace(/^\d+\.\s/, ""), idx)}</span>
        </div>
      );
    } else if (trimmed.startsWith("- ") || trimmed.startsWith("• ")) {
      // Bullet list
      elements.push(
        <div key={idx} className="flex gap-2">
          <span className="text-[#8C7355] shrink-0">•</span>
          <span>{parseLine(trimmed.slice(2), idx)}</span>
        </div>
      );
    } else {
      elements.push(<p key={idx}>{parseLine(trimmed, idx)}</p>);
    }
  });

  return elements;
}

const PRESET_QUERIES = [
  "Which branch is performing worst on delivery delays and why?",
  "Who are the top 3 sales reps across all branches?",
  "What are the primary reasons leads are being lost in Highway Toyota?",
  "Summarize Fortuner vs Innova Hycross demand and conversion rates",
];

export default function AiRagAssistant() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<AiChatResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSearch(textToSearch?: string) {
    const q = textToSearch || query;
    if (!q.trim()) return;

    setLoading(true);
    setError(null);
    try {
      const res = await api.aiChat(q);
      setResponse(res);
    } catch (err: any) {
      setError(err.message || "Failed to reach AI Assistant");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-[#E7E1D7] bg-white p-5 sm:p-6 shadow-luxury">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EBE1] pb-4">
        <div className="flex items-center space-x-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#DDD6C7] bg-[#F7F4EE] text-[#8C7355]">
            <span className="text-lg">✨</span>
          </div>
          <div>
            <h3 className="font-serif text-lg font-bold text-[#1C1917]">
              DealerPulse AI Assistant
            </h3>
            <p className="text-xs text-[#78716C]">
              Natural language querying across all dealership leads, deliveries & branch performance
            </p>
          </div>
        </div>
      </div>

      {/* Preset Quick Actions */}
      <div className="mt-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#78716C] mb-2">Suggested Inquiries:</p>
        <div className="flex flex-wrap gap-2">
          {PRESET_QUERIES.map((preset, idx) => (
            <button
              key={idx}
              onClick={() => {
                setQuery(preset);
                handleSearch(preset);
              }}
              className="rounded-xl border border-[#E7E1D7] bg-[#FAF8F5] px-3 py-1.5 text-xs text-[#44403C] transition-all hover:border-[#8C7355] hover:bg-white hover:text-[#1C1917] hover:shadow-sm"
            >
              💡 {preset}
            </button>
          ))}
        </div>
      </div>

      {/* Input Box */}
      <div className="mt-4 flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          placeholder="Ask any question about sales pacing, delays, or lost reasons..."
          className="flex-1 rounded-xl border border-[#DCD4C7] bg-[#FAF8F5] px-4 py-3 text-xs text-[#1C1917] placeholder-[#A8A29E] focus:border-[#8C7355] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8C7355] transition-all"
        />
        <button
          onClick={() => handleSearch()}
          disabled={loading || !query.trim()}
          className="flex items-center space-x-2 rounded-xl bg-[#1C1917] px-5 py-3 text-xs font-semibold text-white transition-all hover:bg-[#292524] disabled:opacity-40"
        >
          {loading ? (
            <span className="flex items-center space-x-1.5">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
              <span>Analyzing</span>
            </span>
          ) : (
            <span>Ask AI</span>
          )}
        </button>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800">
          ⚠️ {error}
        </div>
      )}

      {/* AI Answer Display */}
      {response && (
        <div className="mt-5 rounded-2xl border border-[#E7E1D7] bg-[#FAF8F5] p-5">
          <div className="flex items-center justify-between border-b border-[#ECE6DC] pb-2.5">
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#8C7355]">
              Response for: &quot;{response.query}&quot;
            </span>
            <span className="text-[10px] text-[#A8A29E]">Executive Synthesis</span>
          </div>

          <div className="mt-3.5 text-xs text-[#292524] leading-relaxed space-y-1.5">
            {renderMarkdown(response.answer)}
          </div>

          {/* Sources and Suggestions */}
          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#ECE6DC] pt-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[#E7E1D7] bg-white p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#78716C]">Data Sources Queried:</span>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {response.sources.map((src, i) => (
                  <span key={i} className="rounded border border-[#DDD6C7] bg-[#FAF8F5] px-2 py-0.5 text-[10px] font-medium text-[#44403C]">
                    📁 {src}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#DCE8DF] bg-[#F2F7F4] p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#166534]">Suggested Action Steps:</span>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {response.suggested_actions.map((act, i) => (
                  <span key={i} className="rounded border border-[#C2DEC8] bg-white px-2 py-0.5 text-[10px] font-medium text-[#166534]">
                    👉 {act}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
