// RGB / HEX / Lab 색공간 변환
// colorjs.io 기반 + 직접 구현 (NCS canonical 모드용)

import Color from "colorjs.io";
import type { NcsCode } from "./types";
import { ncsHueToPos } from "./ncs";

// ─── 파서 ───

const HEX_RE = /^\s*#?([0-9A-Fa-f]{6})\s*$/;
const RGB_RE = /^\s*(\d{1,3})\s*[,\s/·]\s*(\d{1,3})\s*[,\s/·]\s*(\d{1,3})\s*$/;

export function parseHex(text: string): [number, number, number] {
  const m = HEX_RE.exec(text);
  if (!m) throw new Error(`HEX 형식 인식 실패: '${text}'`);
  const h = m[1];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

export function parseRgb(text: string): [number, number, number] {
  const m = RGB_RE.exec(text);
  if (!m) throw new Error(`RGB 형식 인식 실패: '${text}'`);
  const rgb: [number, number, number] = [+m[1], +m[2], +m[3]];
  for (const v of rgb) {
    if (v < 0 || v > 255) throw new Error(`RGB 범위 오류: ${rgb}`);
  }
  return rgb;
}

export function rgbToHex(rgb: [number, number, number]): string {
  return `#${rgb.map((v) => v.toString(16).padStart(2, "0").toUpperCase()).join("")}`;
}

// ─── HSB / HSL 파싱 ───

const HSL_RE = /^\s*(\d{1,3}(?:\.\d+)?)\s*°?\s*[,\s/]\s*(\d{1,3}(?:\.\d+)?)\s*%?\s*[,\s/]\s*(\d{1,3}(?:\.\d+)?)\s*%?\s*$/;

export function parseHsb(text: string): [number, number, number] {
  const m = HSL_RE.exec(text);
  if (!m) throw new Error(`HSB 형식 인식 실패: '${text}'`);
  const [h, s, b] = [parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3])];
  if (h < 0 || h > 360 || s < 0 || s > 100 || b < 0 || b > 100)
    throw new Error(`HSB 범위 오류: H 0-360°, S/B 0-100%`);
  return [h, s, b];
}

export function parseHsl(text: string): [number, number, number] {
  const m = HSL_RE.exec(text);
  if (!m) throw new Error(`HSL 형식 인식 실패: '${text}'`);
  const [h, s, l] = [parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3])];
  if (h < 0 || h > 360 || s < 0 || s > 100 || l < 0 || l > 100)
    throw new Error(`HSL 범위 오류: H 0-360°, S/L 0-100%`);
  return [h, s, l];
}

// ─── RGB ↔ HSB (HSV) ───

export function rgbToHsb(rgb: [number, number, number]): [number, number, number] {
  const r = rgb[0] / 255, g = rgb[1] / 255, b = rgb[2] / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return [h, s * 100, max * 100];
}

export function hsbToRgb(h: number, s: number, b: number): [number, number, number] {
  s = s / 100; b = b / 100;
  const c = b * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = b - c;
  let r1 = 0, g1 = 0, b1 = 0;
  if (h < 60) { r1 = c; g1 = x; }
  else if (h < 120) { r1 = x; g1 = c; }
  else if (h < 180) { g1 = c; b1 = x; }
  else if (h < 240) { g1 = x; b1 = c; }
  else if (h < 300) { r1 = x; b1 = c; }
  else { r1 = c; b1 = x; }
  return [
    Math.round((r1 + m) * 255),
    Math.round((g1 + m) * 255),
    Math.round((b1 + m) * 255),
  ];
}

// ─── RGB ↔ HSL ───

export function rgbToHsl(rgb: [number, number, number]): [number, number, number] {
  const r = rgb[0] / 255, g = rgb[1] / 255, b = rgb[2] / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return [h, s * 100, l * 100];
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  s = s / 100; l = l / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r1 = 0, g1 = 0, b1 = 0;
  if (h < 60) { r1 = c; g1 = x; }
  else if (h < 120) { r1 = x; g1 = c; }
  else if (h < 180) { g1 = c; b1 = x; }
  else if (h < 240) { g1 = x; b1 = c; }
  else if (h < 300) { r1 = x; b1 = c; }
  else { r1 = c; b1 = x; }
  return [
    Math.round((r1 + m) * 255),
    Math.round((g1 + m) * 255),
    Math.round((b1 + m) * 255),
  ];
}

// ─── 색공간 변환 (colorjs.io) ───

export function srgbToLab(rgb: [number, number, number]): [number, number, number] {
  const c = new Color("srgb", [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255]);
  const lab = c.to("lab");
  return [lab.coords[0] ?? 0, lab.coords[1] ?? 0, lab.coords[2] ?? 0];
}

export function labToSrgb(L: number, a: number, b: number): [number, number, number] {
  const c = new Color("lab", [L, a, b]);
  const srgb = c.to("srgb");
  const [r, g, bl] = srgb.coords;
  return [
    Math.max(0, Math.min(255, Math.round((r ?? 0) * 255))),
    Math.max(0, Math.min(255, Math.round((g ?? 0) * 255))),
    Math.max(0, Math.min(255, Math.round((bl ?? 0) * 255))),
  ];
}

export function deltaE(
  lab1: [number, number, number],
  lab2: [number, number, number]
): number {
  return Math.sqrt(
    (lab1[0] - lab2[0]) ** 2 + (lab1[1] - lab2[1]) ** 2 + (lab1[2] - lab2[2]) ** 2
  );
}

// ─── NCS 원본 모드: Hering opponent 알고리즘 ───

const UNIQUE_HUE_LAB: Record<string, [number, number, number]> = {
  Y: [88.0, -2.0, 92.0],
  R: [50.0, 76.0, 50.0],
  B: [38.0, 8.0, -56.0],
  G: [62.0, -68.0, 32.0],
};
const L_WHITE = 96.0;
const L_BLACK = 12.0;

function hueToYrbg(hue: string): Record<string, number> {
  if (["Y", "R", "B", "G"].includes(hue)) return { [hue]: 1.0 };
  const m = /^([YRBG])(\d{1,2})([YRBG])$/.exec(hue);
  if (!m) return { Y: 1.0 };
  const [, base, pctStr, target] = m;
  const pct = parseInt(pctStr, 10);
  return { [base]: (100 - pct) / 100, [target]: pct / 100 };
}

export function ncsToLabCanonical(ncs: NcsCode): [number, number, number] {
  if (ncs.isNeutral) {
    const s = ncs.blackness / 100;
    return [L_WHITE * (1 - s) + L_BLACK * s, 0, 0];
  }

  const s = ncs.blackness / 100;
  const c = ncs.chromaticness / 100;
  const w = Math.max(0, 1 - s - c);

  const parts = hueToYrbg(ncs.hue);
  let Lc = 0, ac = 0, bc = 0;
  for (const [h, f] of Object.entries(parts)) {
    const [Lh, ah, bh] = UNIQUE_HUE_LAB[h];
    Lc += Lh * f;
    ac += ah * f;
    bc += bh * f;
  }

  const L = c * Lc + w * L_WHITE + s * L_BLACK;
  return [L, c * ac, c * bc];
}
