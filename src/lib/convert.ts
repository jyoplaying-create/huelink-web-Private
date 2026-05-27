// HUELINK 통합 변환 엔진
// NCS / 먼셀 / HEX / RGB 어느 입력이든 ConvertResult 반환

import chipsData from "./data/chips.json";
import type {
  Chip, NcsCode, MunsellColor, ConvertResult, RenderMode, SourceKind, Neighbor,
} from "./types";
import {
  parseNcs, normalizeNcs, ncsHueToPos, hueCircleDistance, formatNcsEstimate,
} from "./ncs";
import {
  parseMunsell, formatMunsell, munsellHueContinuous, interpMunsellHue,
} from "./munsell";
import {
  parseHex, parseRgb, parseHsb, parseHsl, rgbToHex, hsbToRgb, hslToRgb,
  srgbToLab, labToSrgb, deltaE, ncsToLabCanonical,
} from "./color";

const CHIPS: Chip[] = chipsData.chips as Chip[];
const NEUTRALS: Chip[] = CHIPS.filter((c) => c.isN);
const CHROMATIC: Chip[] = CHIPS.filter((c) => !c.isN);

function chipMunsell(c: Chip): MunsellColor {
  return {
    hueValue: c.m[0],
    hueFamily: c.m[1],
    value: c.m[2],
    chroma: c.m[3],
    isNeutral: c.m[4],
  };
}

// ─── DB 검색 ───

function findExact(ncs: NcsCode): Chip | null {
  if (ncs.isNeutral) {
    return NEUTRALS.find((e) => e.bl === ncs.blackness) ?? null;
  }
  return CHROMATIC.find((e) => e.bl === ncs.blackness && e.ch === ncs.chromaticness && e.hue === ncs.hue) ?? null;
}

function findNearestByLab(targetLab: [number, number, number], pool: Chip[], k: number): { dE: number; chip: Chip }[] {
  const arr: { dE: number; chip: Chip }[] = [];
  for (const c of pool) {
    if (!c.lab) continue;
    const de = deltaE(targetLab, c.lab as [number, number, number]);
    arr.push({ dE: de, chip: c });
  }
  arr.sort((a, b) => a.dE - b.dE);
  return arr.slice(0, k);
}

// ─── NCS → 먼셀 (정방향) ───

export function convertNcs(ncs: NcsCode, mode: RenderMode): ConvertResult {
  // 직접 매칭
  const exact = findExact(ncs);
  if (exact) {
    let munsell = chipMunsell(exact);
    if (ncs.isNeutral) {
      munsell = {
        hueValue: 0, hueFamily: "N",
        value: munsell.value, chroma: 0, isNeutral: true,
      };
    }
    return finalizeConvert({
      ncs, ncsStr: normalizeNcs(ncs),
      munsell, source: "direct", confidence: 1.0,
      inputKind: "ncs", mode,
      nearestChipCode: exact.code,
      neighbors: [{ code: exact.code, munsellStr: formatMunsell(chipMunsell(exact)), weight: 1.0 }],
    });
  }

  if (ncs.isNeutral) return interpolateNeutral(ncs, mode);
  return interpolateChromatic(ncs, mode);
}

