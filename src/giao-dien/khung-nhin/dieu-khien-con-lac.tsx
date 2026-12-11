import React, { useEffect, useState } from 'react';
import {
  Check,
  Info,
  Play,
  Ruler,
  Square,
  Timer,
} from 'lucide-react';
import type { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  PENDULUM_MAX_LENGTH_M,
  PENDULUM_MIN_LENGTH_M,
  PENDULUM_QUICK_LENGTHS_M,
  pendulumBlockedDurationEstimateSec,
  pendulumMaxSpeedMps,
  pendulumPeriodSec,
} from '../../phong-lab-3d/con-lac/dong-co';
import {
  getAllPhotogateTelemetries,
  type PhotogateTelemetry,
} from '../../phong-lab-3d/cong-quang-3d';
import type { PendulumTelemetry } from '../../phong-lab-3d/con-lac-3d';

/**
 * Bảng điều khiển quả lắc con lắc đơn.
 *
 * Chỉ đọc telemetry (module-level, cập nhật mỗi khung hình) + gọi
 * callback lên LabViewport3D — KHÔNG tự ghi instanceState. Số đo chu
 * kỳ đọc từ telemetry của cổng quang (chế độ T), làm mới mỗi 250 ms vì
 * telemetry không đi qua React state.
 */
export interface PendulumControlsProps {
  instance: SceneInstance;
  telemetry: PendulumTelemetry | undefined;
  onRelease: () => void;
  onStop: () => void;
  onSetLength: (lengthM: number) => void;
}

