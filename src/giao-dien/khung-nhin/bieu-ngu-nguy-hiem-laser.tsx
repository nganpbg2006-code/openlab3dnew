import React from 'react';
import { TriangleAlert } from 'lucide-react';
import { DEVICE_LABELS } from '../../phong-lab-3d/laser/cai-dat-san';
import {
  dangerOpticId,
  getLaserDangerSnapshot,
  subscribeLaserDanger,
} from '../../phong-lab-3d/laser/kho-nguy-hiem';

/**
 * Bảng cảnh báo vỡ kính đỏ lớn, hiện ở tầng viewport (giữa màn hình).
 *
 * Mount không điều kiện trong khung 3D (LabViewport3D) nên cảnh báo hiện
 * bất cứ khi nào có nguy hiểm — không phụ thuộc panel nào đang mở hay đang
 * chọn dụng cụ nào. Chỉ là cảnh báo, không chặn thao tác
 * (pointer-events-none), tự ẩn khi thấu kính ra khỏi vùng nguy hiểm.
 *
 * Nội dung: tiêu đề “⚠ CẢNH BÁO: NGUY CƠ VỠ KÍNH”, lý do vật lý ngắn gọn
 * (gần nguồn/tiêu điểm → mật độ công suất cao → nóng cục bộ → ứng suất
 * nhiệt → nứt/vỡ lớp phủ và thủy tinh), số liệu thật (khoảng cách, mật độ
 * công suất, vượt ngưỡng bao nhiêu lần) và cách xử lý (kéo thấu kính ra xa
 * / tắt bớt tia).
 */

function formatIntensity(value: number): string {
  return `${Math.round(value).toLocaleString('vi-VN')} mW/cm²`;
}

/** Hình vết nứt vẽ bằng SVG (hiện trong cảnh báo khi thấu kính đã nứt). */
function CrackGlyph() {
  return (
    <svg
      viewBox="0 0 100 100"
      className="h-14 w-14 shrink-0"
      role="img"
      aria-label="Vết nứt trên thấu kính"
    >
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="50,52 44,38 48,24 42,10" stroke="#fca5a5" strokeWidth="3" />
        <polyline points="50,52 62,40 58,26 66,12" stroke="#fca5a5" strokeWidth="3" />
        <polyline points="50,52 66,54 82,50 96,54" stroke="#fca5a5" strokeWidth="3" />
        <polyline points="50,52 64,64 80,70 92,82" stroke="#fca5a5" strokeWidth="3" />
        <polyline points="50,52 40,66 34,80 22,90" stroke="#fca5a5" strokeWidth="3" />
        <polyline points="50,52 34,50 18,54 6,48" stroke="#fca5a5" strokeWidth="3" />
        <polyline points="50,52 56,70 52,84" stroke="#fca5a5" strokeWidth="2.5" />
        <polyline points="50,52 46,58 52,64" stroke="#fecaca" strokeWidth="1.5" />
        <circle cx="50" cy="52" r="5" fill="#450a0a" stroke="#fca5a5" strokeWidth="2" />
      </g>
    </svg>
  );
}