function interpolateNeutral(ncs: NcsCode, mode: RenderMode): ConvertResult {
  const target = ncs.blackness;
  const sorted = [...NEUTRALS].sort((a, b) => a.bl - b.bl);
  let lower: Chip | null = null;
  let upper: Chip | null = null;
  for (const e of sorted) {
    if (e.bl <= target) lower = e;
    if (e.bl >= target && !upper) upper = e;
  }

  let extrap = false;
  if (!lower) { lower = sorted[0]; upper = sorted[1] ?? lower; extrap = true; }
  else if (!upper) { upper = sorted[sorted.length - 1]; lower = sorted[sorted.length - 2] ?? upper; extrap = true; }

  let v: number;
  let t = 0;
  if (lower.bl === upper.bl) {
    v = lower.m[2];
  } else {
    t = (target - lower.bl) / (upper.bl - lower.bl);
    v = lower.m[2] * (1 - t) + upper.m[2] * t;
  }

  const munsell: MunsellColor = {
    hueValue: 0, hueFamily: "N",
    value: Math.round(v * 10) / 10, chroma: 0, isNeutral: true,
  };

  let confidence: number;
  let source: "direct" | "interpolated" | "extrapolated";
  if (extrap) { confidence = 0.5; source = "extrapolated"; }
  else {
    const dMin = Math.min(Math.abs(target - lower.bl), Math.abs(target - upper.bl));
    if (dMin === 0) { source = "direct"; confidence = 1.0; }
    else { source = "interpolated"; confidence = Math.max(0.7, 1.0 - dMin / 15.0); }
  }

  return finalizeConvert({
    ncs, ncsStr: normalizeNcs(ncs),
    munsell, source, confidence,
    inputKind: "ncs", mode,
    nearestChipCode: lower.code,
    neighbors: [
      { code: lower.code, munsellStr: formatMunsell(chipMunsell(lower)), weight: Math.round((1 - t) * 1000) / 1000 },
      { code: upper.code, munsellStr: formatMunsell(chipMunsell(upper)), weight: Math.round(t * 1000) / 1000 },
    ],
  });
}

function interpolateChromatic(ncs: NcsCode, mode: RenderMode): ConvertResult {
  const targetHp = ncsHueToPos(ncs.hue);
  const K = 10;

  // 거리 함수 (NCS 어트리뷰트 공간)
  const dist = (e: Chip) => {
    const dBl = (e.bl - ncs.blackness) / 10;
    const dCh = (e.ch - ncs.chromaticness) / 10;
    const dHue = hueCircleDistance(e.hp, targetHp) / 10;
    return Math.sqrt(dBl * dBl + dCh * dCh + (dHue * 1.5) * (dHue * 1.5));
  };

  const cands = CHROMATIC.slice().sort((a, b) => dist(a) - dist(b));
  const nearest = cands.slice(0, K);
  const ds = nearest.map(dist);

  if (ds[0] < 0.05) {
    const e = nearest[0];
    return finalizeConvert({
      ncs, ncsStr: normalizeNcs(ncs),
      munsell: chipMunsell(e), source: "direct", confidence: 1.0,
      inputKind: "ncs", mode,
      nearestChipCode: e.code,
      neighbors: [{ code: e.code, munsellStr: formatMunsell(chipMunsell(e)), weight: 1.0 }],
    });
  }

  // Lab IDW (p=2) — 인접 NCS 사이 부드러운 그라데이션
  const weights = ds.map((d) => 1.0 / (d ** 2 + 0.01));
  const wsum = weights.reduce((a, b) => a + b, 0);
  const wn = weights.map((w) => w / wsum);

  let L = 0, a = 0, b = 0;
  for (let i = 0; i < nearest.length; i++) {
    const lab = nearest[i].lab;
    if (!lab) continue;
    L += lab[0] * wn[i];
    a += lab[1] * wn[i];
    b += lab[2] * wn[i];
  }

  // Lab → Munsell (먼셀 표시용)
  const munsellEst = munsellFromInterpolation(nearest, wn, [L, a, b]);

  const source: "interpolated" | "extrapolated" = ds[0] > 2.0 ? "extrapolated" : "interpolated";
  const confidence = Math.max(0, Math.min(1, 1.0 - ds[0] / 5.0));

  // 표시용 가중치 (p=2)
  const dispW = ds.map((d) => 1.0 / (d ** 2 + 0.01));
  const dwsum = dispW.reduce((a, b) => a + b, 0);

  // 보간된 Lab 그대로 렌더링용으로 전달 (samhwa 모드 한정)
  // canonical은 finalizeConvert에서 ncsToLabCanonical로 계산
  const interpolatedLab: [number, number, number] = [L, a, b];

  return finalizeConvert({
    ncs, ncsStr: normalizeNcs(ncs),
    munsell: munsellEst, source, confidence,
    inputKind: "ncs", mode,
    nearestChipCode: nearest[0].code,
    forcedLab: mode === "samhwa" ? interpolatedLab : undefined,
    neighbors: nearest.slice(0, 5).map((e, i) => ({
      code: e.code,
      munsellStr: formatMunsell(chipMunsell(e)),
      weight: Math.round((dispW[i] / dwsum) * 1000) / 1000,
    })),
  });
}

