"use client";

import { useState, useEffect } from "react";
import { convertFrom } from "@/lib/convert";
import { rgbToHsb, rgbToHsl } from "@/lib/color";
import type { ConvertResult, SourceKind, RenderMode } from "@/lib/types";

function fmtHsb(rgb: [number, number, number] | null): string {
  if (!rgb) return "—";
  const [h, s, b] = rgbToHsb(rgb);
  return `${Math.round(h)}°  ${Math.round(s)}%  ${Math.round(b)}%`;
}
function fmtHsl(rgb: [number, number, number] | null): string {
  if (!rgb) return "—";
  const [h, s, l] = rgbToHsl(rgb);
  return `${Math.round(h)}°  ${Math.round(s)}%  ${Math.round(l)}%`;
}
function copyHsb(rgb: [number, number, number] | null): string {
  if (!rgb) return "";
  const [h, s, b] = rgbToHsb(rgb);
  return `${Math.round(h)}, ${Math.round(s)}, ${Math.round(b)}`;
}
function copyHsl(rgb: [number, number, number] | null): string {
  if (!rgb) return "";
  const [h, s, l] = rgbToHsl(rgb);
  return `${Math.round(h)}, ${Math.round(s)}, ${Math.round(l)}`;
}

const TYPE_GUIDES: Record<SourceKind, { label: string; placeholder: string; examples: string }> = {
  ncs: {
    label: "NCS",
    placeholder: "S 1050-Y90R",
    examples: "S 1050-Y90R · 1050-Y90R · S 0500-N · N5 · S 1015-Y15R",
  },
  munsell: {
    label: "MUNSELL",
    placeholder: "5R 6/8",
    examples: "5R 6/8 · 2.5YR 5.5/4.0 · 7.5GY 7/4 · N 7",
  },
  hex: {
    label: "HEX",
    placeholder: "#EA8781",
    examples: "#EA8781 · EA8781 (6자리, # 생략 가능)",
  },
  rgb: {
    label: "RGB",
    placeholder: "234, 135, 129",
    examples: "234, 135, 129 · 234 135 129 (0~255)",
  },
  hsb: {
    label: "HSB",
    placeholder: "4, 45, 92",
    examples: "4, 45, 92 · 4° 45% 92% (H 0~360°, S/B 0~100%)",
  },
  hsl: {
    label: "HSL",
    placeholder: "4, 71, 71",
    examples: "4, 71, 71 · 4° 71% 71% (H 0~360°, S/L 0~100%)",
  },
};

const STATUS_LABEL = {
  direct: "DIRECT",
  interpolated: "INTERPOL",
  extrapolated: "EXTRAPOL",
};
const STATUS_BG = {
  direct: "bg-status-direct",
  interpolated: "bg-status-interp",
  extrapolated: "bg-status-extrap",
};

