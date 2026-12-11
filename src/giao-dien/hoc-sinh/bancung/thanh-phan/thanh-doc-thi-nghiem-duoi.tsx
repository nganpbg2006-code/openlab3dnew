import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  Gauge,
  Hand,
  RotateCcw,
  Send,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PHYSICS_CONSTANTS } from '../vat-ly/cung';
import {
  CameraPreset,
  PhysicsTelemetry,
  SimulationSettings,
} from '../kieu-du-lieu/mo-phong';

interface BottomExperimentDockProps {
  telemetry: PhysicsTelemetry;
  stiffnessNm: number;
  settings: SimulationSettings;
  isHoldingTrigger: boolean;
  onHoldTriggerDown: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onHoldTriggerUp: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onDrawChange: (cm: number) => void;
  onStiffnessChange: (k: number) => void;
  onAimChange: (yawDeg: number, pitchDeg: number) => void;
  onShoot: () => void;
  onReset: () => void;
  onToggleSetting: (
    key: 'showGhostReference' | 'slowMotion' | 'soundEnabled'
  ) => void;
  onSelectPreset: (preset: CameraPreset) => void;
}

const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'overview', label: 'Toàn cảnh' },
  { id: 'aim', label: 'Sau cung' },
  { id: 'bow', label: 'Cây cung' },
  { id: 'follow', label: 'Theo tên' },
  { id: 'target', label: 'Cận bia' },
];

