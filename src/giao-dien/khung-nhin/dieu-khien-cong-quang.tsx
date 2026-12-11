import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Eye,
  EyeOff,
  Info,
  NotebookPen,
  Plug,
  Ruler,
  Timer,
  Unplug,
  Zap,
} from 'lucide-react';
import type { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  formatTimerReading,
  MODE_DISPLAY,
  RANGE_DISPLAY,
  type RangeMode,
  type TimerMode,
} from '../../phong-lab-3d/dong-ho/mo-phong';
import type { PhotogateTelemetry } from '../../phong-lab-3d/cong-quang-3d';

/**
 * Bảng điều khiển cổng quang điện (chỉ đọc telemetry + gọi callback —
 * KHÔNG tự ghi instanceState, để việc nối dây do LabViewport3D quản).
 */
export interface PhotogateControlsProps {
  instance: SceneInstance;
  telemetry: PhotogateTelemetry | undefined;
  timerInstance: SceneInstance | null;
  /** Ổ điện 220 V mà đồng hồ đang cắm vào có đang bật nguồn không. */
  connectedOutletPowered: boolean;
  onToggleShowBeam: () => void;
  onUnplugJack: () => void;
}

interface LogEntry {
  id: number;
  text: string;
  at: string;
}

const MODE_HINT: Record<TimerMode, string> = {
  A: 'Đo thời gian vật chắn tia tại cổng A.',
  B: 'Đo thời gian vật chắn tia tại cổng B.',
  'A+B': 'Đo TỔNG thời gian vật chắn sáng tại cả cổng A và cổng B.',
  'A<->B': 'Chắn cổng A bắt đầu đếm, chắn cổng B dừng — đo thời gian vật đi từ A đến B.',
  T: 'Đo thời gian giữa hai lần chắn sáng liên tiếp — dùng đo chu kỳ con lắc (quả lắc chắn tia 2 lần trong một chu kỳ nên T = 2 × số đo).',
};

