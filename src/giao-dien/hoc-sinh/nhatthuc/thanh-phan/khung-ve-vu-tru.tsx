/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect, useState, useImperativeHandle, forwardRef } from 'react';
import { CameraPreset, EclipseMode, Language, Scene3DLabels } from '../kieu-du-lieu/mo-phong';
import { translations } from '../du-lieu/ban-dich';
import { EclipseScene3D } from '../mo-hinh-3d/canh-3d-nhat-thuc';
import { Camera } from 'lucide-react';

export interface CosmicCanvasHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  setCameraPreset: (preset: CameraPreset) => void;
}

interface CosmicCanvasProps {
  mode: EclipseMode;
  isPlaying: boolean;
  speed: number;
  moonAngle: number;
  setMoonAngle: (angle: number | ((prev: number) => number)) => void;
  moonInclination: number;
  showRays: boolean;
  showUmbraPenumbra: boolean;
  showLabels: boolean;
  showOrbitPath: boolean;
  language: Language;
  cameraPreset: CameraPreset;
  setCameraPreset: (preset: CameraPreset) => void;
}

export const CosmicCanvas = forwardRef<CosmicCanvasHandle, CosmicCanvasProps>(
  (
    {
      mode,
      isPlaying,
      speed,
      moonAngle,
      setMoonAngle,
      moonInclination,
      showRays,
      showUmbraPenumbra,
      showLabels,
      showOrbitPath,
      language,
      cameraPreset,
      setCameraPreset,
    },
    ref
  ) => {
    const canvasMountRef = useRef<HTMLDivElement | null>(null);
    const sceneRef = useRef<EclipseScene3D | null>(null);
    const setMoonAngleRef = useRef(setMoonAngle);
    setMoonAngleRef.current = setMoonAngle;

    // Direct DOM refs for zero-React-rerender 60fps projected 3D labels
    const sunLabelRef = useRef<HTMLDivElement | null>(null);
    const earthLabelRef = useRef<HTMLDivElement | null>(null);
    const moonLabelRef = useRef<HTMLDivElement | null>(null);
    const umbraLabelRef = useRef<HTMLDivElement | null>(null);
    const penumbraLabelRef = useRef<HTMLDivElement | null>(null);

    const [hoveredBody, setHoveredBody] = useState<{
      body: 'sun' | 'earth' | 'moon';
      x: number;
      y: number;
    } | null>(null);
    const [contextLost, setContextLost] = useState(false);

    const t = translations[language];

    // Expose imperative camera zoom/reset methods to App / ControlPanel
    useImperativeHandle(
      ref,
      () => ({
        zoomIn: () => sceneRef.current?.zoomBy(0.8),
        zoomOut: () => sceneRef.current?.zoomBy(1.25),
        resetView: () => {
          setCameraPreset('overview');
          sceneRef.current?.resetView();
        },
        setCameraPreset: (preset: CameraPreset) => {
          setCameraPreset(preset);
          sceneRef.current?.setCameraPreset(preset);
        },
      }),
      [setCameraPreset]
    );

    // Mount WebGL Three.js scene ONCE in isolated container ref
    useEffect(() => {
      const mountEl = canvasMountRef.current;
      if (!mountEl) return;

      const updateLabelNode = (
        el: HTMLDivElement | null,
        pos: { x: number; y: number; visible: boolean }
      ) => {
        if (!el) return;
        if (!pos.visible) {
          el.style.opacity = '0';
          return;
        }
        el.style.opacity = '1';
        el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%)`;
      };

      const scene3D = new EclipseScene3D(
        mountEl,
        {
          mode,
          isPlaying,
          speed,
          moonAngle,
          moonInclination,
          showRays,
          showUmbraPenumbra,
          showOrbitPath,
        },
        {
          onMoonAngleChange: (angle) => {
            setMoonAngleRef.current(angle);
          },
          onLabelsUpdate: (labels: Scene3DLabels) => {
            updateLabelNode(sunLabelRef.current, labels.sun);
            updateLabelNode(earthLabelRef.current, labels.earth);
            updateLabelNode(moonLabelRef.current, labels.moon);
            updateLabelNode(umbraLabelRef.current, labels.umbra);
            updateLabelNode(penumbraLabelRef.current, labels.penumbra);
          },
          onHoverBody: (body, x, y) => {
            if (!body) {
              setHoveredBody((prev) => (prev === null ? prev : null));
            } else {
              setHoveredBody({ body, x, y });
            }
          },
          onContextLostChange: (lost) => setContextLost(lost),
        }
      );

      sceneRef.current = scene3D;

      return () => {
        scene3D.dispose();
        sceneRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Push config updates into running Three.js engine without tearing down WebGL
    useEffect(() => {
      sceneRef.current?.updateConfig({
        mode,
        isPlaying,
        speed,
        moonAngle,
        moonInclination,
        showRays,
        showUmbraPenumbra,
        showOrbitPath,
      });
    }, [mode, isPlaying, speed, moonAngle, moonInclination, showRays, showUmbraPenumbra, showOrbitPath]);

    const handleSelectPreset = (preset: CameraPreset) => {
      setCameraPreset(preset);
      sceneRef.current?.setCameraPreset(preset);
    };

    // Pedagogical alignment status indicator
    const getAlignmentStatus = () => {
      const isSolarAngle = Math.abs(moonAngle) < 16 || Math.abs(moonAngle - 360) < 16;
      const isLunarAngle = Math.abs(moonAngle - 180) < 16;

      if (isSolarAngle) {
        if (moonInclination > 0) {
          return { text: t.status_inclined_miss_solar, type: 'warning' as const };
        }
        return { text: t.status_solar_align, type: 'solar' as const };
      }

      if (isLunarAngle) {
        if (moonInclination > 0) {
          return { text: t.status_inclined_miss_lunar, type: 'warning' as const };
        }
        return { text: t.status_lunar_align, type: 'lunar' as const };
      }

      return { text: t.status_no_eclipse, type: 'neutral' as const };
    };

    const status = getAlignmentStatus();

    const presetOptions: Array<{ id: CameraPreset; label: string }> = [
      { id: 'overview', label: t.cam_overview },
      { id: 'top', label: t.cam_top },
      { id: 'side', label: t.cam_side },
      { id: 'earth_focus', label: t.cam_earth_focus },
    ];

    return (
      <div className="relative w-full h-[540px] md:h-[600px] bg-[#03060f] rounded-2xl overflow-hidden border border-slate-800 shadow-2xl select-none">
        {/* Isolated WebGL Mount Container */}
        <div ref={canvasMountRef} className="w-full h-full" />

        {/* WebGL Context Lost Fallback */}
        {contextLost && (
          <div className="absolute inset-0 z-40 bg-slate-950/95 flex items-center justify-center p-6 text-center">
            <div className="max-w-sm flex flex-col gap-2">
              <p className="text-sm font-semibold text-amber-300">
                {language === 'vi'
                  ? 'Đang khôi phục bối cảnh đồ họa 3D WebGL...'
                  : 'Restoring 3D WebGL rendering context...'}
              </p>
              <p className="text-xs text-slate-400">
                {language === 'vi'
                  ? 'Vui lòng chờ giây lát hoặc tải lại trang nếu khung hình không tự phục hồi.'
                  : 'Please wait a moment or reload the page if rendering does not resume.'}
              </p>
            </div>
          </div>
        )}

        {/* Projected Crisp HTML 3D Labels (Zero React re-renders) */}
        <div
          className={`absolute inset-0 pointer-events-none overflow-hidden transition-opacity duration-200 ${
            showLabels ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div
            ref={sunLabelRef}
            className="absolute top-0 left-0 text-xs font-semibold text-amber-200 whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] will-change-transform"
            style={{ opacity: 0 }}
          >
            {t.sun}
          </div>
          <div
            ref={earthLabelRef}
            className="absolute top-0 left-0 text-xs font-semibold text-sky-300 whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] will-change-transform"
            style={{ opacity: 0 }}
          >
            {t.earth}
          </div>
          <div
            ref={moonLabelRef}
            className="absolute top-0 left-0 text-xs font-semibold text-slate-100 whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] will-change-transform"
            style={{ opacity: 0 }}
          >
            {t.moon}
          </div>
          <div
            ref={umbraLabelRef}
            className="absolute top-0 left-0 text-[11px] font-medium text-rose-300 bg-slate-950/80 border border-rose-500/30 px-2 py-0.5 rounded whitespace-nowrap will-change-transform"
            style={{ opacity: 0 }}
          >
            {t.umbra}
          </div>
          <div
            ref={penumbraLabelRef}
            className="absolute top-0 left-0 text-[11px] font-medium text-slate-300 bg-slate-950/80 border border-slate-700/70 px-2 py-0.5 rounded whitespace-nowrap will-change-transform"
            style={{ opacity: 0 }}
          >
            {t.penumbra}
          </div>
        </div>

        {/* Top-Left Alignment Status Banner (Solid/rgba surface, no backdrop-blur over WebGL) */}
        <div className="absolute top-4 left-4 right-4 md:right-auto md:max-w-md pointer-events-none z-10">
          <div
            className={`px-3.5 py-2 rounded-xl border text-xs font-medium flex items-center gap-2 shadow-lg transition-colors ${
              status.type === 'solar'
                ? 'bg-[#2a1905]/95 border-amber-500/50 text-amber-200'
                : status.type === 'lunar'
                ? 'bg-[#2d0c14]/95 border-rose-500/50 text-rose-200'
                : status.type === 'warning'
                ? 'bg-[#171636]/95 border-indigo-400/50 text-indigo-200'
                : 'bg-[#0b1120]/95 border-slate-700/80 text-slate-300'
            }`}
          >
            <span className="leading-tight">{status.text}</span>
          </div>
        </div>

        {/* Top-Right Orbital Angle Readout */}
        <div className="absolute top-4 right-4 bg-[#0b1120]/95 px-3 py-1.5 rounded-xl border border-slate-800 text-xs text-slate-300 flex items-center gap-2 shadow-sm z-10 pointer-events-none">
          <span className="text-slate-400">
            {language === 'vi' ? 'Góc quỹ đạo:' : 'Orbit angle:'}
          </span>
          <span className="font-semibold text-amber-400 tabular-numbers">
            {Math.round(moonAngle)}°
          </span>
        </div>

        {/* Bottom-Right 3D Camera Presets Switcher */}
        <div className="absolute bottom-4 right-4 z-10 flex items-center gap-1 bg-[#0b1120]/95 p-1 rounded-xl border border-slate-800 shadow-lg">
          <span className="hidden lg:flex items-center px-2 text-slate-400" title="Camera 3D">
            <Camera className="w-3.5 h-3.5" />
          </span>
          {presetOptions.map((opt) => (
            <button
              key={opt.id}
              onClick={() => handleSelectPreset(opt.id)}
              className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                cameraPreset === opt.id
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Bottom-Left 3D Interaction Hint */}
        <div className="absolute bottom-4 left-4 hidden sm:flex flex-col gap-0.5 pointer-events-none text-[11px] text-slate-400 bg-[#0b1120]/90 px-3 py-1.5 rounded-lg border border-slate-800 z-10">
          <span>{t.drag_hint}</span>
          <span className="text-amber-400/90 font-medium">{t.moon_scrub_hint}</span>
        </div>

        {/* Hover Tooltip for Celestial Bodies */}
        {hoveredBody && (
          <div
            className="absolute z-30 pointer-events-none transform -translate-x-1/2 -translate-y-full -mt-3 bg-[#0f172a] text-slate-100 text-xs px-2.5 py-1.5 rounded-md border border-slate-700 shadow-xl whitespace-nowrap"
            style={{ left: hoveredBody.x, top: hoveredBody.y }}
          >
            {hoveredBody.body === 'sun' && t.sun}
            {hoveredBody.body === 'earth' && t.earth}
            {hoveredBody.body === 'moon' &&
              `${t.moon} · ${language === 'vi' ? 'Kéo để xoay quỹ đạo' : 'Drag to scrub orbit'}`}
          </div>
        )}
      </div>
    );
  }
);

CosmicCanvas.displayName = 'CosmicCanvas';
