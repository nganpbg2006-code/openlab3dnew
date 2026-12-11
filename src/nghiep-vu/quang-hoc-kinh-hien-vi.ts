/**
 * Quang học kính hiển vi — logic thuần túy (không phụ thuộc React/Three).
 * Chuẩn: SGK KHTN 6 Bài 4 & Bài 18 (4 hệ thống, cách dùng, dầu soi),
 * Chuyên đề Vật lí 11 (G = |k1| x G2 khi ngắm chừng ở vô cực).
 * File kiến thức đã khóa: hinh-tham-khao-kinh-hien-vi/KIEN-THUC-KINH-HIEN-VI.md
 *
 * Nguyên tắc môi trường tự do: không có bước hướng dẫn, không khóa bước —
 * hiện tượng tự dạy (100x không dầu thì ảnh mờ, lấy nét sai thì ảnh nhòe,
 * tắt đèn thì trường nhìn tối).
 */

/** Thị kính chuẩn của kính trong app: WF10x. */
export const MICROSCOPE_EYEPIECE_MAG = 10;

/** Vật kính: 4x (đỏ) → 10x (vàng) → 40x (xanh lam) → 100x (trắng, nhúng dầu). */
export type MicroscopeObjectiveMag = 4 | 10 | 40 | 100;
export const MICROSCOPE_OBJECTIVES: readonly MicroscopeObjectiveMag[] = [
  4, 10, 40, 100,
];
export const MICROSCOPE_SMALLEST_OBJECTIVE: MicroscopeObjectiveMag = 4;

/** Mã màu vành vật kính chuẩn (4x đỏ, 10x vàng, 40x xanh lam, 100x trắng). */
export const MICROSCOPE_OBJECTIVE_RING_COLORS: Record<
  MicroscopeObjectiveMag,
  number
> = {
  4: 0xef4444,
  10: 0xeab308,
  40: 0x3b82f6,
  100: 0xf8fafc,
};

/** Độ phóng đại tổng = thị kính × vật kính (NHÂN, không cộng). */
export function totalMagnification(objectiveMag: number): number {
  return MICROSCOPE_EYEPIECE_MAG * objectiveMag;
}

/** Góc quay mâm vật kính: 4 vị trí cách nhau 90°. */
export function objectiveTurretAngleRad(objectiveMag: number): number {
  const idx = MICROSCOPE_OBJECTIVES.indexOf(
    objectiveMag as MicroscopeObjectiveMag,
  );
  const i = idx >= 0 ? idx : 1; // mặc định 10x nếu giá trị lạ
  return (i * Math.PI) / 2;
}

/** Góc nghiêng ống thị kính theo nhãn: 45°. */
export const MICROSCOPE_EYEPIECE_TILT_RAD = Math.PI / 4;

/** Điểm nét: ốc to (chỉnh thô) + ốc nhỏ (chỉnh tinh) = 50 thì ảnh nét nhất. */
export const MICROSCOPE_FOCUS_SHARP_POINT = 50;
/** Ốc to: bước nhảy lớn (mỗi nấc 5). */
export const MICROSCOPE_COARSE_STEP = 5;
/** Ốc nhỏ: bước nhảy nhỏ (mỗi nấc 0,5). */
export const MICROSCOPE_FINE_STEP = 0.5;
/** Vị trí ốc to mặc định khi đặt kính lên bàn: chưa nét (học sinh tự lấy nét). */
export const MICROSCOPE_COARSE_DEFAULT = 20;
/** Vị trí ốc nhỏ mặc định. */
export const MICROSCOPE_FINE_DEFAULT = 0;
/**
 * Độ dốc của độ nhòe theo độ lệch khỏi điểm nét (px / đơn vị vặn ốc).
 * 0,22 px: ở mặc định (lệch 30) ảnh nhòe ~6,6 px — mờ rõ; càng vặn về
 * gần điểm nét ảnh càng nét dần thấy rõ (trước đây chỉ 0,08 px nên ảnh
 * gần như không đổi trong lúc dò, học sinh tưởng núm không có tác dụng).
 */
export const MICROSCOPE_FOCUS_BLUR_SLOPE_PX = 0.22;
/**
 * Ngưỡng nhòe tối đa vẫn gọi là "Ảnh rõ" (px): |tổng ốc − 50| ≤ 3, tức
 * ốc to 45/50/55 kết hợp ốc nhỏ ±… — 39 tổ hợp chạm tới được, thay vì
 * trước đây chỉ đúng 3 tổ hợp (45+5, 50+0, 55−5) với ngưỡng 0,15 px.
 */
export const MICROSCOPE_SHARP_BLUR_PX_MAX = 0.66;

