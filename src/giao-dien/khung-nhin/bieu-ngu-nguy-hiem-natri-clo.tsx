import React from 'react';
import { TriangleAlert, Volume2 } from 'lucide-react';
import { labSoundEngine } from '../../phong-lab-3d/dong-co-am-thanh-phong-lab';
import {
  getNaClDangerSnapshot,
  subscribeNaClDanger,
} from '../../phong-lab-3d/natri-clo/nguy-hiem-kho';

/**
 * Bảng cảnh báo 2 mức của thí nghiệm Natri + Clo (2Na + Cl₂ → 2NaCl).
 *
 * Mount không điều kiện trong khung 3D (LabViewport3D) nên cảnh báo hiện
 * bất cứ khi nào có nguy hiểm — không phụ thuộc panel nào đang mở hay
 * đang chọn dụng cụ nào. Chỉ là cảnh báo, không chặn thao tác
 * (pointer-events-none), tự ẩn khi học sinh sửa lại đúng.
 *
 * - MỨC ĐỎ (quá nguy hiểm): bảng đỏ lớn giữa màn hình, giống bảng cảnh
 *   báo laser/vỡ kính đã có (LaserDangerBanner) + tiếng báo động 3 nốt
 *   trầm khi vừa xuất hiện.
 * - MỨC CẢNH BÁO (chưa tới mức quá nguy hiểm): bảng vàng/hổ phách nhỏ
 *   hơn ở phía trên màn hình + tiếng "tít tít" (2 bíp ngắn) khi vừa xuất
 *   hiện và lặp lại mỗi 4 giây trong lúc cảnh báo còn kích hoạt.
 * Khi cả hai mức cùng có thì chỉ hiện mức đỏ (ưu tiên cao nhất).
 */

export const NaClDangerBanner: React.FC = () => {
  const { danger, warning } = React.useSyncExternalStore(
    subscribeNaClDanger,
    getNaClDangerSnapshot,
  );

  // Tiếng báo động mức đỏ: phát 1 lần khi cảnh báo đỏ mới xuất hiện.
  React.useEffect(() => {
    if (danger) labSoundEngine.play('danger-alarm', 0.9);
  }, [danger?.id]);

  // Tiếng "tít tít" mức vàng: phát khi vừa xuất hiện + lặp mỗi 4 giây.
  React.useEffect(() => {
    if (!warning || danger) return;
    labSoundEngine.play('warning-beep', 0.9);
    const timer = setInterval(() => {
      labSoundEngine.play('warning-beep', 0.7);
    }, 4000);
    return () => clearInterval(timer);
  }, [warning?.id, danger]);

  if (!danger && !warning) return null;

  if (danger) {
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
              {danger.title}
            </h3>
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-red-100">
            {danger.message}
          </p>
          <div className="mt-3 rounded-xl border border-red-400/70 bg-red-500/20 px-3 py-2 text-[13px] leading-relaxed">
            <strong className="text-red-100">Cách xử lý: </strong>
            <span className="text-white">{danger.fix}</span>
          </div>
          <p className="mt-2 text-[11px] text-red-300">
            Bảng này sẽ tự tắt khi bạn sửa lại đúng.
          </p>
        </div>
      </div>
    );
  }

  // Chỉ còn mức vàng (không có mức đỏ).
  if (!warning) return null;
  return (
    <div
      role="alert"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[8vh] z-[9998] flex justify-center"
    >
      <div className="pointer-events-none mx-4 w-full max-w-[560px] rounded-2xl border-2 border-amber-400 bg-amber-950/95 px-4 py-3 text-white shadow-[0_0_32px_rgba(245,158,11,0.45)]">
        <div className="flex items-center justify-center gap-2">
          <span className="flex h-7 w-7 shrink-0 animate-pulse items-center justify-center rounded-full bg-amber-500">
            <TriangleAlert className="h-4 w-4 text-white" />
          </span>
          <h3 className="text-sm font-black tracking-wide text-amber-100 uppercase">
            {warning.title}
          </h3>
          <span className="flex items-center gap-1 rounded-full bg-amber-500/25 px-2 py-0.5 text-[11px] font-bold text-amber-200">
            <Volume2 className="h-3.5 w-3.5" /> tít tít
          </span>
        </div>
        <p className="mt-1.5 text-center text-[12.5px] leading-relaxed text-amber-100">
          {warning.message}
        </p>
        <p className="mt-2 rounded-lg border border-amber-400/60 bg-amber-500/15 px-2.5 py-1.5 text-center text-[12.5px] leading-relaxed text-white">
          <strong>Cách sửa: </strong>
          {warning.fix}
        </p>
      </div>
    </div>
  );
};