export default function Converter({ initialNcs }: { initialNcs?: string } = {}) {
  const [mode, setMode] = useState<RenderMode>("samhwa");
  const [inputType, setInputType] = useState<SourceKind>("ncs");
  const [inputVal, setInputVal] = useState(initialNcs ?? "");
  const [result, setResult] = useState<ConvertResult | null>(() => {
    if (!initialNcs) return null;
    try { return convertFrom("ncs", initialNcs, "samhwa"); }
    catch { return null; }
  });
  const [compare, setCompare] = useState<{
    hex: string;
    ncs: string;
    lab: [number, number, number] | null;
  } | null>(null);
  const [error, setError] = useState("");

  const handleConvert = () => {
    if (!inputVal.trim()) return;
    try {
      const r = convertFrom(inputType, inputVal, mode);
      setResult(r);
      setError("");
      if (inputType === "ncs") setInputVal(r.ncsStr);
    } catch (e) {
      setError(e instanceof Error ? e.message : "변환 실패");
    }
  };

  // 모드 변경 시 재변환
  useEffect(() => {
    if (!result || !inputVal.trim()) return;
    try {
      const r = convertFrom(inputType, inputVal, mode);
      setResult(r);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const saveToCompare = () => {
    if (!result) return;
    setCompare({ hex: result.hex, ncs: result.ncsStr, lab: result.lab });
  };
  const clearCompare = () => setCompare(null);

  const deltaE = (() => {
    if (!compare?.lab || !result?.lab) return null;
    return Math.sqrt(
      (compare.lab[0] - result.lab[0]) ** 2 +
      (compare.lab[1] - result.lab[1]) ** 2 +
      (compare.lab[2] - result.lab[2]) ** 2
    );
  })();
  const dePerc = (() => {
    if (deltaE === null) return null;
    if (deltaE < 1.0) return { color: "text-status-direct", msg: "거의 동일" };
    if (deltaE < 2.5) return { color: "text-status-direct", msg: "미세 차이" };
    if (deltaE < 5.0) return { color: "text-status-interp", msg: "차이 보임" };
    return { color: "text-status-extrap", msg: "분명한 차이" };
  })();

  const copy = async (txt: string) => {
    if (!txt) return;
    try { await navigator.clipboard.writeText(txt); } catch {}
  };

  return (
    <div className="h-full flex flex-col">
      {/* ─── 최상단: 모드 토글 ─── */}
      <div className="border-b border-border shrink-0 bg-white">
        <div className="max-w-[1400px] mx-auto px-6 py-2 flex items-center justify-between text-[10px]">
          <div className="caption">RENDERING MODE</div>
          <div className="flex border border-display">
            <button
              onClick={() => setMode("samhwa")}
              className={`text-[10px] font-bold uppercase tracking-wider px-3 py-1 transition ${
                mode === "samhwa" ? "bg-display text-white" : "bg-white text-display hover:bg-sunken"
              }`}
            >
              삼화 실측
            </button>
            <button
              onClick={() => setMode("canonical")}
              className={`text-[10px] font-bold uppercase tracking-wider px-3 py-1 transition border-l border-display ${
                mode === "canonical" ? "bg-display text-white" : "bg-white text-display hover:bg-sunken"
              }`}
            >
              NCS 원본
            </button>
          </div>
        </div>
      </div>

      {/* ─── 입력 바 ─── */}
      <div className="border-b border-display shrink-0 bg-white">
        <div className="max-w-[1400px] mx-auto px-6 py-4">
          <div className="flex items-center gap-4 flex-wrap">
            {/* 타입 선택 */}
            <div className="flex border border-display shrink-0">
              {(Object.keys(TYPE_GUIDES) as SourceKind[]).map((k, i) => (
                <button
                  key={k}
                  onClick={() => {
                    setInputType(k);
                    setInputVal("");
                    setError("");
                  }}
                  className={`text-[10px] font-bold uppercase tracking-wider px-3 py-2 transition ${
                    i > 0 ? "border-l border-display" : ""
                  } ${
                    inputType === k
                      ? "bg-display text-white"
                      : "bg-white text-display hover:bg-sunken"
                  }`}
                >
                  {TYPE_GUIDES[k].label}
                </button>
              ))}
            </div>

            {/* 입력 */}
            <input
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleConvert()}
              placeholder={TYPE_GUIDES[inputType].placeholder}
              className="display-input font-mono font-bold text-2xl flex-1 min-w-[200px] pb-1 border-b-2 border-display"
            />

            {/* 변환 버튼 */}
            <button
              onClick={handleConvert}
              className="h-10 px-5 bg-display text-white font-bold text-xs uppercase tracking-wider hover:bg-accent-hover transition"
            >
              Convert →
            </button>
          </div>

          {/* 가이드 (연한 회색) */}
          <p className="mt-2 text-[11px] text-faint font-mono">
            예 :  {TYPE_GUIDES[inputType].examples}
          </p>
          {error && (
            <p className="mt-1 text-xs text-status-extrap">⚠ {error}</p>
          )}
        </div>
      </div>

      {/* ─── 메인 3컬럼 그리드 (남은 높이 전부) ─── */}
      <div className="flex-1 overflow-auto">
        <div className="max-w-[1400px] mx-auto px-6 py-4 h-full">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr_1.5fr] gap-5 h-full">

            {/* ── 좌: 컬러 프리뷰 + 비교 ── */}
            <section className="flex flex-col border border-border p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="caption">COLOR PREVIEW</div>
                <div className="flex gap-1">
                  {compare && (
                    <button
                      onClick={clearCompare}
                      className="text-[9px] font-bold uppercase tracking-wider px-2 py-1 border border-display text-display hover:bg-sunken transition"
                    >
                      CLEAR
                    </button>
                  )}
                  <button
                    onClick={saveToCompare}
                    disabled={!result}
                    className="text-[9px] font-bold uppercase tracking-wider px-2 py-1 border border-display text-display hover:bg-display hover:text-white transition disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    ↗ SAVE
                  </button>
                </div>
              </div>

              <div className="flex-1 grid grid-cols-2 gap-2 min-h-0">
                <div className="flex flex-col">
                  <div
                    className="flex-1 min-h-[140px]"
                    style={{ background: result?.hex || "var(--color-sunken)" }}
                  />
                  <div className="mt-1.5 flex flex-col items-center text-[10px]">
                    <span className="text-muted">검색</span>
                    <span className="font-mono font-bold text-display">{result?.hex || "—"}</span>
                  </div>
                </div>
                <div className="flex flex-col">
                  {compare ? (
                    <div
                      className="flex-1 min-h-[140px]"
                      style={{ background: compare.hex }}
                    />
                  ) : (
                    <div className="flex-1 min-h-[140px] bg-sunken flex items-center justify-center text-faint text-[10px] uppercase tracking-wider">
                      비교 슬롯
                    </div>
                  )}
                  <div className="mt-1.5 flex flex-col items-center text-[10px]">
                    <span className="text-muted">비교</span>
                    <span className="font-mono font-bold text-display">{compare?.hex || "—"}</span>
                  </div>
                </div>
              </div>

              {/* ΔE */}
              {deltaE !== null && dePerc && (
                <div className={`mt-3 text-center font-mono ${dePerc.color} border-t border-border pt-2`}>
                  <div className="text-2xl font-black">ΔE {deltaE.toFixed(2)}</div>
                  <div className="text-[10px] tracking-wider uppercase mt-0.5">{dePerc.msg}</div>
                </div>
              )}
            </section>

            {/* ── 중앙: 메인 결과 (Munsell + NCS + values) ── */}
            <section className="flex flex-col border border-border p-4">
              <div className="caption mb-2">MUNSELL H V/C</div>
              <div className="font-mono font-black text-4xl pb-2 border-b-2 border-display text-display min-h-[58px]">
                {result?.munsellStr || "—"}
              </div>

              <div className="mt-2 flex items-center gap-2 flex-wrap">
                {result && (
                  <span className={`text-[9px] font-bold tracking-wider text-white px-1.5 py-0.5 ${STATUS_BG[result.source]}`}>
                    {STATUS_LABEL[result.source]}
                  </span>
                )}
                <span className="font-mono text-[11px] text-muted truncate">
                  {result ? (
                    result.nearestDE !== undefined
                      ? `${result.nearestChipCode}  ·  ΔE ${result.nearestDE.toFixed(2)}`
                      : `→ ${result.ncsStr}`
                  ) : "값 입력 후 Enter"}
                </span>
                {result && (
                  <span className="ml-auto text-[10px] font-mono text-muted">
                    {Math.round(result.confidence * 100)}%
                  </span>
                )}
              </div>
              {result && (
                <div className="mt-1 h-px bg-sunken">
                  <div className="h-px bg-display" style={{ width: `${result.confidence * 100}%` }} />
                </div>
              )}

              {/* 6개 값 그리드 (2 x 3) */}
              <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-4">
                <ValueRow label="NCS" value={result?.ncsStr || "—"} onCopy={() => copy(result?.ncsStr || "")} />
                <ValueRow label="HEX" value={result?.hex || "—"} onCopy={() => copy(result?.hex || "")} />
                <ValueRow
                  label="RGB"
                  value={result?.rgb ? `${result.rgb[0]}  ${result.rgb[1]}  ${result.rgb[2]}` : "—"}
                  onCopy={() => copy(result?.rgb ? `${result.rgb[0]}, ${result.rgb[1]}, ${result.rgb[2]}` : "")}
                />
                <ValueRow
                  label="HSB"
                  value={fmtHsb(result?.rgb ?? null)}
                  onCopy={() => copy(copyHsb(result?.rgb ?? null))}
                />
                <ValueRow
                  label="HSL"
                  value={fmtHsl(result?.rgb ?? null)}
                  onCopy={() => copy(copyHsl(result?.rgb ?? null))}
                />
                <ValueRow
                  label="L*a*b*"
                  value={result?.lab ? `${result.lab[0].toFixed(0)} ${result.lab[1] >= 0 ? "+" : ""}${result.lab[1].toFixed(0)} ${result.lab[2] >= 0 ? "+" : ""}${result.lab[2].toFixed(0)}` : "—"}
                  onCopy={() => copy(result?.lab ? `L*${result.lab[0].toFixed(1)} a*${result.lab[1].toFixed(1)} b*${result.lab[2].toFixed(1)}` : "")}
                />
              </div>
            </section>

            {/* ── 우: 참조 칩 ── */}
            <section className="flex flex-col border border-border p-4 min-h-0">
              <div className="flex items-center justify-between mb-3">
                <div className="caption">REFERENCED CHIPS</div>
                {result && (
                  <span className="text-[10px] text-faint">{result.neighbors.length}개 참조</span>
                )}
              </div>

              <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-2 content-start min-h-0 overflow-auto">
                {result?.neighbors.map((n) => {
                  const chipHex = getChipHex(n.code, result.mode);
                  return (
                    <div key={n.code} className="border border-border hover:border-display transition flex flex-col">
                      <div className="aspect-square" style={{ background: chipHex }} />
                      <div className="p-2 border-t border-border">
                        <div className="font-mono text-[10px] font-bold text-display truncate">{n.code}</div>
                        <div className="font-mono text-[9px] text-muted truncate">{n.munsellStr}</div>
                        <div className="font-mono text-[9px] text-faint mt-1">
                          {n.dE !== undefined ? `ΔE ${n.dE.toFixed(1)}` : `w ${n.weight.toFixed(3)}`}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {!result && (
                  <div className="col-span-full text-center text-[11px] text-faint py-8">
                    변환 결과가 나오면 표시됩니다
                  </div>
                )}
              </div>
            </section>

          </div>
        </div>
      </div>
    </div>
  );
}

function getChipHex(code: string, mode: RenderMode): string {
  try {
    const r = convertFrom("ncs", code, mode);
    return r.hex || "#DDD";
  } catch {
    return "#DDD";
  }
}

// 값 + 복사 버튼 한 줄
function ValueRow({ label, value, onCopy }: { label: string; value: string; onCopy: () => void }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <div className="caption">{label}</div>
        <button
          onClick={onCopy}
          className="text-[9px] font-bold uppercase tracking-wider text-muted hover:text-display"
        >
          COPY
        </button>
      </div>
      <div className="font-mono font-bold text-sm pb-1 border-b border-border mt-1 truncate">
        {value}
      </div>
    </div>
  );
}
