import React from 'react';
import {
  Camera,
  Eye,
  EyeOff,
  Info,
  Play,
  Plug,
  Plus,
  Power,
  RotateCcw,
  Sliders,
  Square,
  Unplug,
  Zap,
} from 'lucide-react';
import type { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  formatTimerReading,
  MODE_DISPLAY,
  PART_INFO,
  RANGE_DISPLAY,
  TIMER_MODES,
  type PartId,
  type RangeMode,
  type TimerMode,
} from '../../phong-lab-3d/dong-ho/mo-phong';
import { donghoSoundEngine } from '../../phong-lab-3d/dong-ho/dong-co-am-thanh';

export interface DigitalTimerControlsProps {
  instance: SceneInstance;
  hasOutletInScene: boolean;
  connectedOutletPowered: boolean;
  onUpdateState: (
    instanceId: string,
    patch: Partial<SceneInstance['instanceState']>,
  ) => void;
  onRequestPlugToggle: () => void;
  onSpawnOutlet?: () => void;
  onFocusFace?: (face: 'front' | 'back') => void;
  onTriggerResetSpring?: () => void;
  /** Đợt 3.9 — Báo cho phía ngoài khi RESET thành công (để hủy phiên đo dở của cổng quang). */
  onTimerReset?: (timerInstanceId: string) => void;
}

const PART_IDS: PartId[] = ['1', '2', '3', '4', '5'];

