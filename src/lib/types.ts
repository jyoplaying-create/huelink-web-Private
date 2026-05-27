// HUELINK 공용 타입 정의

export interface NcsCode {
  blackness: number;
  chromaticness: number;
  hue: string;          // 'Y10R' 등, 중성색은 'N'
  isNeutral: boolean;
  raw: string;
}

export interface MunsellColor {
  hueValue: number;     // 예: 4.9
  hueFamily: string;    // 'R' | 'YR' | 'Y' | ... | 'N'
  value: number;        // V
  chroma: number;       // C
  isNeutral: boolean;
}

export interface Chip {
  code: string;         // 'S 1050-Y90R'
  bl: number;
  ch: number;
  hue: string;
  isN: boolean;
  hp: number;           // hue_pos (0-400) or -1 if neutral
  m: [number, string, number, number, boolean];  // [h, family, v, c, isNeutral]
  lab: [number, number, number] | null;
  src?: "measured" | "estimated";  // 측정값 vs IDW 추정값
}

export type SourceKind = "ncs" | "munsell" | "hex" | "rgb" | "hsb" | "hsl";

export type RenderMode = "samhwa" | "canonical";

export type ConfidenceTag = "direct" | "interpolated" | "extrapolated";

export interface Neighbor {
  code: string;
  munsellStr: string;
  weight: number;
  dE?: number;
}

export interface ConvertResult {
  // 모든 표현
  ncs: NcsCode;
  ncsStr: string;
  munsell: MunsellColor;
  munsellStr: string;
  rgb: [number, number, number] | null;
  hex: string;
  lab: [number, number, number] | null;

  source: ConfidenceTag;
  confidence: number;
  inputKind: SourceKind;        // 사용자가 입력한 종류
  nearestChipCode?: string;
  nearestDE?: number;
  neighbors: Neighbor[];
  mode: RenderMode;
  chipSource?: "measured" | "estimated";  // 결과 NCS가 측정 칩인지 추정 칩인지
}