export const PhotogateControls: React.FC<PhotogateControlsProps> = ({
  instance,
  telemetry,
  timerInstance,
  connectedOutletPowered,
  onToggleShowBeam,
  onUnplugJack,
}) => {
  const [log, setLog] = useState<LogEntry[]>([]);
  const logIdRef = useRef(0);
  const lastLoggedRef = useRef<string | null>(null);

  const plugged = Boolean(telemetry?.plugged);
  const channel = telemetry?.channel ?? null;
  const gatePowered = Boolean(telemetry?.gatePowered);
  const blocked = Boolean(telemetry?.blocked);
  const showBeam = Boolean(telemetry?.showBeam);
  const notice = telemetry?.notice ?? null;

  const timerState = timerInstance?.instanceState ?? {};
  const timerMode: TimerMode =
    typeof timerState.timerMode === 'string' &&
    (timerState.timerMode as string) in MODE_DISPLAY
      ? (timerState.timerMode as TimerMode)
      : 'A';
  const timerRange: RangeMode =
    timerState.timerRange === '99.99' ? '99.99' : '9.999';
  const timerElapsedSec =
    typeof timerState.timerElapsedSec === 'number'
      ? timerState.timerElapsedSec
      : 0;
  const timerPowered =
    Boolean(timerState.timerAcPlugged) &&
    Boolean(timerState.timerPowerOn) &&
    connectedOutletPowered;

  const lastMeasurementSec = telemetry?.lastMeasurementSec ?? null;
  const lastSpeedMps = telemetry?.lastSpeedMps ?? null;
  const pendulumPeriodSec = telemetry?.pendulumPeriodSec ?? null;

  const statusText = !plugged
    ? 'Chưa cắm giắc'
    : !gatePowered
      ? 'Đã cắm — đồng hồ chưa có điện'
      : blocked
        ? 'Tia đang bị chắn'
        : 'Sẵn sàng đo';
  const statusColor = !plugged
    ? 'bg-slate-500/15 text-slate-300'
    : !gatePowered
      ? 'bg-amber-500/15 text-amber-300'
      : blocked
        ? 'bg-red-500/15 text-red-300'
        : 'bg-emerald-500/15 text-emerald-300';

  // Tự ghi nhật ký khi có số đo mới hoàn tất.
  useEffect(() => {
    if (lastMeasurementSec === null) return;
    const key = `${timerMode}|${lastMeasurementSec.toFixed(3)}|${lastSpeedMps ?? ''}|${pendulumPeriodSec ?? ''}`;
    if (lastLoggedRef.current === key) return;
    lastLoggedRef.current = key;
    const time = new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    let text = `Chế độ ${timerMode}: ${formatTimerReading(lastMeasurementSec, timerRange)} s`;
    if (lastSpeedMps !== null) {
      text += ` — v = ${lastSpeedMps.toFixed(2)} m/s`;
    }
    if (pendulumPeriodSec !== null) {
      text += ` — chu kỳ con lắc T = ${pendulumPeriodSec.toFixed(3)} s`;
    }
    logIdRef.current += 1;
    const entry: LogEntry = { id: logIdRef.current, text, at: time };
    setLog((prev) => [entry, ...prev].slice(0, 10));
  }, [
    lastMeasurementSec,
    lastSpeedMps,
    pendulumPeriodSec,
    timerMode,
    timerRange,
  ]);

  return (
    <div className="space-y-3 rounded-xl border border-slate-700/60 bg-slate-900/80 p-3 text-slate-100 shadow-lg">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-sm font-semibold">
            <Zap className="h-4 w-4 text-red-400" />
            Cổng quang điện
          </div>
          <div className="mt-0.5 text-[11px] leading-snug text-slate-400">
            Khung chữ U — tia hồng ngoại qua khe 5 cm, tín hiệu đưa về
            đồng hồ đo thời gian hiện số.
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${statusColor}`}
        >
          {statusText}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg bg-slate-800/80 p-2">
          <div className="flex items-center gap-1 text-slate-400">
            <Plug className="h-3.5 w-3.5" /> Nối dây
          </div>
          <div className="mt-1 font-medium">
            {plugged
              ? `Giắc DIN-5 → ổ ${channel} của đồng hồ`
              : 'Chưa cắm giắc'}
          </div>
        </div>
        <div className="rounded-lg bg-slate-800/80 p-2">
          <div className="flex items-center gap-1 text-slate-400">
            <Timer className="h-3.5 w-3.5" /> Chế độ đồng hồ
          </div>
          <div className="mt-1 font-medium">
            {MODE_DISPLAY[timerMode].label} — thang{' '}
            {RANGE_DISPLAY[timerRange].label}
          </div>
        </div>
      </div>

      <div className="rounded-lg bg-slate-950/70 p-2">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] text-slate-400">
            Số chỉ đồng hồ (đang đo)
          </span>
          <span className="font-mono text-lg font-bold tracking-wider text-red-400">
            {formatTimerReading(timerElapsedSec, timerRange)} s
          </span>
        </div>
        {lastMeasurementSec !== null && (
          <div className="mt-1 space-y-0.5 text-xs">
            <div>
              <span className="text-slate-400">Lần đo vừa xong: </span>
              <span className="font-mono font-semibold text-emerald-300">
                {formatTimerReading(lastMeasurementSec, timerRange)} s
              </span>
            </div>
            {lastSpeedMps !== null && (
              <div>
                <span className="text-slate-400">Vận tốc tức thời: </span>
                <span className="font-mono font-semibold text-emerald-300">
                  v = {lastSpeedMps.toFixed(2)} m/s
                </span>
                <span className="text-slate-500">
                  {' '}
                  (d = 5 cm / t)
                </span>
              </div>
            )}
            {pendulumPeriodSec !== null && (
              <div>
                <span className="text-slate-400">
                  Chu kỳ con lắc: T = 2 × số đo ={' '}
                </span>
                <span className="font-mono font-semibold text-emerald-300">
                  {pendulumPeriodSec.toFixed(3)} s
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={onToggleShowBeam}
          className="flex items-center gap-1 rounded-lg bg-slate-700/70 px-2 py-1.5 text-xs font-medium hover:bg-slate-600/70"
        >
          {showBeam ? (
            <EyeOff className="h-3.5 w-3.5" />
          ) : (
            <Eye className="h-3.5 w-3.5" />
          )}
          {showBeam ? 'Ẩn tia hồng ngoại' : 'Hiện tia hồng ngoại'}
        </button>
        {plugged && (
          <button
            type="button"
            onClick={onUnplugJack}
            className="flex items-center gap-1 rounded-lg bg-amber-600/80 px-2 py-1.5 text-xs font-medium hover:bg-amber-500/80"
          >
            <Unplug className="h-3.5 w-3.5" />
            Rút giắc khỏi đồng hồ
          </button>
        )}
      </div>

      <div className="rounded-lg border border-slate-700/60 bg-slate-800/50 p-2 text-[11px] leading-relaxed text-slate-300">
        <div className="flex items-center gap-1 font-medium text-slate-200">
          <Info className="h-3.5 w-3.5" /> Nguyên lý hoạt động
        </div>
        <p className="mt-1">
          Một bên khung phát tia hồng ngoại, bên đối diện là đầu thu.
          Khi vật đi qua khe và chắn tia, tín hiệu đổi mức và đồng hồ
          bắt đầu/dừng đếm theo đúng chế độ đã chọn ({MODE_HINT[timerMode]}).
          Cổng lấy nguồn từ chính ổ A/B của đồng hồ nên đồng hồ phải bật
          nguồn thì cổng mới hoạt động.
        </p>
        <div className="mt-2 flex items-center gap-1 font-medium text-slate-200">
          <Activity className="h-3.5 w-3.5" /> Thí nghiệm dùng được
        </div>
        <ul className="mt-1 list-disc space-y-0.5 pl-4">
          <li>
            <b>Con lắc đơn (chế độ T):</b> quả lắc đi qua khe hai lần mỗi
            chu kỳ — chu kỳ T = 2 × số đo.
          </li>
          <li>
            <b>Rơi tự do (chế độ A):</b> thả thanh chắn sáng qua khe — thời
            gian chắn t, vận tốc tức thời v = 5 cm / t.
          </li>
          <li>
            <b>Xe lăn / vật trượt (chế độ A↔B):</b> hai cổng đặt cách nhau
            một khoảng s — vận tốc trung bình v = s / t.
          </li>
        </ul>
        {!timerPowered && plugged && (
          <p className="mt-2 text-amber-300">
            Đồng hồ chưa có điện — hãy cắm phích 2 chân của đồng hồ vào ổ
            điện 220 V và bật công tắc POWER.
          </p>
        )}
      </div>

      {notice && (
        <div className="rounded-lg bg-sky-500/10 p-2 text-[11px] leading-snug text-sky-200">
          {notice}
        </div>
      )}

      <div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1 text-xs font-medium">
            <NotebookPen className="h-3.5 w-3.5 text-slate-400" />
            Nhật ký đo
          </div>
          {log.length > 0 && (
            <button
              type="button"
              onClick={() => setLog([])}
              className="text-[11px] text-slate-400 underline hover:text-slate-200"
            >
              Xóa nhật ký
            </button>
          )}
        </div>
        {log.length === 0 ? (
          <p className="mt-1 text-[11px] text-slate-500">
            Chưa có lần đo nào — số đo hoàn tất sẽ tự ghi vào đây.
          </p>
        ) : (
          <ul className="mt-1 space-y-1">
            {log.map((e) => (
              <li
                key={e.id}
                className="flex items-start gap-1.5 rounded-md bg-slate-800/70 px-2 py-1 text-[11px]"
              >
                <Ruler className="mt-0.5 h-3 w-3 shrink-0 text-slate-500" />
                <span className="flex-1">{e.text}</span>
                <span className="shrink-0 font-mono text-slate-500">
                  {e.at}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="text-[10px] leading-snug text-slate-500">
        Thiết bị: {instance.customLabel ?? 'Cổng quang điện'} — khe 5 cm, tia cao
        10 cm so với mặt bàn, giắc DIN-5 (5 chân) nối ổ A/B.
      </div>
    </div>
  );
};
