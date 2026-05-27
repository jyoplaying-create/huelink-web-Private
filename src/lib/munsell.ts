// Munsell 코드 파싱·포맷
import type { MunsellColor } from "./types";

export const MUNSELL_HUE_FAMILIES = ["R", "YR", "Y", "GY", "G", "BG", "B", "PB", "P", "RP"];

const MUNSELL_RE = /^\s*(\d{1,2}(?:\.\d+)?)\s*(R|YR|Y|GY|G|BG|B|PB|P|RP)\s+(\d{1,2}(?:\.\d+)?)\s*\/\s*(\d{1,2}(?:\.\d+)?)\s*$/i;
const MUNSELL_N_RE = /^\s*N\s*(\d{1,2}(?:\.\d+)?)\s*(?:\/\s*0+(?:\.0+)?)?\s*$/i;

export function parseMunsell(text: string): MunsellColor {
  const t = text.trim();

  const mn = MUNSELL_N_RE.exec(t);
  if (mn) {
    return {
      hueValue: 0,
      hueFamily: "N",
      value: parseFloat(mn[1]),
      chroma: 0,
      isNeutral: true,
    };
  }

  const m = MUNSELL_RE.exec(t);
  if (!m) throw new Error(`먼셀 형식 인식 실패: '${text}'`);
  return {
    hueValue: parseFloat(m[1]),
    hueFamily: m[2].toUpperCase(),
    value: parseFloat(m[3]),
    chroma: parseFloat(m[4]),
    isNeutral: false,
  };
}

export function formatMunsell(m: MunsellColor): string {
  if (m.isNeutral || m.chroma < 0.3) {
    return `N ${m.value.toFixed(1).replace(/\.0$/, "")}`;
  }
  return `${m.hueValue.toFixed(1)}${m.hueFamily} ${m.value.toFixed(1)}/${m.chroma.toFixed(1)}`;
}

export function munsellHueContinuous(m: MunsellColor): number {
  if (m.isNeutral) return 0;
  const idx = MUNSELL_HUE_FAMILIES.indexOf(m.hueFamily);
  if (idx < 0) return 0;
  return idx * 10 + m.hueValue;
}

export function munsellFromContinuous(huePos: number, value: number, chroma: number): MunsellColor {
  const hp = ((huePos % 100) + 100) % 100;
  let famIdx = Math.floor(hp / 10) % 10;
  let hv = hp - famIdx * 10;
  if (hv < 0.05) {
    hv = 10.0;
    famIdx = (famIdx - 1 + 10) % 10;
  }
  return {
    hueValue: Math.round(hv * 10) / 10,
    hueFamily: MUNSELL_HUE_FAMILIES[famIdx],
    value: Math.round(value * 10) / 10,
    chroma: Math.round(chroma * 10) / 10,
    isNeutral: chroma < 0.3,
  };
}

// 원형 가중평균 (Munsell hue 보간용)
export function interpMunsellHue(items: [number, number][]): { value: number; family: string } {
  let sin = 0, cos = 0;
  for (const [h, w] of items) {
    const rad = (h / 100) * 2 * Math.PI;
    sin += Math.sin(rad) * w;
    cos += Math.cos(rad) * w;
  }
  if (sin === 0 && cos === 0) return { value: 5.0, family: "R" };
  const rad = Math.atan2(sin, cos);
  const pos = (((rad / (2 * Math.PI)) * 100) + 100) % 100;
  let famIdx = Math.floor(pos / 10) % 10;
  let hv = pos - famIdx * 10;
  if (hv < 0.05) {
    hv = 10.0;
    famIdx = (famIdx - 1 + 10) % 10;
  }
  return { value: Math.round(hv * 10) / 10, family: MUNSELL_HUE_FAMILIES[famIdx] };
}
