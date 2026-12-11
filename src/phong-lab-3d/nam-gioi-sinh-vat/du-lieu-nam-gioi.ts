export type KingdomColorKey =
  | 'center'
  | 'monera'
  | 'protista'
  | 'fungi'
  | 'plantae'
  | 'animalia';

export interface KingdomPalette {
  key: KingdomColorKey;
  label: string;
  primary: string;
  light: string;
  surface: string;
  border: string;
  glow: string;
  boardBg: string;
  boardInk: string;
}

export const KINGDOM_PALETTES: Record<KingdomColorKey, KingdomPalette> = {
  center: {
    key: 'center',
    label: 'Tổng quan 5 giới',
    primary: '#0D9488',
    light: '#2DD4BF',
    surface: '#0B2428',
    border: '#0F766E',
    glow: '#14B8A6',
    boardBg: '#99F6E4',
    boardInk: '#042F2E',
  },
  monera: {
    key: 'monera',
    label: 'Giới Khởi sinh',
    primary: '#C81E1E',
    light: '#F87171',
    surface: '#2A1215',
    border: '#B91C1C',
    glow: '#EF4444',
    boardBg: '#FECACA',
    boardInk: '#450A0A',
  },
  protista: {
    key: 'protista',
    label: 'Giới Nguyên sinh',
    primary: '#15803D',
    light: '#4ADE80',
    surface: '#0D2618',
    border: '#166534',
    glow: '#22C55E',
    boardBg: '#BBF7D0',
    boardInk: '#052E16',
  },
  fungi: {
    key: 'fungi',
    label: 'Giới Nấm',
    primary: '#6D28D9',
    light: '#A78BFA',
    surface: '#1F1435',
    border: '#5B21B6',
    glow: '#8B5CF6',
    boardBg: '#DDD6FE',
    boardInk: '#2E1065',
  },
  plantae: {
    key: 'plantae',
    label: 'Giới Thực vật',
    primary: '#0369A1',
    light: '#38BDF8',
    surface: '#0C2233',
    border: '#075985',
    glow: '#0EA5E9',
    boardBg: '#BAE6FD',
    boardInk: '#082F49',
  },
  animalia: {
    key: 'animalia',
    label: 'Giới Động vật',
    primary: '#B45309',
    light: '#FBBF24',
    surface: '#2B1B0C',
    border: '#92400E',
    glow: '#D97706',
    boardBg: '#FDE68A',
    boardInk: '#451A03',
  },
};

export type NodeTier = 'center' | 'kingdom' | 'group' | 'taxon';

export type IllustrationKind =
  | 'whittaker'
  | 'bacteria'
  | 'protozoa'
  | 'algae'
  | 'slime-mold'
  | 'yeast'
  | 'mold'
  | 'sac-fungi'
  | 'mushroom'
  | 'plant-kingdom'
  | 'moss'
  | 'fern'
  | 'gymnosperm'
  | 'angiosperm'
  | 'animal-kingdom'
  | 'invertebrates'
  | 'vertebrates'
  | 'sponge'
  | 'cnidarian'
  | 'flatworm'
  | 'roundworm'
  | 'annelid'
  | 'mollusk'
  | 'arthropod'
  | 'echinoderm'
  | 'fish'
  | 'amphibian'
  | 'reptile'
  | 'bird'
  | 'mammal';

export interface BoardRect {
  /** Center X in 2560x1600 board canvas coordinates */
  cx: number;
  /** Center Y in 2560x1600 board canvas coordinates */
  cy: number;
  /** Box width in 2560x1600 board canvas coordinates */
  w: number;
  /** Box height in 2560x1600 board canvas coordinates */
  h: number;
}

export interface OrganismNode {
  id: string;
  title: string;
  subtitle?: string;
  latinName: string;
  kingdom: KingdomColorKey;
  tier: NodeTier;
  parentId?: string;
  childIds?: string[];
  illustration: IllustrationKind;
  rect: BoardRect;
  /** Keywords for quick search (Vietnamese + common examples) */
  keywords: string[];
  /** 1. Đặc điểm cấu tạo tế bào & cơ thể */
  structure: string;
  /** 2. Hình thức dinh dưỡng */
  nutrition: string;
  /** 3. Đại diện tiêu biểu */
  representatives: string;
  /** 4. Vai trò trong tự nhiên & đời sống */
  role: string;
  /** 5. Ghi chú đối chiếu Chương trình cũ (2006) vs Chương trình mới (2018) */
  curriculumNote: string;
}

export const BOARD_CANVAS_WIDTH = 2560;
export const BOARD_CANVAS_HEIGHT = 1600;

