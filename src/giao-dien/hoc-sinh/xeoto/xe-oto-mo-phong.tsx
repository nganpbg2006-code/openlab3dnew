import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, ClipboardCheck, Volume2, VolumeX } from 'lucide-react';
import { ControlDock } from './thanh-phan/thanh-doc-dieu-khien';
import { KnowledgeModal } from './thanh-phan/hop-thoai-kien-thuc';
import { QuizModal } from './thanh-phan/hop-thoai-trac-nghiem';
import { SceneViewport, SceneViewportHandle } from './thanh-phan/khung-nhin-canh';
import { NARRATION_CHAPTERS } from './du-lieu/noi-dung-giao-duc';
import {
  CarDisplayMode,
  GasStreamFilter,
  NarrationChapterId,
  SimulationState,
  ViewZone,
} from './kieu-du-lieu/mo-phong';
import { engineAudio } from './tien-ich/am-thanh-dong-co';
import { narrator, NarratorStatus } from './tien-ich/thuyet-minh';
import { playClickSound, playTransitionSound } from './tien-ich/am-thanh';

const INITIAL_STATE: SimulationState = {
  zone: 'overview',
  playbackStatus: 'initial', // Ready to start with 1.2s ignition crank & stationary wheel spin!
  gasStream: 'all',
  carMode: 'solid', // Starts showcasing the smooth mirror-gloss Jet-Black 911 GT3 exterior!
  showCutaway: false,
  showShell: true,
  showLabels: true,
  showArrows: true,
  engineRpm: 1600,
  oxygenLevel: 25,
  engineSoundEnabled: true,
  uiSoundEnabled: true,
};