function munsellFromInterpolation(
  nearest: Chip[],
  weights: number[],
  _lab: [number, number, number]
): MunsellColor {
  // Munsell V, C는 가중평균
  let v = 0, c = 0;
  const huePairs: [number, number][] = [];
  for (let i = 0; i < nearest.length; i++) {
    const m = chipMunsell(nearest[i]);
    v += m.value * weights[i];
    c += m.chroma * weights[i];
    huePairs.push([munsellHueContinuous(m), weights[i]]);
  }
  const { value: hv, family: hf } = interpMunsellHue(huePairs);
  return {
    hueValue: hv,
    hueFamily: hf,
    value: Math.round(v * 10) / 10,
    chroma: Math.round(c * 10) / 10,
    isNeutral: c < 0.3,
  };
}

// ─── 먼셀 → NCS (역방향) ───

export function convertMunsell(munsell: MunsellColor, mode: RenderMode): ConvertResult {
  const inputIsNeutral = munsell.isNeutral || munsell.chroma < 0.3;
  const targetLab = munsellEstimateLab(munsell, inputIsNeutral);

  let pool: Chip[];
  if (inputIsNeutral) pool = NEUTRALS;
  else pool = CHIPS;

  const nearest = findNearestByLab(targetLab, pool, 8);
  if (nearest.length === 0) throw new Error("DB가 비어있음");

  return buildReverseResult(munsell, nearest, mode, "munsell", inputIsNeutral, targetLab);
}

// ─── HEX/RGB → NCS ───

export function convertRgb(rgb: [number, number, number], mode: RenderMode, inputKind: SourceKind): ConvertResult {
  const targetLab = srgbToLab(rgb);
  const isNearN = Math.abs(targetLab[1]) < 1.5 && Math.abs(targetLab[2]) < 1.5;
  const pool: Chip[] = isNearN ? NEUTRALS : CHIPS;
  const nearest = findNearestByLab(targetLab, pool, 8);
  if (nearest.length === 0) throw new Error("DB가 비어있음");

  // 입력 RGB를 보존하기 위해 Lab 기준으로 NCS 추정
  return buildReverseResult(
    null,    // input munsell 없음
    nearest,
    mode,
    inputKind,
    isNearN,
    targetLab,
    rgb
  );
}

function buildReverseResult(
  inputMunsell: MunsellColor | null,
  nearest: { dE: number; chip: Chip }[],
  mode: RenderMode,
  inputKind: SourceKind,
  _isNeutralInput: boolean,
  targetLab: [number, number, number],
  inputRgb?: [number, number, number]
): ConvertResult {
  const best = nearest[0];
  const weights = nearest.map((n) => 1.0 / (n.dE ** 2 + 0.01));
  const wsum = weights.reduce((a, b) => a + b, 0);

  // NCS 코드는 DB에 실제 존재하는 가장 가까운 칩의 코드를 그대로 사용
  // (보간으로 만들어내지 않음 — 임의 NCS 생성 금지)
  let estimatedNcs: NcsCode;
  try {
    estimatedNcs = parseNcs(best.chip.code);
  } catch {
    estimatedNcs = parseNcs("S 5000-N");
  }
  const munsellOut = inputMunsell ?? chipMunsell(best.chip);
  void targetLab;

  let source: "direct" | "interpolated" | "extrapolated";
  let confidence: number;
  if (best.dE < 1.5) { source = "direct"; confidence = 1.0; }
  else if (best.dE < 5.0) { source = "interpolated"; confidence = Math.max(0.5, 1.0 - best.dE / 10); }
  else { source = "extrapolated"; confidence = Math.max(0, 1.0 - best.dE / 25); }

  return finalizeConvert({
    ncs: estimatedNcs,
    ncsStr: normalizeNcs(estimatedNcs),
    munsell: munsellOut,
    source, confidence,
    inputKind, mode,
    nearestChipCode: best.chip.code,
    nearestDE: best.dE,
    neighbors: nearest.slice(0, 5).map((n) => ({
      code: n.chip.code,
      munsellStr: formatMunsell(chipMunsell(n.chip)),
      weight: 1.0 / (n.dE ** 2 + 0.01) / wsum,
      dE: Math.round(n.dE * 100) / 100,
    })),
    forcedRgb: inputRgb,
    forcedLab: targetLab,
  });
}

