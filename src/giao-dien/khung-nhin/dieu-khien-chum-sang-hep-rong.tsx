import React, { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Eye,
  Lightbulb,
  Moon,
  Plug,
  Power,
  RotateCcw,
  Sun,
} from 'lucide-react';
import type { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  getBeamObservationNote,
  INITIAL_RAY_BOX_POS,
  resolveSlitMode,
  type BeamKitCameraPreset,
  type BeamSlitPlateId,
} from '../../phong-lab-3d/chum-sang-hep-rong/du-lieu';

export interface ChumSangHepRongControlsProps {
  instance: SceneInstance;
  hasOutletInScene?: boolean;
  connectedOutletPowered?: boolean;
  onUpdateState: (instanceId: string, patch: Partial<SceneInstance['instanceState']>) => void;
  onRequestPlugToggle?: () => void;
  onFocusView?: (view: BeamKitCameraPreset) => void;
  onToggleLabDarkMode?: (dark: boolean) => void;
}

export const ChumSangHepRongControls: React.FC<ChumSangHepRongControlsProps> = ({
  instance,
  hasOutletInScene = false,
  connectedOutletPowered = false,
  onUpdateState,
  onRequestPlugToggle,
  onFocusView,
  onToggleLabDarkMode,
}) => {
  const [infoOpen, setInfoOpen] = useState(false);

  const st = instance.instanceState || {};
  const acPlugged = Boolean(st.beamKitAcPlugged);
  const hasMainsPower = acPlugged && connectedOutletPowered;
  const lampOn = st.beamKitLampOn === true;
  const powered = hasMainsPower && lampOn;
  const installedPlate: BeamSlitPlateId | null =
    st.beamKitInstalledPlate === null ||
    st.beamKitInstalledPlate === 'single' ||
    st.beamKitInstalledPlate === 'parallel' ||
    st.beamKitInstalledPlate === 'fan'
      ? st.beamKitInstalledPlate
      : 'single';
  const fanVariant: 'divergent' | 'convergent' =
    st.beamKitFanVariant === 'convergent' ? 'convergent' : 'divergent';
  const darkMode = Boolean(st.beamKitDarkMode);
  const showRayDiagram = Boolean(st.beamKitShowRayDiagram);
  const boxAngleDeg =
    typeof st.beamKitBoxAngleDeg === 'number' ? Math.round(st.beamKitBoxAngleDeg) : 0;
  const cameraPreset: BeamKitCameraPreset =
    st.beamKitCameraPreset === 'top' || st.beamKitCameraPreset === 'closeup'
      ? st.beamKitCameraPreset
      : 'default';

  const mode = resolveSlitMode(installedPlate, fanVariant);
  const observationNote = getBeamObservationNote(lampOn, mode, false, hasMainsPower);

  const handleToggleLamp = () => {
    onUpdateState(instance.instanceId, { beamKitLampOn: !lampOn });
  };

  const handleSelectPlate = (plate: BeamSlitPlateId | null) => {
    onUpdateState(instance.instanceId, { beamKitInstalledPlate: plate });
  };

  const handleSelectFanVariant = (variant: 'divergent' | 'convergent') => {
    onUpdateState(instance.instanceId, {
      beamKitInstalledPlate: 'fan',
      beamKitFanVariant: variant,
    });
  };

  const handleToggleDarkMode = () => {
    const nextDark = !darkMode;
    onUpdateState(instance.instanceId, { beamKitDarkMode: nextDark });
    onToggleLabDarkMode?.(nextDark);
  };

  const handleToggleRayDiagram = () => {
    onUpdateState(instance.instanceId, { beamKitShowRayDiagram: !showRayDiagram });
  };

  const handleChangeAngleDeg = (deg: number) => {
    onUpdateState(instance.instanceId, { beamKitBoxAngleDeg: deg });
  };

  const handleResetPose = () => {
    onUpdateState(instance.instanceId, {
      beamKitBoxAngleDeg: 0,
      beamKitBoxPosX: INITIAL_RAY_BOX_POS.x,
      beamKitBoxPosZ: INITIAL_RAY_BOX_POS.z,
      beamKitCameraPreset: 'default',
    });
    onFocusView?.('default');
  };

  const handleSelectCamera = (preset: BeamKitCameraPreset) => {
    onUpdateState(instance.instanceId, { beamKitCameraPreset: preset });
    onFocusView?.(preset);
  };

  return (
    <div className="pointer-events-auto flex flex-col gap-2 rounded-2xl border border-slate-700/85 bg-[#0d1524]/96 p-3 text-slate-100 shadow-2xl max-w-[940px]">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 pb-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">
              Tạo chùm sáng hẹp song song &amp; Biểu diễn tia sáng (KHTN 7 · Hình 15.2 – 15.4)
            </h4>
            <span
              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                !acPlugged
                  ? 'border-rose-500/45 bg-rose-500/15 text-rose-200'
                  : !connectedOutletPowered
                    ? 'border-amber-500/45 bg-amber-500/15 text-amber-200'
                    : !lampOn
                      ? 'border-slate-700 bg-slate-800/80 text-slate-300'
                      : mode === 'single'
                        ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                        : mode === 'parallel'
                          ? 'border-yellow-400/50 bg-yellow-500/20 text-yellow-200'
                          : 'border-sky-400/50 bg-sky-500/20 text-sky-200'
              }`}
            >
              {!acPlugged
                ? 'Chưa cắm điện 220V'
                : !connectedOutletPowered
                  ? 'Ổ điện đang tắt'
                  : !lampOn
                    ? 'Có điện · Đèn tắt'
                    : mode === 'single'
                      ? 'Khe hẹp đơn (H15.3)'
                      : mode === 'parallel'
                        ? '3 khe song song (H15.2b)'
                        : mode === 'divergent'
                          ? 'Phân kì (H15.2c)'
                          : mode === 'convergent'
                            ? 'Hội tụ'
                            : 'Không gắn khe'}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-400 truncate">
            Mở nắp ổ điện âm sàn và cắm phích 2 chấu · Bấm công tắc đỏ bật đèn · Kéo hộp đèn / vòng xoay / 3 tấm chắn khe
          </p>
        </div>

        <button
          type="button"
          onClick={() => setInfoOpen((v) => !v)}
          className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5 text-xs font-semibold text-sky-300 hover:bg-slate-800 transition-colors shrink-0"
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>Kiến thức SGK</span>
          {infoOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Expandable SGK Knowledge Card */}
      {infoOpen && (
        <div className="rounded-xl border border-sky-500/30 bg-slate-900/90 px-3 py-2 text-xs leading-relaxed text-slate-200">
          <ul className="space-y-1">
            <li>
              <span className="font-semibold text-sky-400">1. </span>
              Đường truyền của ánh sáng được biểu diễn bằng một đường thẳng có mũi tên chỉ hướng, gọi là{' '}
              <strong className="font-semibold text-white">tia sáng</strong>.
            </li>
            <li>
              <span className="font-semibold text-sky-400">2. </span>
              Một <strong className="font-semibold text-white">chùm sáng hẹp song song</strong> đi sát mặt tờ giấy có thể xem là một tia sáng.
            </li>
          </ul>
        </div>
      )}

      {/* Main Controls Row 1: 220V Plug, Power Switch, Slit Plates, Lab Dimming, Ray Diagram */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* 220V AC Plug Toggle */}
          <button
            type="button"
            onClick={onRequestPlugToggle}
            title={
              acPlugged
                ? 'Rút phích cắm nguồn 220V khỏi ổ điện'
                : hasOutletInScene
                  ? 'Cắm phích 2 chấu vào ổ điện âm sàn đang mở'
                  : 'Mở nắp ổ điện âm sàn SINOAMIGO để cắm phích 220V'
            }
            className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold whitespace-nowrap transition-colors ${
              acPlugged
                ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                : 'border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
            }`}
          >
            <Plug className="h-3.5 w-3.5" />
            <span>{acPlugged ? 'Rút phích 220V' : 'Cắm phích 220V'}</span>
          </button>

          {/* Lamp Power Switch */}
          <button
            type="button"
            onClick={handleToggleLamp}
            className={`flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
              powered
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                : lampOn
                  ? 'border border-amber-500/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                  : 'border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            <span>{lampOn ? (powered ? 'Đèn: Đang sáng' : 'Công tắc: BẬT (chưa có điện)') : 'Công tắc: TẮT'}</span>
          </button>

          {/* Slit Plate Segmented Selector */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-800/90 p-1">
            {(
              [
                { id: null, label: 'Tháo khe' },
                { id: 'single', label: 'Khe hẹp đơn' },
                { id: 'parallel', label: '3 khe song song' },
                { id: 'fan', label: 'Phân kì / Hội tụ' },
              ] as const
            ).map((opt) => {
              const active = installedPlate === opt.id;
              return (
                <button
                  key={opt.id ?? 'none'}
                  type="button"
                  onClick={() => handleSelectPlate(opt.id)}
                  className={`h-6.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-sky-500 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Divergent / Convergent variant toggle */}
          {installedPlate === 'fan' && (
            <div className="flex items-center gap-1 rounded-lg bg-slate-800/90 p-1">
              <button
                type="button"
                onClick={() => handleSelectFanVariant('divergent')}
                className={`h-6.5 rounded-md px-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  fanVariant === 'divergent'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Phân kì (H15.2c)
              </button>
              <button
                type="button"
                onClick={() => handleSelectFanVariant('convergent')}
                className={`h-6.5 rounded-md px-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  fanVariant === 'convergent'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Hội tụ
              </button>
            </div>
          )}
        </div>

        {/* Dark Room & Red Ray Arrows */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleDarkMode}
            className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
              darkMode
                ? 'border-sky-500/60 bg-sky-500/20 text-sky-200'
                : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700'
            }`}
          >
            {darkMode ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-sky-400" />}
            <span>{darkMode ? 'Bật lại đèn phòng Lab' : 'Tắt bớt đèn phòng Lab'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleRayDiagram}
            className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
              showRayDiagram
                ? 'border-red-500/60 bg-red-500/20 text-red-200'
                : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <Lightbulb className="h-3.5 w-3.5" />
            <span>Biểu diễn tia sáng (H15.4)</span>
          </button>
        </div>
      </div>

      {/* Bottom Row: Angle Slider + Reset + Camera Presets + Live Observation Note */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/90 pt-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-300 whitespace-nowrap">
            Góc hộp đèn:
          </span>
          <input
            type="range"
            min={-45}
            max={45}
            step={1}
            value={Math.max(-45, Math.min(45, boxAngleDeg))}
            onChange={(e) => handleChangeAngleDeg(Number(e.target.value))}
            className="h-1.5 w-24 cursor-pointer accent-sky-500"
          />
          <span className="w-10 text-right font-mono text-xs font-bold text-sky-300 tabular-nums">
            {boxAngleDeg}°
          </span>
          <button
            type="button"
            onClick={handleResetPose}
            title="Đặt lại vị trí & góc hộp đèn ban đầu"
            className="flex h-7 items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Đặt lại</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="flex items-center gap-1 text-xs text-slate-400">
            <Eye className="h-3.5 w-3.5" />
            <span>Góc nhìn:</span>
          </span>
          {(
            [
              { id: 'default', label: 'Mặc định' },
              { id: 'top', label: 'Từ trên' },
              { id: 'closeup', label: 'Cận cảnh' },
            ] as const
          ).map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => handleSelectCamera(cam.id)}
              className={`h-7 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                cameraPreset === cam.id
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {cam.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Observation Summary */}
      <div className="rounded-xl border border-slate-800/90 bg-slate-900/75 px-3 py-1.5 text-[11.5px] leading-relaxed text-slate-300">
        {observationNote}
      </div>
    </div>
  );
};