export const PendulumControls: React.FC<PendulumControlsProps> = ({
  instance,
  telemetry,
  onRelease,
  onStop,
  onSetLength,
}) => {
  const lengthM = telemetry?.lengthM ?? 0.5;
  const swinging = Boolean(telemetry?.swinging);
  const [lengthInput, setLengthInput] = useState<string>(lengthM.toFixed(2));
  const [gateSnapshot, setGateSnapshot] = useState<PhotogateTelemetry[]>([]);
  const [, setTick] = useState(0);

  // Đồng bộ ô nhập khi L đổi từ bên ngoài (ví dụ chọn nhanh).
  useEffect(() => {
    setLengthInput(lengthM.toFixed(2));
  }, [lengthM]);

  // Làm mới số đo cổng quang mỗi 250 ms (telemetry là map module-level).
  useEffect(() => {
    const id = window.setInterval(() => {
      setGateSnapshot(getAllPhotogateTelemetries());
      setTick((t) => t + 1);
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  const parsedLength = Number(lengthInput);
  const lengthValid =
    Number.isFinite(parsedLength) &&
    parsedLength >= PENDULUM_MIN_LENGTH_M &&
    parsedLength <= PENDULUM_MAX_LENGTH_M;
  const previewPeriodSec = lengthValid
    ? pendulumPeriodSec(parsedLength)
    : pendulumPeriodSec(lengthM);
  const theorySec = pendulumPeriodSec(lengthM);

  // Số đo mới nhất từ cổng quang: ưu tiên chế độ T (chu kỳ con lắc).
  const measuredPeriod = gateSnapshot.find(
    (g) => g.pendulumPeriodSec !== null,
  );
  const lastBlock = gateSnapshot.find(
    (g) => g.lastMeasurementSec !== null,
  );
  const lastBlockSec = lastBlock?.lastMeasurementSec ?? null;
  const lastBlockSpeedMps = lastBlock?.lastSpeedMps ?? null;
  const periodDeviationPct =
    measuredPeriod?.pendulumPeriodSec !== null &&
    measuredPeriod?.pendulumPeriodSec !== undefined
      ? ((measuredPeriod.pendulumPeriodSec - theorySec) / theorySec) * 100
      : null;

  const confirmLength = () => {
    if (!lengthValid) return;
    onSetLength(parsedLength);
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-700/60 bg-slate-900/80 p-3 text-slate-100 shadow-lg">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-sm font-semibold">
            <Timer className="h-4 w-4 text-sky-400" />
            Quả lắc con lắc đơn
          </div>
          <div className="mt-0.5 text-[11px] leading-snug text-slate-400">
            Quả cầu thép Ø 30 mm treo dây mảnh trên giá đỡ — đu qua khe
            cổng quang để đo chu kỳ T = 2π√(L/g).
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
            swinging
              ? 'bg-emerald-500/15 text-emerald-300'
              : 'bg-slate-500/15 text-slate-300'
          }`}
        >
          {swinging ? 'Đang dao động' : 'Đứng yên'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg bg-slate-800/80 p-2">
          <div className="flex items-center gap-1 text-slate-400">
            <Ruler className="h-3.5 w-3.5" /> Chiều dài dây L
          </div>
          <div className="mt-1 font-mono text-base font-bold">
            {lengthM.toFixed(2)} m
          </div>
        </div>
        <div className="rounded-lg bg-slate-800/80 p-2">
          <div className="flex items-center gap-1 text-slate-400">
            <Timer className="h-3.5 w-3.5" /> Chu kỳ lý thuyết
          </div>
          <div className="mt-1 font-mono text-base font-bold">
            T = {theorySec.toFixed(3)} s
          </div>
        </div>
      </div>

      <div className="rounded-lg bg-slate-950/70 p-2 text-xs leading-relaxed">
        <div>
          <span className="text-slate-400">Vận tốc lớn nhất ở đáy: </span>
          <span className="font-mono font-semibold text-slate-200">
            v ≈{' '}
            {pendulumMaxSpeedMps(lengthM, (6 * Math.PI) / 180).toFixed(2)} m/s
          </span>
          <span className="text-slate-500">
            {' '}
            (biên độ 6° — thời gian chắn tia ước tính ≈{' '}
            {pendulumBlockedDurationEstimateSec(
              lengthM,
              (6 * Math.PI) / 180,
            ).toFixed(3)}{' '}
            s)
          </span>
        </div>
        {measuredPeriod?.pendulumPeriodSec !== null &&
          measuredPeriod?.pendulumPeriodSec !== undefined && (
            <div className="mt-1">
              <span className="text-slate-400">
                Chu kỳ đo được (chế độ T):{' '}
              </span>
              <span className="font-mono font-semibold text-emerald-300">
                T = {measuredPeriod.pendulumPeriodSec.toFixed(3)} s
              </span>
              {periodDeviationPct !== null && (
                <span className="text-slate-400">
                  {' '}
                  — lệch {periodDeviationPct >= 0 ? '+' : ''}
                  {periodDeviationPct.toFixed(1)}% so với lý thuyết
                </span>
              )}
            </div>
          )}
        {(!measuredPeriod || measuredPeriod.pendulumPeriodSec === null) &&
          lastBlockSec !== null && (
            <div className="mt-1">
              <span className="text-slate-400">Lần chắn tia vừa xong: </span>
              <span className="font-mono font-semibold text-emerald-300">
                {lastBlockSec.toFixed(3)} s
              </span>
              {lastBlockSpeedMps !== null && (
                <span className="text-slate-400">
                  {' '}
                  — v = {lastBlockSpeedMps.toFixed(2)} m/s
                </span>
              )}
            </div>
          )}
        {!measuredPeriod && lastBlockSec === null && (
          <div className="mt-1 text-slate-500">
            Chưa có số đo — cắm giắc cổng quang vào đồng hồ, bật nguồn,
            chọn chế độ T rồi buông quả lắc.
          </div>
        )}
      </div>

      <div>
        <label className="block text-[12px] font-bold text-slate-200">
          Chiều dài dây L (m) — nhập số rồi nhấn OK:
        </label>
        <div className="mt-1.5 flex items-center gap-2">
          <input
            type="number"
            min={PENDULUM_MIN_LENGTH_M}
            max={PENDULUM_MAX_LENGTH_M}
            step={0.05}
            value={lengthInput}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setLengthInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && lengthValid) {
                e.preventDefault();
                confirmLength();
              }
            }}
            className="w-full rounded-[8px] bg-slate-950/85 border border-sky-400/70 focus:border-white px-3 py-2 font-mono text-[16px] font-extrabold text-sky-200 tabular-nums outline-none"
            placeholder="Nhập số mét..."
          />
          <span className="px-2.5 py-2 rounded-[8px] bg-sky-500/20 border border-sky-400/40 font-mono text-[14px] font-extrabold text-sky-200 shrink-0">
            m
          </span>
          <button
            type="button"
            onClick={confirmLength}
            disabled={!lengthValid}
            className="flex shrink-0 items-center gap-1 rounded-[8px] bg-sky-600 px-3 py-2 text-sm font-bold text-white hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Check className="h-4 w-4" />
            OK
          </button>
        </div>
        {!lengthValid && (
          <p className="mt-1 text-[11px] text-amber-300">
            Nhập L từ {PENDULUM_MIN_LENGTH_M.toFixed(2)} m đến{' '}
            {PENDULUM_MAX_LENGTH_M.toFixed(2)} m.
          </p>
        )}
        <div className="mt-2">
          <div className="text-[11px] font-bold text-slate-300 mb-1.5">
            Chọn nhanh độ dài:
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {PENDULUM_QUICK_LENGTHS_M.map((L) => {
              const active = Math.abs(lengthM - L) < 0.005;
              return (
                <button
                  key={L}
                  type="button"
                  onClick={() => onSetLength(L)}
                  className={`px-2.5 py-1 rounded-[7px] font-mono text-[11.5px] font-extrabold tabular-nums cursor-pointer border transition-colors ${
                    active
                      ? 'bg-sky-500 text-slate-950 border-white shadow-xs'
                      : 'bg-slate-900/80 text-sky-100 border-white/25 hover:border-sky-400 hover:bg-slate-800'
                  }`}
                >
                  {L.toFixed(2)} m · T ≈ {pendulumPeriodSec(L).toFixed(2)} s
                </button>
              );
            })}
          </div>
        </div>
        {lengthValid && Math.abs(parsedLength - lengthM) > 0.005 && (
          <p className="mt-1.5 text-[11px] text-slate-400">
            Nhấn OK để đổi sang L = {parsedLength.toFixed(2)} m (T lý thuyết
            ≈ {previewPeriodSec.toFixed(3)} s) — cột giá đỡ tự cao lên để
            quả cầu vẫn ngang tia.
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={onRelease}
          className="flex items-center gap-1 rounded-lg bg-emerald-600/80 px-2 py-1.5 text-xs font-medium hover:bg-emerald-500/80"
        >
          <Play className="h-3.5 w-3.5" />
          Buông quả lắc (từ 6°)
        </button>
        <button
          type="button"
          onClick={onStop}
          className="flex items-center gap-1 rounded-lg bg-slate-700/70 px-2 py-1.5 text-xs font-medium hover:bg-slate-600/70"
        >
          <Square className="h-3.5 w-3.5" />
          Dừng quả lắc
        </button>
      </div>

      <div className="rounded-lg border border-slate-700/60 bg-slate-800/50 p-2 text-[11px] leading-relaxed text-slate-300">
        <div className="flex items-center gap-1 font-medium text-slate-200">
          <Info className="h-3.5 w-3.5" /> Cách đo chu kỳ
        </div>
        <ul className="mt-1 list-disc space-y-0.5 pl-4">
          <li>
            Đặt quả lắc sao cho quả cầu lúc đứng yên nằm trong khe cổng
            quang, ngang tầm tia (quả cầu tự treo ngang tia 10 cm).
          </li>
          <li>
            <b>Xoay quả lắc 90° so với cổng</b> để quả cầu đu vuông góc
            với tia — chắn tia nhanh gọn như thật (đu song song với tia
            thì thời gian chắn dài, chế độ A tính vận tốc sẽ nhỏ đi).
          </li>
          <li>
            Cắm giắc cổng quang vào ổ A/B của đồng hồ, bật nguồn, chọn
            chế độ <b>T</b> rồi nhấn «Buông quả lắc»: quả cầu chắn tia 2
            lần mỗi chu kỳ nên T = 2 × số đo.
          </li>
          <li>
            Chu kỳ đo được có thể lệch ~1–2% so với lý thuyết: mỗi lần
            chắn chỉ ghi nhận theo khung hình mô phỏng (~60 fps) và dao
            động tắt dần rất nhẹ — đó là sai số thật của phép đo, không
            phải lỗi dụng cụ.
          </li>
        </ul>
      </div>

      <div className="text-[10px] leading-snug text-slate-500">
        Thiết bị: {instance.customLabel ?? 'Quả lắc con lắc đơn'} — quả cầu
        thép Ø 30 mm, dây 0,20–0,60 m, biên độ 6°, g = 9,81 m/s². Thí
        nghiệm: Vật lí 12, Bài 1 — Thực hành đo chu kỳ con lắc đơn.
      </div>
    </div>
  );
};