export const DigitalTimerControls: React.FC<DigitalTimerControlsProps> = ({
  instance,
  hasOutletInScene,
  connectedOutletPowered,
  onUpdateState,
  onRequestPlugToggle,
  onSpawnOutlet,
  onFocusFace,
  onTriggerResetSpring,
  onTimerReset,
}) => {
  const st = instance.instanceState || {};
  const acPlugged = Boolean(st.timerAcPlugged);
  const powerOn = Boolean(st.timerPowerOn);
  const powered = acPlugged && connectedOutletPowered && powerOn;
  const range: RangeMode = st.timerRange === '99.99' ? '99.99' : '9.999';
  const mode: TimerMode =
    st.timerMode && (TIMER_MODES as readonly string[]).includes(st.timerMode)
      ? (st.timerMode as TimerMode)
      : 'A';
  const elapsedSec =
    typeof st.timerElapsedSec === 'number' ? st.timerElapsedSec : 0;
  const timerRunning = Boolean(st.timerRunning) && powered;
  const showLabels = st.timerShowLabels !== false;
  const activePart: PartId | null = st.timerActivePart ?? '1';
  const notice = st.timerNotice;
  const socketNum =
    typeof st.timerSocketIndex === 'number' ? st.timerSocketIndex + 1 : 2;

  const formattedReading = formatTimerReading(elapsedSec, range);

  const handleTogglePower = () => {
    const nextPower = !powerOn;
    donghoSoundEngine.playPowerRocker(nextPower);
    if (!acPlugged && nextPower) {
      onUpdateState(instance.instanceId, {
        timerPowerOn: true,
        timerActivePart: '4',
        timerNotice: hasOutletInScene
          ? 'Công tắc POWER (4) đã bật ON nhưng chưa cắm điện — Hãy kéo phích cắm 2 chân vào Ổ điện âm sàn!'
          : 'Công tắc POWER (4) đã bật ON nhưng chưa mở nắp Ổ điện âm sàn — Hãy bấm mở nắp ổ điện âm sàn rồi cắm phích!',
      });
      return;
    }
    if (acPlugged && !connectedOutletPowered && nextPower) {
      onUpdateState(instance.instanceId, {
        timerPowerOn: true,
        timerActivePart: '4',
        timerNotice:
          'Công tắc POWER (4) đã bật ON nhưng nguồn ổ điện đang TẮT!',
      });
      return;
    }
    onUpdateState(instance.instanceId, {
      timerPowerOn: nextPower,
      timerRunning: nextPower ? timerRunning : false,
      timerActivePart: '4',
      timerNotice: nextPower
        ? 'Đã bật công tắc nguồn POWER (4) — Màn hình LED 7 đoạn sáng đỏ.'
        : 'Đã tắt công tắc nguồn POWER (4).',
    });
  };

  const handleToggleRange = () => {
    const nextRange: RangeMode = range === '9.999' ? '99.99' : '9.999';
    donghoSoundEngine.playToggleFlip();
    onUpdateState(instance.instanceId, {
      timerRange: nextRange,
      timerElapsedSec: 0,
      timerActivePart: '1',
      timerNotice: `Đã gạt (1) THANG ĐO sang ${RANGE_DISPLAY[nextRange].label} (ĐCNN: ${RANGE_DISPLAY[nextRange].dcnn}).`,
    });
  };

  const handleSelectMode = (nextMode: TimerMode) => {
    donghoSoundEngine.playKnobDetent();
    onUpdateState(instance.instanceId, {
      timerMode: nextMode,
      timerElapsedSec: 0,
      timerActivePart: '2',
      timerNotice: `Đã xoay núm (2) MODE sang chế độ ${MODE_DISPLAY[nextMode].label}.`,
    });
  };

  const handleReset = () => {
    donghoSoundEngine.playResetClick();
    onTriggerResetSpring?.();
    if (!acPlugged) {
      onUpdateState(instance.instanceId, {
        timerActivePart: '3',
        timerNotice: hasOutletInScene
          ? 'Chưa cắm phích điện 220V — Hãy kéo phích cắm vào Ổ điện âm sàn trước.'
          : 'Chưa mở nắp Ổ điện âm sàn — Hãy bấm mở nắp ổ điện âm sàn rồi cắm phích trước.',
      });
      return;
    }
    if (!connectedOutletPowered) {
      onUpdateState(instance.instanceId, {
        timerActivePart: '3',
        timerNotice: 'Nguồn ổ điện 220V đang TẮT — Hãy kiểm tra lại ổ điện.',
      });
      return;
    }
    if (!powerOn) {
      onUpdateState(instance.instanceId, {
        timerActivePart: '3',
        timerNotice: 'Chưa bật công tắc nguồn POWER (4) ở mặt sau đồng hồ.',
      });
      return;
    }
    onUpdateState(instance.instanceId, {
      timerElapsedSec: 0,
      timerActivePart: '3',
      timerNotice:
        'Đã nhấn nút (3) RESET — Đưa giá trị hiển thị trên mặt đồng hồ về 0.000 s.',
    });
    // Đợt 3.9 — RESET đồng hồ thì hủy phiên đo dở của cổng quang.
    onTimerReset?.(instance.instanceId);
  };

  const handleToggleRunning = () => {
    if (!acPlugged) {
      donghoSoundEngine.playResetClick();
      onUpdateState(instance.instanceId, {
        timerNotice:
          'Chưa cắm phích điện 220V vào Ổ điện âm sàn — Không thể chạy bộ đếm thời gian.',
      });
      return;
    }
    if (!connectedOutletPowered) {
      donghoSoundEngine.playResetClick();
      onUpdateState(instance.instanceId, {
        timerNotice:
          'Nguồn ổ điện 220V đang TẮT — Hãy kiểm tra lại nguồn ổ điện.',
      });
      return;
    }
    if (!powerOn) {
      donghoSoundEngine.playResetClick();
      onUpdateState(instance.instanceId, {
        timerActivePart: '4',
        timerNotice:
          'Chưa bật công tắc POWER (4) ở mặt sau — Hãy bật nguồn trước khi đo.',
      });
      return;
    }
    const nextRun = !timerRunning;
    donghoSoundEngine.playGateBeep(nextRun ? 'A' : 'B');
    onUpdateState(instance.instanceId, {
      timerRunning: nextRun,
      timerNotice: nextRun
        ? `Đang đếm thời gian tự động theo chế độ MODE ${MODE_DISPLAY[mode].label}...`
        : `Đã dừng đếm tại t = ${formattedReading} s.`,
    });
  };

  const selectedPartInfo = activePart ? PART_INFO[activePart] : null;

  const statusText = powered
    ? 'ĐANG CẤP NGUỒN'
    : acPlugged
      ? connectedOutletPowered
        ? `ĐÃ CẮM Ổ ${socketNum} (POWER OFF)`
        : `ĐÃ CẮM Ổ ${socketNum} (Ổ ĐIỆN TẮT)`
      : 'CHƯA CẮM 220V';

  return (
    <div className="pointer-events-auto flex flex-col gap-2 rounded-2xl border border-slate-700/80 bg-slate-950/92 p-3 text-slate-100 shadow-2xl max-w-[800px]">
      {/* Header Row: Equipment Title + Live 7-Segment LED Readout + Camera Face Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 pb-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/20 text-amber-300 border border-amber-400/40 font-bold text-xs">
            1.5
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                Đồng hồ đo thời gian hiện số (MC964)
              </h4>
              <span
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                  powered
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : acPlugged
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    powered
                      ? 'bg-emerald-400'
                      : acPlugged
                        ? 'bg-amber-400'
                        : 'bg-rose-400'
                  }`}
                />
                {statusText}
              </span>
            </div>
            <p className="text-[10px] text-slate-400">
              Hình 1.5 SGK KHTN — Thiết bị đồng hồ độc lập, kéo phích 2 chân cắm vào Ổ điện âm sàn 220V
            </p>
          </div>
        </div>

        {/* Live 7-Segment LED Readout Badge */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-red-900/70 bg-black px-3 py-1.5 shadow-inner">
            <div className="flex flex-col">
              <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
                LED {RANGE_DISPLAY[range].label}
              </span>
              <span className="text-[9px] font-semibold text-amber-400/90">
                MODE: {MODE_DISPLAY[mode].label}
              </span>
            </div>
            <div
              className={`font-mono text-lg font-black tracking-widest px-1.5 ${
                powered
                  ? 'text-red-500 drop-shadow-[0_0_8px_rgba(239,68,68,0.85)]'
                  : 'text-red-950/60'
              }`}
            >
              {powered ? formattedReading : '8.8.8.8'}
            </div>
            <span className="text-[10px] font-bold text-slate-400">s</span>
          </div>

          {/* Front / Back Camera Presets */}
          {onFocusFace && (
            <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/90 p-1">
              <button
                type="button"
                onClick={() => onFocusFace('front')}
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/20 transition-colors"
                title="Xoay camera nhìn trực diện Mặt trước (Hình 1.5a)"
              >
                <Camera className="h-3.5 w-3.5" />
                Mặt trước (1.5a)
              </button>
              <button
                type="button"
                onClick={() => onFocusFace('back')}
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors"
                title="Xoay camera nhìn trực diện Mặt sau & Giắc cắm (Hình 1.5b)"
              >
                <Camera className="h-3.5 w-3.5" />
                Mặt sau (1.5b)
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Interactive Controls Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        {/* 220V AC Plug Toggle or Quick Spawn Separate Outlet */}
        {!hasOutletInScene && !acPlugged && onSpawnOutlet ? (
          <button
            type="button"
            onClick={onSpawnOutlet}
            className="flex items-center gap-1.5 rounded-xl border border-cyan-500/60 bg-cyan-500/20 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30 transition-all"
            title="Lấy thêm thiết bị Ổ điện 3 lỗ 220V (Điện Quang) tách rời đặt lên bàn thí nghiệm"
          >
            <Plus className="h-3.5 w-3.5" />
            Lấy Ổ điện 220V ra bàn
          </button>
        ) : (
          <button
            type="button"
            onClick={onRequestPlugToggle}
            className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all ${
              acPlugged
                ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200 shadow-sm'
                : 'border-amber-500/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
            }`}
            title="Kéo phích cắm 3D vào Ổ điện âm sàn 220V hoặc bấm để cắm/rút nguồn AC 220V"
          >
            {acPlugged ? (
              <Unplug className="h-3.5 w-3.5" />
            ) : (
              <Plug className="h-3.5 w-3.5" />
            )}
            {acPlugged ? `Rút phích (Ổ ${socketNum})` : 'Cắm vào Ổ điện 220V'}
          </button>
        )}

        {/* (4) Rear POWER Switch */}
        <button
          type="button"
          onClick={handleTogglePower}
          className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all ${
            powerOn
              ? 'border-red-500/70 bg-red-600/25 text-red-200 shadow-[0_0_12px_rgba(239,68,68,0.25)]'
              : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700/80'
          }`}
          title="(4) Công tắc nguồn POWER màu đỏ ở mặt sau (Hình 1.5b)"
        >
          <Power className="h-3.5 w-3.5" />
          (4) POWER: {powerOn ? 'ON' : 'OFF'}
        </button>

        {/* (1) THANG ĐO Toggle Switch */}
        <button
          type="button"
          onClick={handleToggleRange}
          className="flex items-center gap-1.5 rounded-xl border border-sky-500/50 bg-sky-500/15 px-2.5 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 transition-all"
          title="(1) Công tắc gạt chọn THANG ĐO: 9,999 s (ĐCNN 0,001 s) hoặc 99,99 s (ĐCNN 0,01 s)"
        >
          <Sliders className="h-3.5 w-3.5" />
          (1) Thang đo:{' '}
          <span className="font-bold text-white">
            {RANGE_DISPLAY[range].label}
          </span>
        </button>

        {/* (2) MODE Rotary Selector */}
        <div className="flex items-center gap-1 rounded-xl border border-slate-700/90 bg-slate-900/90 px-2 py-1">
          <span className="text-[11px] font-bold text-amber-300 mr-1">
            (2) MODE:
          </span>
          {TIMER_MODES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => handleSelectMode(m)}
              className={`rounded-lg px-2 py-0.5 text-[11px] font-bold transition-all ${
                mode === m
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
              title={`Chuyển núm xoay (2) MODE sang ${MODE_DISPLAY[m].label}`}
            >
              {MODE_DISPLAY[m].label}
            </button>
          ))}
        </div>

        {/* (3) RESET Button */}
        <button
          type="button"
          onClick={handleReset}
          className="flex items-center gap-1 rounded-xl border border-rose-500/60 bg-rose-600/20 px-2.5 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-600/35 active:scale-95 transition-all"
          title="(3) Nút nhấn lò xo đỏ RESET đưa số chỉ đồng hồ về 0.000"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          (3) RESET
        </button>

        {/* Test Count / Gate Trigger */}
        <button
          type="button"
          onClick={handleToggleRunning}
          className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-all ${
            timerRunning
              ? 'border-amber-400 bg-amber-500/30 text-amber-100'
              : 'border-emerald-500/60 bg-emerald-600/20 text-emerald-200 hover:bg-emerald-600/35'
          }`}
          title="Mô phỏng tín hiệu cổng quang điện kích hoạt bộ đếm thời gian"
        >
          {timerRunning ? (
            <Square className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
          {timerRunning ? 'Dừng đếm' : 'Chạy thử'}
        </button>

        {/* Toggle (1)-(5) Callout Labels */}
        <button
          type="button"
          onClick={() =>
            onUpdateState(instance.instanceId, {
              timerShowLabels: !showLabels,
            })
          }
          className={`flex items-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition-all ${
            showLabels
              ? 'border-indigo-500/50 bg-indigo-500/20 text-indigo-200'
              : 'border-slate-700 bg-slate-800/70 text-slate-400'
          }`}
          title="Bật/tắt nhãn chú thích (1)–(5) theo SGK KHTN trên mô hình 3D"
        >
          {showLabels ? (
            <Eye className="h-3.5 w-3.5" />
          ) : (
            <EyeOff className="h-3.5 w-3.5" />
          )}
          Nhãn (1)–(5)
        </button>
      </div>

      {/* Part Selector Pills (1)-(5) + Textbook Explanation Card */}
      <div className="flex flex-col gap-1.5 border-t border-slate-800/80 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
              Chi tiết cấu tạo SGK:
            </span>
            {PART_IDS.map((pid) => {
              const p = PART_INFO[pid];
              const isSelected = activePart === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => {
                    onUpdateState(instance.instanceId, {
                      timerActivePart: isSelected ? null : pid,
                    });
                    if (pid === '4' || pid === '5') {
                      onFocusFace?.('back');
                    } else {
                      onFocusFace?.('front');
                    }
                  }}
                  className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold transition-all ${
                    isSelected
                      ? 'border-sky-400 bg-sky-500/25 text-white shadow-sm'
                      : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  ({pid}) {p.shortLabel}
                </button>
              );
            })}
          </div>

          {notice && (
            <div className="flex items-center gap-1 text-[11px] font-medium text-amber-300">
              <Zap className="h-3 w-3 shrink-0" />
              <span className="truncate max-w-[340px]">{notice}</span>
            </div>
          )}
        </div>

        {selectedPartInfo && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-800/90 bg-slate-900/75 px-3 py-2 text-xs">
            <div className="flex items-start gap-2">
              <Info className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">
                    {selectedPartInfo.title}
                  </span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                    {selectedPartInfo.face === 'front'
                      ? 'Mặt trước — Hình 1.5a'
                      : 'Mặt sau — Hình 1.5b'}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-300 leading-relaxed">
                  {selectedPartInfo.description}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export interface AcPowerStripControlsProps {
  instance: SceneInstance;
  occupiedSockets: Array<{ socketIndex: number; timerInstanceId: string }>;
  hasUnpluggedTimerInScene: boolean;
  onToggleMasterPower: () => void;
  onClickSocket: (socketIndex: number) => void;
  onUnplugAll: () => void;
}

export const AcPowerStripControls: React.FC<AcPowerStripControlsProps> = ({
  instance,
  occupiedSockets,
  hasUnpluggedTimerInScene,
  onToggleMasterPower,
  onClickSocket,
  onUnplugAll,
}) => {
  const masterPowerOn = instance.instanceState?.outletPowerOn !== false;

  return (
    <div className="pointer-events-auto flex flex-col gap-2 rounded-2xl border border-slate-700/80 bg-slate-950/92 p-3 text-slate-100 shadow-2xl max-w-[680px]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 pb-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 font-bold text-xs">
            220V
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                Ổ điện 3 lỗ 220V (Điện Quang)
              </h4>
              <span
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                  masterPowerOn
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    masterPowerOn ? 'bg-emerald-400' : 'bg-rose-400'
                  }`}
                />
                {masterPowerOn
                  ? `ĐANG CẤP 220V~ · ${occupiedSockets.length}/3 Ổ`
                  : 'CÔNG TẮC TỔNG ĐANG TẮT'}
              </span>
            </div>
            <p className="text-[10px] text-slate-400">
              Thiết bị ổ điện tách rời — Kéo phích cắm 2 chân của Đồng hồ đo thời gian vào 1 trong 3 lỗ cắm
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleMasterPower}
          className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all ${
            masterPowerOn
              ? 'border-red-500/70 bg-red-600/25 text-red-200'
              : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700/80'
          }`}
          title="Bật hoặc ngắt công tắc nguồn tổng màu đỏ trên ổ điện 3 lỗ Điện Quang"
        >
          <Power className="h-3.5 w-3.5" />
          Công tắc tổng: {masterPowerOn ? 'BẬT (ON)' : 'TẮT (OFF)'}
        </button>

        {[0, 1, 2].map((idx) => {
          const occ = occupiedSockets.find((s) => s.socketIndex === idx);
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onClickSocket(idx)}
              className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                occ
                  ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                  : hasUnpluggedTimerInScene
                    ? 'border-sky-500/50 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
                    : 'border-slate-700 bg-slate-900/80 text-slate-400 hover:text-slate-200'
              }`}
              title={
                occ
                  ? `Ổ số ${idx + 1} đang cắm thiết bị — Bấm để rút phích`
                  : `Ổ số ${idx + 1} đang trống — Bấm để cắm Đồng hồ gần nhất`
              }
            >
              {occ ? (
                <Unplug className="h-3.5 w-3.5" />
              ) : (
                <Plug className="h-3.5 w-3.5" />
              )}
              Ổ {idx + 1}: {occ ? 'Đang cắm' : 'Trống'}
            </button>
          );
        })}

        {occupiedSockets.length > 0 && (
          <button
            type="button"
            onClick={onUnplugAll}
            className="flex items-center gap-1 rounded-xl border border-amber-500/50 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 transition-all"
            title="Rút toàn bộ phích cắm đang nối vào ổ điện này"
          >
            <Unplug className="h-3.5 w-3.5" />
            Rút tất cả
          </button>
        )}
      </div>
    </div>
  );
};
