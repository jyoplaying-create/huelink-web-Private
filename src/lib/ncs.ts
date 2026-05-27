// NCS 코드 파싱·포맷
import type { NcsCode } from "./types";

// NCS hue circle (시계방향, Y=0 R=100 B=200 G=300)
export const NCS_HUE_ORDER = [
  "Y", "Y10R", "Y20R", "Y30R", "Y40R", "Y50R", "Y60R", "Y70R", "Y80R", "Y90R",
  "R", "R10B", "R20B", "R30B", "R40B", "R50B", "R60B", "R70B", "R80B", "R90B",
  "B", "B10G", "B20G", "B30G", "B40G", "B50G", "B60G", "B70G", "B80G", "B90G",
  "G", "G10Y", "G20Y", "G30Y", "G40Y", "G50Y", "G60Y", "G70Y", "G80Y", "G90Y",
];

export const NCS_HUE_TO_POS: Record<string, number> = Object.fromEntries(
  NCS_HUE_ORDER.map((h, i) => [h, i * 10])
);

export function ncsHueToPos(hue: string): number {
  if (hue in NCS_HUE_TO_POS) return NCS_HUE_TO_POS[hue];
  const m = /^([YRBG])(\d{1,2})([YRBG])$/.exec(hue);
  if (m) {
    const [, base, pct] = m;
    return NCS_HUE_TO_POS[base] + parseInt(pct, 10);
  }
  return 0;
}

export function hueCircleDistance(a: number, b: number, total = 400): number {
  const d = Math.abs(a - b) % total;
  return Math.min(d, total - d);
}

// ─── 파서 ───

const NCS_RE = /^\s*(?:S\s*)?(\d{2})\s*(\d{2})\s*-?\s*([A-Za-z][A-Za-z0-9]*)\s*$/;
const NCS_NEUTRAL_RE = /^\s*(?:S\s*)?(\d{2})\s*00\s*-?\s*N\s*$/i;
const NCS_PURE_N_RE = /^\s*N\s*(\d{1,2}(?:\.\d+)?)\s*$/i;
const SAMHWA_S_RE = /^\s*SH\s*S\s*(\d{2})(\d{2})\s*-?\s*([A-Za-z][A-Za-z0-9]*)\s*$/i;

export function parseNcs(text: string): NcsCode {
  const t = text.trim().toUpperCase();

  // 삼화 SH S 표기
  let m = SAMHWA_S_RE.exec(t);
  if (m) return buildNcs(+m[1], +m[2], m[3], text);

  // 중성색 명시 (00-N)
  m = NCS_NEUTRAL_RE.exec(t);
  if (m) {
    return {
      blackness: parseInt(m[1], 10),
      chromaticness: 0,
      hue: "N",
      isNeutral: true,
      raw: text,
    };
  }

  // 먼셀식 약식 (N5)
  m = NCS_PURE_N_RE.exec(t);
  if (m) {
    const v = parseFloat(m[1]);
    const bl = Math.max(0, Math.min(95, Math.round(((9.5 - v) / 9.5) * 95)));
    return { blackness: bl, chromaticness: 0, hue: "N", isNeutral: true, raw: text };
  }

  // 표준 NCS
  m = NCS_RE.exec(t);
  if (m) return buildNcs(+m[1], +m[2], m[3], text);

  throw new Error(`NCS 형식 인식 실패: '${text}'`);
}

function buildNcs(bl: number, ch: number, hue: string, raw: string): NcsCode {
  hue = hue.toUpperCase();
  if (hue === "N") return { blackness: bl, chromaticness: 0, hue, isNeutral: true, raw };

  // 비표준 hue (Y15R 등) 도 그대로 보존
  if (!(hue in NCS_HUE_TO_POS) && !/^[YRBG]\d{1,2}[YRBG]$/.test(hue)) {
    throw new Error(`알 수 없는 NCS hue: '${hue}'`);
  }
  return { blackness: bl, chromaticness: ch, hue, isNeutral: false, raw };
}

export function normalizeNcs(ncs: NcsCode): string {
  if (ncs.isNeutral) return `S ${pad2(ncs.blackness)}00-N`;
  return `S ${pad2(ncs.blackness)}${pad2(ncs.chromaticness)}-${ncs.hue}`;
}

function pad2(n: number): string {
  const i = Math.max(0, Math.min(99, Math.round(n)));
  return i < 10 ? `0${i}` : `${i}`;
}

// 삼화 NCS 950 DB에 실제로 존재하는 어트리뷰트 그리드
// (NCS Atlas 표준: 5단위 기본 + 02, 03, 04, 06, 07, 08, 09 등 미세 변형 포함)
const STANDARD_BL = [3, 5, 6, 8, 9, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90];
const STANDARD_CH = [2, 3, 4, 5, 7, 10, 15, 20, 30, 40, 50, 55, 60, 65, 70, 75, 80, 85];

function snapToGrid(val: number, grid: number[]): number {
  let best = grid[0];
  let bestDist = Math.abs(val - grid[0]);
  for (const g of grid) {
    const d = Math.abs(val - g);
    if (d < bestDist) { bestDist = d; best = g; }
  }
  return best;
}

// 실수 어트리뷰트 → 표준 NCS 코드 문자열
// 표준 NCS Atlas에 실제 존재하는 그리드값으로 스냅 (S 1502-Y 같은 미세 변형 포함)
export function formatNcsEstimate(
  blackness: number,
  chromaticness: number,
  huePos: number,
  isNeutral: boolean
): string {
  const bl = snapToGrid(blackness, STANDARD_BL);
  if (isNeutral || chromaticness < 1.5) return `S ${pad2(bl)}00-N`;

  const ch = snapToGrid(chromaticness, STANDARD_CH);

  // hue: 10단위 스냅
  let hp = ((Math.round(huePos / 10) * 10) % 400 + 400) % 400;
  let quad = Math.floor(hp / 100);
  let pct = Math.round(hp - quad * 100);
  if (pct >= 100) {
    pct = 0;
    quad = (quad + 1) % 4;
  }
  const bases = ["Y", "R", "B", "G"];
  const targets = ["R", "B", "G", "Y"];
  const base = bases[quad];
  const target = targets[quad];
  if (pct === 0) return `S ${pad2(bl)}${pad2(ch)}-${base}`;
  return `S ${pad2(bl)}${pad2(ch)}-${base}${pct}${target}`;
}
