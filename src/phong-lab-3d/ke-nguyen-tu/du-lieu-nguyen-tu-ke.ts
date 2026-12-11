import {
  SHELF_1_TOP_Y,
  SHELF_2_TOP_Y,
  WALL_SHELF_CENTER_Z,
} from '../ke-go-treo-tuong-3d';

export type ShelfAtomicModelId = 'dalton' | 'thomson' | 'rutherford' | 'bohr';

export type ShelfCalloutQuadrant = 'tl' | 'bl' | 'tr' | 'br';

export interface ShelfAtomicCallout {
  id: string;
  label: string;
  sublabel?: string;
  color: string;
  anchorKey: string;
  quadrant: ShelfCalloutQuadrant;
}

export interface ShelfAtomicMilestone {
  id: ShelfAtomicModelId;
  year: number;
  shortName: string;
  scientist: string;
  modelName: string;
  oledSummary: string;
  achievementTitle: string;
  achievementDetail: string;
  operatingPrinciple: string;
  structurePoints: string[];
  textbookRef: string;
  accentHex: string;
  beamHex: string;
  tier: 1 | 2;
  tierLabelVi: string;
  posX: number;
  posZ: number;
  shelfTopY: number;
  callouts: ShelfAtomicCallout[];
}

export const SHELF_ATOMIC_POS_Z = Number((WALL_SHELF_CENTER_Z - 0.005).toFixed(3)); // -3.615 m

