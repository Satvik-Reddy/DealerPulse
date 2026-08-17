import type { Metadata } from "next";
import { Playfair_Display, Inter } from "next/font/google";
import Link from "next/link";
import FloatingAiAssistant from "@/components/FloatingAiAssistant";
import HeaderNav from "@/components/HeaderNav";
import "./globals.css";

const display = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["600", "700", "800"],
});

const body = Inter({
  subsets: ["latin"],
  variable: "--font-body",
});

export const metadata: Metadata = {
  title: "DealerPulse — Executive Dealership Operations Dashboard",
  description: "Automotive executive dealership intelligence, pacing, lead aging, and AI operations assistant",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body className="font-body min-h-screen bg-[#FAF8F5] text-[#1C1917] antialiased selection:bg-[#8C7355]/20 selection:text-[#1C1917]">
        <div className="min-h-screen flex flex-col">
          {/* Executive Header Navbar */}
          <header className="sticky top-0 z-30 border-b border-[#E7E1D7] bg-[#FAF8F5]/90 backdrop-blur-md">
            <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-4 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Link href="/" className="flex items-center space-x-2 group">
                  <span className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1917] transition-colors group-hover:text-[#8C7355]">
                    Dealer<span className="text-[#8C7355]">Pulse</span>
                  </span>
                  <span className="hidden sm:inline-block rounded-full border border-[#DDD6C7] bg-[#F5F2EB] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#78716C]">
                    Executive Edition
                  </span>
                </Link>
              </div>

              <div className="flex items-center space-x-3 sm:space-x-4">
                <HeaderNav />
              </div>
            </div>
          </header>

          {/* Full Screen Width Main Layout */}
          <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-6">
            {children}
          </main>

          {/* Luxury Minimal Footer */}
          <footer className="border-t border-[#E7E1D7] bg-[#F5F2EB] py-6 text-center text-xs text-[#78716C]">
            <p className="font-medium">
              DealerPulse Operations Suite • Automotive Executive Intelligence
            </p>
          </footer>

          {/* Global Floating AI Assistant */}
          <FloatingAiAssistant />
        </div>
      </body>
    </html>
  );
}
