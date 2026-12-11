import { useCallback, useEffect, useRef, useState } from 'react';
import { guitarAudio } from './am-thanh/dan-ghi-ta';
import { BottomControlBar } from './thanh-phan/thanh-dieu-khien-duoi';
import { ActivePluckState, OscilloscopeCard } from './thanh-phan/the-dao-dong-ky';
import { QuizModal } from './thanh-phan/hop-thoai-trac-nghiem';
import { getStringById } from './du-lieu/dan-ghi-ta';
import {
  CameraViewMode,
  GuitarViewport,
  GuitarViewportHandle,
} from './canh/khung-nhin-dan-ghi-ta';

export function DanGhitaSimulation() {
  const viewportRef = useRef<GuitarViewportHandle | null>(null);
  const compareTimersRef = useRef<number[]>([]);
  const pluckCounterRef = useRef(0);

  const [pluckForce, setPluckForce] = useState<number>(0.72);
  const pluckForceRef = useRef<number>(pluckForce);
  pluckForceRef.current = pluckForce;

  const [viewMode, setViewMode] = useState<CameraViewMode>('closeup');
  const [cardCollapsed, setCardCollapsed] = useState<boolean>(false);
  const [quizOpen, setQuizOpen] = useState<boolean>(false);
  const [isComparing, setIsComparing] = useState<boolean>(false);
  const [activePluck, setActivePluck] = useState<ActivePluckState | null>(null);

  const clearCompareTimers = useCallback(() => {
    for (const id of compareTimersRef.current) {
      window.clearTimeout(id);
    }
    compareTimersRef.current = [];
    setIsComparing(false);
  }, []);

  const triggerPluck = useCallback((stringId: number, overrideForce?: number) => {
    const force = overrideForce ?? pluckForceRef.current;
    const spec = getStringById(stringId);

    guitarAudio.pluck(stringId, force);
    viewportRef.current?.pluckVisualString(stringId, force);

    pluckCounterRef.current += 1;
    setActivePluck({
      spec,
      force,
      pluckedAt: performance.now(),
      pluckCounter: pluckCounterRef.current,
    });
  }, []);

  // Auto-compare String 6 (82 Hz, lowest) then String 1 (330 Hz, highest)
  const handleCompareStrings = useCallback(() => {
    clearCompareTimers();
    setIsComparing(true);

    // Ensure close-up framing if user is in full view? Keep current view so we never hijack camera unexpectedly,
    // and pluck String 6 first, then String 1 after 1.35s for clear auditory + visual contrast!
    triggerPluck(6);

    const t1 = window.setTimeout(() => {
      triggerPluck(1);
    }, 1350);

    const t2 = window.setTimeout(() => {
      setIsComparing(false);
    }, 2800);

    compareTimersRef.current = [t1, t2];
  }, [clearCompareTimers, triggerPluck]);

  // Cleanup compare timers on unmount
  useEffect(() => {
    return () => {
      for (const id of compareTimersRef.current) {
        window.clearTimeout(id);
      }
    };
  }, []);

  // Keyboard shortcuts: Keys 1-6 pluck strings 1-6 (disabled while typing inside quiz inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key >= '1' && e.key <= '6') {
        clearCompareTimers();
        triggerPluck(Number(e.key));
      } else if (e.key === 'Escape' && quizOpen) {
        setQuizOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clearCompareTimers, quizOpen, triggerPluck]);

  const handleToggleView = useCallback(() => {
    setViewMode((prev) => (prev === 'closeup' ? 'full' : 'closeup'));
  }, []);

  return (
    <main className="relative h-full w-full overflow-hidden select-none bg-[#d5d2cb] text-slate-900">
      {/* Full-viewport 3D Acoustic Guitar Canvas (>85% unobstructed area) */}
      <GuitarViewport
        ref={viewportRef}
        viewMode={viewMode}
        onStringPluck={(stringId) => {
          clearCompareTimers();
          triggerPluck(stringId);
        }}
      />

      {/* Top-Left Collapsible Info & Real-Time Oscilloscope Card */}
      <OscilloscopeCard
        activePluck={activePluck}
        currentForce={pluckForce}
        collapsed={cardCollapsed}
        onToggleCollapse={() => setCardCollapsed((prev) => !prev)}
      />

      {/* Bottom Floating Pill Control Dock */}
      <BottomControlBar
        pluckForce={pluckForce}
        onChangeForce={setPluckForce}
        viewMode={viewMode}
        onToggleView={handleToggleView}
        isComparing={isComparing}
        onCompareStrings={handleCompareStrings}
        onOpenQuiz={() => setQuizOpen(true)}
      />

      {/* Interactive SGK KHTN 7 Quiz Modal */}
      <QuizModal
        open={quizOpen}
        onClose={() => setQuizOpen(false)}
        onReplayCompare={handleCompareStrings}
        isComparing={isComparing}
      />
    </main>
  );
}