export const SHELF_ATOMIC_MILESTONES: readonly ShelfAtomicMilestone[] = [
  {
    id: 'dalton',
    year: 1803,
    shortName: 'Dalton',
    scientist: 'John Dalton',
    modelName: 'Mô hình nguyên tử đặc',
    oledSummary: '1803 • JOHN DALTON • NGUYÊN TỬ ĐẶC',
    achievementTitle: 'Phát hiện ra nguyên tử',
    achievementDetail:
      'Đề xuất học thuyết nguyên tử đầu tiên dựa trên thực nghiệm, khẳng định mọi chất đều được cấu tạo từ những hạt vô cùng nhỏ bé gọi là nguyên tử.',
    operatingPrinciple:
      'Nguyên tử được xem như một khối cầu đặc nguyên khối, không rỗng và không có hạt cấu tạo nhỏ hơn bên trong. Khi tham gia phản ứng hóa học, các nguyên tử chỉ tái sắp xếp lại liên kết với nhau theo tỉ lệ số nguyên đơn giản chứ không bị phá vỡ hay biến đổi bản chất.',
    structurePoints: [
      'Nguyên tử là khối cầu đặc, đồng nhất trên toàn thể tích.',
      'Không có cấu trúc bên trong và không thể phân chia nhỏ hơn.',
      'Các nguyên tử của cùng một nguyên tố có khối lượng và tính chất giống nhau.',
    ],
    textbookRef: 'SGK KHTN 7 — Kết nối tri thức (Trang 16)',
    accentHex: '#F59E0B',
    beamHex: '#38BDF8',
    tier: 1,
    tierLabelVi: 'Kệ trưng bày bên phải',
    posX: 2.95,
    posZ: SHELF_ATOMIC_POS_Z,
    shelfTopY: SHELF_1_TOP_Y,
    callouts: [
      {
        id: 'dalton-sphere',
        label: 'Khối cầu nguyên tử đặc',
        sublabel: 'Đồng nhất, không thể phân chia',
        color: '#FBBF24',
        anchorKey: 'daltonSphere',
        quadrant: 'tr',
      },
    ],
  },
  {
    id: 'thomson',
    year: 1897,
    shortName: 'Thomson',
    scientist: 'Joseph John Thomson',
    modelName: 'Mẫu nguyên tử Thomson',
    oledSummary: '1897 • J. J. THOMSON • MẪU NGUYÊN TỬ THOMSON',
    achievementTitle: 'Phát hiện ra các hạt electron',
    achievementDetail:
      'Qua thí nghiệm ống tia âm cực, phát hiện ra hạt mang điện tích âm (electron), chứng minh nguyên tử không phải là hạt đặc bất khả phân.',
    operatingPrinciple:
      'Toàn bộ thể tích nguyên tử đóng vai trò như một vùng điện tích dương liên tục giữ ổn định cho các electron mang điện tích âm phân bố bên trong. Dưới tác dụng tĩnh điện cân bằng, các electron dao động quanh vị trí cân bằng để tổng điện tích nguyên tử luôn bằng 0.',
    structurePoints: [
      'Khối cầu mang điện tích dương (+) phân bố đều toàn nguyên tử.',
      'Các hạt electron mang điện tích âm (-) gắn rải rác bên trong và trên bề mặt.',
      'Tổng điện tích âm bằng tổng điện tích dương nên nguyên tử trung hòa về điện.',
    ],
    textbookRef: 'SGK KHTN 7 — Kết nối tri thức (Trang 16)',
    accentHex: '#3B82F6',
    beamHex: '#38BDF8',
    tier: 1,
    tierLabelVi: 'Kệ trưng bày bên phải',
    posX: 3.53,
    posZ: SHELF_ATOMIC_POS_Z,
    shelfTopY: SHELF_1_TOP_Y,
    callouts: [
      {
        id: 'thomson-positive',
        label: 'Khối cầu mang điện dương (+)',
        sublabel: 'Môi trường điện tích dương',
        color: '#60A5FA',
        anchorKey: 'thomsonPositive',
        quadrant: 'tl',
      },
      {
        id: 'thomson-electron',
        label: 'Electron (-)',
        sublabel: 'Hạt mang điện tích âm gắn rải rác',
        color: '#22D3EE',
        anchorKey: 'thomsonElectron',
        quadrant: 'tr',
      },
    ],
  },
  {
    id: 'rutherford',
    year: 1911,
    shortName: 'Rutherford',
    scientist: 'Ernest Rutherford',
    modelName: 'Mô hình hành tinh nguyên tử',
    oledSummary: '1911 • ERNEST RUTHERFORD • HẠT NHÂN NGUYÊN TỬ',
    achievementTitle: 'Phát hiện ra hạt nhân nguyên tử',
    achievementDetail:
      'Từ thí nghiệm bắn phá lá vàng mỏng bằng chùm hạt alpha, chứng minh nguyên tử có cấu tạo rỗng với phần lớn khối lượng tập trung ở tâm.',
    operatingPrinciple:
      'Hạt nhân mang điện tích dương rất nhỏ nằm tại tâm tạo lực hút tĩnh điện giữ các electron chuyển động liên tục trên các quỹ đạo xung quanh như các hành tinh quay quanh Mặt Trời. Vì phần lớn không gian bên ngoài hạt nhân là khoảng trống nên chùm hạt alpha hầu hết đi xuyên qua lá vàng.',
    structurePoints: [
      'Hạt nhân nằm ở chính tâm, kích thước rất nhỏ nhưng mang điện tích dương (+).',
      'Các electron mang điện tích âm (-) chuyển động rất nhanh xung quanh hạt nhân.',
      'Khoảng không gian giữa hạt nhân và electron gần như trống rỗng.',
    ],
    textbookRef: 'SGK KHTN 7 — Kết nối tri thức (Trang 16)',
    accentHex: '#EF4444',
    beamHex: '#38BDF8',
    tier: 1,
    tierLabelVi: 'Kệ trưng bày bên phải',
    posX: 4.11,
    posZ: SHELF_ATOMIC_POS_Z,
    shelfTopY: SHELF_1_TOP_Y,
    callouts: [
      {
        id: 'rutherford-nucleus',
        label: 'Hạt nhân (+)',
        sublabel: 'Tập trung khối lượng ở tâm',
        color: '#F87171',
        anchorKey: 'rutherfordNucleus',
        quadrant: 'tl',
      },
      {
        id: 'rutherford-electron',
        label: 'Electron (-)',
        sublabel: 'Chuyển động nhanh quanh hạt nhân',
        color: '#38BDF8',
        anchorKey: 'rutherfordElectron',
        quadrant: 'tr',
      },
      {
        id: 'rutherford-orbit',
        label: 'Quỹ đạo chuyển động',
        sublabel: 'Các quỹ đạo không gian 3D',
        color: '#7DD3FC',
        anchorKey: 'rutherfordOrbit',
        quadrant: 'br',
      },
    ],
  },
  {
    id: 'bohr',
    year: 1913,
    shortName: 'Bohr',
    scientist: 'Niels Bohr',
    modelName: 'Mô hình lớp vỏ electron',
    oledSummary: '1913 • NIELS BOHR • LỚP VỎ ELECTRON',
    achievementTitle: 'Xây dựng lí thuyết về lớp vỏ electron',
    achievementDetail:
      'Hoàn thiện mô hình Rutherford bằng cách chứng minh electron không chuyển động hỗn loạn mà sắp xếp thành từng lớp xác định quanh hạt nhân.',
    operatingPrinciple:
      'Các electron chỉ chuyển động ổn định trên những lớp quỹ đạo đồng tâm có mức năng lượng xác định (lớp trong sát hạt nhân tối đa 2e, lớp tiếp theo tối đa 8e...). Khi chuyển động trên cùng một lớp dừng, electron không bức xạ năng lượng nên giữ cho nguyên tử bền vững.',
    structurePoints: [
      'Hạt nhân mang điện tích dương (+) nằm cố định ở tâm nguyên tử.',
      'Các electron sắp xếp thành từng lớp đồng tâm (minh họa Oxygen: lớp 1 có 2e, lớp 2 có 6e).',
      'Mỗi lớp electron tương ứng với một mức năng lượng xác định.',
    ],
    textbookRef: 'SGK KHTN 7 — Kết nối tri thức (Trang 16)',
    accentHex: '#06B6D4',
    beamHex: '#38BDF8',
    tier: 1,
    tierLabelVi: 'Kệ trưng bày bên phải',
    posX: 4.69,
    posZ: SHELF_ATOMIC_POS_Z,
    shelfTopY: SHELF_1_TOP_Y,
    callouts: [
      {
        id: 'bohr-nucleus',
        label: 'Hạt nhân (+)',
        sublabel: 'Nằm tại tâm nguyên tử',
        color: '#F87171',
        anchorKey: 'bohrNucleus',
        quadrant: 'tl',
      },
      {
        id: 'bohr-shell-inner',
        label: 'Lớp electron 1 (2e)',
        sublabel: 'Lớp trong sát hạt nhân',
        color: '#2DD4BF',
        anchorKey: 'bohrShellInner',
        quadrant: 'bl',
      },
      {
        id: 'bohr-electron',
        label: 'Electron (-)',
        sublabel: 'Chuyển động đều trên từng lớp',
        color: '#67E8F9',
        anchorKey: 'bohrElectron',
        quadrant: 'tr',
      },
      {
        id: 'bohr-shell-outer',
        label: 'Lớp electron 2 (6e)',
        sublabel: 'Lớp vỏ ngoài (mẫu Oxygen)',
        color: '#38BDF8',
        anchorKey: 'bohrShellOuter',
        quadrant: 'br',
      },
    ],
  },
] as const;

export const SHELF_ATOMIC_MAP: Record<ShelfAtomicModelId, ShelfAtomicMilestone> = {
  dalton: SHELF_ATOMIC_MILESTONES[0],
  thomson: SHELF_ATOMIC_MILESTONES[1],
  rutherford: SHELF_ATOMIC_MILESTONES[2],
  bohr: SHELF_ATOMIC_MILESTONES[3],
};