export const BottomExperimentDock: React.FC<BottomExperimentDockProps> = ({
  telemetry,
  stiffnessNm,
  settings,
  isHoldingTrigger,
  onHoldTriggerDown,
  onHoldTriggerUp,
  onDrawChange,
  onStiffnessChange,
  onAimChange,
  onShoot,
  onReset,
  onToggleSetting,
  onSelectPreset,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileTab, setMobileTab] = useState<'controls' | 'telemetry'>(
    'controls'
  );

  const isAiming = telemetry.phase === 'aiming';
  const isAimView = settings.cameraPreset === 'aim';
  const canShoot = isAiming && telemetry.drawCm >= 2;
  const drawRatio = Math.min(
    1,
    Math.max(0, telemetry.drawCm / PHYSICS_CONSTANTS.MAX_DRAW_CM)
  );

  const scaleMaxJ = Math.max(
    60,
    Math.ceil(
      Math.max(
        telemetry.initialEnergyJ,
        telemetry.potentialEnergyJ,
        telemetry.kineticEnergyJ,
        1
      ) / 15
    ) * 15
  );
  const wtPct = Math.min(100, (telemetry.potentialEnergyJ / scaleMaxJ) * 100);
  const wdPct = Math.min(100, (telemetry.kineticEnergyJ / scaleMaxJ) * 100);

  const stepPitch = (delta: number) => {
    if (!isAiming) return;
    onAimChange(telemetry.aimYawDeg, telemetry.aimPitchDeg + delta);
  };

  return (
    <section
      aria-label="Thanh điều khiển và thông số thí nghiệm"
      className="pointer-events-auto w-[min(1000px,100%)] flex flex-col items-center"
    >
      {/* Compact Handle */}
      <button
        type="button"
        onClick={() => setCollapsed((prev) => !prev)}
        className="mb-1 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-md bg-[#0b1220]/95 border border-slate-700 shadow text-[11px] font-semibold text-slate-200 hover:text-white hover:border-slate-500 transition-colors cursor-pointer"
        aria-expanded={!collapsed}
      >
        {collapsed ? (
          <ChevronUp className="w-3.5 h-3.5 text-sky-400" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-sky-400" />
        )}
        <span>{collapsed ? 'Mở bảng điều khiển' : 'Thu gọn'}</span>
      </button>

      {collapsed ? (
        <div className="w-full max-w-2xl rounded-xl bg-[#0b1220]/96 border border-slate-700 shadow-2xl px-3 py-1.5 flex items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-3 font-mono-tabular overflow-x-auto text-slate-300">
            <span className="whitespace-nowrap">
              x <strong className="text-white">{telemetry.drawCm.toFixed(0)} cm</strong>
            </span>
            <span className="whitespace-nowrap text-amber-400">
              Wt <strong>{telemetry.potentialEnergyJ.toFixed(1)} J</strong>
            </span>
            <span className="whitespace-nowrap text-sky-400">
              Wđ <strong>{telemetry.kineticEnergyJ.toFixed(1)} J</strong>
            </span>
            <span className="hidden sm:inline whitespace-nowrap">
              Góc <strong className="text-emerald-400">{telemetry.aimPitchDeg.toFixed(1)}°</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isAimView && isAiming ? (
              <button
                type="button"
                onPointerDown={onHoldTriggerDown}
                onPointerUp={onHoldTriggerUp}
                onPointerCancel={onHoldTriggerUp}
                className={`px-2.5 py-1 rounded-md text-xs font-bold touch-none whitespace-nowrap cursor-pointer ${
                  isHoldingTrigger
                    ? 'bg-orange-600 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                {isHoldingTrigger
                  ? `Kéo ${telemetry.drawCm.toFixed(0)} cm…`
                  : 'Giữ kéo & Thả'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onShoot}
                disabled={!canShoot}
                className={`px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap ${
                  canShoot
                    ? 'bg-sky-600 hover:bg-sky-500 text-white cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                Thả dây
              </button>
            )}
            <button
              type="button"
              onClick={onReset}
              className="px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 whitespace-nowrap cursor-pointer"
            >
              Nạp lại
            </button>
          </div>
        </div>
      ) : (
        <div className="w-full rounded-xl bg-[#0b1220]/96 border border-slate-700 shadow-2xl text-slate-100 overflow-hidden">
          {/* Mobile Tab Switcher */}
          <div className="md:hidden flex items-center justify-between px-3 py-1.5 border-b border-slate-800 bg-[#111c33]">
            <div className="inline-flex items-center gap-1 p-0.5 rounded-md bg-slate-900">
              <button
                type="button"
                onClick={() => setMobileTab('controls')}
                className={`px-2.5 py-0.5 rounded text-[11px] font-semibold ${
                  mobileTab === 'controls'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400'
                }`}
              >
                Điều khiển
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('telemetry')}
                className={`px-2.5 py-0.5 rounded text-[11px] font-semibold ${
                  mobileTab === 'telemetry'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400'
                }`}
              >
                Thông số
              </button>
            </div>
            <span className="font-mono-tabular text-[11px] font-bold text-amber-400">
              Wt {telemetry.potentialEnergyJ.toFixed(1)} J
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 md:divide-x md:divide-slate-800">
            {/* ZONE 1: Compact Metrics & Energy Bars (4 cols) */}
            <div
              className={`${
                mobileTab === 'telemetry' ? 'block' : 'hidden'
              } md:block md:col-span-4 p-2.5 space-y-2`}
            >
              <div className="grid grid-cols-4 gap-1">
                <div className="rounded-md bg-[#121c31] border border-slate-800 px-1.5 py-1">
                  <div className="text-[10px] text-slate-400">Biến dạng</div>
                  <div className="font-mono-tabular text-xs font-bold text-white">
                    {telemetry.drawCm.toFixed(0)} cm
                  </div>
                </div>
                <div className="rounded-md bg-[#121c31] border border-slate-800 px-1.5 py-1">
                  <div className="text-[10px] text-slate-400">Lực F</div>
                  <div className="font-mono-tabular text-xs font-bold text-white">
                    {telemetry.forceN.toFixed(0)} N
                  </div>
                </div>
                <div className="rounded-md bg-[#121c31] border border-slate-800 px-1.5 py-1">
                  <div className="text-[10px] text-slate-400">Vận tốc</div>
                  <div className="font-mono-tabular text-xs font-bold text-sky-300">
                    {telemetry.velocityMs.toFixed(1)} m/s
                  </div>
                </div>
                <div className="rounded-md bg-[#121c31] border border-slate-800 px-1.5 py-1">
                  <div className="text-[10px] text-slate-400">Cự ly</div>
                  <div className="font-mono-tabular text-xs font-bold text-emerald-300">
                    {telemetry.distanceM.toFixed(1)} m
                  </div>
                </div>
              </div>

              <div className="rounded-md bg-[#121c31] border border-slate-800 px-2.5 py-1.5 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="w-16 shrink-0 text-[11px] font-semibold text-amber-300">
                    Wt (Đàn hồi)
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-[width] duration-75"
                      style={{ width: `${wtPct}%` }}
                    />
                  </div>
                  <span className="w-14 text-right font-mono-tabular text-[11px] font-bold text-amber-400 shrink-0">
                    {telemetry.potentialEnergyJ.toFixed(1)} J
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-16 shrink-0 text-[11px] font-semibold text-sky-300">
                    Wđ (Bay)
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-500 transition-[width] duration-75"
                      style={{ width: `${wdPct}%` }}
                    />
                  </div>
                  <span className="w-14 text-right font-mono-tabular text-[11px] font-bold text-sky-400 shrink-0">
                    {telemetry.kineticEnergyJ.toFixed(1)} J
                  </span>
                </div>
              </div>

              {telemetry.outcome && (
                <div
                  className={`text-[11px] font-semibold truncate px-0.5 ${
                    telemetry.outcome.hitTarget
                      ? 'text-emerald-400'
                      : 'text-amber-400'
                  }`}
                >
                  {telemetry.outcome.hitTarget
                    ? `Trúng: ${telemetry.outcome.targetRingLabel} · Cắm ${telemetry.outcome.penetrationCm.toFixed(1)} cm`
                    : `Rơi tại ${telemetry.outcome.distanceM.toFixed(1)} m (chưa tới bia 18 m)`}
                </div>
              )}
            </div>

            {/* ZONE 2: Sliders, Arrow Up/Down & Shoot Actions (5 cols) */}
            <div
              className={`${
                mobileTab === 'controls' ? 'block' : 'hidden'
              } md:block md:col-span-5 p-2.5 space-y-2`}
            >
              {/* Row 1: Draw x & Stiffness k */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <label htmlFor="dock-slider-draw" className="font-semibold text-slate-300">
                      Kéo dây x
                    </label>
                    <span className="font-mono-tabular font-bold text-sky-400">
                      {telemetry.drawCm.toFixed(0)} cm
                    </span>
                  </div>
                  <input
                    id="dock-slider-draw"
                    type="range"
                    min={0}
                    max={PHYSICS_CONSTANTS.MAX_DRAW_CM}
                    step={1}
                    value={telemetry.drawCm}
                    disabled={!isAiming}
                    onChange={(e) => onDrawChange(Number(e.target.value))}
                    className="bow-slider w-full bg-slate-700"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <label htmlFor="dock-slider-stiffness" className="font-semibold text-slate-300">
                      Độ cứng k
                    </label>
                    <span className="font-mono-tabular font-bold text-amber-400">
                      {stiffnessNm} N/m
                    </span>
                  </div>
                  <input
                    id="dock-slider-stiffness"
                    type="range"
                    min={PHYSICS_CONSTANTS.MIN_STIFFNESS_NM}
                    max={PHYSICS_CONSTANTS.MAX_STIFFNESS_NM}
                    step={25}
                    value={stiffnessNm}
                    disabled={!isAiming}
                    onChange={(e) => onStiffnessChange(Number(e.target.value))}
                    className="bow-slider w-full bg-slate-700"
                  />
                </div>
              </div>

              {/* Row 2: Arrow Up/Down (Pitch) + Horizontal Yaw */}
              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-7">
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <label htmlFor="dock-slider-pitch" className="font-semibold text-slate-300">
                      Mũi tên lên / xuống
                    </label>
                    <span className="font-mono-tabular font-bold text-emerald-400">
                      {telemetry.aimPitchDeg > 0 ? '+' : ''}
                      {telemetry.aimPitchDeg.toFixed(1)}°
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!isAiming}
                      onClick={() => stepPitch(-1.5)}
                      className="inline-flex items-center justify-center w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-40 cursor-pointer shrink-0"
                      title="Hạ mũi tên xuống"
                      aria-label="Hạ mũi tên xuống"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <input
                      id="dock-slider-pitch"
                      type="range"
                      min={PHYSICS_CONSTANTS.MIN_PITCH_DEG}
                      max={PHYSICS_CONSTANTS.MAX_PITCH_DEG}
                      step={0.5}
                      value={telemetry.aimPitchDeg}
                      disabled={!isAiming}
                      onChange={(e) =>
                        onAimChange(telemetry.aimYawDeg, Number(e.target.value))
                      }
                      className="bow-slider w-full bg-slate-700"
                    />
                    <button
                      type="button"
                      disabled={!isAiming}
                      onClick={() => stepPitch(1.5)}
                      className="inline-flex items-center justify-center w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-40 cursor-pointer shrink-0"
                      title="Nâng mũi tên lên"
                      aria-label="Nâng mũi tên lên"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="col-span-5">
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <label htmlFor="dock-slider-yaw" className="font-semibold text-slate-300">
                      Hướng ngang
                    </label>
                    <button
                      type="button"
                      disabled={!isAiming}
                      onClick={() =>
                        onAimChange(0, PHYSICS_CONSTANTS.LAUNCH_ELEVATION_DEG)
                      }
                      className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-sky-400 hover:text-sky-300 disabled:opacity-40 cursor-pointer"
                      title="Đưa mũi tên về tâm bia"
                    >
                      <Target className="w-3 h-3" />
                      <span>Tâm</span>
                    </button>
                  </div>
                  <input
                    id="dock-slider-yaw"
                    type="range"
                    min={PHYSICS_CONSTANTS.MIN_YAW_DEG}
                    max={PHYSICS_CONSTANTS.MAX_YAW_DEG}
                    step={0.5}
                    value={telemetry.aimYawDeg}
                    disabled={!isAiming}
                    onChange={(e) =>
                      onAimChange(Number(e.target.value), telemetry.aimPitchDeg)
                    }
                    className="bow-slider w-full bg-slate-700"
                  />
                </div>
              </div>

              {/* Row 3: Primary Shoot / Hold-to-Draw / Reset Actions */}
              <div className="flex items-center gap-2 pt-0.5">
                {isAimView && isAiming ? (
                  <>
                    <button
                      type="button"
                      onPointerDown={onHoldTriggerDown}
                      onPointerUp={onHoldTriggerUp}
                      onPointerCancel={onHoldTriggerUp}
                      className={`relative flex-1 overflow-hidden inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold touch-none cursor-pointer whitespace-nowrap ${
                        isHoldingTrigger
                          ? 'bg-orange-600 text-white'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      }`}
                    >
                      {isHoldingTrigger && (
                        <span
                          className="absolute inset-y-0 left-0 bg-amber-400/40 transition-[width] duration-75"
                          style={{ width: `${drawRatio * 100}%` }}
                        />
                      )}
                      <Hand className="relative z-10 w-3.5 h-3.5 shrink-0" />
                      <span className="relative z-10">
                        {isHoldingTrigger
                          ? `Kéo ${telemetry.drawCm.toFixed(0)} cm — Thả để bắn`
                          : 'Giữ kéo dây → Thả bắn'}
                      </span>
                    </button>

                    {!isHoldingTrigger && canShoot && (
                      <button
                        type="button"
                        onClick={onShoot}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white cursor-pointer whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Bắn ({telemetry.drawCm.toFixed(0)} cm)</span>
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={onShoot}
                    disabled={!canShoot}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                      canShoot
                        ? 'bg-sky-600 hover:bg-sky-500 text-white cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Thả dây (Bắn tên)</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onReset}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Nạp lại</span>
                </button>
              </div>
            </div>

            {/* ZONE 3: Camera Presets & Toggles (3 cols) */}
            <div
              className={`${
                mobileTab === 'controls' ? 'block' : 'hidden'
              } md:block md:col-span-3 p-2.5 space-y-2`}
            >
              <div className="grid grid-cols-3 gap-1 bg-[#121c31] border border-slate-800 p-1 rounded-lg">
                {CAMERA_PRESETS.map((p) => {
                  const active = settings.cameraPreset === p.id;
                  const isAimBtn = p.id === 'aim';
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectPreset(p.id)}
                      className={`inline-flex items-center justify-center gap-1 px-1.5 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap truncate cursor-pointer ${
                        active
                          ? isAimBtn
                            ? 'bg-emerald-600 text-white'
                            : 'bg-sky-600 text-white'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      {isAimBtn && <Crosshair className="w-3 h-3 shrink-0" />}
                      <span className="truncate">{p.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() => onToggleSetting('showGhostReference')}
                  className={`inline-flex items-center justify-center gap-1 px-1.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    settings.showGhostReference
                      ? 'bg-sky-950/80 border-sky-500 text-sky-300'
                      : 'bg-[#121c31] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                  title="Hiện dáng cung ban đầu (Hình 2.4)"
                >
                  <Eye className="w-3 h-3 shrink-0" />
                  <span>Dáng gốc</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleSetting('slowMotion')}
                  className={`inline-flex items-center justify-center gap-1 px-1.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    settings.slowMotion
                      ? 'bg-amber-950/80 border-amber-500 text-amber-300'
                      : 'bg-[#121c31] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                  title="Quay chậm khi bắn"
                >
                  <Gauge className="w-3 h-3 shrink-0" />
                  <span>Chậm</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleSetting('soundEnabled')}
                  className={`inline-flex items-center justify-center gap-1 px-1.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    settings.soundEnabled
                      ? 'bg-emerald-950/80 border-emerald-500 text-emerald-300'
                      : 'bg-[#121c31] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                  title="Bật / Tắt âm thanh"
                >
                  {settings.soundEnabled ? (
                    <Volume2 className="w-3 h-3 shrink-0" />
                  ) : (
                    <VolumeX className="w-3 h-3 shrink-0" />
                  )}
                  <span>Âm</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
