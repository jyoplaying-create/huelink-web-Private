"use client";

import { useState } from "react";
import DonateModal from "./DonateModal";

// 구글 폼 URL — 개선 제안 수집용
const FEEDBACK_URL = "https://docs.google.com/forms/d/e/1FAIpQLSdB52zP26gU4EroQWg50YVFuuIRC48Ni7Bttj2DWEHU6D3zlQ/viewform";

export default function Header() {
  const [donateOpen, setDonateOpen] = useState(false);

  return (
    <header className="border-b border-display bg-white shrink-0">
      <div className="max-w-[1400px] mx-auto px-6 py-3 flex items-center justify-between">
        <div className="flex items-baseline gap-4">
          <div className="text-lg font-black tracking-tight text-display">HUELINK</div>
          <div className="hidden sm:block text-[10px] font-medium tracking-widest text-muted uppercase">
            NCS / Munsell / HEX / RGB Converter
          </div>
        </div>

        <div className="flex gap-2">
          <a
            href={FEEDBACK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 border border-display text-display hover:bg-display hover:text-white transition"
          >
            💡 &nbsp; 개선 제안
          </a>
          <button
            onClick={() => setDonateOpen(true)}
            className="text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 border border-display text-display hover:bg-display hover:text-white transition"
          >
            ♥ &nbsp; SUPPORT
          </button>
        </div>
      </div>

      <DonateModal open={donateOpen} onClose={() => setDonateOpen(false)} />
    </header>
  );
}
