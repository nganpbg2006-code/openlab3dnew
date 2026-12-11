/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback, useEffect } from 'react';
import { AnchorScreenPos, FurnaceState } from './kieu-du-lieu/lo';
import { BlastFurnaceCanvas } from './thanh-phan/khung-ve-lo-cao';
import { AnchorLabelsOverlay } from './thanh-phan/lop-phu-nhan-neo';
import { ControlDock } from './thanh-phan/thanh-doc-dieu-khien';
import { KnowledgeModals } from './thanh-phan/hop-thoai-kien-thuc';
import { soundEngine } from './tien-ich/dong-co-am-thanh';

const INITIAL_STATE: FurnaceState = {
  hasIronOre: true,
  hasCoke: true,
  hasLimestone: true,
  isCharging: true,
  hotBlastActive: true,
  hotBlastIntensity: 'standard',
  slagTapOpen: false,
  ironTapOpen: false,
  ironLevel: 0.42,
  slagLevel: 0.34,
  hearthTemp: 1650,
  showTemperatureZones: false,
  showLabels: true,
  showSteelModal: false,
  showReactionsModal: false,
  showGuideModal: false,
  autoCycleActive: true,
  soundEnabled: false,
  cameraPreset: 'front',
  activeStep: 3,
};

export function BlastFurnaceSimulation() {
  const [state, setState] = useState<FurnaceState>(INITIAL_STATE);
  const [anchors, setAnchors] = useState<Record<string, AnchorScreenPos>>({});
  const [warningMessage, setWarningMessage] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      soundEngine.updateContinuousSounds(false, false, false);
    };
  }, []);

  // Sync procedural audio engine with simulation state
  useEffect(() => {
    const isPouring =
      (state.slagTapOpen && state.slagLevel > 0.02) ||
      (state.ironTapOpen && state.ironLevel > 0.02);
    soundEngine.updateContinuousSounds(
      state.soundEnabled,
      state.hotBlastActive,
      isPouring
    );
  }, [
    state.soundEnabled,
    state.hotBlastActive,
    state.slagTapOpen,
    state.slagLevel,
    state.ironTapOpen,
    state.ironLevel,
  ]);

  const handleUpdateState = useCallback(
    (updater: (prev: FurnaceState) => FurnaceState) => {
      setState(updater);
    },
    []
  );

  const handleReset = useCallback(() => {
    soundEngine.playClickTone(state.soundEnabled, 320);
    setState((prev) => ({
      ...INITIAL_STATE,
      isCharging: false,
      hotBlastActive: false,
      slagTapOpen: false,
      ironTapOpen: false,
      ironLevel: 0.0,
      slagLevel: 0.0,
      hearthTemp: 25,
      autoCycleActive: false,
      soundEnabled: prev.soundEnabled,
      activeStep: 1,
    }));
  }, [state.soundEnabled]);

  const handleToggleAutoCycle = useCallback(() => {
    soundEngine.playClickTone(state.soundEnabled, 520);
    setState((prev) => {
      const nextAuto = !prev.autoCycleActive;
      if (nextAuto) {
        return {
          ...prev,
          autoCycleActive: true,
          hasIronOre: true,
          hasCoke: true,
          hasLimestone: true,
          isCharging: true,
          hotBlastActive: true,
          activeStep: 3,
        };
      }
      return {
        ...prev,
        autoCycleActive: false,
      };
    });
  }, [state.soundEnabled]);

  const handleApplyGuidedStep = useCallback(
    (step: number) => {
      soundEngine.playClickTone(state.soundEnabled, 460);
      setState((prev) => {
        if (step === 1) {
          return {
            ...prev,
            activeStep: 1,
            isCharging: false,
            hotBlastActive: false,
            slagTapOpen: false,
            ironTapOpen: false,
            autoCycleActive: false,
            showLabels: true,
            cameraPreset: 'front',
          };
        }
        if (step === 2) {
          return {
            ...prev,
            activeStep: 2,
            hasIronOre: true,
            hasCoke: true,
            hasLimestone: true,
            isCharging: true,
            hotBlastActive: false,
            slagTapOpen: false,
            ironTapOpen: false,
            autoCycleActive: false,
            cameraPreset: 'top',
          };
        }
        if (step === 3) {
          return {
            ...prev,
            activeStep: 3,
            hasIronOre: true,
            hasCoke: true,
            hasLimestone: true,
            isCharging: true,
            hotBlastActive: true,
            slagTapOpen: false,
            ironTapOpen: false,
            autoCycleActive: true,
            cameraPreset: 'front',
          };
        }
        if (step === 4) {
          return {
            ...prev,
            activeStep: 4,
            hasIronOre: true,
            hasCoke: true,
            hasLimestone: true,
            isCharging: true,
            hotBlastActive: true,
            ironLevel: Math.max(prev.ironLevel, 0.65),
            slagLevel: Math.max(prev.slagLevel, 0.55),
            slagTapOpen: true,
            ironTapOpen: true,
            autoCycleActive: false,
            cameraPreset: 'hearth',
          };
        }
        if (step === 5) {
          return {
            ...prev,
            activeStep: 5,
            hasIronOre: true,
            hasCoke: true,
            hasLimestone: false,
            isCharging: true,
            hotBlastActive: true,
            slagTapOpen: false,
            ironTapOpen: false,
            autoCycleActive: false,
            cameraPreset: 'front',
          };
        }
        if (step === 6) {
          return {
            ...prev,
            activeStep: 6,
            showSteelModal: true,
          };
        }
        return prev;
      });
    },
    [state.soundEnabled]
  );

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0B111E] flex flex-col select-none">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="relative z-30 flex items-center justify-between gap-8 px-6 py-3 bg-[#0F172A] border-b border-slate-800 shrink-0">
        {/* Zone 1: Brand / Lesson Title (Single text element, one line) */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setState((prev) => ({ ...prev, cameraPreset: 'front' }));
          }}
          className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          Hình 13.6: Sơ Đồ Lò Cao Sản Xuất Gang (KHTN 6)
        </a>

        {/* Zone 2: 4 concise single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-300">
          <button
            type="button"
            onClick={() =>
              setState((prev) => ({ ...prev, showGuideModal: true }))
            }
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Quy trình 6 bước
          </button>
          <button
            type="button"
            onClick={() =>
              setState((prev) => ({
                ...prev,
                showTemperatureZones: !prev.showTemperatureZones,
              }))
            }
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Phân vùng nhiệt độ
          </button>
          <button
            type="button"
            onClick={() =>
              setState((prev) => ({ ...prev, showReactionsModal: true }))
            }
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Nguyên lý &amp; Phản ứng
          </button>
          <button
            type="button"
            onClick={() =>
              setState((prev) => ({ ...prev, showSteelModal: true }))
            }
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Luyện Gang thành Thép
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() =>
              setState((prev) => ({ ...prev, showSteelModal: true }))
            }
            className="px-4 py-2 text-xs font-semibold text-white bg-sky-600 rounded-lg hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0"
          >
            So sánh Gang &amp; Thép
          </button>
        </div>
      </header>

      {/* Main 3D Viewport Stage + Right-Docked Control Sidebar */}
      <main className="relative flex-1 w-full h-full min-h-0 overflow-hidden flex flex-row">
        <div className="relative flex-1 min-w-0 h-full overflow-hidden">
          <BlastFurnaceCanvas
            state={state}
            onUpdateState={handleUpdateState}
            onUpdateAnchors={setAnchors}
            onWarningChange={setWarningMessage}
          />

          {/* Projected 3D Textbook Labels matching Hình 13.6 */}
          <AnchorLabelsOverlay
            anchors={anchors}
            state={state}
            onToggleCharge={() => {
              soundEngine.playClickTone(state.soundEnabled, 480);
              setState((prev) => ({
                ...prev,
                isCharging: !prev.isCharging,
                autoCycleActive: false,
              }));
            }}
            onToggleBlast={() => {
              soundEngine.playClickTone(state.soundEnabled, 400);
              setState((prev) => ({
                ...prev,
                hotBlastActive: !prev.hotBlastActive,
                autoCycleActive: false,
              }));
            }}
            onToggleSlagTap={() => {
              soundEngine.playClickTone(state.soundEnabled, 520);
              setState((prev) => ({
                ...prev,
                slagTapOpen: !prev.slagTapOpen,
                autoCycleActive: false,
              }));
            }}
            onToggleIronTap={() => {
              soundEngine.playClickTone(state.soundEnabled, 360);
              setState((prev) => ({
                ...prev,
                ironTapOpen: !prev.ironTapOpen,
                autoCycleActive: false,
              }));
            }}
          />
        </div>

        {/* Right-Docked Collapsible Control Sidebar */}
        <ControlDock
          state={state}
          warningMessage={warningMessage}
          onUpdateState={handleUpdateState}
          onReset={handleReset}
          onToggleAutoCycle={handleToggleAutoCycle}
          onApplyGuidedStep={handleApplyGuidedStep}
        />

        {/* Educational & Guided Modals */}
        <KnowledgeModals
          state={state}
          onCloseSteel={() =>
            setState((prev) => ({ ...prev, showSteelModal: false }))
          }
          onCloseReactions={() =>
            setState((prev) => ({ ...prev, showReactionsModal: false }))
          }
          onCloseGuide={() =>
            setState((prev) => ({ ...prev, showGuideModal: false }))
          }
          onApplyGuidedStep={handleApplyGuidedStep}
        />
      </main>
    </div>
  );
}

export default BlastFurnaceSimulation;