export const FIVE_KINGDOM_NODES: OrganismNode[] = [
  {
    id: 'center',
    title: 'Các Giới Sinh Vật',
    subtitle: 'Hệ thống 5 giới — Whittaker',
    latinName: 'Hệ thống phân loại 5 giới (R. H. Whittaker, 1969)',
    kingdom: 'center',
    tier: 'center',
    childIds: ['monera', 'protista', 'fungi', 'plantae', 'animalia'],
    illustration: 'whittaker',
    rect: { cx: 1030, cy: 760, w: 470, h: 176 },
    keywords: ['5 gioi', 'whittaker', 'he thong phan loai', 'cac gioi sinh vat', 'sinh gioi'],
    structure:
      'Sinh giới được chia thành 5 giới dựa trên 3 tiêu chí chính: mức độ tổ chức tế bào (nhân sơ hay nhân thực), mức độ tổ chức cơ thể (đơn bào hay đa bào) và kiểu dinh dưỡng (tự dưỡng hay dị dưỡng).',
    nutrition:
      'Gồm 2 phương thức cơ bản: Tự dưỡng (quang tự dưỡng, hóa tự dưỡng ở Khởi sinh, Tảo, Thực vật) và Dị dưỡng (hoại sinh, kí sinh, cộng sinh, động vật tiêu hóa thức ăn ở Nấm và Động vật).',
    representatives:
      '5 giới gồm: Khởi sinh (Monera), Nguyên sinh (Protista), Nấm (Fungi), Thực vật (Plantae) và Động vật (Animalia).',
    role:
      'Tạo nên lưới thức ăn, chu trình tuần hoàn vật chất và dòng năng lượng trong hệ sinh thái Trái Đất: sinh vật sản xuất (Thực vật, Tảo, Vi khuẩn lam), sinh vật tiêu thụ (Động vật) và sinh vật phân giải (Vi khuẩn, Nấm).',
    curriculumNote:
      'SGK Sinh học 10 (CT 2006) và KHTN 6 / Sinh học 10 (CT 2018) đều giảng dạy hệ thống 5 giới của Whittaker để học sinh dễ hệ thống hóa tiến hóa sinh giới; CT 2018 bổ sung thêm khái niệm 3 lãnh giới (Woese) ở bậc THPT.',
  },

  // 1. MONERA
  {
    id: 'monera',
    title: 'Giới Khởi sinh',
    subtitle: 'Monera',
    latinName: 'Regnum Monera (Prokaryota)',
    kingdom: 'monera',
    tier: 'kingdom',
    parentId: 'center',
    childIds: ['monera-bacteria'],
    illustration: 'bacteria',
    rect: { cx: 545, cy: 285, w: 375, h: 126 },
    keywords: ['khoi sinh', 'monera', 'nhan so', 'vi khuan', 'e coli', 'vi khuan lam'],
    structure:
      'Tế bào nhân sơ (chưa có màng nhân, vùng nhân chỉ chứa phân tử ADN vòng trần, chưa có các bào quan có màng bao bọc), kích thước hiển vi (1–5 µm), cơ thể đơn bào (có thể xếp thành chuỗi hoặc đám).',
    nutrition:
      'Đa dạng: Tự dưỡng (quang tự dưỡng như vi khuẩn lam chứa sắc tố quang hợp, hoặc hóa tự dưỡng) và Dị dưỡng (hoại sinh phân hủy xác sinh vật, kí sinh, cộng sinh).',
    representatives:
      'Vi khuẩn E. coli sống trong ruột người, trực khuẩn lao, vi khuẩn lam (Anabaena), vi khuẩn nốt sần (Rhizobium) cộng sinh ở rễ cây họ Đậu, vi khuẩn lactic.',
    role:
      'Phân giải chất hữu cơ thành chất vô cơ khép kín vòng tuần hoàn vật chất; cố định đạm tự nhiên cho đất; ứng dụng lên men sữa chua, giấm, sản xuất thuốc kháng sinh, insulin (công nghệ gen). Một số loài gây bệnh (tả, lao, thương hàn).',
    curriculumNote:
      'Cả CT 2006 (Sinh học 6, Sinh học 10) và CT 2018 (KHTN 6, Sinh học 10) đều xác nhận đây là giới sinh vật xuất hiện sớm nhất trên Trái Đất với cấu tạo nhân sơ. CT 2018 lưu ý thêm sự tách biệt Cổ khuẩn (Archaea) và Vi khuẩn (Bacteria).',
  },
  {
    id: 'monera-bacteria',
    title: 'Vi khuẩn',
    subtitle: 'E. coli · Vi khuẩn lam · Nốt sần',
    latinName: 'Bacteria (Eubacteria & Cyanobacteria)',
    kingdom: 'monera',
    tier: 'taxon',
    parentId: 'monera',
    illustration: 'bacteria',
    rect: { cx: 215, cy: 465, w: 330, h: 104 },
    keywords: [
      'vi khuan',
      'e coli',
      'truc khuan lao',
      'vi khuan lam',
      'not san',
      'lactic',
      'sua chua',
      'khuan',
    ],
    structure:
      'Cơ thể đơn bào nhân sơ, có thành tế bào bằng peptidoglican quy định hình dạng (hình cầu, hình que, hình xoắn, hình phẩy); một số có vỏ nhầy bảo vệ và lông roi (tiên mao) giúp di chuyển.',
    nutrition:
      'Hóa dị dưỡng (hoại sinh, kí sinh, cộng sinh) là chủ yếu; một số quang tự dưỡng nhờ sắc tố diệp lục a hoặc bacteriochlorophyll (vi khuẩn lam, vi khuẩn lưu huỳnh lục/tía).',
    representatives:
      'Vi khuẩn đường ruột Escherichia coli (E. coli), Trực khuẩn lao (Mycobacterium tuberculosis), Vi khuẩn lam (Spirulina, Nostoc), Vi khuẩn nốt sần rễ cây họ Đậu (Rhizobium), Vi khuẩn lactic (Lactobacillus).',
    role:
      'Làm sạch môi trường và cung cấp muối khoáng cho cây; làm giàu đạm cho đất trồng; chế biến thực phẩm (muối chua, làm sữa chua, nước mắm); sản xuất chế phẩm sinh học và dược phẩm; phòng tránh các bệnh nhiễm khuẩn.',
    curriculumNote:
      'CT cũ (Sinh học 6) xếp chung trong bài Vi khuẩn và tách riêng phần nấm; CT mới (KHTN 6) học sâu cấu tạo tế bào nhân sơ của vi khuẩn cùng vai trò thực tiễn và các biện pháp phòng bệnh do vi khuẩn gây ra.',
  },

  // 2. PROTISTA
  {
    id: 'protista',
    title: 'Giới Nguyên sinh',
    subtitle: 'Protista',
    latinName: 'Regnum Protista',
    kingdom: 'protista',
    tier: 'kingdom',
    parentId: 'center',
    childIds: ['protista-protozoa', 'protista-algae', 'protista-slime'],
    illustration: 'protozoa',
    rect: { cx: 545, cy: 760, w: 375, h: 126 },
    keywords: [
      'nguyen sinh',
      'protista',
      'trung roi',
      'trung giay',
      'tao',
      'nam nhay',
      'trung sot ret',
    ],
    structure:
      'Tế bào nhân thực (đã có màng nhân hoàn chỉnh và các bào quan có màng). Phần lớn có cơ thể đơn bào hiển vi (trùng roi, trùng giày, tảo silic); một số là tập đoàn đơn bào hoặc cơ thể đa bào cấu tạo đơn giản (tảo bẹ, rong mơ).',
    nutrition:
      'Rất phong phú: Tự dưỡng quang hợp (Tảo lục, Tảo nâu, Trùng roi xanh khi có ánh sáng) hoặc Dị dưỡng (Trùng giày, Trùng biến hình, Trùng sốt rét, Nấm nhầy).',
    representatives:
      'Động vật nguyên sinh (Trùng roi xanh, Trùng biến hình, Trùng giày, Trùng kiết lị, Trùng sốt rét); các loài Tảo (Tảo lục đơn bào, Tảo silic, Rong mơ); Nấm nhầy.',
    role:
      'Tảo là nguồn cung cấp O₂ lớn nhất cho khí quyển và là mắt xích đầu tiên của chuỗi thức ăn thủy sinh; trùng giày/trùng biến hình làm thức ăn cho cá nhỏ. Một số loài gây bệnh nguy hiểm ở người (sốt rét, kiết lị).',
    curriculumNote:
      'Điểm đối chiếu quan trọng: Chương trình cũ (Sinh học 7) xếp Động vật nguyên sinh vào ngành đầu tiên của Giới Động vật và xếp Tảo vào Thực vật bậc thấp; Chương trình mới 2018 (KHTN 6) gom tất cả vào Giới Nguyên sinh chuẩn hệ thống Whittaker.',
  },
  {
    id: 'protista-protozoa',
    title: 'Động vật nguyên sinh',
    subtitle: 'Trùng roi · Trùng giày · Sốt rét',
    latinName: 'Protozoa',
    kingdom: 'protista',
    tier: 'taxon',
    parentId: 'protista',
    illustration: 'protozoa',
    rect: { cx: 195, cy: 640, w: 330, h: 86 },
    keywords: [
      'dong vat nguyen sinh',
      'trung roi xanh',
      'trung bien hinh',
      'trung giay',
      'trung kiet li',
      'trung sot ret',
    ],
    structure:
      'Cơ thể đơn bào nhân thực, không có thành tế bào bằng xenlulôzơ, có cơ quan di chuyển chuyên hóa như roi (Trùng roi), chân giả (Trùng biến hình) hoặc lông bơi (Trùng giày), có không bào co bóp điều hòa áp suất thẩm thấu.',
    nutrition:
      'Chủ yếu dị dưỡng (thực bào vi khuẩn, vụn hữu cơ hoặc kí sinh). Riêng Trùng roi xanh (Euglena) vừa có lục lạp tự dưỡng khi có ánh sáng, vừa dị dưỡng trong bóng tối.',
    representatives:
      'Trùng roi xanh (Euglena), Trùng biến hình (Amoeba), Trùng giày (Paramecium), Trùng kiết lị (Entamoeba histolytica), Trùng sốt rét (Plasmodium).',
    role:
      'Tham gia làm sạch nước tự nhiên (ăn vi khuẩn), làm thức ăn cho giáp xác nhỏ và cá bột; chỉ thị môi trường nước. Trùng kiết lị và trùng sốt rét gây bệnh ở người và động vật.',
    curriculumNote:
      'CT cũ (Sinh học 7) gọi là Ngành Động vật nguyên sinh thuộc Giới Động vật. CT mới 2018 (KHTN 6) chuyển sang Giới Nguyên sinh để phản ánh đúng mức độ cơ thể đơn bào nhân thực.',
  },
  {
    id: 'protista-algae',
    title: 'Tảo',
    subtitle: 'Tảo lục · Tảo silic · Rong mơ',
    latinName: 'Algae (Protista quang tự dưỡng)',
    kingdom: 'protista',
    tier: 'taxon',
    parentId: 'protista',
    illustration: 'algae',
    rect: { cx: 195, cy: 760, w: 330, h: 86 },
    keywords: ['tao', 'tao luc', 'tao silic', 'rong mo', 'tao be', 'tao xoan', 'rong nho'],
    structure:
      'Tế bào nhân thực có lục lạp chứa diệp lục và sắc tố phụ (nâu, đỏ). Cơ thể đơn bào (Tảo lục đơn bào, Tảo silic) hoặc đa bào dạng sợi/bản chưa có rễ, thân, lá thật (Rong mơ, Tảo bẹ).',
    nutrition:
      'Quang tự dưỡng: hấp thụ năng lượng ánh sáng mặt trời qua diệp lục để tổng hợp chất hữu cơ từ CO₂ và nước, giải phóng khí O₂.',
    representatives:
      'Tảo lục đơn bào (Chlamydomonas), Tảo xoắn (Spirogyra), Tảo silic, Rong mơ (Sargassum), Tảo bẹ (Laminaria).',
    role:
      'Sinh vật sản xuất chủ lực ở đại dương và ao hồ, tạo ra hơn 50% lượng O₂ trên Trái Đất; làm thực phẩm giàu dinh dưỡng (rong biển, tảo xoắn), nguyên liệu sản xuất thạch agar, mỹ phẩm và phân bón.',
    curriculumNote:
      'CT cũ (Sinh học 6) xếp Tảo vào phần mở đầu Giới Thực vật (Thực vật bậc thấp chưa có thân lá). CT mới 2018 (KHTN 6) đưa Tảo vào Giới Nguyên sinh vì chưa có mô phân hóa thành cơ quan rễ, thân, lá.',
  },
  {
    id: 'protista-slime',
    title: 'Nấm nhầy',
    subtitle: 'Sinh vật hoại sinh dạng khối nhầy',
    latinName: 'Myxomycota',
    kingdom: 'protista',
    tier: 'taxon',
    parentId: 'protista',
    illustration: 'slime-mold',
    rect: { cx: 195, cy: 880, w: 330, h: 86 },
    keywords: ['nam nhay', 'myxomycota', 'nguyen sinh', 'physarum'],
    structure:
      'Cơ thể nhân thực, ở pha sinh dưỡng tồn tại dưới dạng hợp bào (khối chất nguyên sinh trần chứa nhiều nhân, không có thành tế bào kitin), có thể trườn chuyển động chậm bằng dòng tế bào chất như amip.',
    nutrition:
      'Dị dưỡng hoại sinh: nuốt (thực bào) vi khuẩn, bào tử nấm và mảnh vụn hữu cơ trên gỗ mục, thảm lá ẩm.',
    representatives:
      'Nấm nhầy vàng (Physarum polycephalum), Nấm nhầy dạng tế bào (Dictyostelium discoideum).',
    role:
      'Phân giải xác thực vật mục nát trong rừng ẩm, trả lại chất khoáng cho đất; là sinh vật mô hình quan trọng trong nghiên cứu sinh học tế bào và mạng lưới tối ưu sinh học.',
    curriculumNote:
      'Trước đây từng bị xếp nhầm vào Giới Nấm do sinh sản bằng bào tử có cuống giống nấm; hệ thống 5 giới Whittaker (SGK Sinh học 10 CT 2006 & KHTN 6 CT 2018) xếp Nấm nhầy vào Giới Nguyên sinh.',
  },

  // 3. FUNGI
  {
    id: 'fungi',
    title: 'Giới Nấm',
    subtitle: 'Fungi',
    latinName: 'Regnum Fungi',
    kingdom: 'fungi',
    tier: 'kingdom',
    parentId: 'center',
    childIds: ['fungi-yeast', 'fungi-mold', 'fungi-sac', 'fungi-club'],
    illustration: 'mushroom',
    rect: { cx: 545, cy: 1190, w: 375, h: 126 },
    keywords: ['nam', 'fungi', 'kitin', 'nam men', 'nam moc', 'nam tui', 'nam dam', 'dia y'],
    structure:
      'Tế bào nhân thực, thành tế bào cấu tạo bằng kitin (chitin), hoàn toàn không có lục lạp. Cơ thể đơn bào (nấm men) hoặc đa bào dạng sợi phân nhánh gọi là hệ sợi nấm (nấm mốc, nấm mũ).',
    nutrition:
      'Dị dưỡng hoàn toàn (không thể quang hợp): tiết enzim ra ngoài phân giải chất hữu cơ rồi hấp thụ (hoại sinh trên xác sinh vật, kí sinh trên cây/động vật hoặc cộng sinh với tảo/vi khuẩn lam tạo địa y, cộng sinh rễ cây).',
    representatives:
      'Nấm men bia/bánh mì (Saccharomyces), Nấm mốc trắng, Nấm sản xuất kháng sinh (Penicillium), Nấm bụng dê, Nấm rơm, Nấm hương, Nấm linh chi, Nấm độc đỏ.',
    role:
      'Phân giải mạnh mẽ xác hữu cơ và xenlulôzơ, tái tạo độ phì cho đất; dùng làm thực phẩm giàu đạm, dược liệu quý (nấm linh chi, đông trùng hạ thảo, kháng sinh penicillin) và lên men thực phẩm. Một số loài gây mốc hỏng nông sản hoặc ngộ độc.',
    curriculumNote:
      'CT cũ (Sinh học 6) giảng dạy Nấm trong chương Vi khuẩn - Nấm - Địa y (cuối sách Thực vật); CT mới 2018 (KHTN 6) tách thành một chủ đề độc lập thuộc hệ thống 5 giới, nhấn mạnh thành tế bào kitin khác biệt hẳn thực vật.',
  },
  {
    id: 'fungi-yeast',
    title: 'Nấm men (đơn bào)',
    subtitle: 'Lên men rượu · Làm bánh mì',
    latinName: 'Saccharomyces cerevisiae',
    kingdom: 'fungi',
    tier: 'taxon',
    parentId: 'fungi',
    illustration: 'yeast',
    rect: { cx: 195, cy: 1030, w: 330, h: 84 },
    keywords: ['nam men', 'don bao', 'banh mi', 'len men ruou', 'saccharomyces', 'nay choi'],
    structure:
      'Cơ thể đơn bào nhân thực hình bầu dục hoặc hình cầu, thành tế bào bằng kitin, không có hệ sợi nấm. Sinh sản vô tính chủ yếu bằng hình thức nảy chồi.',
    nutrition:
      'Dị dưỡng (hô hấp hiếu khí khi đủ O₂ và lên men kị khí phân giải đường glucôzơ tạo etanol + CO₂ khi thiếu O₂).',
    representatives:
      'Nấm men bánh mì và nấu rượu (Saccharomyces cerevisiae), nấm men gây bệnh tưa miệng (Candida albicans).',
    role:
      'Cốt lõi của công nghệ lên men thực phẩm: sản xuất bánh mì (khí CO₂ làm nở bột), bia, rượu vang, nước tương và nguồn vitamin nhóm B trong chăn nuôi.',
    curriculumNote:
      'Là ví dụ điển hình nhất trong cả CT 2006 (Sinh học 10) và CT 2018 (KHTN 6) để chứng minh Giới Nấm không chỉ có nấm đa bào dạng mũ mà còn có đại diện đơn bào.',
  },
  {
    id: 'fungi-mold',
    title: 'Nấm mốc',
    subtitle: 'Mốc trắng · Penicillium',
    latinName: 'Zygomycota & Ascomycota (Molds)',
    kingdom: 'fungi',
    tier: 'taxon',
    parentId: 'fungi',
    illustration: 'mold',
    rect: { cx: 195, cy: 1138, w: 330, h: 84 },
    keywords: ['nam moc', 'moc trang', 'penicillium', 'khang sinh', 'aspergillus', 'moc banh mi'],
    structure:
      'Cơ thể đa bào cấu tạo từ các sợi nấm mảnh phân nhánh (có vách ngăn hoặc không có vách ngăn), phát triển mạnh thành mảng bông trên bề mặt cơ chất giàu tinh bột hoặc chất hữu cơ ẩm.',
    nutrition:
      'Dị dưỡng hoại sinh bằng cách tiết enzim (amilaza, proteaza) phân giải tinh bột, protein thành đường đơn và axit amin để hấp thụ.',
    representatives:
      'Mốc trắng (Mucor), Mốc bánh mì đen (Rhizopus), Nấm mốc xanh sản xuất kháng sinh penicillin (Penicillium chrysogenum), Nấm mốc làm tương (Aspergillus oryzae).',
    role:
      'Penicillium giúp phát minh ra kháng sinh penicillin cứu sống hàng trăm triệu người; Aspergillus dùng làm tương, nước chấm. Tuy nhiên mốc Aspergillus flavus tiết độc tố aflatoxin gây ung thư gan khi bảo quản lạc/ngô ẩm.',
    curriculumNote:
      'CT cũ (Sinh học 6) mô tả thí nghiệm quan sát mốc trắng và mốc xanh trên cơm nguội; CT 2018 (KHTN 6) bổ sung kỹ năng bảo quản thực phẩm chống nấm mốc và ứng dụng y học của penicillin.',
  },
  {
    id: 'fungi-sac',
    title: 'Nấm túi',
    subtitle: 'Nấm men · Nấm bụng dê · Cục',
    latinName: 'Ngành Nấm túi (Ascomycota)',
    kingdom: 'fungi',
    tier: 'taxon',
    parentId: 'fungi',
    illustration: 'sac-fungi',
    rect: { cx: 195, cy: 1246, w: 330, h: 84 },
    keywords: ['nam tui', 'ascomycota', 'nam bung de', 'nam cuc', 'dong trung ha thao'],
    structure:
      'Ngành lớn nhất của Giới Nấm; sợi nấm có vách ngăn rõ rệt. Cơ quan sinh sản hữu tính tạo thành túi chứa bào tử túi (thường có 8 bào tử trong mỗi túi).',
    nutrition:
      'Dị dưỡng đa dạng: hoại sinh trên gỗ mục, đất rừng; kí sinh trên côn trùng/thực vật; cộng sinh với tảo lục tạo nên địa y.',
    representatives:
      'Nấm bụng dê (Morchella), Nấm cục truffle (Tuber), Đông trùng hạ thảo (Cordyceps), Nấm men Saccharomyces, các loài Penicillium.',
    role:
      'Cung cấp thực phẩm cao cấp (nấm bụng dê, truffle), dược liệu quý (đông trùng hạ thảo), tham gia tạo địa y tiên phong trên đá trần. Một số loài gây bệnh phấn trắng, đạo ôn hại cây trồng.',
    curriculumNote:
      'Được đề cập trong hệ thống phân loại chi tiết các nhóm nấm ở SGK Sinh học 10 (CT 2006) và phần mở rộng phân loại Nấm trong SGK KHTN 6 (CT 2018).',
  },
  {
    id: 'fungi-club',
    title: 'Nấm đảm (nấm mũ)',
    subtitle: 'Nấm rơm · Nấm hương · Linh chi',
    latinName: 'Ngành Nấm đảm (Basidiomycota)',
    kingdom: 'fungi',
    tier: 'taxon',
    parentId: 'fungi',
    illustration: 'mushroom',
    rect: { cx: 195, cy: 1354, w: 330, h: 84 },
    keywords: [
      'nam dam',
      'nam mu',
      'nam rom',
      'nam huong',
      'linh chi',
      'nam doc do',
      'nam kim cham',
    ],
    structure:
      'Cơ thể đa bào gồm hệ sợi nấm ngầm trong cơ chất và thể quả lớn trên mặt đất có cấu tạo mũ nấm, phiến nấm (mang các đảm chứa bào tử đảm) và cuống nấm.',
    nutrition:
      'Dị dưỡng hoại sinh trên rơm rạ, gỗ mục giàu lignin và xenlulôzơ, hoặc cộng sinh nấm rễ với cây rừng.',
    representatives:
      'Nấm ăn (Nấm rơm, Nấm hương, Nấm sò, Nấm kim châm, Mộc nhĩ), Nấm dược liệu (Nấm linh chi), Nấm độc (Nấm độc đỏ Amanita muscaria, Nấm độc tán trắng).',
    role:
      'Nguồn thực phẩm sạch giàu protein, axit amin và khoáng chất; sản xuất dược liệu tăng cường miễn dịch; phân hủy gỗ rừng. Cần nhận biết và tuyệt đối tránh ăn nấm lạ, nấm có màu sắc sặc sỡ hoặc vòng cuống/bao gốc.',
    curriculumNote:
      'SGK Sinh học 6 (CT cũ) dùng Nấm rơm để mô tả cấu tạo nấm mũ; SGK KHTN 6 (CT 2018) mở rộng phân biệt nấm ăn, nấm dược liệu và kỹ năng phòng tránh ngộ độc nấm tự nhiên.',
  },

  // 4. PLANTAE
  {
    id: 'plantae',
    title: 'Giới Thực vật',
    subtitle: 'Plantae',
    latinName: 'Regnum Plantae',
    kingdom: 'plantae',
    tier: 'kingdom',
    parentId: 'center',
    childIds: ['plantae-moss', 'plantae-fern', 'plantae-gymno', 'plantae-angio'],
    illustration: 'plant-kingdom',
    rect: { cx: 1030, cy: 1170, w: 375, h: 126 },
    keywords: ['thuc vat', 'plantae', 'quang hop', 'xenlulozo', 'luc lap', 'co mach', 'hat kin'],
    structure:
      'Tế bào nhân thực có thành tế bào bằng xenlulôzơ và chứa lục lạp (mang sắc tố diệp lục). Cơ thể đa bào phân hóa thành các mô và cơ quan (rễ, thân, lá, cơ quan sinh sản), sống cố định và phản ứng chậm.',
    nutrition:
      'Quang tự dưỡng: sử dụng ánh sáng mặt trời, CO₂ và nước để tổng hợp chất hữu cơ (tinh bột, đường) và giải phóng O₂ nuôi sống gần như toàn bộ sinh quyển.',
    representatives:
      '4 nhóm tiến hóa từ thấp đến cao: Rêu (Rêu tường), Dương xỉ (Cây dương xỉ, rau bợ), Hạt trần (Thông, Tuế, Pơ-mu), Hạt kín (Lúa, Đậu Hà Lan, Bàng, Hoa hồng).',
    role:
      'Điều hòa khí hậu (cung cấp O₂, hấp thụ CO₂), giữ đất chống xói mòn và lũ lụt; cung cấp lương thực, thực phẩm, gỗ, sợi, thuốc chữa bệnh và nơi ở cho động vật.',
    curriculumNote:
      'CT cũ (Sinh học 6) dành trọn 1 năm học chi tiết từng ngành từ Tảo -> Rêu -> Quyết -> Hạt trần -> Hạt kín. CT mới 2018 (KHTN 6) chuyển Tảo sang Giới Nguyên sinh và tập trung 4 ngành thực vật trên cạn theo trục tiến hóa mạch dẫn và hạt/hoa.',
  },
  {
    id: 'plantae-moss',
    title: 'Rêu',
    subtitle: 'Chưa có mạch dẫn · Bào tử',
    latinName: 'Ngành Rêu (Bryophyta)',
    kingdom: 'plantae',
    tier: 'taxon',
    parentId: 'plantae',
    illustration: 'moss',
    rect: { cx: 650, cy: 1418, w: 245, h: 96 },
    keywords: ['reu', 'reu tuong', 'chua co mach dan', 're gia', 'bao tu', 'am uot'],
    structure:
      'Thực vật bậc thấp trên cạn, kích thước nhỏ bé; thân ngắn không phân nhánh, lá rất mỏng, mới chỉ có rễ giả hút nước qua bề mặt và CHƯA có mạch dẫn truyền nước, muối khoáng.',
    nutrition:
      'Quang tự dưỡng; do chưa có mạch dẫn nên chỉ sống được thành từng thảm ở nơi ẩm ướt, râm mát (chân tường ẩm, vỏ cây, đá ẩm).',
    representatives:
      'Rêu tường (Funaria), Rêu tản, Rêu nước (Sphagnum).',
    role:
      'Là nhóm thực vật tiên phong sống trên đá nghèo dinh dưỡng, góp phần tạo chất mùn hình thành đất; rêu nước giúp giữ ẩm đất và tạo lớp than bùn làm nhiên liệu/giá thể trồng lan.',
    curriculumNote:
      'Cả CT 2006 (Sinh học 6) và CT 2018 (KHTN 6) đều nhấn mạnh 3 dấu hiệu nhận biết Rêu: chưa có mạch dẫn, rễ giả, sinh sản bằng bào tử (túi bào tử ở ngọn cây).',
  },
  {
    id: 'plantae-fern',
    title: 'Dương xỉ',
    subtitle: 'Có mạch dẫn · Lá non cuộn tròn',
    latinName: 'Ngành Dương xỉ / Quyết (Pteridophyta)',
    kingdom: 'plantae',
    tier: 'taxon',
    parentId: 'plantae',
    illustration: 'fern',
    rect: { cx: 915, cy: 1418, w: 245, h: 96 },
    keywords: ['duong xi', 'quyet', 'rau bo', 'co vat', 'mach dan', 'la non cuon tron', 'bao tu'],
    structure:
      'Đã có rễ, thân, lá thật và CÓ hệ mạch dẫn hoàn chỉnh giúp vươn cao hơn Rêu. Dấu hiệu đặc trưng: lá non cuộn tròn ở đầu, mặt dưới lá già có các ổ túi bào tử màu nâu.',
    nutrition:
      'Quang tự dưỡng; phát triển mạnh ở nơi đất ẩm, dưới tán rừng nhiệt đới và ven suối.',
    representatives:
      'Cây dương xỉ thường, Rau bợ, Lông cu li (Cây cẩu tích), Bèo vảy ốc.',
    role:
      'Làm cây cảnh (dương xỉ, tổ chim), làm rau ăn (rau bợ, rau dớn), làm thuốc cầm máu (lông cu li). Dương xỉ cổ đại khổng lồ là nguồn gốc hình thành các mỏ than đá ngày nay.',
    curriculumNote:
      'CT cũ gọi là Ngành Quyết (đại diện là Dương xỉ); CT mới 2018 (KHTN 6) gọi trực tiếp là Nhóm Dương xỉ để học sinh dễ liên hệ hình thái lá non cuộn tròn.',
  },
  {
    id: 'plantae-gymno',
    title: 'Hạt trần',
    subtitle: 'Có nón · Hạt lộ trên lá noãn',
    latinName: 'Ngành Hạt trần (Gymnospermae)',
    kingdom: 'plantae',
    tier: 'taxon',
    parentId: 'plantae',
    illustration: 'gymnosperm',
    rect: { cx: 1180, cy: 1418, w: 245, h: 96 },
    keywords: ['hat tran', 'thong', 'tue', 'po mu', 'bach tan', 'non', 'chua co hoa qua'],
    structure:
      'Cây thân gỗ lớn, có rễ cọc ăn sâu, thân gỗ có mạch dẫn phát triển, lá thường hình kim hoặc vảy. Sinh sản bằng hạt nhưng CHƯA có hoa và quả thật; hạt nằm lộ trên các lá noãn hở xếp thành nón (nón đực, nón cái).',
    nutrition:
      'Quang tự dưỡng; thích nghi tốt với khí hậu khô lạnh và vùng núi cao nhờ lớp cutin dày trên lá kim.',
    representatives:
      'Thông ba lá, Thông hai lá, Thiên tuế, Vạn tuế, Pơ-mu, Bách tán, Sa mộc, Hoàng đàn.',
    role:
      'Cung cấp gỗ quý (pơ-mu, thông), nhựa thông làm dung môi và sơn, cây cảnh sân vườn (vạn tuế, trắc bách diệp); nhiều loài quý hiếm được bảo vệ trong Sách Đỏ Việt Nam.',
    curriculumNote:
      'Cả CT 2006 và CT 2018 đều lấy cây Thông làm đại diện chuẩn để học sinh phân biệt "nón" của Hạt trần với "hoa và quả" của Hạt kín.',
  },
  {
    id: 'plantae-angio',
    title: 'Hạt kín',
    subtitle: 'Có hoa & quả · Hạt trong quả',
    latinName: 'Ngành Hạt kín (Angiospermae)',
    kingdom: 'plantae',
    tier: 'taxon',
    parentId: 'plantae',
    illustration: 'angiosperm',
    rect: { cx: 1445, cy: 1418, w: 245, h: 96 },
    keywords: [
      'hat kin',
      'thuc vat co hoa',
      'lua',
      'dau ha lan',
      'bang',
      'hoa hong',
      'qua',
      'mot la mam',
      'hai la mam',
    ],
    structure:
      'Nhóm thực vật tiến hóa nhất và đa dạng nhất: cơ quan sinh dưỡng (rễ, thân, lá) biến thái phong phú, mạch dẫn hoàn thiện gồm mạch gỗ và mạch rây. Đặc trưng: CÓ HOA, QUẢ và hạt được bảo vệ an toàn bên trong quả.',
    nutrition:
      'Quang tự dưỡng; phân bố khắp mọi môi trường trên cạn, đầm lầy, sa mạc đến thủy sinh.',
    representatives:
      'Lúa, Ngô, Cam, Bưởi, Đậu Hà Lan, Cây Bàng, Hoa hồng, Sen, Phượng vĩ (chia thành lớp Hai lá mầm và lớp Một lá mầm).',
    role:
      'Quyết định an ninh lương thực toàn cầu (lúa gạo, lúa mì, ngô, khoai, trái cây, rau xanh), cung cấp nguyên liệu công nghiệp (cao su, bông, cà phê), gỗ, dược liệu và cảnh quan đô thị.',
    curriculumNote:
      'CT cũ (Sinh học 6) phân tích sâu đặc điểm lớp Hai lá mầm vs Một lá mầm; CT mới 2018 (KHTN 6) tổng hợp rõ bước nhảy tiến hóa "có hoa và quả bảo vệ hạt" giúp Hạt kín chiếm ưu thế tuyệt đối.',
  },

  // 5. ANIMALIA
  {
    id: 'animalia',
    title: 'Giới Động vật',
    subtitle: 'Animalia',
    latinName: 'Regnum Animalia',
    kingdom: 'animalia',
    tier: 'kingdom',
    parentId: 'center',
    childIds: ['animalia-invertebrates', 'animalia-vertebrates'],
    illustration: 'animal-kingdom',
    rect: { cx: 1470, cy: 635, w: 360, h: 126 },
    keywords: ['dong vat', 'animalia', 'khong xuong song', 'co xuong song', 'di chuyen', 'di duong'],
    structure:
      'Tế bào nhân thực không có thành tế bào và không có lục lạp. Cơ thể đa bào phân hóa cao thành các mô, cơ quan và hệ cơ quan (tiêu hóa, tuần hoàn, hô hấp, thần kinh, giác quan), có khả năng di chuyển chủ động và phản ứng nhanh.',
    nutrition:
      'Dị dưỡng hoàn toàn (lấy chất hữu cơ có sẵn từ thực vật hoặc động vật khác thông qua ăn, tiêu hóa và hấp thụ).',
    representatives:
      'Gồm 2 nhóm lớn theo đặc điểm cột sống: Động vật không xương sống (Thân lỗ, Ruột khoang, các ngành Giun, Thân mềm, Chân khớp, Da gai) và Động vật có xương sống (Cá, Lưỡng cư, Bò sát, Chim, Thú).',
    role:
      'Là sinh vật tiêu thụ giữ cân bằng hệ sinh thái, thụ phấn cho thực vật, phát tán hạt giống; cung cấp thực phẩm, sức kéo, nguyên liệu may mặc (tơ tằm, lông cừu), dược liệu và đồng hành cùng đời sống con người.',
    curriculumNote:
      'CT cũ (Sinh học 7) học tuần tự 8 ngành từ Động vật nguyên sinh đến Lớp Thú. CT mới 2018 (KHTN 6) tách Động vật nguyên sinh sang Giới Nguyên sinh và phân biệt rõ 2 nhánh Không xương sống vs Có xương sống.',
  },

  // 5A. INVERTEBRATES
  {
    id: 'animalia-invertebrates',
    title: 'Động vật không xương sống',
    subtitle: 'Không có cột sống · Chiếm >95% loài',
    latinName: 'Invertebrata',
    kingdom: 'animalia',
    tier: 'group',
    parentId: 'animalia',
    childIds: [
      'inv-porifera',
      'inv-cnidaria',
      'inv-platy',
      'inv-nema',
      'inv-annelida',
      'inv-mollusca',
      'inv-arthropoda',
      'inv-echinodermata',
    ],
    illustration: 'invertebrates',
    rect: { cx: 1835, cy: 335, w: 350, h: 110 },
    keywords: ['khong xuong song', 'invertebrata', 'than lo', 'ruot khoang', 'giun', 'chan khop'],
    structure:
      'Cơ thể chưa có bộ xương trong bằng sụn/xương và chưa có cột sống. Cơ thể có thể nâng đỡ bằng áp suất dịch thể, bộ xương ngoài bằng kitin (Chân khớp) hoặc vỏ đá vôi (Thân mềm).',
    nutrition:
      'Dị dưỡng đa dạng: lọc nước (Thân lỗ, Trai), săn mồi bằng tế bào gai (Ruột khoang), ăn tạp/ăn thực vật (Chân khớp), kí sinh (Giun sán).',
    representatives:
      '8 ngành tiêu biểu: Thân lỗ, Ruột khoang, Giun dẹp, Giun tròn, Giun đốt, Thân mềm, Chân khớp, Da gai.',
    role:
      'Chiếm hơn 95% tổng số loài động vật trên Trái Đất; làm tơi xốp đất (giun đất), thụ phấn cây trồng (ong, bướm), làm sạch nguồn nước (trai, sò), tạo rạn san hô bảo vệ bờ biển và là nguồn thủy hải sản giá trị cao.',
    curriculumNote:
      'CT cũ (Sinh học 7) dành cả học kì I học kỹ từng ngành không xương sống; CT mới 2018 (KHTN 6) hệ thống hóa theo đặc điểm nhận dạng ngoài và môi trường sống giúp giảm tải ghi nhớ giải phẫu.',
  },
  {
    id: 'inv-porifera',
    title: 'Thân lỗ',
    subtitle: 'Sống bám · Cơ thể nhiều lỗ hút nước',
    latinName: 'Ngành Thân lỗ (Porifera)',
    kingdom: 'animalia',
    tier: 'taxon',
    parentId: 'animalia-invertebrates',
    illustration: 'sponge',
    rect: { cx: 2150, cy: 160, w: 245, h: 82 },
    keywords: ['than lo', 'hai mien', 'porifera', 'bot bien', 'song bam'],
    structure:
      'Ngành động vật đa bào nguyên thủy nhất, chưa phân hóa mô và cơ quan thật, chưa có hệ thần kinh. Thành cơ thể có hàng nghìn lỗ hút nước nhỏ và gai xương bằng đá vôi hoặc silic nâng đỡ.',
    nutrition:
      'Dị dưỡng bằng cách lọc thức ăn (vi khuẩn, sinh vật phù du) từ dòng nước chảy xuyên qua các lỗ vào khoang thân nhờ tế bào cổ áo có roi.',
    representatives:
      'Hải miên đá vôi, Hải miên thủy tinh (Bọt biển tự nhiên).',
    role:
      'Lọc sạch nước biển ven bờ, tạo nơi trú ẩn cho tôm cá nhỏ; một số loài cung cấp bọt biển tự nhiên và hợp chất sinh học dùng trong dược phẩm.',
    curriculumNote:
      'Trong CT 2006 (Sinh học 7) được nhắc qua mục đọc thêm/mở rộng; trong CT 2018 (KHTN 6) thường được giới thiệu như nhóm nguyên thủy nhất của Động vật không xương sống.',
  },
  {
    id: 'inv-cnidaria',
    title: 'Ruột khoang',
    subtitle: 'Đối xứng tỏa tròn · Tế bào gai',
    latinName: 'Ngành Ruột khoang (Cnidaria)',
    kingdom: 'animalia',
    tier: 'taxon',
    parentId: 'animalia-invertebrates',
    illustration: 'cnidarian',
    rect: { cx: 2150, cy: 260, w: 245, h: 82 },
    keywords: ['ruot khoang', 'thuy tuc', 'sua', 'hai quy', 'san ho', 'te bao gai'],
    structure:
      'Cơ thể đối xứng tỏa tròn, thành cơ thể chỉ gồm 2 lớp tế bào (lớp ngoài và lớp trong), ở giữa là tầng keo; ruột dạng túi chỉ có một lỗ miệng duy nhất. Đặc trưng có tế bào gai (tế bào thích ty) ở xúc tu.',
    nutrition:
      'Dị dưỡng săn mồi: dùng tế bào gai phóng sợi gai có độc làm tê liệt giáp xác nhỏ, cá con rồi đưa vào ruột túi tiêu hóa.',
    representatives:
      'Thủy tức nước ngọt (Hydra), Sứa biển, Hải quỳ, San hô đỏ, San hô sừng hươu.',
    role:
      'Rạn san hô là hệ sinh thái đa dạng bậc nhất đại dương, chắn sóng bảo vệ bờ biển; sứa làm thực phẩm, san hô đá vôi tạo vật liệu trang trí/nguyên liệu y học. Một số loài sứa biển có nọc độc nguy hiểm khi tắm biển.',
    curriculumNote:
      'CT 2006 (Sinh học 7) học kỹ cấu tạo Thủy tức, Sứa, Hải quỳ, San hô; CT 2018 (KHTN 6) nhấn mạnh dấu hiệu nhận biết "cơ thể hình trụ/hình dù đối xứng tỏa tròn và có tua miệng".',
  },
  {
    id: 'inv-platy',
    title: 'Giun dẹp',
    subtitle: 'Cơ thể dẹp · Ruột phân nhánh',
    latinName: 'Ngành Giun dẹp (Platyhelminthes)',
    kingdom: 'animalia',
    tier: 'taxon',
    parentId: 'animalia-invertebrates',
    illustration: 'flatworm',
    rect: { cx: 2150, cy: 360, w: 245, h: 82 },
    keywords: ['giun dep', 'san long', 'san la gan', 'san day', 'san la mau', 'ki sinh'],
    structure:
      'Cơ thể dẹp theo hướng lưng bụng, đối xứng hai bên (phân biệt đầu-đuôi, lưng-bụng). Hệ tiêu hóa phân nhánh nhưng CHƯA có hậu môn; các loài kí sinh có giác bám và mất mắt, mất lông bơi.',
    nutrition:
      'Sán lông sống tự do ăn mảnh vụn/giáp xác nhỏ; Sán lá gan, Sán dây sống kí sinh hút chất dinh dưỡng từ vật chủ (trâu, bò, lợn, người).',
    representatives:
      'Sán lông (Planaria - sống tự do, khả năng tái sinh mạnh), Sán lá gan (Fasciola), Sán dây lợn/bò (Taenia), Sán bã trầu.',
    role:
      'Đa số có hại vì gây bệnh giun sán nguy hiểm cho người và gia súc (suy dinh dưỡng, tắc ruột, tổn thương gan). Phòng tránh bằng cách ăn chín uống sôi, không ăn tiết canh/gỏi cá sống, tẩy giun định kì.',
    curriculumNote:
      'CT cũ (Sinh học 7) tách riêng bài Sán lông và bài Sán lá gan, Sán dây; CT mới 2018 (KHTN 6) gộp chung trong nhóm các ngành Giun để so sánh nhanh đặc điểm hình dạng.',
  },
  {
    id: 'inv-nema',
    title: 'Giun tròn',
    subtitle: 'Hình trụ thuôn · Vỏ cuticun',
    latinName: 'Ngành Giun tròn (Nematoda)',
    kingdom: 'animalia',
    tier: 'taxon',
    parentId: 'animalia-invertebrates',
    illustration: 'roundworm',
    rect: { cx: 2150, cy: 460, w: 245, h: 82 },
    keywords: ['giun tron', 'giun dua', 'giun kim', 'giun moc cau', 'cuticun'],
    structure:
      'Cơ thể hình trụ thuôn nhọn hai đầu, không phân đốt, có lớp vỏ cuticun bọc ngoài chống lại dịch tiêu hóa của vật chủ. Đã xuất hiện khoang cơ thể chưa chính thức và ống tiêu hóa thẳng CÓ HẬU MÔN.',
    nutrition:
      'Phần lớn sống kí sinh hút chất dinh dưỡng trong ruột/máu người, động vật hoặc thực vật; một số sống tự do trong đất và nước.',
    representatives:
      'Giun đũa (Ascaris lumbricoides), Giun kim (Enterobius), Giun móc câu (Ancylostoma), Giun chỉ, Giun rễ lúa.',
    role:
      'Giun tròn tự do trong đất phân giải mùn hữu cơ; các loài kí sinh gây đau bụng, thiếu máu, suy dinh dưỡng ở trẻ em và hại rễ cây trồng. Cần rửa tay sạch trước khi ăn, đi dép và tẩy giun định kì.',
    curriculumNote:
      'Cả CT 2006 và CT 2018 đều nhấn mạnh bước tiến hóa "có ống tiêu hóa thông suốt từ miệng đến hậu môn" và ý thức vệ sinh phòng chống giun đũa, giun kim.',
  },
  {
    id: 'inv-annelida',
    title: 'Giun đốt',
    subtitle: 'Phân đốt · Hô hấp qua da',
    latinName: 'Ngành Giun đốt (Annelida)',
    kingdom: 'animalia',
    tier: 'taxon',
    parentId: 'animalia-invertebrates',
    illustration: 'annelid',
    rect: { cx: 2415, cy: 160, w: 245, h: 82 },
    keywords: ['giun dot', 'giun dat', 'dia', 'ruoi', 'giun do', 'ho hap qua da'],
    structure:
      'Cơ thể dài gồm nhiều đốt giống nhau, mỗi đốt có đôi tơ bên giúp di chuyển; đã có thể xoang chính thức, hệ tuần hoàn kín (máu đỏ), hệ thần kinh dạng chuỗi hạch. Hô hấp qua da ẩm (giun đất) hoặc mang (rươi).',
    nutrition:
      'Đa dạng: ăn mùn đất và xác thực vật (giun đất), ăn tạp ở bùn (rươi, giun đỏ) hoặc hút máu ngoài (đỉa, vắt).',
    representatives:
      'Giun đất (Pheretima), Rươi (Tylorrhynchus), Giun đỏ, Đỉa, Vắt.',
    role:
      'Giun đất là "người bạn của nhà nông": đào hang làm tơi xốp, thoáng khí đất, tăng độ mùn phì nhiêu (phân trùn quế); làm thức ăn cho gia cầm, cá; rươi là đặc sản ẩm thực.',
    curriculumNote:
      'CT cũ (Sinh học 7) thực hành mổ quan sát hệ tuần hoàn và thần kinh của Giun đất; CT mới 2018 (KHTN 6) tập trung vào đặc điểm phân đốt và vai trò cải tạo đất nông nghiệp.',
  },
  {
    id: 'inv-mollusca',
    title: 'Thân mềm',
    subtitle: 'Khoang áo · Thường có vỏ đá vôi',
    latinName: 'Ngành Thân mềm (Mollusca)',
    kingdom: 'animalia',
    tier: 'taxon',
    parentId: 'animalia-invertebrates',
    illustration: 'mollusk',
    rect: { cx: 2415, cy: 260, w: 245, h: 82 },
    keywords: ['than mem', 'trai song', 'oc sen', 'muc', 'bach tuoc', 'so huyet', 'ngoc trai'],
    structure:
      'Cơ thể rất mềm, KHÔNG phân đốt, có khoang áo phát triển tiết ra vỏ đá vôi bảo vệ bên ngoài (1 mảnh xoắn ở ốc, 2 mảnh khớp ở trai sò, hoặc tiêu giảm thành mai mực/mất hẳn ở bạch tuộc). Di chuyển bằng chân cơ hoặc ống phụt nước.',
    nutrition:
      'Lọc vụn hữu cơ trong nước (trai, hàu, sò), gặm thực vật (ốc sên) hoặc săn mồi linh hoạt bằng tua cuốn có giác bám (mực, bạch tuộc).',
    representatives:
      'Trai sông, Ốc sên, Ốc bươu vàng, Sò huyết, Ngao, Hến, Mực nang, Bạch tuộc.',
    role:
      'Nguồn thực phẩm giàu đạm và khoáng chất (mực, bạch tuộc, nghêu, sò); làm sạch nước (trai); tạo ngọc trai mỹ nghệ. Một số loài gây hại mùa màng như ốc sên, ốc bươu vàng phá lúa.',
    curriculumNote:
      'Cả CT 2006 (Sinh học 7) và CT 2018 (KHTN 6) đều nêu bật sự đa dạng cấu tạo từ lối sống vùi mình chậm chạp (Trai) đến bơi nhanh săn mồi (Mực, Bạch tuộc).',
  },
  {
    id: 'inv-arthropoda',
    title: 'Chân khớp',
    subtitle: 'Chiếm 2/3 số loài · Bộ xương kitin',
    latinName: 'Ngành Chân khớp (Arthropoda)',
    kingdom: 'animalia',
    tier: 'taxon',
    parentId: 'animalia-invertebrates',
    illustration: 'arthropod',
    rect: { cx: 2415, cy: 360, w: 245, h: 82 },
    keywords: [
      'chan khop',
      'giap xac',
      'tom',
      'cua',
      'hinh nhen',
      'bo cap',
      'sau bo',
      'con trung',
      'chau chau',
      'ong',
      'buom',
      'kitin',
      'lot xac',
    ],
    structure:
      'Ngành đông đảo nhất sinh giới (chiếm 2/3 tổng số loài động vật). Có bộ xương ngoài bằng kitin cứng chắc vừa nâng đỡ vừa chống mất nước; các phần phụ (chân, râu) phân đốt khớp động; lớn lên qua các lần lột xác.',
    nutrition:
      'Ăn thực vật (châu chấu, sâu bướm), ăn thịt/săn mồi (nhện, bọ ngựa, chuồn chuồn), hút mật hoa (ong, bướm), ăn tạp (tôm, cua, gián) hoặc hút máu (muỗi).',
    representatives:
      'Gồm 3 lớp lớn: Lớp Giáp xác (Tôm sú, Cua đồng, Cua biển); Lớp Hình nhện (Nhện chăng lưới, Bọ cạp, Ve); Lớp Sâu bọ / Côn trùng (Châu chấu, Ong mật, Bướm, Chuồn chuồn, Kiến).',
    role:
      'Thụ phấn cho hơn 80% cây trồng (ong, bướm), cung cấp hải sản xuất khẩu chủ lực (tôm, cua), sản xuất mật ong, tơ tằm, làm thiên địch diệt sâu hại. Một số truyền bệnh (muỗi sốt xuất huyết) hoặc hại lúa (rầy nâu, châu chấu).',
    curriculumNote:
      'CT cũ (Sinh học 7) chia thành 3 bài học riêng cho Lớp Giáp xác, Hình nhện và Sâu bọ; CT mới 2018 (KHTN 6) tích hợp thành ngành Chân khớp với đặc trưng "chân phân đốt, có vỏ kitin".',
  },
  {
    id: 'inv-echinodermata',
    title: 'Da gai',
    subtitle: 'Sống ở biển · Đối xứng bậc 5',
    latinName: 'Ngành Da gai (Echinodermata)',
    kingdom: 'animalia',
    tier: 'taxon',
    parentId: 'animalia-invertebrates',
    illustration: 'echinoderm',
    rect: { cx: 2415, cy: 460, w: 245, h: 82 },
    keywords: ['da gai', 'sao bien', 'cau gai', 'nhum bien', 'hai sam', 'echinodermata'],
    structure:
      'Sống hoàn toàn ở biển. Cơ thể trưởng thành có đối xứng tỏa tròn bậc 5 (5 cánh hoặc 5 dải), bộ xương trong gồm các tấm đá vôi nằm dưới da thường nhô gai cứng; có hệ thống ống dẫn nước đặc trưng giúp chân ống bám và di chuyển.',
    nutrition:
      'Dị dưỡng: Sao biển ăn hai mảnh vỏ (sò, hến) và san hô; Cầu gai gặm tảo trên rạn đá; Hải sâm ăn mùn bã hữu cơ đáy biển.',
    representatives:
      'Sao biển (Asterias), Cầu gai / Nhum biển (Echinoidea), Hải sâm (Holothuria), Huệ biển.',
    role:
      'Cầu gai và Hải sâm là thực phẩm dinh dưỡng cao và dược liệu biển; giữ cân bằng quần xã đáy biển. Sao biển gai bùng phát quá mức có thể phá hủy các rạn san hô.',
    curriculumNote:
      'CT cũ (Sinh học 7) giới thiệu ngắn trong mục các ngành khác; CT mới 2018 (KHTN 6) đưa Da gai vào bản đồ các ngành Động vật không xương sống tiêu biểu ở biển.',
  },

  // 5B. VERTEBRATES
  {
    id: 'animalia-vertebrates',
    title: 'Động vật có xương sống',
    subtitle: 'Có cột sống & bộ xương trong',
    latinName: 'Vertebrata (Ngành Dây sống)',
    kingdom: 'animalia',
    tier: 'group',
    parentId: 'animalia',
    childIds: ['vert-fish', 'vert-amphibian', 'vert-reptile', 'vert-bird', 'vert-mammal'],
    illustration: 'vertebrates',
    rect: { cx: 1835, cy: 890, w: 350, h: 110 },
    keywords: ['co xuong song', 'vertebrata', 'cot song', 'bo xuong trong', 'ca', 'luong cu', 'bo sat', 'chim', 'thu'],
    structure:
      'Có bộ xương trong bằng sụn hoặc xương, nổi bật là CỘT SỐNG chạy dọc lưng chứa và bảo vệ tủy sống, hộp sọ bảo vệ bộ não phát triển, tim nằm ở phía bụng với hệ tuần hoàn kín.',
    nutrition:
      'Dị dưỡng: động vật ăn thực vật, động vật ăn thịt, động vật ăn tạp với hệ tiêu hóa phân hóa rõ rệt (miệng có răng/mỏ, dạ dày, ruột, tuyến tiêu hóa).',
    representatives:
      '5 lớp tiến hóa từ nước lên cạn và làm chủ bầu trời: Lớp Cá, Lớp Lưỡng cư, Lớp Bò sát, Lớp Chim và Lớp Thú (Có vú).',
    role:
      'Là các loài kích thước lớn đứng ở bậc dinh dưỡng cao trong lưới thức ăn; nguồn thực phẩm thiết yếu của nhân loại, vật nuôi nông nghiệp, trợ thủ lao động, giữ cân bằng sinh thái tự nhiên.',
    curriculumNote:
      'Cả CT 2006 (Sinh học 7) và CT 2018 (KHTN 6) đều tổ chức 5 lớp Cá → Lưỡng cư → Bò sát → Chim → Thú theo đúng trục tiến hóa từ biến nhiệt đến hằng nhiệt, từ tim 2 ngăn lên tim 4 ngăn.',
  },
  {
    id: 'vert-fish',
    title: 'Lớp Cá',
    subtitle: 'Thở bằng mang · Tim 2 ngăn · Biến nhiệt',
    latinName: 'Pisces (Cá sụn & Cá xương)',
    kingdom: 'animalia',
    tier: 'taxon',
    parentId: 'animalia-vertebrates',
    illustration: 'fish',
    rect: { cx: 2295, cy: 645, w: 430, h: 86 },
    keywords: ['ca', 'lop ca', 'ca chep', 'ca nham', 'ca duoi', 'ca map', 'mang', 'vay', 'bien nhiet'],
    structure:
      'Thích nghi hoàn toàn với đời sống ở nước: thân hình thoi phủ vảy có chất nhầy giảm ma sát, di chuyển bằng vây, hô hấp bằng mang, tim 2 ngăn (1 vòng tuần hoàn), động vật biến nhiệt. Chia thành Cá sụn (bộ xương bằng chất sụn) và Cá xương (bộ xương bằng chất xương).',
    nutrition:
      'Dị dưỡng đa dạng: ăn thực vật thủy sinh, ăn giáp xác/côn trùng nước (cá chép, cá rô phi) hoặc ăn thịt săn mồi (cá mập, cá lóc).',
    representatives:
      'Cá sụn: Cá nhám, Cá mập, Cá đuối. Cá xương: Cá chép, Cá rô đồng, Cá ngừ, Cá hồi, Cá ngựa.',
    role:
      'Nguồn cung cấp đạm động vật sạch và axit béo omega-3 quan trọng cho con người; tiêu diệt bọ gậy/muỗi (cá cờ, cá bảy màu), phát triển kinh tế thủy sản.',
    curriculumNote:
      'CT cũ (Sinh học 7) mổ khảo sát cấu tạo trong của Cá chép và phân biệt Cá sụn vs Cá xương; CT mới 2018 (KHTN 6) nhấn mạnh đặc điểm thích nghi ở nước: vây, mang, hình thoi, biến nhiệt.',
  },
  {
    id: 'vert-amphibian',
    title: 'Lớp Lưỡng cư',
    subtitle: 'Da trần ẩm ướt · Tim 3 ngăn · Biến thái',
    latinName: 'Amphibia',
    kingdom: 'animalia',
    tier: 'taxon',
    parentId: 'animalia-vertebrates',
    illustration: 'amphibian',
    rect: { cx: 2295, cy: 750, w: 430, h: 86 },
    keywords: ['luong cu', 'ech', 'ech dong', 'coc', 'ca coc tam dao', 'nong noc', 'bien thai', 'da tran'],
    structure:
      'Động vật có xương sống đầu tiên lên cạn nhưng vẫn gắn bó với nước: da trần, mỏng, luôn ẩm ướt (có tuyến nhầy); hô hấp qua phổi và chủ yếu qua da; tim 3 ngăn (2 tâm nhĩ, 1 tâm thất), máu pha nuôi cơ thể; động vật biến nhiệt. Phát triển qua biến thái (nòng nọc thở bằng mang → ếch trưởng thành).',
    nutrition:
      'Nòng nọc ăn thực vật thủy sinh; lưỡng cư trưởng thành săn côn trùng, sâu bọ, giun bằng chiếc lưỡi dài có chất dính.',
    representatives:
      'Ếch đồng (Rana rugulosa), Cóc nhà (Duttaphrynus), Ễnh ương, Nhái bén, Cá cóc Tam Đảo (loài đặc hữu quý hiếm).',
    role:
      'Tiêu diệt sâu bọ, côn trùng hại lúa và muỗi truyền bệnh; làm thực phẩm (ếch đồng), dược liệu (nhựa cóc bào chế thuốc — cần cẩn trọng độc tố ở tuyến mang tai cóc); là sinh vật chỉ thị độ sạch môi trường nước.',
    curriculumNote:
      'Cả CT 2006 và CT 2018 đều dùng Ếch đồng làm đại diện điển hình, nhấn mạnh 2 môi trường sống (nước & cạn) và vòng đời biến thái từ nòng nọc.',
  },
  {
    id: 'vert-reptile',
    title: 'Lớp Bò sát',
    subtitle: 'Da khô vảy sừng · Tim 3 ngăn có vách hụt',
    latinName: 'Reptilia',
    kingdom: 'animalia',
    tier: 'taxon',
    parentId: 'animalia-vertebrates',
    illustration: 'reptile',
    rect: { cx: 2295, cy: 855, w: 430, h: 86 },
    keywords: ['bo sat', 'than lan', 'ran', 'rua', 'ca sau', 'vay sung', 'bien nhiet'],
    structure:
      'Thích nghi hoàn toàn đời sống trên cạn: da khô có vảy sừng chống thoát hơi nước, cổ dài linh hoạt, hô hấp hoàn toàn bằng phổi nhiều vách ngăn. Tim 3 ngăn có vách ngăn hụt ở tâm thất (riêng Cá sấu tim 4 ngăn hoàn chỉnh), động vật biến nhiệt; đẻ trứng có vỏ dai hoặc vỏ đá vôi.',
    nutrition:
      'Chủ yếu ăn thịt săn mồi (rắn, thằn lằn, cá sấu ăn cá/chuột/côn trùng), một số ăn thực vật hoặc ăn tạp (rùa đất, kỳ nhông).',
    representatives:
      'Thằn lằn bóng đuôi dài, Tắc kè, Rắn hổ mang, Rắn ráo, Trăn gấm, Rùa vàng, Ba ba, Cá sấu nước lợ.',
    role:
      'Tiêu diệt sâu bọ và chuột hại mùa màng (thằn lằn, rắn ráo); cung cấp thực phẩm và da mỹ nghệ hợp pháp từ trang trại (cá sấu, ba ba); nọc rắn dùng chế huyết thanh kháng nọc. Cần bảo tồn các loài rùa biển, cá sấu tự nhiên.',
    curriculumNote:
      'CT cũ (Sinh học 7) phân tích sâu bộ xương và hệ tuần hoàn Thằn lằn bóng; CT mới 2018 (KHTN 6) nêu rõ dấu hiệu da khô phủ vảy sừng và ngoại lệ tim 4 ngăn của Cá sấu.',
  },
  {
    id: 'vert-bird',
    title: 'Lớp Chim',
    subtitle: 'Lông vũ · Túi khí · Tim 4 ngăn · Hằng nhiệt',
    latinName: 'Aves',
    kingdom: 'animalia',
    tier: 'taxon',
    parentId: 'animalia-vertebrates',
    illustration: 'bird',
    rect: { cx: 2295, cy: 960, w: 430, h: 86 },
    keywords: ['chim', 'lop chim', 'bo cau', 'da dieu', 'canh cut', 'long vu', 'hang nhiet', 'tui khi'],
    structure:
      'Thích nghi cao độ với đời sống bay lượn: thân hình thoi phủ lông vũ nhẹ xốp, chi trước biến đổi thành cánh, xương xốp có khoang khí, mỏ sừng không răng. Phổi thông với hệ thống 9 túi khí (hô hấp kép), tim 4 ngăn máu đỏ tươi không pha trộn → động vật HẰNG NHIỆT.',
    nutrition:
      'Đa dạng tùy hình dạng mỏ: ăn hạt/quả (bồ câu, sẻ), ăn sâu bọ (chim sâu, gõ kiến), hút mật (chim ruồi), ăn cá/thịt (bói cá, đại bàng, cú mèo).',
    representatives:
      'Nhóm Chim bay (Chim bồ câu, Gà, Vịt, Đại bàng, Chim sẻ); Nhóm Chim chạy (Đà điểu); Nhóm Chim bơi (Chim cánh cụt).',
    role:
      'Thụ phấn và phát tán hạt cây rừng; bắt sâu bọ và chuột hại nông nghiệp (cú mèo, chim sâu); cung cấp thịt, trứng, lông vũ từ gia cầm; làm cảnh và tạo giá trị du lịch sinh thái.',
    curriculumNote:
      'CT cũ (Sinh học 7) giải phẫu Chim bồ câu và phân chia 3 nhóm sinh thái (Chim chạy, Chim bơi, Chim bay); CT mới 2018 (KHTN 6) nhấn mạnh bước tiến hóa hằng nhiệt và lông vũ đặc trưng.',
  },
  {
    id: 'vert-mammal',
    title: 'Lớp Thú (Có vú)',
    subtitle: 'Lông mao · Đẻ con & sữa mẹ · Hằng nhiệt',
    latinName: 'Mammalia',
    kingdom: 'animalia',
    tier: 'taxon',
    parentId: 'animalia-vertebrates',
    illustration: 'mammal',
    rect: { cx: 2295, cy: 1065, w: 430, h: 86 },
    keywords: [
      'thu',
      'co vu',
      'mammalia',
      'tho',
      'ca voi',
      'doi',
      'ho',
      'khi',
      'con nguoi',
      'linh truong',
      'thu mo vit',
      'long mao',
      'sua me',
    ],
    structure:
      'Lớp động vật có tổ chức CAO NHẤT: cơ thể có lông mao giữ nhiệt, răng phân hóa (răng cửa, răng nanh, răng hàm), có cơ hoành tham gia hô hấp, tim 4 ngăn hoàn chỉnh, động vật HẰNG NHIỆT, bộ não (đặc biệt vỏ bán cầu đại não) phát triển vượt bậc. Đẻ con (thai sinh — trừ thú mỏ vịt đẻ trứng) và nuôi con bằng sữa mẹ.',
    nutrition:
      'Đa dạng: ăn cỏ/thực vật (thỏ, trâu, bò, hươu), ăn thịt (hổ, báo, sư tử, cá voi sát thủ), ăn sâu bọ/trái cây (dơi) hoặc ăn tạp (gấu, khỉ, con người).',
    representatives:
      'Thỏ, Chuột, Dơi (biết bay), Cá voi & Cá heo (sống ở biển), Trâu, Bò, Hổ, Voi, Khỉ, Con người (thuộc bộ Linh trưởng); ngoại lệ Thú mỏ vịt đẻ trứng, Kangaroo có túi.',
    role:
      'Vật nuôi nông nghiệp cung cấp thịt, sữa, sức kéo và đồng hành (trâu, bò, lợn, chó, mèo); giữ đỉnh tháp sinh thái rừng/biển; nghiên cứu y sinh học và bảo vệ đa dạng sinh học các loài thú quý hiếm (sao la, voọc, voi).',
    curriculumNote:
      'Cả CT 2006 (Sinh học 7) và CT 2018 (KHTN 6) đều nhấn mạnh 3 đặc điểm độc quyền của Lớp Thú: có lông mao, đẻ con (trừ bộ Thú huyệt như thú mỏ vịt) và nuôi con bằng sữa từ tuyến vú.',
  },
];