export const LaserDangerBanner: React.FC = () => {
  const { danger: focusDanger, crackedOpticIds } = React.useSyncExternalStore(
    subscribeLaserDanger,
    getLaserDangerSnapshot,
  );

  if (!focusDanger) return null;

  const dangerSourceLabel = DEVICE_LABELS[focusDanger.sourceLensType];
  const dangerVictimLabel = focusDanger.victimOpticType
    ? DEVICE_LABELS[focusDanger.victimOpticType]
    : '';
  const dangerRatio =
    focusDanger.intensityMwPerCm2 / focusDanger.safeIntensityMwPerCm2;
  const dangerOpticIsCracked = crackedOpticIds.has(dangerOpticId(focusDanger));

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="pointer-events-none fixed inset-0 z-[9999] flex items-start justify-center pt-[10vh]"
    >
      <div className="pointer-events-none mx-4 w-full max-w-[600px] rounded-2xl border-4 border-red-500 bg-red-950/95 px-5 py-4 text-center text-white shadow-[0_0_48px_rgba(239,68,68,0.6)]">
        <div className="flex items-center justify-center gap-2">
          <span className="flex h-9 w-9 shrink-0 animate-pulse items-center justify-center rounded-full bg-red-600">
            <TriangleAlert className="h-5 w-5 text-white" />
          </span>
          <h3 className="text-base font-black tracking-wide text-red-100 uppercase">
            ⚠ Cảnh báo: Nguy cơ vỡ kính
          </h3>
        </div>
        <p className="mt-1 text-[12px] font-semibold text-red-300">
          {focusDanger.kind === 'focus'
            ? 'Thấu kính đang ở điểm hội tụ của tia laser'
            : 'Thấu kính đặt quá sát đèn laser'}
        </p>
        <p className="mt-2 text-[13px] leading-relaxed text-red-100">
          {focusDanger.kind === 'focus' ? (
            <>
              {dangerVictimLabel} đang nằm trong vùng tiêu điểm thật F&apos; của{' '}
              {dangerSourceLabel} — cách F&apos; chỉ{' '}
              <strong>{focusDanger.distanceCm.toFixed(1)} cm</strong> (trong bán kính
              nguy hiểm {focusDanger.dangerRadiusCm.toFixed(1)} cm, f ={' '}
              {focusDanger.focalLengthCm !== null
                ? `+${focusDanger.focalLengthCm.toFixed(1)}`
                : '?'}{' '}
              cm). Tại đây chùm tia hội tụ thành điểm rất nhỏ nên mật độ công suất
              lên tới khoảng <strong>{formatIntensity(focusDanger.intensityMwPerCm2)}</strong>{' '}
              — gấp {dangerRatio.toFixed(0)} lần ngưỡng an toàn của kính (
              {focusDanger.safeIntensityMwPerCm2} mW/cm²). Kính hấp thụ năng lượng,
              nóng cục bộ, ứng suất nhiệt làm nứt lớp phủ và thủy tinh; trường hợp
              nặng có thể vỡ, nổ tung và văng mảnh.
            </>
          ) : (
            <>
              {dangerSourceLabel} đặt quá sát cửa phát tia laser — cách đầu vòi phát
              gần nhất chỉ <strong>{focusDanger.distanceCm.toFixed(1)} cm</strong>.
              Toàn bộ công suất dồn lên diện tích rất nhỏ của mặt kính (khoảng{' '}
              <strong>{formatIntensity(focusDanger.intensityMwPerCm2)}</strong>), dễ
              gây nóng cục bộ, nứt lớp phủ và thủy tinh, đồng thời dễ chạm, trầy
              xước khi thao tác sát đèn.
            </>
          )}
        </p>
        <div className="mt-3 rounded-xl border border-red-400/70 bg-red-500/20 px-3 py-2 text-[13px] leading-relaxed">
          <strong className="text-red-100">Cách xử lý: </strong>
          <span className="text-white">
            {focusDanger.kind === 'focus'
              ? 'Kéo thấu kính ra xa điểm hội tụ F\u2019 (khỏi vùng nguy hiểm) và/hoặc tắt bớt tia laser.'
              : 'Kéo thấu kính ra xa đèn laser (cách cửa phát tia ít nhất 4 cm) và/hoặc tắt bớt tia laser.'}{' '}
            Không nhìn trực tiếp vào điểm hội tụ.
          </span>
        </div>
        {dangerOpticIsCracked && (
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-amber-400/70 bg-amber-500/15 px-3 py-2 text-left">
            <CrackGlyph />
            <p className="text-[12.5px] leading-relaxed text-amber-100">
              <strong>Vết nứt đã xuất hiện trên bề mặt thấu kính</strong> do để quá
              lâu trong vùng nguy hiểm (≥ 3 giây tích lũy). Hãy thay thấu kính mới
              trước khi tiếp tục thí nghiệm — thấu kính nứt có thể vỡ thêm khi gặp
              tia laser.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
