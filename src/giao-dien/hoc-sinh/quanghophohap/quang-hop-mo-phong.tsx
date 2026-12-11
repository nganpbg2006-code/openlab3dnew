/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  computeSimulationMetrics,
  DEFAULT_SIMULATION_PARAMS,
  type LabelId,
  type ProcessMode,
  type SimulationParams,
  type ViewMode,
} from './kieu-du-lieu/mo-phong';
import { PhotosynthesisScene } from './mo-hinh-3d/canh-quang-hop';
import { InfoCard } from './thanh-phan/the-thong-tin';
import { ControlDock, type EnvPreset } from './thanh-phan/thanh-doc-dieu-khien';
import { SceneLabels } from './thanh-phan/nhan-canh';

export function QuangHopSimulation() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<PhotosynthesisScene | null>(null);
  const labelRegistryRef = useRef<Partial<Record<LabelId, HTMLElement | null>>>({});

  const [params, setParams] = useState<SimulationParams>(DEFAULT_SIMULATION_PARAMS);
  const [infoCollapsed, setInfoCollapsed] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 640;
    }
    return false;
  });
  const [envPanelOpen, setEnvPanelOpen] = useState(false);
  const [webglLost, setWebglLost] = useState(false);

  const metrics = useMemo(() => computeSimulationMetrics(params), [params]);

  // Mount Three.js engine once in isolated DOM container
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new PhotosynthesisScene(
      container,
      DEFAULT_SIMULATION_PARAMS,
      (lost) => setWebglLost(lost),
    );
    sceneRef.current = engine;

    // Bind any label elements already mounted
    (Object.keys(labelRegistryRef.current) as LabelId[]).forEach((id) => {
      engine.registerLabelElement(id, labelRegistryRef.current[id] ?? null);
    });

    return () => {
      engine.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Push updated simulation parameters into Three.js scene without re-mounting WebGL
  useEffect(() => {
    sceneRef.current?.setParams(params);
  }, [params]);

  const handleRegisterLabelRef = useCallback((id: LabelId, el: HTMLElement | null) => {
    labelRegistryRef.current[id] = el;
    sceneRef.current?.registerLabelElement(id, el);
  }, []);

  const handleUpdateParam = useCallback(
    <K extends keyof SimulationParams>(key: K, value: SimulationParams[K]) => {
      setParams((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const handleTogglePlay = useCallback(() => {
    setParams((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
  }, []);

  const handleChangeProcessMode = useCallback((mode: ProcessMode) => {
    setParams((prev) => ({ ...prev, processMode: mode }));
  }, []);

  const handleChangeViewMode = useCallback((mode: ViewMode) => {
    setParams((prev) => {
      if (prev.viewMode === mode) {
        sceneRef.current?.transitionToView(mode);
        return prev;
      }
      return { ...prev, viewMode: mode };
    });
  }, []);

  const handleToggleLabels = useCallback(() => {
    setParams((prev) => ({ ...prev, showLabels: !prev.showLabels }));
  }, []);

  const handleCycleSpeed = useCallback(() => {
    const steps = [0.5, 1, 1.5, 2];
    setParams((prev) => {
      const idx = steps.findIndex((s) => Math.abs(s - prev.speed) < 0.08);
      const nextSpeed = idx === -1 ? 1 : steps[(idx + 1) % steps.length];
      return { ...prev, speed: nextSpeed };
    });
  }, []);

  const handleApplyPreset = useCallback((preset: EnvPreset) => {
    setParams((prev) => {
      if (preset === 'sunny') {
        return {
          ...prev,
          lightIntensity: 90,
          soilMoisture: 78,
          co2Level: 80,
          oxygenLevel: 85,
          isPlaying: true,
        };
      }
      if (preset === 'night') {
        return {
          ...prev,
          lightIntensity: 0,
          soilMoisture: 75,
          co2Level: 75,
          oxygenLevel: 85,
          isPlaying: true,
        };
      }
      if (preset === 'waterlogged') {
        return {
          ...prev,
          processMode: 'respiration',
          lightIntensity: 68,
          soilMoisture: 100,
          co2Level: 70,
          oxygenLevel: 12,
          isPlaying: true,
        };
      }
      return {
        ...prev,
        lightIntensity: 85,
        soilMoisture: 8,
        co2Level: 75,
        oxygenLevel: 80,
        isPlaying: true,
      };
    });
  }, []);

  const handleReset = useCallback(() => {
    setParams(DEFAULT_SIMULATION_PARAMS);
    setEnvPanelOpen(false);
    sceneRef.current?.transitionToView('overview');
  }, []);

  return (
    <main className="relative h-full w-full overflow-hidden select-none bg-sky-100 text-slate-900">
      {/* Isolated Full-Viewport 3D WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="Mô hình 3D quá trình quang hợp và hô hấp ở thực vật"
      />

      {/* Graceful WebGL Context Loss Fallback */}
      {webglLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/80 p-6 text-center text-white">
          <div className="max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-5">
            <h2 className="text-base font-bold">Đang khôi phục đồ họa 3D</h2>
            <p className="mt-1.5 text-sm text-slate-300">
              Trình duyệt vừa tạm ngắt ngữ cảnh WebGL. Hệ thống đang tự động khôi phục mô hình...
            </p>
          </div>
        </div>
      )}

      {/* 3D Projected Vietnamese Annotations */}
      <SceneLabels
        processMode={params.processMode}
        viewMode={params.viewMode}
        showLabels={params.showLabels}
        isNight={metrics.isNight}
        photosynthesisRate={metrics.photosynthesis.rate}
        respiration={metrics.respiration}
        lightIntensity={params.lightIntensity}
        soilMoisture={params.soilMoisture}
        co2Level={params.co2Level}
        oxygenLevel={params.oxygenLevel}
        onRegisterRef={handleRegisterLabelRef}
      />

      {/* Top-Left Compact Glassmorphic Equation & Knowledge Card */}
      <InfoCard
        metrics={metrics}
        processMode={params.processMode}
        onChangeProcessMode={handleChangeProcessMode}
        collapsed={infoCollapsed}
        onToggleCollapse={() => setInfoCollapsed((c) => !c)}
      />

      {/* Bottom Floating Pill Control Dock + Environmental Sliders Popover */}
      <ControlDock
        params={params}
        isNight={metrics.isNight}
        envPanelOpen={envPanelOpen}
        onToggleEnvPanel={() => setEnvPanelOpen((o) => !o)}
        onTogglePlay={handleTogglePlay}
        onChangeProcessMode={handleChangeProcessMode}
        onChangeViewMode={handleChangeViewMode}
        onToggleLabels={handleToggleLabels}
        onUpdateParam={handleUpdateParam}
        onCycleSpeed={handleCycleSpeed}
        onApplyPreset={handleApplyPreset}
        onReset={handleReset}
      />
    </main>
  );
}