function approxMunsellVFromLab(L: number): number {
  // 간이 근사: L ≈ V * 10
  return L / 10;
}

function munsellEstimateLab(m: MunsellColor, _isNeutral: boolean): [number, number, number] {
  // 입력 먼셀 → Lab. K개 가까운 chip의 Lab을 IDW 평균하여 부드럽게.
  if (m.isNeutral || m.chroma < 0.3) {
    // 중성: V 기준 두 인접 칩 선형 보간
    const sorted = [...NEUTRALS].sort((a, b) => a.m[2] - b.m[2]);
    let lower = sorted[0], upper = sorted[sorted.length - 1];
    for (const e of sorted) {
      if (e.m[2] <= m.value) lower = e;
      if (e.m[2] >= m.value) { upper = e; break; }
    }
    if (!lower.lab) return [m.value * 10, 0, 0];
    if (!upper.lab || lower === upper) return lower.lab as [number, number, number];
    const t = lower.m[2] === upper.m[2] ? 0 : (m.value - lower.m[2]) / (upper.m[2] - lower.m[2]);
    return [
      lower.lab[0] * (1 - t) + upper.lab[0] * t,
      lower.lab[1] * (1 - t) + upper.lab[1] * t,
      lower.lab[2] * (1 - t) + upper.lab[2] * t,
    ];
  }

  // 채도 있는 색: K=8 IDW
  const pairs = CHROMATIC
    .filter((c) => c.lab)
    .map((c) => ({ chip: c, d: munsellDistance(chipMunsell(c), m) }));
  pairs.sort((a, b) => a.d - b.d);
  const k = 8;
  const nearest = pairs.slice(0, k);
  if (nearest.length === 0) return [m.value * 10, 0, 0];

  // 정확 매칭
  if (nearest[0].d < 0.05) return nearest[0].chip.lab as [number, number, number];

  // IDW (p=2)
  const weights = nearest.map((n) => 1.0 / (n.d ** 2 + 0.01));
  const wsum = weights.reduce((a, b) => a + b, 0);
  let L = 0, a = 0, b = 0;
  for (let i = 0; i < nearest.length; i++) {
    const lab = nearest[i].chip.lab!;
    const w = weights[i] / wsum;
    L += lab[0] * w;
    a += lab[1] * w;
    b += lab[2] * w;
  }
  return [L, a, b];
}

function munsellDistance(a: MunsellColor, b: MunsellColor): number {
  if (a.isNeutral && b.isNeutral) return Math.abs(a.value - b.value);
  if (a.isNeutral || b.isNeutral) return Math.abs(a.value - b.value) + 5;
  const dh = Math.min(Math.abs(munsellHueContinuous(a) - munsellHueContinuous(b)),
                      100 - Math.abs(munsellHueContinuous(a) - munsellHueContinuous(b)));
  return Math.sqrt(dh * dh + (a.value - b.value) ** 2 * 4 + (a.chroma - b.chroma) ** 2);
}

// ─── 결과 마무리 (RGB, HEX, Lab 채우기, 모드 적용) ───