export const NODE_MAP: Record<string, OrganismNode> = Object.fromEntries(
  FIVE_KINGDOM_NODES.map((node) => [node.id, node]),
);

/** Remove Vietnamese accents for forgiving quick search */
export function normalizeVietnamese(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function searchKingdomNodes(query: string): OrganismNode[] {
  const q = normalizeVietnamese(query);
  if (!q) return [];

  const scored: { node: OrganismNode; score: number }[] = [];

  for (const node of FIVE_KINGDOM_NODES) {
    const titleNorm = normalizeVietnamese(node.title);
    const subNorm = normalizeVietnamese(node.subtitle || '');
    const latinNorm = normalizeVietnamese(node.latinName);
    const repNorm = normalizeVietnamese(node.representatives);
    const kwNorm = node.keywords.map(normalizeVietnamese);

    let score = 0;
    if (titleNorm === q) score += 120;
    else if (titleNorm.startsWith(q)) score += 90;
    else if (titleNorm.includes(q)) score += 70;

    if (kwNorm.some((k) => k === q)) score += 100;
    else if (kwNorm.some((k) => k.includes(q))) score += 60;

    if (subNorm.includes(q)) score += 45;
    if (latinNorm.includes(q)) score += 40;
    if (repNorm.includes(q)) score += 35;

    if (score > 0) {
      scored.push({ node, score });
    }
  }

  return scored.sort((a, b) => b.score - a.score).map((item) => item.node);
}
