import React, { useSyncExternalStore } from 'react';
import { Flame, OctagonAlert, TriangleAlert, XCircle } from 'lucide-react';
import {
  getNaH2ODangerSnapshot,
  subscribeNaH2ODanger,
} from '../../phong-lab-3d/natri-nuoc/nguy-hiem-kho';

/**
 * Banner cảnh báo 2 mức cho thí nghiệm Natri tác dụng với nước
 * (2Na + 2H₂O → 2NaOH + H₂↑), mount không điều kiện trong LabViewport3D.
 * Bám mẫu NaClDangerBanner.tsx / FeClDangerBanner.tsx.
 *
 * Mức ĐỎ: cảnh báo nguy hiểm — banner đỏ toàn màn hình ở giữa (2 lớp:
 * khung đỏ + cảnh báo đỏ trong), KHÔNG cho tiếp tục làm thí nghiệm.
 * Mức VÀNG: cảnh báo chú ý — bảng vàng góc trên bên phải, kèm tiếng bíp
 * (học sinh có thể tiếp tục sau khi chú ý).
 *
 * Cả hai banner đều pointer-events-none để KHÔNG chặn thao tác học sinh
 * (học sinh phải tự làm đúng quy trình để cảnh báo biến mất). Mức đỏ
 * cần sửa theo hướng dẫn; mức vàng biến mất khi sửa xong. Mức đỏ có
 * quyền ưu tiên hiển thị hơn mức vàng.
 *
 * Đặt lệch khỏi banner của Natri + Clo và Sắt + Clo (NaH2O: đỏ pt-[36vh],
 * vàng top-[34vh]; FeCl: đỏ pt-[26vh], vàng top-[24vh]; NaCl: đỏ
 * pt-[16vh], vàng top-[13vh]) để các banner không che nhau khi nhiều
 * thí nghiệm cùng báo. Bảng VÀNG đặt ở CẠNH TRÁI (left-4) thay vì cạnh
 * phải — panel thiết bị nằm sát phải (right-3, rộng 360 px) nên bảng
 * vàng ở phải (right-4) sẽ đè lên mép panel (lỗi Preview 03/12).
 */
export const NaH2ODangerBanner: React.FC = () => {
  const { danger, warning } = useSyncExternalStore(
    subscribeNaH2ODanger,
    getNaH2ODangerSnapshot,
  );

  return (
    <>
      {danger && (
        <div className="pointer-events-none absolute inset-0 z-[70] flex items-start justify-center pt-[36vh]">
          <div className="animate-pulse rounded-3xl border-4 border-red-500 bg-red-950/95 px-8 py-6 shadow-2xl shadow-red-900/70">
            <div className="flex items-center gap-3">
              <XCircle className="h-12 w-12 shrink-0 text-red-400" />
              <div>
                <p className="text-2xl font-black tracking-wide text-red-100">
                  ⚠ {danger.title}
                </p>
                <p className="mt-1 text-base leading-relaxed text-red-200">
                  {danger.message}
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-red-500/20 px-4 py-2 text-sm font-bold text-red-100">
              <Flame className="h-4 w-4" />
              {danger.fix}
            </div>
          </div>
        </div>
      )}

      {warning && !danger && (
        <div className="pointer-events-none absolute left-4 top-[34vh] z-[70] flex max-w-[360px] items-start gap-3 rounded-xl border-2 border-amber-400 bg-amber-950/95 px-4 py-3 shadow-xl shadow-amber-900/50">
          <TriangleAlert className="mt-0.5 h-6 w-6 shrink-0 text-amber-400" />
          <div>
            <p className="text-sm font-black text-amber-100">
              <OctagonAlert className="mr-1 inline h-4 w-4 text-amber-400" />
              {warning.title}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-amber-200">
              {warning.message}
            </p>
            <p className="mt-1 text-xs font-bold text-amber-100">
              {warning.fix}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
