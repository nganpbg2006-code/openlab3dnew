export type RangeMode = '9.999' | '99.99';
export type TimerMode = 'A' | 'B' | 'A+B' | 'A<->B' | 'T';
export type CameraPreset = 'front' | 'back';
export type PartId = '1' | '2' | '3' | '4' | '5';

export interface SimulationState {
  acPlugged: boolean;
  powerOn: boolean;
  range: RangeMode;
  mode: TimerMode;
  elapsedTime: number;
  cameraPreset: CameraPreset;
  showLabels: boolean;
  activePart: PartId | null;
  hoveredPart: PartId | null;
  notice: string | null;
}

export function isTimerPowered(
  state: Pick<SimulationState, 'acPlugged' | 'powerOn'>,
): boolean {
  return state.acPlugged && state.powerOn;
}

export interface PartInfo {
  id: PartId;
  shortLabel: string;
  title: string;
  face: 'front' | 'back';
  description: string;
  interactionHint: string;
}

export const PART_INFO: Record<PartId, PartInfo> = {
  '1': {
    id: '1',
    shortLabel: 'Thang đo',
    title: '(1) Công tắc gạt THANG ĐO',
    face: 'front',
    description:
      'Chọn giới hạn đo và độ chia nhỏ nhất của đồng hồ: 9,999 s (ĐCNN 0,001 s) hoặc 99,99 s (ĐCNN 0,01 s).',
    interactionHint: 'Bấm trực tiếp cần gạt 3D để đổi thang đo.',
  },
  '2': {
    id: '2',
    shortLabel: 'Mode',
    title: '(2) Núm xoay MODE',
    face: 'front',
    description:
      'Chọn kiểu làm việc của đồng hồ (A, B, A+B, A ↔ B, T) tương ứng với cách đóng/ngắt tín hiệu từ cổng quang điện.',
    interactionHint: 'Bấm trực tiếp núm trắng 3D để xoay qua từng chế độ.',
  },
  '3': {
    id: '3',
    shortLabel: 'Reset',
    title: '(3) Nút nhấn RESET',
    face: 'front',
    description:
      'Đưa chỉ số thời gian trên màn hình LED 7 đoạn trở về 0.000 (hoặc 00.00) để chuẩn bị cho lượt đo mới.',
    interactionHint: 'Bấm trực tiếp nút đỏ 3D để đặt lại thời gian về 0.',
  },
  '4': {
    id: '4',
    shortLabel: 'Công tắc điện',
    title: '(4) Công tắc điện POWER & Phích AC 220V',
    face: 'back',
    description:
      'Cần cắm phích điện 2 chân vào ổ điện AC 220V rồi bật công tắc đỏ POWER ở mặt sau thì đồng hồ mới có điện và sáng màn hình LED.',
    interactionHint:
      'Kéo phích cắm vào ổ điện Điện Quang, sau đó bấm công tắc đỏ POWER.',
  },
  '5': {
    id: '5',
    shortLabel: 'Ổ cắm cổng quang',
    title: '(5) Các ổ cắm cổng quang điện (A, B, C)',
    face: 'back',
    description:
      'Ba ổ cắm 5 chân tròn dùng để nối dây dẫn tín hiệu từ cổng quang điện A, cổng quang điện B và nguồn nam châm điện C (+18V).',
    interactionHint:
      'Bấm vào từng ổ cắm A, B, C (+18V) ở mặt sau để xem chức năng.',
  },
};

export const TIMER_MODES: TimerMode[] = ['A', 'B', 'A+B', 'A<->B', 'T'];

export const MODE_DISPLAY: Record<
  TimerMode,
  { label: string; summary: string; angleRad: number }
> = {
  A: {
    label: 'A',
    summary: 'Đo thời gian vật chắn tia hồng ngoại tại cổng A.',
    angleRad: -1.12,
  },
  B: {
    label: 'B',
    summary: 'Đo thời gian vật chắn tia hồng ngoại tại cổng B.',
    angleRad: -0.56,
  },
  'A+B': {
    label: 'A+B',
    summary: 'Đo tổng thời gian vật chắn sáng tại cả cổng A và cổng B.',
    angleRad: 0.0,
  },
  'A<->B': {
    label: 'A ↔ B',
    summary: 'Đo thời gian chuyển động của vật từ cổng A đến cổng B.',
    angleRad: 0.56,
  },
  T: {
    label: 'T',
    summary:
      'Đo chu kì dao động (thời gian giữa hai lần chắn sáng liên tiếp).',
    angleRad: 1.12,
  },
};

export const RANGE_DISPLAY: Record<
  RangeMode,
  { label: string; ghd: string; dcnn: string; decimals: number; maxVal: number }
> = {
  '9.999': {
    label: '9,999 s',
    ghd: '9,999 s',
    dcnn: '0,001 s',
    decimals: 3,
    maxVal: 9.999,
  },
  '99.99': {
    label: '99,99 s',
    ghd: '99,99 s',
    dcnn: '0,01 s',
    decimals: 2,
    maxVal: 99.99,
  },
};

export function formatTimerReading(seconds: number, range: RangeMode): string {
  const spec = RANGE_DISPLAY[range];
  const clamped = Math.max(0, Math.min(seconds, spec.maxVal));
  if (range === '9.999') {
    return clamped.toFixed(3);
  }
  const fixed = clamped.toFixed(2);
  return fixed.length < 5 ? '0' + fixed : fixed;
}
