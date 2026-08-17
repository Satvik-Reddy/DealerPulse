"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api } from "@/lib/api";

export default function HeaderNav() {
  const [branches, setBranches] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    api
      .branches()
      .then((data) => {
        const list = Array.isArray(data) ? data : data?.results || [];
        setBranches(list);
      })
      .catch((err) => {
        console.error("Failed to load branches:", err);
        setBranches([]);
      });
  }, []);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const activeBranchId = pathname?.startsWith("/branch/")
    ? pathname.split("/branch/")[1]
    : null;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setIsOpen((o) => !o)}
        className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold shadow-sm transition-all ${
          isOpen
            ? "border-[#8C7355] bg-[#F5F2EB] text-[#1C1917]"
            : "border-[#DCD4C7] bg-white text-[#1C1917] hover:border-[#8C7355] hover:bg-[#F5F2EB]"
        }`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        id="branch-nav-btn"
      >
        <svg
          className="h-3.5 w-3.5 text-[#8C7355]"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
          />
        </svg>
        <span>Branches</span>
        <svg
          className={`h-3 w-3 text-[#78716C] transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div
          className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-[#E7E1D7] bg-white shadow-[0_8px_32px_-4px_rgba(28,25,23,0.12)]"
          style={{ animation: "fadeSlideDown 0.15s ease-out" }}
          role="listbox"
        >
          {/* Network overview */}
          <Link
            href="/"
            onClick={() => setIsOpen(false)}
            className={`flex items-center gap-3 px-4 py-3 transition-colors ${
              pathname === "/"
                ? "bg-[#F5F2EB] text-[#8C7355]"
                : "text-[#1C1917] hover:bg-[#FAF8F5]"
            }`}
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F5F2EB] text-[#8C7355]">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
            </span>
            <div>
              <p className="text-xs font-bold">Network Overview</p>
              <p className="text-[10px] text-[#78716C]">All 5 branches combined</p>
            </div>
          </Link>

          <div className="mx-4 border-t border-[#F0EBE1]" />
          <p className="px-4 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#A8A29E]">
            Individual Branches
          </p>

          <div className="max-h-64 overflow-y-auto pb-2">
            {branches.length === 0 && (
              <p className="px-4 py-3 text-xs text-[#A8A29E]">Loading branches…</p>
            )}
            {Array.isArray(branches) &&
              branches.map((b: any) => {
                const isActive = activeBranchId === String(b.id);
              return (
                <Link
                  key={b.id}
                  href={`/branch/${b.id}`}
                  onClick={() => setIsOpen(false)}
                  className={`flex items-center gap-3 px-4 py-2.5 transition-colors ${
                    isActive
                      ? "bg-[#F5F2EB] text-[#8C7355]"
                      : "text-[#44403C] hover:bg-[#FAF8F5] hover:text-[#1C1917]"
                  }`}
                  role="option"
                  aria-selected={isActive}
                >
                  <span
                    className={`h-2 w-2 flex-shrink-0 rounded-full ${
                      isActive ? "bg-[#8C7355]" : "bg-[#D6CFBF]"
                    }`}
                  />
                  <div>
                    <p className="text-xs font-semibold leading-tight">{b.name}</p>
                    {b.city && (
                      <p className="text-[10px] text-[#A8A29E]">{b.city}</p>
                    )}
                  </div>
                  {isActive && (
                    <svg
                      className="ml-auto h-3 w-3 flex-shrink-0 text-[#8C7355]"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes fadeSlideDown {
          from { opacity: 0; transform: translateY(-6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
