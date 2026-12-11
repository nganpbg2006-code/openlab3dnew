/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import { EclipseMode, Language } from '../kieu-du-lieu/mo-phong';
import { translations } from '../du-lieu/ban-dich';
import { AlertTriangle, Eye, Sparkles } from 'lucide-react';

interface EarthObserverViewProps {
  mode: EclipseMode;
  moonAngle: number;
  setMoonAngle: (angle: number) => void;
  moonInclination: number;
  language: Language;
}

export const EarthObserverView: React.FC<EarthObserverViewProps> = ({
  mode,
  moonAngle,
  setMoonAngle,
  moonInclination,
  language,
}) => {
  const t = translations[language];

  // Calculate sky alignment offset
  // For solar eclipse: alignment is at 0° (or 360°)
  // For lunar eclipse: alignment is at 180°
  const alignmentDelta = useMemo(() => {
    if (mode === 'solar_eclipse') {
      let d = moonAngle;
      if (d > 180) d -= 360;
      return d; // degrees away from direct center
    } else {
      return moonAngle - 180;
    }
  }, [mode, moonAngle]);

  // If inclination = 5°, add vertical displacement effect
  const verticalMiss = moonInclination > 0 ? 12 : 0;

  // Normalized eclipse coverage (0 to 1)
  const coverage = useMemo(() => {
    const absD = Math.abs(alignmentDelta);
    if (absD > 22) return 0;
    const base = Math.max(0, 1 - absD / 16);
    return Math.max(0, base - (verticalMiss > 0 ? 0.6 : 0));
  }, [alignmentDelta, verticalMiss]);

  const isTotality = coverage >= 0.95;
  const isPartial = coverage > 0.05 && coverage < 0.95;
  const isDiamondRing = coverage >= 0.90 && coverage < 0.95;

  // Quick preset jumpers for teachers/students
  const handleJumpToPhase = (phase: 'before' | 'partial' | 'totality' | 'after') => {
    const center = mode === 'solar_eclipse' ? 0 : 180;
    if (phase === 'before') setMoonAngle((center - 25 + 360) % 360);
    if (phase === 'partial') setMoonAngle((center - 8 + 360) % 360);
    if (phase === 'totality') setMoonAngle(center);
    if (phase === 'after') setMoonAngle((center + 18 + 360) % 360);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Sky Canvas Container */}
      <div className="relative w-full h-[380px] md:h-[440px] rounded-2xl overflow-hidden border border-slate-800 shadow-2xl flex items-center justify-center transition-colors duration-700 select-none">
        {mode === 'solar_eclipse' ? (
          /* SOLAR ECLIPSE SKY VIEW */
          <div
            className="absolute inset-0 transition-all duration-700 flex items-center justify-center overflow-hidden"
            style={{
              backgroundColor: isTotality
                ? '#030712'
                : isPartial
                ? `rgb(${Math.round(56 * (1 - coverage * 0.85))}, ${Math.round(189 * (1 - coverage * 0.85))}, ${Math.round(248 * (1 - coverage * 0.85))})`
                : '#38bdf8',
            }}
          >
            {/* Stars during Totality */}
            {isTotality && (
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-12 left-20 w-1.5 h-1.5 bg-white rounded-full opacity-90" />
                <div className="absolute top-28 right-36 w-2 h-2 bg-amber-200 rounded-full opacity-95" />
                <div className="absolute bottom-20 left-1/3 w-1 h-1 bg-white rounded-full opacity-80" />
                <div className="absolute top-1/4 left-1/2 w-1.5 h-1.5 bg-blue-100 rounded-full opacity-85" />
                <div className="absolute bottom-28 right-24 w-1.5 h-1.5 bg-white rounded-full opacity-70" />
              </div>
            )}

            {/* SOLAR CORONA (Vành nhật hoa) during Totality */}
            {isTotality && (
              <div className="absolute w-[360px] h-[360px] pointer-events-none flex items-center justify-center">
                {/* Corona glow rays */}
                <div
                  className="absolute inset-0 rounded-full"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(224,242,254,0.7) 35%, rgba(186,230,253,0.3) 65%, transparent 80%)',
                    filter: 'blur(10px)',
                  }}
                />
                <div
                  className="absolute w-[440px] h-[440px] rounded-full opacity-50"
                  style={{
                    background:
                      'radial-gradient(ellipse at center, rgba(254,240,138,0.5) 0%, rgba(251,191,36,0.2) 40%, transparent 70%)',
                    transform: 'rotate(35deg)',
                    filter: 'blur(16px)',
                  }}
                />
              </div>
            )}

            {/* SUN DISK */}
            <div className="relative w-44 h-44 rounded-full bg-gradient-to-br from-amber-100 via-amber-400 to-amber-600 shadow-[0_0_80px_rgba(251,191,36,0.9)] flex items-center justify-center">
              {/* MOON SILHOUETTE PASSING IN FRONT OF SUN */}
              <div
                className="absolute w-44 h-44 rounded-full bg-slate-950 transition-transform duration-100"
                style={{
                  transform: `translate(${-alignmentDelta * 9}px, ${verticalMiss}px)`,
                  boxShadow: isTotality ? '0 0 20px rgba(0,0,0,0.9)' : 'none',
                }}
              />

              {/* Diamond Ring Flare */}
              {isDiamondRing && (
                <div
                  className="absolute w-6 h-6 rounded-full bg-white shadow-[0_0_35px_#ffffff]"
                  style={{
                    top: '10px',
                    right: alignmentDelta > 0 ? '12px' : 'auto',
                    left: alignmentDelta <= 0 ? '12px' : 'auto',
                  }}
                />
              )}
            </div>

            {/* Horizon silhouette */}
            <div className="absolute bottom-0 inset-x-0 h-16 bg-gradient-to-t from-slate-950 to-transparent pointer-events-none" />
          </div>
        ) : (
          /* LUNAR ECLIPSE SKY VIEW */
          <div className="absolute inset-0 bg-slate-950 flex items-center justify-center overflow-hidden">
            {/* Night Stars */}
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute top-10 left-16 w-1 h-1 bg-white/70 rounded-full" />
              <div className="absolute top-24 left-1/4 w-1.5 h-1.5 bg-amber-100/90 rounded-full" />
              <div className="absolute top-16 right-32 w-1.5 h-1.5 bg-white/80 rounded-full" />
              <div className="absolute bottom-32 left-20 w-1 h-1 bg-slate-200/60 rounded-full" />
              <div className="absolute top-36 right-1/4 w-1 h-1 bg-blue-100/80 rounded-full" />
              <div className="absolute bottom-20 right-28 w-1.5 h-1.5 bg-white/90 rounded-full" />
            </div>

            {/* MOON DISK */}
            <div
              className="relative w-44 h-44 rounded-full overflow-hidden transition-all duration-700 flex items-center justify-center"
              style={{
                backgroundColor: isTotality
                  ? '#991b1b'
                  : '#e2e8f0',
                boxShadow: isTotality
                  ? '0 0 50px rgba(239,68,68,0.7), inset 0 0 25px rgba(127,29,29,0.9)'
                  : '0 0 60px rgba(226,232,240,0.5)',
              }}
            >
              {/* Moon Craters Texture */}
              <div className="absolute inset-0 opacity-40 mix-blend-multiply pointer-events-none">
                <div className="absolute top-6 left-8 w-10 h-10 rounded-full bg-slate-600/40" />
                <div className="absolute top-16 right-10 w-14 h-12 rounded-full bg-slate-700/50" />
                <div className="absolute bottom-8 left-14 w-16 h-14 rounded-full bg-slate-700/45" />
                <div className="absolute bottom-12 right-12 w-8 h-8 rounded-full bg-slate-600/35" />
              </div>

              {/* Blood Moon Rayleigh Glow Filter */}
              {isTotality && (
                <div className="absolute inset-0 bg-gradient-to-br from-amber-600/30 via-red-600/60 to-red-950/80 pointer-events-none" />
              )}

              {/* EARTH SHADOW IN LUNAR ECLIPSE (curved circular shadow) */}
              {!isTotality && (
                <div
                  className="absolute w-56 h-56 rounded-full bg-slate-950/85 pointer-events-none transition-transform duration-100"
                  style={{
                    transform: `translate(${-alignmentDelta * 9}px, ${verticalMiss}px)`,
                  }}
                />
              )}
            </div>

            {/* Earth atmosphere silhouette at bottom */}
            <div className="absolute bottom-0 inset-x-0 h-16 bg-gradient-to-t from-slate-950 via-slate-900/60 to-transparent pointer-events-none" />
          </div>
        )}

        {/* Phase Description Badge Overlay */}
        <div className="absolute bottom-4 inset-x-4 md:inset-x-8 flex justify-center pointer-events-none">
          <div className="bg-slate-950/85 backdrop-blur-md px-4 py-2.5 rounded-xl border border-slate-700/70 text-center max-w-xl shadow-xl">
            <span className="text-xs md:text-sm font-medium text-slate-100 leading-snug">
              {mode === 'solar_eclipse' ? (
                isTotality ? (
                  <span className="text-amber-300 font-semibold flex items-center justify-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                    {t.observer_solar_totality}
                  </span>
                ) : isDiamondRing ? (
                  <span className="text-sky-200">{t.observer_solar_diamond}</span>
                ) : isPartial ? (
                  <span className="text-slate-200">{t.observer_solar_partial}</span>
                ) : (
                  <span className="text-slate-300">{t.observer_solar_none}</span>
                )
              ) : isTotality ? (
                <span className="text-red-300 font-semibold flex items-center justify-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-red-400 shrink-0" />
                  {t.observer_lunar_totality}
                </span>
              ) : isPartial ? (
                <span className="text-slate-200">{t.observer_lunar_partial}</span>
              ) : (
                <span className="text-slate-300">{t.observer_lunar_none}</span>
              )}
            </span>
          </div>
        </div>

        {/* Quick Phase Navigation Buttons (Top-Right inside observer stage) */}
        <div className="absolute top-4 right-4 flex items-center gap-1.5 bg-slate-900/80 backdrop-blur-md p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => handleJumpToPhase('before')}
            className="px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Bắt đầu
          </button>
          <button
            onClick={() => handleJumpToPhase('partial')}
            className="px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Một phần
          </button>
          <button
            onClick={() => handleJumpToPhase('totality')}
            className="px-2.5 py-1 text-xs font-medium text-amber-300 bg-amber-950/60 border border-amber-600/40 rounded-lg hover:bg-amber-900/60 transition-colors whitespace-nowrap"
          >
            Toàn phần
          </button>
          <button
            onClick={() => handleJumpToPhase('after')}
            className="px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Kết thúc
          </button>
        </div>
      </div>

      {/* Safety Warning Card (Crucial for Science 7 curriculum) */}
      <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-600/40 flex items-start gap-3.5">
        <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="flex flex-col gap-1 text-xs text-amber-200">
          <div className="font-semibold text-amber-300 flex items-center gap-2">
            <span>{t.safety_warning_title}</span>
            <span className="text-[10px] bg-amber-900/80 text-amber-200 px-2 py-0.5 rounded border border-amber-700/60">
              ISO 12312-2
            </span>
          </div>
          <p className="leading-relaxed text-amber-200/90">{t.safety_warning_body}</p>
        </div>
      </div>
    </div>
  );
};
