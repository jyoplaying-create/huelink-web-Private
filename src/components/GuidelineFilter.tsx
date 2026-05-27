"use client";

import { useState, useMemo } from "react";
import chipsData from "@/lib/data/chips.json";
import { rgbToHex, labToSrgb } from "@/lib/color";
import { MUNSELL_HUE_FAMILIES } from "@/lib/munsell";
import type { Chip } from "@/lib/types";

const CHIPS: Chip[] = chipsData.chips as Chip[];

type Op = ">=" | "<=" | "=";
const OP_LABEL: Record<Op, string> = { ">=": "이상", "<=": "이하", "=": "근사" };

export default function GuidelineFilter({ onPick }: { onPick?: (code: string) => void }) {
  const [hueFams, setHueFams] = useState<string[]>([]);  // 빈 배열 = 모두 허용
  const [vOp, setVOp] = useState<Op>(">=");
  const [vVal, setVVal] = useState<string>("");
  const [cOp, setCOp] = useState<Op>("<=");
  const [cVal, setCVal] = useState<string>("");
  const [includeNeutral, setIncludeNeutral] = useState(true);

  const matches = useMemo(() => {
    const vNum = parseFloat(vVal);
    const cNum = parseFloat(cVal);
    const vSet = !isNaN(vNum);
    const cSet = !isNaN(cNum);
    return CHIPS.filter((c) => {
      const [, fam, v, cVal2, isN] = c.m;
      if (isN && !includeNeutral) return false;
      if (!isN && hueFams.length > 0 && !hueFams.includes(fam)) return false;
      if (vSet) {
        if (vOp === ">=" && v < vNum) return false;
        if (vOp === "<=" && v > vNum) return false;
        if (vOp === "=" && Math.abs(v - vNum) > 0.5) return false;
      }
      if (cSet && !isN) {
        if (cOp === ">=" && cVal2 < cNum) return false;
        if (cOp === "<=" && cVal2 > cNum) return false;
        if (cOp === "=" && Math.abs(cVal2 - cNum) > 1) return false;
      }
      return true;
    });
  }, [hueFams, vOp, vVal, cOp, cVal, includeNeutral]);

  const toggleHue = (h: string) => {
    setHueFams((prev) => (prev.includes(h) ? prev.filter((x) => x !== h) : [...prev, h]));
  };

  const clearAll = () => {
    setHueFams([]);
    setVVal("");
    setCVal("");
  };

  return (
    <div className="h-full flex flex-col">
      {/* ── 가이드라인 입력 바 ── */}
      <div className="border-b border-display shrink-0 bg-white">
        <div className="max-w-[1400px] mx-auto px-6 py-4">
          <div className="flex items-end gap-6 flex-wrap">
            {/* 휴 가족 */}
            <div>
              <div className="caption mb-2">계열 (HUE FAMILY)</div>
              <div className="flex flex-wrap gap-1">
                {MUNSELL_HUE_FAMILIES.map((h) => {
                  const active = hueFams.includes(h);
                  return (
                    <button
                      key={h}
                      onClick={() => toggleHue(h)}
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 border border-display transition ${
                        active ? "bg-display text-white" : "bg-white text-display hover:bg-sunken"
                      }`}
                    >
                      {h}
                    </button>
                  );
                })}
                <label className="flex items-center gap-1 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeNeutral}
                    onChange={(e) => setIncludeNeutral(e.target.checked)}
                    className="accent-black"
                  />
                  중성 N 포함
                </label>
              </div>
            </div>

            {/* V 명도 */}
            <div>
              <div className="caption mb-2">명도 V (0~10)</div>
              <div className="flex items-center gap-1 border border-display">
                <select
                  value={vOp}
                  onChange={(e) => setVOp(e.target.value as Op)}
                  className="text-[10px] font-bold uppercase tracking-wider px-2 py-2 bg-white border-r border-display"
                >
                  {(["<=", ">=", "="] as Op[]).map((o) => (
                    <option key={o} value={o}>{o} {OP_LABEL[o]}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={vVal}
                  onChange={(e) => setVVal(e.target.value)}
                  placeholder="6.0"
                  className="font-mono font-bold text-base w-16 px-2 py-1 outline-none"
                />
              </div>
            </div>

            {/* C 채도 */}
            <div>
              <div className="caption mb-2">채도 C (0~30+)</div>
              <div className="flex items-center gap-1 border border-display">
                <select
                  value={cOp}
                  onChange={(e) => setCOp(e.target.value as Op)}
                  className="text-[10px] font-bold uppercase tracking-wider px-2 py-2 bg-white border-r border-display"
                >
                  {(["<=", ">=", "="] as Op[]).map((o) => (
                    <option key={o} value={o}>{o} {OP_LABEL[o]}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={cVal}
                  onChange={(e) => setCVal(e.target.value)}
                  placeholder="8.0"
                  className="font-mono font-bold text-base w-16 px-2 py-1 outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col items-start gap-2">
              <div className="caption">결과</div>
              <div className="flex items-center gap-3">
                <span className="font-mono font-black text-2xl text-display">{matches.length}</span>
                <span className="text-[11px] text-muted">개 매칭</span>
                <button
                  onClick={clearAll}
                  className="ml-3 text-[10px] font-bold uppercase tracking-wider px-2 py-1 border border-display text-display hover:bg-sunken transition"
                >
                  CLEAR
                </button>
              </div>
            </div>
          </div>

          <p className="mt-3 text-[11px] text-faint font-mono">
            예 :  외벽 가이드라인 V ≥ 6 · C ≤ 8 / 강조색 V 5~7 · C ≥ 8 / 중성 페인트만
          </p>
        </div>
      </div>

      {/* ── 매칭 칩 그리드 ── */}
      <div className="flex-1 overflow-auto">
        <div className="max-w-[1400px] mx-auto px-6 py-4">
          {matches.length === 0 ? (
            <div className="text-center py-16 text-muted text-sm">
              조건에 맞는 칩이 없습니다. 조건을 완화해보세요.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2">
              {matches.slice(0, 200).map((c) => {
                const hex = c.lab ? rgbToHex(labToSrgb(c.lab[0], c.lab[1], c.lab[2])) : "#ddd";
                const munsell = c.m[4]
                  ? `N ${c.m[2].toFixed(1).replace(/\.0$/, "")}`
                  : `${c.m[0].toFixed(1)}${c.m[1]} ${c.m[2].toFixed(1)}/${c.m[3].toFixed(1)}`;
                return (
                  <button
                    key={c.code}
                    onClick={() => onPick?.(c.code)}
                    className="border border-border hover:border-display transition flex flex-col text-left group"
                    title="클릭해서 변환 탭으로 보내기"
                  >
                    <div className="aspect-square w-full" style={{ background: hex }} />
                    <div className="p-2 border-t border-border">
                      <div className="font-mono text-[10px] font-bold text-display truncate">{c.code}</div>
                      <div className="font-mono text-[9px] text-muted truncate">{munsell}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
          {matches.length > 200 && (
            <div className="mt-3 text-center text-[11px] text-faint">
              상위 200개만 표시 ({matches.length}개 중) — 조건을 좁혀보세요
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