export function XeOtoSimulation() {
  const [simState, setSimState] = useState<SimulationState>(INITIAL_STATE);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [narrationOpen, setNarrationOpen] = useState(false);
  const [activeChapterId, setActiveChapterId] = useState<NarrationChapterId>('overview');
  const [narratorStatus, setNarratorStatus] = useState<NarratorStatus>('idle');
  const [narratorError, setNarratorError] = useState<string | null>(null);
  const [knowledgeOpen, setKnowledgeOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);

  const viewportRef = useRef<SceneViewportHandle | null>(null);
  const stateRef = useRef(simState);
  stateRef.current = simState;

  // Bind narrator status & clean up Web Audio engine synth on unmount
  useEffect(() => {
    narrator.setCallbacks({
      onStatusChange: (status, errorMsg) => {
        setNarratorStatus(status);
        setNarratorError(errorMsg ?? null);
      },
      onEnded: () => {},
    });
    return () => {
      narrator.dispose();
      engineAudio.dispose();
    };
  }, []);

  // Keep engine synthesizer frequency synced smoothly whenever RPM changes
  useEffect(() => {
    engineAudio.updateRpm(simState.engineRpm);
  }, [simState.engineRpm]);

  const startEngineAudioIfEnabled = useCallback((rpm: number, playStarter: boolean) => {
    if (stateRef.current.engineSoundEnabled) {
      engineAudio.start(rpm, playStarter);
    }
  }, []);

  const handleSelectZone = useCallback(
    (nextZone: ViewZone) => {
      playTransitionSound(stateRef.current.uiSoundEnabled);
      setKnowledgeOpen(false);
      setQuizOpen(false);

      const wasNotPlaying = stateRef.current.playbackStatus !== 'playing';
      if (nextZone === 'engine' || nextZone === 'catalyst') {
        if (wasNotPlaying) {
          startEngineAudioIfEnabled(stateRef.current.engineRpm, true);
        }
      }

      setSimState((prev) => {
        if (nextZone === 'overview') {
          return {
            ...prev,
            zone: 'overview',
            carMode: 'xray',
            showCutaway: false,
            showShell: true,
            gasStream: 'all',
          };
        }
        if (nextZone === 'engine') {
          return {
            ...prev,
            zone: 'engine',
            carMode: 'xray',
            showCutaway: false,
            showShell: true,
            playbackStatus: 'playing',
          };
        }
        return {
          ...prev,
          zone: 'catalyst',
          carMode: 'hidden',
          showCutaway: true,
          showShell: true,
          showArrows: true,
          playbackStatus: 'playing',
        };
      });
    },
    [startEngineAudioIfEnabled]
  );

  const handleSelectChapter = useCallback(
    (chapterId: NarrationChapterId, autoPlayVoice: boolean) => {
      const chap = NARRATION_CHAPTERS.find((c) => c.id === chapterId);
      if (!chap) return;

      setActiveChapterId(chapterId);
      setNarrationOpen(true);
      setDockCollapsed(false);
      setNarratorError(null);

      // Pause loud engine rumble lightly? Actually keep engine audio gentle or unchanged; start visual simulation
      setSimState((prev) => ({
        ...prev,
        zone: chap.targetZone,
        carMode: chap.targetCarMode,
        showCutaway: chap.targetCutaway,
        showShell: chap.targetShell,
        gasStream: chap.targetGasStream,
        showArrows: chap.targetArrows,
        oxygenLevel: chap.targetOxygen ?? prev.oxygenLevel,
        showLabels: true,
        playbackStatus: 'playing',
      }));

      if (autoPlayVoice) {
        narrator.speak(`chapter-${chap.id}-female-v3`, chap.speechText);
      }
    },
    []
  );

  const handleToggleNarratorPlayPause = useCallback(() => {
    const chap =
      NARRATION_CHAPTERS.find((c) => c.id === activeChapterId) ?? NARRATION_CHAPTERS[0];

    if (narratorStatus === 'speaking') {
      narrator.pause();
    } else if (narratorStatus === 'paused') {
      narrator.resume();
    } else {
      handleSelectChapter(chap.id, true);
    }
  }, [activeChapterId, narratorStatus, handleSelectChapter]);

  const handleStopNarrator = useCallback(() => {
    narrator.stop();
  }, []);

  const handleTopListenButton = useCallback(() => {
    playClickSound(stateRef.current.uiSoundEnabled);
    setDockCollapsed(false);
    if (!narrationOpen) {
      handleSelectChapter(activeChapterId, true);
    } else if (narratorStatus === 'speaking') {
      narrator.pause();
    } else if (narratorStatus === 'paused') {
      narrator.resume();
    } else {
      handleSelectChapter(activeChapterId, true);
    }
  }, [narrationOpen, activeChapterId, narratorStatus, handleSelectChapter]);

  const handleSelectEngineIn3D = useCallback(() => {
    handleSelectZone('engine');
  }, [handleSelectZone]);

  const handleSelectConverterIn3D = useCallback(() => {
    handleSelectZone('catalyst');
  }, [handleSelectZone]);

  const handleTogglePlay = useCallback(() => {
    playClickSound(stateRef.current.uiSoundEnabled);
    const cur = stateRef.current;
    const willPlay = cur.playbackStatus !== 'playing';

    if (willPlay) {
      // Play 1.2s automotive starter crank + ignition rev flare -> continuous warm 4-cylinder rumble!
      if (cur.engineSoundEnabled) {
        engineAudio.start(cur.engineRpm, true);
      }
    } else {
      engineAudio.stop();
    }

    setSimState((prev) => ({
      ...prev,
      playbackStatus: willPlay ? 'playing' : 'paused',
    }));
  }, []);

  const handleToggleEngineSound = useCallback(() => {
    const cur = stateRef.current;
    const nextEnabled = !cur.engineSoundEnabled;
    playClickSound(nextEnabled);

    if (nextEnabled) {
      engineAudio.setMuted(false, cur.playbackStatus === 'playing');
      if (cur.playbackStatus === 'playing') {
        engineAudio.start(cur.engineRpm, false);
      }
    } else {
      engineAudio.setMuted(true, cur.playbackStatus === 'playing');
    }

    setSimState((prev) => ({
      ...prev,
      engineSoundEnabled: nextEnabled,
      uiSoundEnabled: nextEnabled,
    }));
  }, []);

  const handleResetSim = useCallback(() => {
    playClickSound(stateRef.current.uiSoundEnabled);
    engineAudio.stop();
    viewportRef.current?.resetSimulation();
    setSimState((prev) => ({
      ...prev,
      playbackStatus: 'initial',
      gasStream: 'all',
      engineRpm: 1600,
      oxygenLevel: 25,
    }));
  }, []);

  const handleResetCamera = useCallback(() => {
    playClickSound(stateRef.current.uiSoundEnabled);
    viewportRef.current?.resetCamera();
  }, []);

  const handleSelectStream = useCallback((stream: GasStreamFilter) => {
    playClickSound(stateRef.current.uiSoundEnabled);
    setSimState((prev) => ({
      ...prev,
      gasStream: stream,
      showCutaway: stream !== 'all' ? true : prev.showCutaway,
    }));
  }, []);

  const handleSelectCarMode = useCallback((mode: CarDisplayMode) => {
    playClickSound(stateRef.current.uiSoundEnabled);
    setSimState((prev) => ({
      ...prev,
      carMode: mode,
    }));
  }, []);

  const handleChangeRpm = useCallback((rpm: number) => {
    setSimState((prev) => ({
      ...prev,
      engineRpm: rpm,
    }));
  }, []);

  const handleChangeOxygen = useCallback((oxygen: number) => {
    setSimState((prev) => ({
      ...prev,
      oxygenLevel: oxygen,
    }));
  }, []);

  const handleToggleOption = useCallback(
    (key: 'showCutaway' | 'showShell' | 'showLabels' | 'showArrows') => {
      playClickSound(stateRef.current.uiSoundEnabled);
      setSimState((prev) => {
        const nextVal = !prev[key];
        if (key === 'showCutaway' && nextVal && !prev.showShell) {
          return { ...prev, showCutaway: true, showShell: true };
        }
        return { ...prev, [key]: nextVal };
      });
    },
    []
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'Escape') {
        setKnowledgeOpen(false);
        setQuizOpen(false);
        return;
      }
      if (knowledgeOpen || quizOpen) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'r' || e.key === 'R') {
        handleResetCamera();
      } else if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((c) => !c);
      } else if (e.key === '1') {
        handleSelectZone('overview');
      } else if (e.key === '2') {
        handleSelectZone('engine');
      } else if (e.key === '3') {
        handleSelectZone('catalyst');
      } else if (e.key === '4') {
        setKnowledgeOpen(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [knowledgeOpen, quizOpen, handleTogglePlay, handleResetCamera, handleSelectZone]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0f1726] text-slate-100">
      {/* Full-Bleed Interactive 3D Viewport */}
      <SceneViewport
        ref={viewportRef}
        simState={simState}
        onSelectEngine={handleSelectEngineIn3D}
        onSelectConverter={handleSelectConverterIn3D}
      />

      {/* Top Overlay Header with 4-Stage Navigation + Top-Right Engine Sound & Voice Tools */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 px-2.5 pt-2.5 sm:px-4 sm:pt-3">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
          {/* Compact Title Block */}
          <div className="pointer-events-auto rounded-xl border border-slate-700/80 bg-[#101929]/95 px-3 py-1.5 shadow-lg">
            <h1 className="text-xs font-bold tracking-tight text-white whitespace-nowrap sm:text-sm">
              Bộ xúc tác xử lí khí thải ô tô
            </h1>
            <div className="text-[10px] text-slate-400 whitespace-nowrap">
              Mô phỏng 3D · Động cơ → Lõi tổ ong → Ống xả
            </div>
          </div>

          {/* 4-Stage Navigation Bar (Req 2) */}
          <nav
            aria-label="Bốn giai đoạn quan sát"
            className="pointer-events-auto order-3 flex w-full flex-wrap items-center justify-center gap-1 rounded-xl border border-slate-700/80 bg-[#101929]/95 p-1 shadow-lg lg:order-2 lg:w-auto"
          >
            <StageButton
              active={!knowledgeOpen && simState.zone === 'overview'}
              onClick={() => handleSelectZone('overview')}
              num="1"
              fullLabel="Tổng quan hệ thống"
              shortLabel="Tổng quan"
            />
            <StageButton
              active={!knowledgeOpen && simState.zone === 'engine'}
              onClick={() => handleSelectZone('engine')}
              num="2"
              fullLabel="Động cơ đốt nhiên liệu (Sinh CO)"
              shortLabel="Động cơ (Sinh CO)"
            />
            <StageButton
              active={!knowledgeOpen && simState.zone === 'catalyst'}
              onClick={() => handleSelectZone('catalyst')}
              num="3"
              fullLabel="Bộ xúc tác tổ ong (Xử lý CO → CO₂)"
              shortLabel="Xúc tác (CO → CO₂)"
            />
            <button
              type="button"
              onClick={() => {
                playClickSound(simState.uiSoundEnabled);
                setQuizOpen(false);
                setKnowledgeOpen(true);
              }}
              aria-current={knowledgeOpen ? 'page' : undefined}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                knowledgeOpen
                  ? 'bg-teal-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 opacity-85" />
              <span className="font-formula opacity-75">4.</span>
              <span>Nghiên cứu SGK</span>
            </button>
          </nav>

          {/* Top-Right Actions: Engine Audio Speaker Toggle, Voice Explanation, Quiz */}
          <div className="pointer-events-auto order-2 flex items-center gap-1.5 lg:order-3">
            {/* Speaker Toggle Button for Engine Audio (Req 3) */}
            <button
              type="button"
              onClick={handleToggleEngineSound}
              title={
                simState.engineSoundEnabled
                  ? 'Tắt âm thanh động cơ'
                  : 'Bật âm thanh động cơ'
              }
              aria-pressed={simState.engineSoundEnabled}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold shadow-lg transition-colors whitespace-nowrap cursor-pointer ${
                simState.engineSoundEnabled
                  ? 'border-amber-400/60 bg-amber-500/18 text-amber-200 hover:bg-amber-500/28'
                  : 'border-slate-700/80 bg-[#101929]/95 text-slate-400 hover:border-slate-500 hover:text-slate-200'
              }`}
            >
              {simState.engineSoundEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-amber-300" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-slate-500" />
              )}
              <span className="hidden sm:inline">
                {simState.engineSoundEnabled ? 'Âm thanh: Bật' : 'Âm thanh: Tắt'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleTopListenButton}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold shadow-lg transition-colors whitespace-nowrap cursor-pointer ${
                narratorStatus === 'speaking' || narratorStatus === 'loading'
                  ? 'border-teal-400 bg-teal-500 text-slate-950 hover:bg-teal-400'
                  : 'border-teal-500/60 bg-teal-500/20 text-teal-200 hover:bg-teal-500/30 hover:text-white'
              }`}
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>
                {narratorStatus === 'speaking'
                  ? 'Đang giải thích'
                  : narratorStatus === 'loading'
                    ? 'Đang tải...'
                    : 'Nghe giải thích'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playClickSound(simState.uiSoundEnabled);
                setKnowledgeOpen(false);
                setQuizOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#101929]/95 px-2.5 py-1.5 text-xs font-semibold text-slate-100 shadow-lg transition-colors hover:border-teal-500/60 hover:text-teal-200 whitespace-nowrap cursor-pointer"
            >
              <ClipboardCheck className="h-3.5 w-3.5 text-teal-300" />
              <span>Kiểm tra (5)</span>
            </button>
          </div>
        </div>
      </header>

      {/* Collapsible Unified Bottom Control Dock */}
      <ControlDock
        state={simState}
        collapsed={dockCollapsed}
        narrationOpen={narrationOpen}
        activeChapterId={activeChapterId}
        narratorStatus={narratorStatus}
        narratorError={narratorError}
        onToggleCollapse={() => {
          playClickSound(simState.uiSoundEnabled);
          setDockCollapsed((c) => !c);
        }}
        onToggleNarrationBar={() => {
          playClickSound(simState.uiSoundEnabled);
          setDockCollapsed(false);
          setNarrationOpen((o) => !o);
        }}
        onSelectChapter={handleSelectChapter}
        onToggleNarratorPlayPause={handleToggleNarratorPlayPause}
        onStopNarrator={handleStopNarrator}
        onTogglePlay={handleTogglePlay}
        onResetSim={handleResetSim}
        onResetCamera={handleResetCamera}
        onSelectStream={handleSelectStream}
        onSelectCarMode={handleSelectCarMode}
        onChangeRpm={handleChangeRpm}
        onChangeOxygen={handleChangeOxygen}
        onToggleOption={handleToggleOption}
      />

      {/* Stage 4: On-Demand Textbook Knowledge & Deep Q&A Sheet */}
      <KnowledgeModal
        open={knowledgeOpen}
        onClose={() => setKnowledgeOpen(false)}
        onListenChapter={(chapterId) => handleSelectChapter(chapterId, true)}
      />

      {/* On-Demand Interactive 5-Question Quiz */}
      <QuizModal
        open={quizOpen}
        soundEnabled={simState.uiSoundEnabled}
        onClose={() => setQuizOpen(false)}
      />
    </div>
  );
}

interface StageButtonProps {
  active: boolean;
  onClick: () => void;
  num: string;
  fullLabel: string;
  shortLabel: string;
}

function StageButton({ active, onClick, num, fullLabel, shortLabel }: StageButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
        active
          ? 'bg-teal-500 text-slate-950 shadow-sm'
          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
      }`}
    >
      <span className="font-formula mr-1 opacity-75">{num}.</span>
      <span className="hidden xl:inline">{fullLabel}</span>
      <span className="xl:hidden">{shortLabel}</span>
    </button>
  );
}
