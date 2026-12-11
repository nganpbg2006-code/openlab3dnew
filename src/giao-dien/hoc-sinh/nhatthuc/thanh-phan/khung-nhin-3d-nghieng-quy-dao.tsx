/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect, useState } from 'react';
import { Language } from '../kieu-du-lieu/mo-phong';
import { translations } from '../du-lieu/ban-dich';
import { OrbitalTiltScene3D, TiltSceneLabels } from '../mo-hinh-3d/canh-3d-nghieng-quy-dao';
import { RotateCw, CheckCircle2, Compass } from 'lucide-react';

interface OrbitalTilt3DViewProps {
  language: Language;
  moonInclination: number;
  setMoonInclination: (val: number) => void;
}

export const OrbitalTilt3DView: React.FC<OrbitalTilt3DViewProps> = ({
  language,
  moonInclination,
  setMoonInclination,
}) => {
  const t = translations[language];
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<OrbitalTiltScene3D | null>(null);

  // 0° = Eclipse Season (Line of Nodes points toward Sun), 90° = Non-eclipse season (nodes perpendicular)
  const [nodeAngleDeg, setNodeAngleDeg] = useState<number>(65);

  // Direct DOM refs for 60fps projected 3D labels
  const earthLblRef = useRef<HTMLDivElement | null>(null);
  const moonLblRef = useRef<HTMLDivElement | null>(null);
  const ascLblRef = useRef<HTMLDivElement | null>(null);
  const descLblRef = useRef<HTMLDivElement | null>(null);
  const sunDirLblRef = useRef<HTMLDivElement | null>(null);

  // Default to 5.14° when opening this dedicated 3D inclination explorer if currently 0
  useEffect(() => {
    if (moonInclination === 0) {
      setMoonInclination(5.14);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const place = (
      node: HTMLDivElement | null,
      pos: { x: number; y: number; visible: boolean }
    ) => {
      if (!node) return;
      if (!pos.visible) {
        node.style.opacity = '0';
        return;
      }
      node.style.opacity = '1';
      node.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%)`;
    };

    const scene = new OrbitalTiltScene3D(
      el,
      { moonInclination: moonInclination || 5.14, nodeAngleDeg },
      (labels: TiltSceneLabels) => {
        place(earthLblRef.current, labels.earth);
        place(moonLblRef.current, labels.moon);
        place(ascLblRef.current, labels.ascNode);
        place(descLblRef.current, labels.descNode);
        place(sunDirLblRef.current, labels.sunDir);
      }
    );
    sceneRef.current = scene;

    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneRef.current?.updateConfig({ moonInclination, nodeAngleDeg });
  }, [moonInclination, nodeAngleDeg]);

  // Eclipse season occurs when Line of Nodes is within ~18° of Sun-Earth axis (0° or 180°)
  const isEclipseSeason =
    moonInclination === 0 ||
    nodeAngleDeg <= 18 ||
    nodeAngleDeg >= 162;

  return (
    <div className="flex flex-col gap-6">
      {/* Real Three.js 3D Interactive Stage */}
      <div className="relative w-full h-[460px] md:h-[520px] bg-[#040711] rounded-2xl overflow-hidden border border-slate-800 shadow-2xl select-none">
        <div ref={mountRef} className="w-full h-full" />

        {/* Projected 3D Labels */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div
            ref={earthLblRef}
            className="absolute top-0 left-0 text-xs font-semibold text-sky-300 whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]"
            style={{ opacity: 0 }}
          >
            {t.earth}
          </div>
          <div
            ref={moonLblRef}
            className="absolute top-0 left-0 text-xs font-semibold text-amber-200 whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]"
            style={{ opacity: 0 }}
          >
            {t.moon}
          </div>
          <div
            ref={ascLblRef}
            className="absolute top-0 left-0 text-[11px] font-semibold text-rose-300 bg-[#0b1120]/90 px-2 py-0.5 rounded border border-rose-500/40 whitespace-nowrap"
            style={{ opacity: 0 }}
          >
            {t.ascending_node}
          </div>
          <div
            ref={descLblRef}
            className="absolute top-0 left-0 text-[11px] font-semibold text-rose-300 bg-[#0b1120]/90 px-2 py-0.5 rounded border border-rose-500/40 whitespace-nowrap"
            style={{ opacity: 0 }}
          >
            {t.descending_node}
          </div>
          <div
            ref={sunDirLblRef}
            className="absolute top-0 left-0 text-[11px] font-semibold text-amber-300 bg-[#0b1120]/90 px-2 py-0.5 rounded border border-amber-500/40 whitespace-nowrap"
            style={{ opacity: 0 }}
          >
            {t.sunlight_direction}
          </div>
        </div>

        {/* Top-Left Concept Callout (solid rgba surface, no backdrop-blur over WebGL) */}
        <div className="absolute top-4 left-4 max-w-sm bg-[#0b1120]/95 p-3.5 rounded-xl border border-slate-800 text-xs text-slate-300 pointer-events-none z-10">
          <div className="font-semibold text-slate-100 mb-1">{t.tilt_heading}</div>
          <p className="leading-relaxed text-slate-400">{t.tilt_desc}</p>
        </div>

        {/* Top-Right Inclination Mode Switcher */}
        <div className="absolute top-4 right-4 z-10 bg-[#0b1120]/95 p-1.5 rounded-xl border border-slate-800 flex flex-col gap-1 shadow-lg">
          <button
            onClick={() => setMoonInclination(5.14)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors flex items-center justify-between gap-3 whitespace-nowrap ${
              moonInclination > 0
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>{t.inclination_real}</span>
            {moonInclination > 0 && <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />}
          </button>
          <button
            onClick={() => setMoonInclination(0)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors flex items-center justify-between gap-3 whitespace-nowrap ${
              moonInclination === 0
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>{t.inclination_ideal}</span>
            {moonInclination === 0 && <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />}
          </button>
        </div>

        {/* Bottom-Left 3D Interaction Hint */}
        <div className="absolute bottom-4 left-4 bg-[#0b1120]/90 px-3 py-1.5 rounded-lg border border-slate-800 text-[11px] text-slate-400 flex items-center gap-2 pointer-events-none z-10">
          <RotateCw className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>{t.drag_hint}</span>
        </div>
      </div>

      {/* Interactive Node Alignment / Season Controller */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <Compass className="w-4 h-4 text-amber-400" />
            <span>{t.node_season_label}:</span>
            <span className="tabular-numbers text-amber-400">{nodeAngleDeg}°</span>
          </div>

          <div
            className={`text-xs font-medium px-3 py-1 rounded-lg border ${
              isEclipseSeason
                ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                : 'bg-indigo-950/70 border-indigo-500/40 text-indigo-200'
            }`}
          >
            {isEclipseSeason ? t.node_season_eclipse : t.node_season_miss}
          </div>
        </div>

        <input
          type="range"
          min="0"
          max="180"
          step="1"
          value={nodeAngleDeg}
          onChange={(e) => setNodeAngleDeg(Number(e.target.value))}
          className="w-full accent-amber-500 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
        />

        <div className="flex justify-between text-[11px] text-slate-400">
          <button
            onClick={() => setNodeAngleDeg(0)}
            className="hover:text-emerald-300 transition-colors"
          >
            0° ({language === 'vi' ? 'Mùa thực — Trùng điểm nút' : 'Eclipse Season'})
          </button>
          <button
            onClick={() => setNodeAngleDeg(90)}
            className="hover:text-indigo-300 transition-colors"
          >
            90° ({language === 'vi' ? 'Không có thực — Lệch cực đại' : 'Max Vertical Miss'})
          </button>
          <button
            onClick={() => setNodeAngleDeg(180)}
            className="hover:text-emerald-300 transition-colors"
          >
            180° ({language === 'vi' ? 'Mùa thực — Sau 6 tháng' : 'Eclipse Season (6 mo)'})
          </button>
        </div>
      </div>

      {/* Legend & Scientific Explanations */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col gap-1.5">
          <div className="font-semibold text-sky-400 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
            <span>{t.ecliptic_plane}</span>
          </div>
          <p className="text-slate-400 leading-relaxed">
            {language === 'vi'
              ? 'Mặt phẳng hoàng đạo là mặt phẳng chứa quỹ đạo chuyển động của Trái Đất quanh Mặt Trời.'
              : 'The ecliptic plane contains Earth’s orbit around the Sun and the direction of sunlight.'}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col gap-1.5">
          <div className="font-semibold text-amber-400 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span>{t.lunar_plane}</span>
          </div>
          <p className="text-slate-400 leading-relaxed">
            {language === 'vi'
              ? 'Quỹ đạo của Mặt Trăng quanh Trái Đất bị nghiêng lệch 5,14°. Đa số các tháng bóng sẽ bắn trượt vào vũ trụ.'
              : 'The Moon’s orbit around Earth is tilted by 5.14°, causing shadows to miss above or below most months.'}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col gap-1.5">
          <div className="font-semibold text-rose-400 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
            <span>{t.line_of_nodes}</span>
          </div>
          <p className="text-slate-400 leading-relaxed">
            {language === 'vi'
              ? 'Nhật thực và nguyệt thực CHỈ xảy ra khi đường nút giao hướng về phía Mặt Trời và Mặt Trăng đi qua gần điểm nút.'
              : 'Solar and lunar eclipses ONLY happen when the line of nodes points toward the Sun as the Moon passes a node.'}
          </p>
        </div>
      </div>
    </div>
  );
};
