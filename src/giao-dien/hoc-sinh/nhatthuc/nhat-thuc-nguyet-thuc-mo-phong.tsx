/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { CameraPreset, EclipseMode, Language, ViewTab } from './kieu-du-lieu/mo-phong';
import { translations } from './du-lieu/ban-dich';
import { CosmicCanvas, CosmicCanvasHandle } from './thanh-phan/khung-ve-vu-tru';
import { EarthObserverView } from './thanh-phan/khung-nhin-quan-sat-trai-dat';
import { OrbitalTilt3DView } from './thanh-phan/khung-nhin-3d-nghieng-quy-dao';
import { MisconceptionsAndQuiz } from './thanh-phan/hieu-sai-va-trac-nghiem';
import { ControlPanel } from './thanh-phan/bang-dieu-khien';
import {
  Globe2,
  Eye,
  Compass,
  HelpCircle,
  Sun,
  Info,
} from 'lucide-react';

export function NhatThucNguyetThucSimulation() {
  const [language, setLanguage] = useState<Language>('vi');
  const [activeTab, setActiveTab] = useState<ViewTab>('simulation');
  const [activeQuizSubTab, setActiveQuizSubTab] = useState<'misconceptions' | 'quiz'>('misconceptions');

  // Simulation State
  const [mode, setMode] = useState<EclipseMode>('solar_eclipse');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);
  const [moonAngle, setMoonAngle] = useState<number>(0); // 0° = solar eclipse, 180° = lunar eclipse
  const [moonInclination, setMoonInclination] = useState<number>(0); // 0 or 5.14
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');

  // Visual Layer Toggles
  const [showRays, setShowRays] = useState<boolean>(true);
  const [showUmbraPenumbra, setShowUmbraPenumbra] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showOrbitPath, setShowOrbitPath] = useState<boolean>(true);

  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const cosmicRef = useRef<CosmicCanvasHandle | null>(null);
  const t = translations[language];

  // Wire zoom & reset directly into the Three.js 3D camera
  const handleResetView = () => {
    cosmicRef.current?.resetView();
  };

  const handleZoomIn = () => {
    cosmicRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    cosmicRef.current?.zoomOut();
  };

  // Fullscreen toggle
  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  return (
    <div
      ref={containerRef}
      className="h-full w-full overflow-y-auto bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-amber-500 selection:text-slate-950"
    >
      {/* 1. TOP BAR CONTRACT */}
      <header className="flex items-center justify-between gap-8 px-6 py-3.5 border-b border-slate-800/80 bg-slate-950 sticky top-0 z-20">
        {/* Zone 1: Brand Wordmark (Single Text Element) */}
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-amber-500 to-rose-500 flex items-center justify-center text-slate-950 shadow-md">
            <Sun className="w-4 h-4 text-slate-950 stroke-[2.5]" />
          </div>
          <span className="text-base font-bold tracking-tight text-slate-100">
            {t.app_title}
          </span>
        </div>

        {/* Zone 2: Navigation Links (Single-Line, 4 tabs) */}
        <nav className="hidden md:flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800 text-xs font-medium">
          <button
            onClick={() => setActiveTab('simulation')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'simulation'
                ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" />
            <span>{language === 'vi' ? 'Mô phỏng 3D' : t.tab_simulation}</span>
          </button>

          <button
            onClick={() => setActiveTab('observer')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'observer'
                ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{t.tab_observer}</span>
          </button>

          <button
            onClick={() => setActiveTab('tilt_3d')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'tilt_3d'
                ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>{t.tab_tilt}</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('misconceptions');
              setActiveQuizSubTab('misconceptions');
            }}
            className={`px-3.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'misconceptions'
                ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>{t.tab_misconceptions} & {t.tab_quiz}</span>
          </button>
        </nav>

        {/* Zone 3: Language Switcher */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800 text-xs">
            <button
              onClick={() => setLanguage('vi')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors whitespace-nowrap shrink-0 ${
                language === 'vi'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Tiếng Việt
            </button>
            <button
              onClick={() => setLanguage('en')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors whitespace-nowrap shrink-0 ${
                language === 'en'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              English
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Sub-Navigation Bar */}
      <div className="flex md:hidden items-center justify-around gap-1 p-2 bg-slate-900 border-b border-slate-800 text-xs overflow-x-auto">
        <button
          onClick={() => setActiveTab('simulation')}
          className={`px-2.5 py-1 rounded-lg whitespace-nowrap ${
            activeTab === 'simulation' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400'
          }`}
        >
          {language === 'vi' ? 'Mô phỏng 3D' : t.tab_simulation}
        </button>
        <button
          onClick={() => setActiveTab('observer')}
          className={`px-2.5 py-1 rounded-lg whitespace-nowrap ${
            activeTab === 'observer' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400'
          }`}
        >
          {t.tab_observer}
        </button>
        <button
          onClick={() => setActiveTab('tilt_3d')}
          className={`px-2.5 py-1 rounded-lg whitespace-nowrap ${
            activeTab === 'tilt_3d' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400'
          }`}
        >
          {t.tab_tilt}
        </button>
        <button
          onClick={() => setActiveTab('misconceptions')}
          className={`px-2.5 py-1 rounded-lg whitespace-nowrap ${
            activeTab === 'misconceptions' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400'
          }`}
        >
          {t.tab_misconceptions}
        </button>
      </div>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 flex flex-col gap-6">
        {/* TAB 1: 3D SPACE COSMIC SIMULATION */}
        {activeTab === 'simulation' && (
          <div className="flex flex-col gap-6">
            {/* Three.js 3D Interactive Stage */}
            <CosmicCanvas
              ref={cosmicRef}
              mode={mode}
              isPlaying={isPlaying}
              speed={speed}
              moonAngle={moonAngle}
              setMoonAngle={setMoonAngle}
              moonInclination={moonInclination}
              showRays={showRays}
              showUmbraPenumbra={showUmbraPenumbra}
              showLabels={showLabels}
              showOrbitPath={showOrbitPath}
              language={language}
              cameraPreset={cameraPreset}
              setCameraPreset={setCameraPreset}
            />

            {/* Scientific Explanation Card directly tied to active mode */}
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 flex items-start gap-3.5">
              <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 shrink-0">
                <Info className="w-5 h-5" />
              </div>
              <div className="flex flex-col gap-1 text-xs">
                <div className="font-semibold text-slate-100 text-sm flex flex-wrap items-center gap-2">
                  <span>
                    {mode === 'solar_eclipse' ? t.solar_eclipse : t.lunar_eclipse}:
                  </span>
                  <span className="text-amber-400 font-mono">
                    {mode === 'solar_eclipse'
                      ? language === 'vi'
                        ? 'Mặt Trời — Mặt Trăng — Trái Đất (Trăng non / Mùng 1)'
                        : 'Sun — Moon — Earth (New Moon)'
                      : language === 'vi'
                      ? 'Mặt Trời — Trái Đất — Mặt Trăng (Trăng tròn / Rằm 15)'
                      : 'Sun — Earth — Moon (Full Moon)'}
                  </span>
                </div>
                <p className="text-slate-300 leading-relaxed">
                  {mode === 'solar_eclipse' ? t.explanation_solar : t.explanation_lunar}
                </p>
              </div>
            </div>

            {/* Consolidated Bottom Control Dock */}
            <ControlPanel
              mode={mode}
              setMode={setMode}
              isPlaying={isPlaying}
              setIsPlaying={setIsPlaying}
              speed={speed}
              setSpeed={setSpeed}
              moonAngle={moonAngle}
              setMoonAngle={setMoonAngle}
              moonInclination={moonInclination}
              setMoonInclination={setMoonInclination}
              showRays={showRays}
              setShowRays={setShowRays}
              showUmbraPenumbra={showUmbraPenumbra}
              setShowUmbraPenumbra={setShowUmbraPenumbra}
              showLabels={showLabels}
              setShowLabels={setShowLabels}
              showOrbitPath={showOrbitPath}
              setShowOrbitPath={setShowOrbitPath}
              language={language}
              onResetView={handleResetView}
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              isFullscreen={isFullscreen}
              onToggleFullscreen={handleToggleFullscreen}
            />
          </div>
        )}

        {/* TAB 2: EARTH SKY OBSERVER */}
        {activeTab === 'observer' && (
          <div className="flex flex-col gap-6">
            <EarthObserverView
              mode={mode}
              moonAngle={moonAngle}
              setMoonAngle={setMoonAngle}
              moonInclination={moonInclination}
              language={language}
            />

            <ControlPanel
              mode={mode}
              setMode={setMode}
              isPlaying={isPlaying}
              setIsPlaying={setIsPlaying}
              speed={speed}
              setSpeed={setSpeed}
              moonAngle={moonAngle}
              setMoonAngle={setMoonAngle}
              moonInclination={moonInclination}
              setMoonInclination={setMoonInclination}
              showRays={showRays}
              setShowRays={setShowRays}
              showUmbraPenumbra={showUmbraPenumbra}
              setShowUmbraPenumbra={setShowUmbraPenumbra}
              showLabels={showLabels}
              setShowLabels={setShowLabels}
              showOrbitPath={showOrbitPath}
              setShowOrbitPath={setShowOrbitPath}
              language={language}
              onResetView={handleResetView}
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              isFullscreen={isFullscreen}
              onToggleFullscreen={handleToggleFullscreen}
            />
          </div>
        )}

        {/* TAB 3: 3D ORBITAL TILT & NODES */}
        {activeTab === 'tilt_3d' && (
          <OrbitalTilt3DView
            language={language}
            moonInclination={moonInclination}
            setMoonInclination={setMoonInclination}
          />
        )}

        {/* TAB 4: MISCONCEPTIONS & QUIZ */}
        {activeTab === 'misconceptions' && (
          <MisconceptionsAndQuiz
            language={language}
            activeSubTab={activeQuizSubTab}
            setActiveSubTab={setActiveQuizSubTab}
          />
        )}
      </main>

      {/* QUIET FOOTER */}
      <footer className="mt-auto border-t border-slate-800/80 px-6 py-4 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span>{language === 'vi' ? 'Khoa học tự nhiên 7' : 'Grade 7 Natural Science'}</span>
          <span aria-hidden="true">·</span>
          <span>{language === 'vi' ? 'Hiện tượng Nhật thực và Nguyệt thực 3D' : '3D Solar & Lunar Eclipses'}</span>
          <span aria-hidden="true">·</span>
          <span>{language === 'vi' ? 'Bóng của thiên thể' : 'Celestial Shadows'}</span>
        </div>
        <div className="text-[11px] text-slate-500">
          {language === 'vi' ? 'Mô phỏng tương tác 3D trực quan' : 'Interactive 3D Educational Simulation'}
        </div>
      </footer>
    </div>
  );
}
