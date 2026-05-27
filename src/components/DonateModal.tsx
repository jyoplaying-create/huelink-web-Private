"use client";

import { useState } from "react";

const BANK = "신한 110-439-868510 김지효";
const QUOTE = "작은 후원이 개발자를 춤추게 합니다";

export default function DonateModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const copyBank = async () => {
    try {
      await navigator.clipboard.writeText(BANK);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-card rounded-2xl max-w-md w-full p-8 border border-border shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-center">
          <h2 className="text-2xl font-bold text-display">후원하기</h2>
          <p className="mt-2 text-sm text-muted">{QUOTE}</p>
        </div>

        {/* QR 이미지 */}
        <div className="mt-6 bg-sunken rounded-xl p-4 border border-border">
          <img
            src="/kakaopay.jpg"
            alt="카카오페이 QR"
            className="w-60 mx-auto"
          />
        </div>

        {/* 계좌 정보 */}
        <div className="mt-4 bg-sunken rounded-xl p-4">
          <div className="text-[10px] font-bold tracking-wider text-muted">BANK</div>
          <div className="mt-1 font-mono text-base font-bold text-display">{BANK}</div>
          <button
            onClick={copyBank}
            className="mt-3 text-xs px-3 py-1.5 rounded bg-card border border-border text-body hover:bg-hover transition"
          >
            {copied ? "✓  복사됨" : "계좌 복사"}
          </button>
        </div>

        <button
          onClick={onClose}
          className="mt-6 w-full py-3 rounded-xl bg-accent text-white font-bold hover:bg-accent-hover transition"
        >
          닫기
        </button>
      </div>
    </div>
  );
}