interface FinalInput {
  ncs: NcsCode;
  ncsStr: string;
  munsell: MunsellColor;
  source: "direct" | "interpolated" | "extrapolated";
  confidence: number;
  inputKind: SourceKind;
  mode: RenderMode;
  nearestChipCode?: string;
  nearestDE?: number;
  neighbors: Neighbor[];
  forcedRgb?: [number, number, number];
  forcedLab?: [number, number, number];
}

function finalizeConvert(input: FinalInput): ConvertResult {
  let rgb: [number, number, number] | null = null;
  let lab: [number, number, number] | null = null;

  // 결과 NCS가 측정값인지 추정값인지 파악
  const chip = CHIPS.find((c) => c.code === (input.nearestChipCode ?? input.ncsStr));
  const chipSource = chip?.src;

  if (input.forcedLab) {
    // 우선순위 1: 명시적으로 전달된 Lab (보간 결과 or 사용자 입력 색)
    lab = input.forcedLab;
    rgb = input.forcedRgb ?? labToSrgb(lab[0], lab[1], lab[2]);
  } else if (input.mode === "canonical") {
    // canonical: 알고리즘으로 Lab 계산
    const [L, a, b] = ncsToLabCanonical(input.ncs);
    lab = [L, a, b];
    rgb = labToSrgb(L, a, b);
  } else {
    // samhwa fallback: chip lab 사용 (정확 매칭 or 가장 가까운 chip)
    const exact = findExact(input.ncs);
    const baseChip = exact ?? CHIPS.find((c) => c.code === input.nearestChipCode);
    if (baseChip?.lab) {
      lab = baseChip.lab as [number, number, number];
      rgb = labToSrgb(lab[0], lab[1], lab[2]);
    }
  }

  const hex = rgb ? rgbToHex(rgb) : "";

  return {
    ncs: input.ncs,
    ncsStr: input.ncsStr,
    munsell: input.munsell,
    munsellStr: formatMunsell(input.munsell),
    rgb, hex, lab,
    source: input.source,
    confidence: input.confidence,
    inputKind: input.inputKind,
    nearestChipCode: input.nearestChipCode,
    nearestDE: input.nearestDE,
    neighbors: input.neighbors,
    mode: input.mode,
    chipSource,
  };
}

// ─── 통합 디스패처: 입력 텍스트 자동 감지 ───

export function autoConvert(text: string, mode: RenderMode = "samhwa"): ConvertResult {
  text = text.trim();
  if (!text) throw new Error("입력 필요");

  // HEX
  try {
    const rgb = parseHex(text);
    return convertRgb(rgb, mode, "hex");
  } catch { /* not hex */ }

  // RGB triplet
  try {
    const rgb = parseRgb(text);
    return convertRgb(rgb, mode, "rgb");
  } catch { /* not rgb */ }

  // NCS
  try {
    const ncs = parseNcs(text);
    return convertNcs(ncs, mode);
  } catch { /* not ncs */ }

  // Munsell
  const m = parseMunsell(text);
  return convertMunsell(m, mode);
}

// 명시적 소스 디스패처 (UI에서 어느 필드가 입력됐는지 알 때)
export function convertFrom(kind: SourceKind, text: string, mode: RenderMode = "samhwa"): ConvertResult {
  text = text.trim();
  switch (kind) {
    case "ncs":     return convertNcs(parseNcs(text), mode);
    case "munsell": return convertMunsell(parseMunsell(text), mode);
    case "hex":     return convertRgb(parseHex(text), mode, "hex");
    case "rgb":     return convertRgb(parseRgb(text), mode, "rgb");
    case "hsb": {
      const [h, s, b] = parseHsb(text);
      return convertRgb(hsbToRgb(h, s, b), mode, "hsb");
    }
    case "hsl": {
      const [h, s, l] = parseHsl(text);
      return convertRgb(hslToRgb(h, s, l), mode, "hsl");
    }
  }
}
