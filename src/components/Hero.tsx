"use client";

export default function Hero() {
  return (
    <section className="border-b border-display bg-white">
      <div className="max-w-7xl mx-auto px-6 sm:px-10 py-16 sm:py-24">
        {/* 메가 타이틀 */}
        <h1 className="display-xl text-display text-[18vw] sm:text-[14vw] lg:text-[160px] leading-[0.85]">
          HUELINK
        </h1>

        {/* 부제 */}
        <p className="mt-6 text-base sm:text-xl text-body max-w-2xl">
          NCS · Munsell · HEX · RGB 사이의 정확한 색채 변환.<br />
          삼화페인트 950칩 실측 데이터 기반.
        </p>

        {/* 통계 그리드 (에디토리얼) */}
        <div className="mt-14 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-10 border-t border-display pt-10">
          <Stat top="950+" bottom="측정된 칩" />
          <Stat top="4-way" bottom="양방향 변환" />
          <Stat top="ΔE ≈ 1.4" bottom="평균 색차 (지각 한계)" />
          <Stat top="100%" bottom="무료 · 한국어" />
        </div>
      </div>
    </section>
  );
}

function Stat({ top, bottom }: { top: string; bottom: string }) {
  return (
    <div>
      <div className="display-xl text-display text-4xl sm:text-5xl lg:text-6xl">{top}</div>
      <div className="mt-2 text-xs sm:text-sm text-muted">{bottom}</div>
    </div>
  );
}
