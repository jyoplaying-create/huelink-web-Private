"use client";

import { useState } from "react";
import Header from "@/components/Header";
import Converter from "@/components/Converter";
import GuidelineFilter from "@/components/GuidelineFilter";

type Tab = "convert" | "guideline";

export default function Home() {
  const [tab, setTab] = useState<Tab>("convert");
  const [pickedNcs, setPickedNcs] = useState<string | null>(null);

  const handlePick = (code: string) => {
    setPickedNcs(code);
    setTab("convert");
  };

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      <Header />

      {/* 탭 네비 */}
      <nav className="border-b border-display bg-white shrink-0">
        <div className="max-w-[1400px] mx-auto px-6 flex">
          <button
            onClick={() => setTab("convert")}
            className={`text-[11px] font-bold uppercase tracking-wider px-4 py-3 transition border-b-2 ${
              tab === "convert"
                ? "border-display text-display"
                : "border-transparent text-muted hover:text-display"
            }`}
          >
            변환
          </button>
          <button
            onClick={() => setTab("guideline")}
            className={`text-[11px] font-bold uppercase tracking-wider px-4 py-3 transition border-b-2 ${
              tab === "guideline"
                ? "border-display text-display"
                : "border-transparent text-muted hover:text-display"
            }`}
          >
            가이드라인 필터
          </button>
        </div>
      </nav>

      <main className="flex-1 overflow-hidden">
        {tab === "convert" ? (
          <Converter initialNcs={pickedNcs ?? undefined} key={pickedNcs ?? "fresh"} />
        ) : (
          <GuidelineFilter onPick={handlePick} />
        )}
      </main>

      <footer className="border-t border-display bg-white">
        <div className="max-w-[1400px] mx-auto px-6 py-2 flex justify-between text-[11px]">
          <div className="text-muted">
            <span className="font-bold text-display">HUELINK</span> · 삼화페인트 950칩 실측 데이터
          </div>
          <div className="text-faint font-mono tracking-wider">THANKS TO JH</div>
        </div>
      </footer>
    </div>
  );
}