/** Độ nhòe (px) do lấy nét chưa đúng. */
export function focusBlurPx(coarse: number, fine: number): number {
  return Number(
    (
      Math.abs(coarse + fine - MICROSCOPE_FOCUS_SHARP_POINT) *
      MICROSCOPE_FOCUS_BLUR_SLOPE_PX
    ).toFixed(2),
  );
}

/** Vật kính 100x mà chưa nhỏ dầu soi thì ảnh mờ (thiếu dầu → không đủ NA). */
export function oilBlurPx(objectiveMag: number, oilOnSlide: boolean): number {
  return objectiveMag === 100 && !oilOnSlide ? 2.5 : 0;
}

/** Kính còn dính dầu sau khi dùng 100x → ảnh nhòe nhẹ ở mọi vật kính. */
export function lensSmudgeBlurPx(lensOily: boolean): number {
  return lensOily ? 1.2 : 0;
}

/** Tổng độ nhòe của ảnh qua thị kính. */
export function totalBlurPx(args: {
  coarse: number;
  fine: number;
  objectiveMag: number;
  oilOnSlide: boolean;
  lensOily: boolean;
}): number {
  return Number(
    (
      focusBlurPx(args.coarse, args.fine) +
      oilBlurPx(args.objectiveMag, args.oilOnSlide) +
      lensSmudgeBlurPx(args.lensOily)
    ).toFixed(2),
  );
}

/** Hệ số phóng đại ảnh mẫu trong khung ngắm theo vật kính. */
export const MICROSCOPE_SLIDE_IMAGE_SCALE: Record<
  MicroscopeObjectiveMag,
  number
> = {
  4: 1.15,
  10: 1.48,
  40: 1.92,
  100: 2.48,
};

export type MicroscopeSlideId = 'nst' | 'onion';

export interface MicroscopeSlide {
  id: MicroscopeSlideId;
  /** Tên tiếng Việt hiển thị trong khung ngắm. */
  nameVi: string;
  /** Ảnh mẫu vật qua thị kính. */
  image: string;
  alt: string;
  /** Vị trí cắt ảnh (object-position) trong khung tròn. */
  objectPosition: string;
}

/** Thư viện tiêu bản: NST (KHTN 9 Bài 42) + biểu bì vảy hành (KHTN 6 Bài 18). */
export const MICROSCOPE_SLIDES: readonly MicroscopeSlide[] = [
  {
    id: 'nst',
    nameVi: 'Tiêu bản nhiễm sắc thể (NST)',
    image: '/assets/aistudio/microscope-slide-nst.svg',
    alt: 'Hình ảnh nhiễm sắc thể quan sát qua thị kính kính hiển vi',
    objectPosition: '50% 50%',
  },
  {
    id: 'onion',
    nameVi: 'Tiêu bản tế bào biểu bì vảy hành',
    image: '/assets/aistudio/image_503a034c.png',
    alt: 'Hình ảnh tiêu bản tế bào biểu bì vảy hành quan sát qua thị kính kính hiển vi',
    objectPosition: '50% 53%',
  },
];

export function getMicroscopeSlide(id: string): MicroscopeSlide {
  return (
    MICROSCOPE_SLIDES.find((s) => s.id === id) ?? MICROSCOPE_SLIDES[0]
  );
}

/**
 * Bộ lọc CSS cho ảnh qua thị kính: độ sáng theo đèn + màn chắn,
 * độ nhòe theo lấy nét/dầu/kính dính dầu.
 * Đèn tắt → trường nhìn tối hẳn (hiện tượng tự dạy).
 */
export function eyepieceImageFilter(args: {
  lampOn: boolean;
  lampBrightness: number; // 0..100
  diaphragm: number; // 0..100
  blurPx: number;
}): string {
  const lampLevel = args.lampOn ? 0.35 + (0.65 * args.lampBrightness) / 100 : 0.12;
  const diaphragmLevel = 0.6 + (0.4 * args.diaphragm) / 100;
  const brightness = Number((lampLevel * diaphragmLevel).toFixed(2));
  const blur =
    args.blurPx > 0.05
      ? `blur(${args.blurPx}px) `
      : '';
  return `${blur}brightness(${brightness}) contrast(1.04) saturate(1.05)`;
}

/** Kích thước thật của kính (mm) — thống nhất 1 số liệu duy nhất. */
export const MICROSCOPE_DIMS_MM = {
  width: 110,
  height: 245,
  depth: 145,
  massG: 1450,
};

/** Lam kính tiêu bản chuẩn quốc tế (mm). */
export const MICROSCOPE_SLIDE_MM = {
  length: 76.2,
  width: 25.4,
  thickness: 1.1,
};

/** Tụ quang chuẩn ghi trong hồ sơ: NA 0.65. */
export const MICROSCOPE_CONDENSER_NA = 0.65;
