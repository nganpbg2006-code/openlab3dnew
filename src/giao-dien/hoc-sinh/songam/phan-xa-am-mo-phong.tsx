import { useCallback, useEffect, useRef, useState } from 'react';
import { ThreeViewport, ThreeViewportHandle } from './mo-hinh-3d/khung-nhin-three';
import { HudTelemetryCard } from './thanh-phan/the-do-tu-xa-hud';
import { ActivePopover, BottomControlDock } from './thanh-phan/thanh-doc-dieu-khien-duoi';
import {
  ECHO_DISTANCE_THRESHOLD,
  SceneMode,
  SimulationTelemetry,
  SOUND_SPEED_AIR,
  SOUND_SPEED_SEA,
} from './kieu-du-lieu/mo-phong';

export function PhanXaAmSimulation() {
  const viewportRef = useRef<ThreeViewportHandle | null>(null);

  const [sceneMode, setSceneMode] = useState<SceneMode>('ocean');
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [shipSpeed, setShipSpeed] = useState(1.0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [activePopover, setActivePopover] = useState<ActivePopover>('none');
  const [dockCollapsed, setDockCollapsed] = useState(false);

  // Scene 1 parameters
  const [oceanDepth, setOceanDepth] = useState(1500);
  const [shipX, setShipX] = useState(0);
  const [autoCruise, setAutoCruise] = useState(false);

  // Scene 2 parameters
  const [roomDistance, setRoomDistance] = useState(20);

  // Real-time telemetry pushed from 3D simulation loop
  const [telemetry, setTelemetry] = useState<SimulationTelemetry>({
    phase: 'idle',
    elapsedTime: 0,
    totalTime: (2 * 1500) / SOUND_SPEED_SEA,
    measuredDepth: 1500,
    measuredDistance: 20,
    hasEcho: true,
  });

  const handleChangeScene = useCallback(
    (mode: SceneMode) => {
      setSceneMode(mode);
      setTelemetry((prev) => ({
        ...prev,
        phase: 'idle',
        elapsedTime: 0,
        totalTime:
          mode === 'ocean'
            ? (2 * oceanDepth) / SOUND_SPEED_SEA
            : (2 * roomDistance) / SOUND_SPEED_AIR,
        measuredDepth: oceanDepth,
        measuredDistance: roomDistance,
        hasEcho: roomDistance >= ECHO_DISTANCE_THRESHOLD,
      }));
    },
    [oceanDepth, roomDistance],
  );

  const handleEmitWave = useCallback(() => {
    viewportRef.current?.emitWave();
  }, []);

  const handleOceanDepthChange = useCallback((depth: number) => {
    setOceanDepth(depth);
    viewportRef.current?.setOceanDepth(depth);
  }, []);

  const handleShipXChange = useCallback((x: number) => {
    setShipX(x);
    viewportRef.current?.setShipPosition(x);
  }, []);

  const handleRoomDistanceChange = useCallback((dist: number) => {
    setRoomDistance(dist);
    viewportRef.current?.setRoomDistance(dist);
  }, []);

  const handleTogglePopover = useCallback((target: 'speed' | 'params') => {
    setActivePopover((curr) => (curr === target ? 'none' : target));
  }, []);

  const handleReset = useCallback(() => {
    setPlaybackSpeed(1.0);
    setShipSpeed(1.0);
    setAutoCruise(false);
    setOceanDepth(1500);
    setShipX(0);
    setRoomDistance(20);
    setActivePopover('none');
    viewportRef.current?.resetSimulation();
  }, []);

  // Keyboard shortcuts: Space (emit wave), H (hide/show dock), R (reset)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        viewportRef.current?.emitWave();
      } else if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((c) => !c);
      } else if (e.key === 'r' || e.key === 'R') {
        handleReset();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleReset]);

  return (
    <main className="relative w-full h-full overflow-hidden select-none bg-sky-200 text-slate-100">
      {/* Full-Viewport 3D Simulation Canvas */}
      <ThreeViewport
        ref={viewportRef}
        sceneMode={sceneMode}
        playbackSpeed={playbackSpeed}
        shipSpeed={shipSpeed}
        soundEnabled={soundEnabled}
        showLabels={showLabels}
        autoCruise={autoCruise}
        oceanDepth={oceanDepth}
        roomDistance={roomDistance}
        onTelemetryUpdate={setTelemetry}
        onLiveDepthChange={setOceanDepth}
      />

      {/* Top-Left Compact Collapsible Physics Telemetry Card */}
      <HudTelemetryCard
        sceneMode={sceneMode}
        telemetry={telemetry}
        playbackSpeed={playbackSpeed}
      />

      {/* Bottom Floating Pill Control Dock + Speed & Parameter Popovers */}
      <BottomControlDock
        sceneMode={sceneMode}
        onChangeScene={handleChangeScene}
        onEmitWave={handleEmitWave}
        playbackSpeed={playbackSpeed}
        onChangePlaybackSpeed={setPlaybackSpeed}
        shipSpeed={shipSpeed}
        onChangeShipSpeed={setShipSpeed}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((a) => !a)}
        showLabels={showLabels}
        onToggleLabels={() => setShowLabels((l) => !l)}
        onReset={handleReset}
        activePopover={activePopover}
        onTogglePopover={handleTogglePopover}
        dockCollapsed={dockCollapsed}
        onToggleDockCollapsed={() => setDockCollapsed((c) => !c)}
        oceanDepth={oceanDepth}
        onChangeOceanDepth={handleOceanDepthChange}
        shipX={shipX}
        onChangeShipX={handleShipXChange}
        autoCruise={autoCruise}
        onToggleAutoCruise={() => setAutoCruise((c) => !c)}
        roomDistance={roomDistance}
        onChangeRoomDistance={handleRoomDistanceChange}
      />
    </main>
  );
}
