import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlDock } from './thanh-phan/thanh-doc-dieu-khien';
import { InfoCard } from './thanh-phan/the-thong-tin';
import {
  CabbageExperimentState,
  SceneMode,
  SoilAmendmentType,
} from './du-lieu/khoa-hoc-ph';
import { LabEngine } from './mo-hinh-3d/dong-co-phong-lab';

const DEFAULT_HYDRANGEA_PH = 5.0;

const INITIAL_CABBAGE_STATE: CabbageExperimentState = {
  extracted: false,
  extracting: false,
  activeBeaker: null,
  tested: { acid: false, neutral: false, base: false },
};

export function ChiThiPhSimulation() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<LabEngine | null>(null);

  const [sceneMode, setSceneMode] = useState<SceneMode>('hydrangea');
  const [hydrangeaPh, setHydrangeaPh] = useState<number>(DEFAULT_HYDRANGEA_PH);
  const [showCutaway, setShowCutaway] = useState<boolean>(true);
  const [cabbageState, setCabbageState] = useState<CabbageExperimentState>(INITIAL_CABBAGE_STATE);
  const [webglError, setWebglError] = useState<boolean>(false);

  const handleSoilAmendment = useCallback((type: SoilAmendmentType) => {
    setHydrangeaPh((prev) => {
      const next =
        type === 'sulfur'
          ? Math.max(4.0, Math.round((prev - 0.9) * 10) / 10)
          : Math.min(8.5, Math.round((prev + 0.9) * 10) / 10);
      engineRef.current?.setHydrangeaPh(next);
      return next;
    });
    engineRef.current?.triggerSoilAmendment(type);
  }, []);

  const amendmentRef = useRef(handleSoilAmendment);
  amendmentRef.current = handleSoilAmendment;

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    try {
      const engine = new LabEngine(mount, {
        onSoilAmendmentClick: (type) => amendmentRef.current(type),
        onCabbageStateChange: (nextState) => setCabbageState(nextState),
        onWebglError: () => setWebglError(true),
      });
      engineRef.current = engine;
      engine.setHydrangeaPh(DEFAULT_HYDRANGEA_PH);
      engine.setCutawayVisible(true);

      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch {
      setWebglError(true);
      return undefined;
    }
  }, []);

  const handleSceneChange = useCallback((mode: SceneMode) => {
    setSceneMode(mode);
    engineRef.current?.setSceneMode(mode);
  }, []);

  const handleHydrangeaPhChange = useCallback((nextPh: number) => {
    const rounded = Math.round(nextPh * 10) / 10;
    setHydrangeaPh(rounded);
    engineRef.current?.setHydrangeaPh(rounded);
  }, []);

  const handleToggleCutaway = useCallback(() => {
    setShowCutaway((prev) => {
      const next = !prev;
      engineRef.current?.setCutawayVisible(next);
      return next;
    });
  }, []);

  const handleStartExtraction = useCallback(() => {
    engineRef.current?.startCabbageExtraction();
  }, []);

  const handleTestAllBeakers = useCallback(() => {
    engineRef.current?.testAllCabbageBeakers();
  }, []);

  const handleReset = useCallback(() => {
    if (sceneMode === 'hydrangea') {
      setHydrangeaPh(DEFAULT_HYDRANGEA_PH);
      setShowCutaway(true);
      engineRef.current?.setHydrangeaPh(DEFAULT_HYDRANGEA_PH);
      engineRef.current?.setCutawayVisible(true);
    } else {
      engineRef.current?.resetCabbageExperiment();
    }
    engineRef.current?.resetCamera();
  }, [sceneMode]);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0a0f18] text-slate-100 select-none">
      {/* Isolated Full-Viewport 3D WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full"
        aria-label="Không gian thí nghiệm 3D tương tác"
      />

      {/* Graceful WebGL Unavailable Fallback */}
      {webglError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0a0f18] p-6">
          <div className="max-w-md rounded-2xl bg-[#0c121e] border border-white/10 p-6 text-center shadow-2xl">
            <h1 className="text-lg font-bold text-white">
              Không thể khởi tạo đồ họa 3D WebGL
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Trình duyệt hiện tại chưa bật tăng tốc phần cứng hoặc WebGL bị gián đoạn. Vui lòng tải
              lại trang để tiếp tục thí nghiệm.
            </p>
          </div>
        </div>
      )}

      {/* Top-Left Compact Collapsible Knowledge & Status Card */}
      <InfoCard
        sceneMode={sceneMode}
        hydrangeaPh={hydrangeaPh}
        cabbageState={cabbageState}
      />

      {/* Subtle Top-Right Interactive Hint (Desktop only, unobtrusive) */}
      <div className="hidden md:block absolute top-4 right-4 z-10 pointer-events-none text-right">
        <p className="text-[11px] font-medium text-slate-300 bg-[#0c121e]/85 px-2.5 py-1 rounded-lg border border-white/10">
          {sceneMode === 'hydrangea'
            ? 'Kéo để xoay 360° · Bấm vào lọ Phèn chua / Vôi bột để bón đất'
            : 'Kéo để xoay 360° · Bấm vào bắp cải để chiết, bấm từng cốc 1–3 để nhỏ thử'}
        </p>
      </div>

      {/* Bottom Floating Compact Control Dock */}
      <ControlDock
        sceneMode={sceneMode}
        hydrangeaPh={hydrangeaPh}
        showCutaway={showCutaway}
        cabbageState={cabbageState}
        onSceneChange={handleSceneChange}
        onHydrangeaPhChange={handleHydrangeaPhChange}
        onToggleCutaway={handleToggleCutaway}
        onTriggerAmendment={handleSoilAmendment}
        onStartExtraction={handleStartExtraction}
        onTestAllBeakers={handleTestAllBeakers}
        onReset={handleReset}
      />
    </main>
  );
}
