/**
 * Định tuyến gắp natri bằng kẹp gắp kim loại dài ra khỏi lọ natri.
 *
 * Bối cảnh (Tran báo 23:55 +07 ngày 2026-12-05): kéo kẹp gắp tới lọ
 * natri rồi thả ra thì không gắp được gì — hệ slot kéo-thả chỉ có
 * nhánh kẹp-gắp-giấy ('tongs-grab-strip') nên kéo kẹp tới lọ natri
 * không có slot nào, kẹp chỉ nằm xuống bàn. Sửa: thêm slot
 * 'tongs-grab-sodium' — thả kẹp lên lọ đang MỞ nắp thì gắp mẩu natri
 * ra, chạy đúng action như nút bấm trong panel (NaCl: 'take-sodium',
 * NaH2O: 'place-block-on-dish').
 *
 * Hàm thuần (không phụ thuộc React/Three) để test được bằng tsx:
 * bình clo (Na + Cl₂) được ưu tiên khi chưa lấy natri; nếu không thì
 * đĩa Petri (Na + H₂O) khi chưa lấy khối natri; cả hai đều đã lấy rồi
 * (hoặc chưa mở thí nghiệm nào) thì không còn gì để gắp.
 */
export type TongsSodiumGrabTarget = 'na-cl' | 'na-h2o';

export function resolveTongsSodiumGrabTarget(
  naClFlaskPresent: boolean,
  naClSodiumTaken: boolean,
  naH2ODishPresent: boolean,
  naH2OBlockOnDish: boolean,
): TongsSodiumGrabTarget | null {
  if (naClFlaskPresent && !naClSodiumTaken) return 'na-cl';
  if (naH2ODishPresent && !naH2OBlockOnDish) return 'na-h2o';
  return null;
}

/**
 * Đủ dụng cụ để GẮP natri ra khỏi lọ (điều kiện của engine 'take-sodium'):
 * chỉ cần dao cắt natri + kẹp gắp kim loại dài trên bàn.
 *
 * SỬA (lỗi Preview vòng 2, 05/12/2026 — lỗi chính Tran báo 23:55
 * 2026-12-05): trước đây điều kiện này đòi thêm muỗng đốt
 * (naClToolsReady: dao + kẹp + muỗng) nên bấm nút "Gắp mẩu natri" khi
 * chưa đặt muỗng đốt thì engine chặn lại, chỉ hiện toast thoáng qua —
 * nút thì mở khóa, bấm 3 lần vẫn "Kẹp đang trống". Muỗng đốt chỉ cần ở
 * bước SAU (đặt mẩu vào muỗng để đun), không phải để lấy natri ra khỏi
 * lọ — ngoài đời thật cũng vậy: lấy natri ra khỏi lọ chỉ cần dao + kẹp.
 */
export function isNaClGrabReady(
  archs: ReadonlySet<string | undefined>,
): boolean {
  return archs.has('sodium-knife') && archs.has('metal-tongs');
}

/**
 * Vòng sáng gợi ý gắp mẫu trên miệng lọ natri có hiện không: nắp đã mở
 * và (kẹp đang được kéo vào đúng slot gắp, hoặc kẹp trống đang được
 * chọn, hoặc kẹp trống đang ở gần lọ trong tầm gắp 0,175 m).
 */
export function sodiumPickupRingVisible(args: {
  capOpen: boolean;
  draggingHere: boolean;
  tongsSelectedEmpty: boolean;
  tongsNear: boolean;
}): boolean {
  return (
    args.capOpen &&
    (args.draggingHere || args.tongsSelectedEmpty || args.tongsNear)
  );
}
