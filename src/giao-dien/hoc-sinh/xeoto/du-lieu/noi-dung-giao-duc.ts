import {
  CarDisplayMode,
  GasStreamFilter,
  NarrationChapterId,
  ViewZone,
} from '../kieu-du-lieu/mo-phong';

export interface KnowledgeRow {
  component: string;
  content: string;
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface NarrationChapter {
  id: NarrationChapterId;
  order: number;
  shortTitle: string;
  title: string;
  subtitle: string;
  speechText: string;
  targetZone: ViewZone;
  targetCarMode: CarDisplayMode;
  targetCutaway: boolean;
  targetShell: boolean;
  targetGasStream: GasStreamFilter;
  targetArrows: boolean;
  targetOxygen?: number;
}

export interface DeepConceptCard {
  id: string;
  question: string;
  answer: string;
  keyTakeaway: string;
  isExtendedIllustration?: boolean;
}

export interface ParticleLegendItem {
  id: string;
  colorName: string;
  swatchClass: string;
  secondarySwatchClass?: string;
  formula: string;
  meaning: string;
  stage: string;
}

export const PARTICLE_COLOR_LEGEND: ParticleLegendItem[] = [
  {
    id: 'co',
    colorName: 'Hạt vàng cam + xám đậm',
    swatchClass: 'bg-amber-400',
    secondarySwatchClass: 'bg-slate-600',
    formula: 'CO',
    meaning: 'Carbon monoxide (xám đậm = C, vàng cam = O) — khí độc sinh ra nhiều khi đốt xăng thiếu O₂',
    stage: 'Từ động cơ vào bộ xúc tác',
  },
  {
    id: 'co2',
    colorName: 'Hạt xanh dương + xám đậm',
    swatchClass: 'bg-sky-400',
    secondarySwatchClass: 'bg-slate-600',
    formula: 'CO₂',
    meaning: 'Carbon dioxide (xám đậm ở giữa = C, hai hạt xanh dương = O) — khí không độc hại theo SGK',
    stage: 'Đi ra sau bộ xúc tác',
  },
  {
    id: 'nox',
    colorName: 'Hạt đỏ hồng (chữ V)',
    swatchClass: 'bg-rose-500',
    secondarySwatchClass: 'bg-rose-300',
    formula: 'Oxide của N',
    meaning: 'Các oxide của nitrogen (đỏ đậm = N, hồng = O) — khí độc hại gây ô nhiễm',
    stage: 'Từ động cơ vào bộ xúc tác',
  },
  {
    id: 'n2',
    colorName: 'Hạt xanh lá cây (ghép đôi)',
    swatchClass: 'bg-emerald-400',
    secondarySwatchClass: 'bg-emerald-500',
    formula: 'N₂',
    meaning: 'Khí nitrogen (hai hạt xanh lá liên kết đôi) — khí không độc hại (cùng hơi nước H₂O)',
    stage: 'Đi ra sau bộ xúc tác',
  },
];

export const NARRATION_CHAPTERS: NarrationChapter[] = [
  {
    id: 'overview',
    order: 1,
    shortTitle: '1. Tổng quan xe',
    title: 'Cấu tạo tổng quan hệ thống từ động cơ đến ống xả',
    subtitle:
      'Ở chế độ xuyên thấu, ta thấy đầy đủ bình nhiên liệu phía sau dẫn xăng lên động cơ 4 xi-lanh ở đầu xe, hộp chứa chất xúc tác ở giữa gầm xe và ống xả đôi phía sau.',
    speechText:
      'Xin chào các em. Chào mừng các em đến với mô phỏng ba chiều về quá trình sinh khí C O và xử lí khí thải ô tô. Ở góc nhìn xuyên thấu toàn xe, các em có thể thấy rõ bình nhiên liệu ở gầm sau dẫn xăng lên động cơ bốn xi lanh ở đầu xe, trục truyền động nối tới bốn bánh xe, và dọc theo đường ống xả ở giữa gầm xe là hộp chứa chất xúc tác trước khi khí thải thoát ra phía đuôi xe.',
    targetZone: 'overview',
    targetCarMode: 'xray',
    targetCutaway: false,
    targetShell: true,
    targetGasStream: 'all',
    targetArrows: true,
  },
  {
    id: 'engine',
    order: 2,
    shortTitle: '2. Động cơ sinh CO',
    title: 'Quá trình cháy trong động cơ đốt trong sinh ra khí độc CO',
    subtitle:
      'Pit-tông lên xuống, bugi đánh tia lửa đốt hỗn hợp xăng và không khí. Khi thiếu O₂ (cháy không hoàn toàn), lượng lớn khí độc CO (hạt vàng cam) thoát qua cổ góp xả.',
    speechText:
      'Bây giờ chúng ta phóng to vào khoang động cơ bốn xi lanh ở đầu xe. Bên trong mỗi xi lanh, pit tông chuyển động lên xuống nhịp nhàng, bugi đánh tia lửa điện đốt cháy hỗn hợp xăng và không khí tạo ra ngọn lửa đẩy pit tông làm quay bánh xe. Khi lượng không khí chứa oxygen cấp vào không đủ, nhiên liệu cháy không hoàn toàn và sinh ra rất nhiều khí độc carbon monoxide, minh họa bằng các hạt vàng cam chạy qua cổ góp xả hướng về bầu lọc xúc tác.',
    targetZone: 'engine',
    targetCarMode: 'xray',
    targetCutaway: false,
    targetShell: true,
    targetGasStream: 'co',
    targetArrows: true,
    targetOxygen: 20,
  },
  {
    id: 'why',
    order: 3,
    shortTitle: '3. Tại sao phải chuyển?',
    title: 'Tại sao phải chuyển hóa khí CO và oxide của nitrogen?',
    subtitle:
      'CO (hạt vàng cam) và các oxide của nitrogen (hạt đỏ hồng) là khí độc hại gây ô nhiễm không khí; chuyển hóa chúng thành CO₂ (xanh dương) và N₂ (xanh lá) giúp bảo vệ môi trường.',
    speechText:
      'Tại sao phải lắp hộp chứa chất xúc tác để chuyển hóa khí thải trước khi xả ra môi trường? Bởi vì khí thải từ động cơ chứa các khí độc hại như carbon monoxide màu vàng cam và các oxide của nitrogen màu đỏ hồng. Nếu xả thẳng ra không khí, chúng gây ô nhiễm môi trường và ảnh hưởng xấu đến sức khỏe. Nhờ bộ xúc tác, chúng được chuyển hóa thành carbon dioxide màu xanh dương, hơi nước và khí nitrogen màu xanh lá không độc hại, giúp giảm thiểu ô nhiễm từ xe cộ.',
    targetZone: 'catalyst',
    targetCarMode: 'hidden',
    targetCutaway: true,
    targetShell: true,
    targetGasStream: 'all',
    targetArrows: true,
  },
  {
    id: 'catalyst',
    order: 4,
    shortTitle: '4. Lõi tổ ong & CO → CO₂',
    title: 'Lõi gốm tổ ong phủ xúc tác (Pt, Pd, Rh) chuyển hóa CO → CO₂',
    subtitle:
      'Chất xúc tác thúc đẩy phản ứng mà không bị tiêu hao. Lõi tổ ong gồm nhiều kênh lục giác song song phủ lớp xúc tác (minh họa Pt, Pd, Rh) giúp chuyển CO thành CO₂.',
    speechText:
      'Hãy quan sát mặt cắt bên trong bộ xúc tác. Chất xúc tác là chất thúc đẩy phản ứng chuyển hóa diễn ra nhanh hơn mà bản thân không bị tiêu hao. Bên trong vỏ kim loại là lõi gốm tổ ong gồm rất nhiều ống nhỏ hình lục giác xếp song song, bề mặt trong phủ lớp kim loại xúc tác như bạch kim, palađi và rôđi trong thực tế. Cấu trúc tổ ong giúp tăng tối đa diện tích tiếp xúc, nhờ đó khí độc C O màu vàng cam nhanh chóng chuyển thành khí C O hai màu xanh dương không độc hại.',
    targetZone: 'catalyst',
    targetCarMode: 'hidden',
    targetCutaway: true,
    targetShell: true,
    targetGasStream: 'co',
    targetArrows: true,
  },
  {
    id: 'nox',
    order: 5,
    shortTitle: '5. Xử lí Oxide N → N₂',
    title: 'Chuyển hóa các oxide của nitrogen (đỏ hồng) → Nitrogen N₂ (xanh lá)',
    subtitle:
      'Luồng dưới (minh họa): Các oxide của nitrogen độc hại đi qua lõi tổ ong chứa chất xúc tác được chuyển hóa thành khí nitrogen (N₂) không độc hại thoát ra ống xả.',
    speechText:
      'Ở luồng khí phía dưới, chùm hạt màu đỏ hồng hình chữ V minh họa cho các oxide của nitrogen độc hại từ động cơ đi tới. Khi tiếp xúc với chất xúc tác bên trong lõi gốm tổ ong, chúng được thúc đẩy chuyển hóa thành cặp hạt màu xanh lá cây là khí nitrogen, kí hiệu N hai, không độc hại. Sau đó dòng khí sạch hơn gồm C O hai, N hai và hơi nước thoát ra ngoài qua ống xả sau xe.',
    targetZone: 'catalyst',
    targetCarMode: 'hidden',
    targetCutaway: true,
    targetShell: true,
    targetGasStream: 'nox',
    targetArrows: true,
  },
];

export const DEEP_CONCEPT_CARDS: DeepConceptCard[] = [
  {
    id: 'engine-co-source',
    question: 'Vì sao động cơ đốt trong của ô tô lại sinh ra khí độc CO?',
    answer:
      'Trong xi-lanh động cơ, xăng (nhiên liệu chứa carbon) được trộn với không khí (chứa O₂) và bugi đánh lửa đốt cháy. Khi lượng O₂ cung cấp bị thiếu (cháy không hoàn toàn), carbon trong nhiên liệu không thể cháy hết thành CO₂ mà sinh ra nhiều khí độc carbon monoxide (CO) đi vào đường ống xả. Bạn có thể kéo thanh trượt "Lượng không khí (O₂)" để thấy rõ sự thay đổi mật độ hạt CO.',
    keyTakeaway: 'Thiếu O₂ → cháy không hoàn toàn → sinh nhiều khí độc CO; đủ O₂ → cháy hoàn toàn hơn → ít CO.',
    isExtendedIllustration: true,
  },
  {
    id: 'why-convert',
    question: 'Tại sao phải chuyển hóa khí thải trước khi xả ra môi trường?',
    answer:
      'Khí thải sinh ra từ động cơ ô tô chứa các khí độc hại như carbon monoxide (CO) và các oxide của nitrogen. Nếu thoát thẳng ra không khí, chúng gây ô nhiễm môi trường và ảnh hưởng xấu đến sức khỏe con người. Chuyển hóa chúng thành carbon dioxide (CO₂) và nitrogen (N₂) là các khí không độc hại giúp giảm thiểu ô nhiễm từ phương tiện giao thông (theo SGK).',
    keyTakeaway: 'Khí độc hại (CO, oxide của nitrogen) → Khí không độc hại (CO₂, N₂).',
  },
  {
    id: 'what-is-catalyst',
    question: 'Chất xúc tác là gì?',
    answer:
      'Chất xúc tác là chất có chức năng thúc đẩy (làm tăng tốc độ) các phản ứng chuyển hóa hóa học xảy ra nhanh và thuận lợi hơn, nhưng bản thân chất xúc tác không bị tiêu hao sau khi phản ứng kết thúc. Trong ô tô, hộp chứa chất xúc tác được đặt trên đường ống xả (ống bô).',
    keyTakeaway: 'Thúc đẩy phản ứng chuyển hóa khí thải nhưng không bị tiêu hao sau phản ứng.',
  },
  {
    id: 'honeycomb-structure',
    question: 'Lõi gốm tổ ong phủ xúc tác (Pt, Pd, Rh) có cấu tạo như thế nào?',
    answer:
      'Để minh họa cấu tạo thực tế của bộ chuyển đổi xúc tác (kiến thức mở rộng ngoài ảnh SGK), bên trong vỏ thép bảo vệ là khối lõi gốm rỗng gồm hàng trăm kênh nhỏ hình lục giác xếp song song như tổ ong, bề mặt trong phủ lớp kim loại xúc tác quý như bạch kim (Pt), palađi (Pd) và rôđi (Rh). Cấu trúc tổ ong giúp tăng cực đại diện tích tiếp xúc giữa dòng khí thải với chất xúc tác mà không làm nghẽn ống xả.',
    keyTakeaway: 'Lõi gốm tổ ong nhiều kênh song song + lớp xúc tác (Pt, Pd, Rh) giúp tăng tối đa diện tích tiếp xúc.',
    isExtendedIllustration: true,
  },
  {
    id: 'how-it-works',
    question: 'Bộ xúc tác xử lí khí thải như thế nào?',
    answer:
      'Dòng khí thải từ động cơ đi qua cổ góp xả vào lõi tổ ong của bộ xúc tác. Tại đây diễn ra hai chuyển hóa trọng tâm theo SGK: (1) Carbon monoxide (CO) → Carbon dioxide (CO₂); (2) Các oxide của nitrogen → Nitrogen (N₂), cùng hơi nước (H₂O) rồi thoát ra ống xả phía đuôi xe.',
    keyTakeaway: 'Động cơ sinh CO & Oxide N → Lõi xúc tác tổ ong → CO₂, N₂ (và H₂O) thoát ra ống xả.',
  },
];

export const LEARNING_OBJECTIVES: string[] = [
  'Nhận biết các bộ phận chính liên quan trên ô tô: động cơ đốt trong, bình nhiên liệu, đường ống xả và hộp chứa chất xúc tác.',
  'Giải thích được nguyên nhân sinh khí độc CO khi đốt nhiên liệu thiếu O₂ và lý do phải chuyển hóa khí thải.',
  'Nắm vững vai trò chất xúc tác (thúc đẩy phản ứng, không bị tiêu hao) và hai chuyển hóa trọng tâm theo SGK: CO → CO₂; oxide của nitrogen → N₂.',
  'Nêu được ý nghĩa của bộ xúc tác trong việc giảm thiểu ô nhiễm môi trường từ phương tiện giao thông.',
];

export const KNOWLEDGE_SUMMARY_TABLE: KnowledgeRow[] = [
  {
    component: 'Động cơ đốt trong (đầu xe)',
    content: 'Đốt hỗn hợp xăng và không khí tạo công quay bánh xe; khi thiếu O₂ sinh nhiều khí độc CO.',
  },
  {
    component: 'Hộp chứa chất xúc tác',
    content: 'Được lắp đặt trong ống xả thải (ống bô) ở giữa gầm xe ô tô theo quy định SGK.',
  },
  {
    component: 'Chức năng của chất xúc tác',
    content: 'Thúc đẩy các phản ứng chuyển hóa khí thải độc hại mà không bị tiêu hao sau phản ứng.',
  },
  {
    component: 'Carbon monoxide (CO)',
    content: 'Khí độc hại → được chuyển hóa thành carbon dioxide (CO₂) không độc hại.',
  },
  {
    component: 'Oxide của nitrogen',
    content: 'Khí độc hại → được chuyển hóa thành nitrogen (N₂) không độc hại.',
  },
  {
    component: 'Ý nghĩa môi trường',
    content: 'Góp phần giảm thiểu ô nhiễm môi trường từ phương tiện giao thông theo SGK.',
  },
];

export const ZONE_DESCRIPTIONS: Record<
  ViewZone,
  { title: string; summary: string }
> = {
  overview: {
    title: '1. Tổng quan hệ thống',
    summary:
      'Quan sát xuyên thấu toàn bộ ô tô từ bình nhiên liệu, động cơ đốt trong 4 xi-lanh ở đầu xe, bộ xúc tác lõi tổ ong ở giữa gầm xe đến ống xả đôi phía sau.',
  },
  engine: {
    title: '2. Động cơ đốt nhiên liệu (Sinh CO)',
    summary:
      'Pit-tông lên xuống, bugi đánh lửa đốt cháy hỗn hợp xăng và không khí. Kéo thanh "Lượng không khí (O₂)" về mức Thiếu O₂ để thấy khí độc CO (vàng cam) tăng vọt.',
  },
  catalyst: {
    title: '3. Bộ xúc tác tổ ong (Xử lí CO → CO₂)',
    summary:
      'Khí độc CO (vàng cam) và oxide của nitrogen (đỏ hồng) đi qua lõi gốm tổ ong phủ xúc tác (Pt, Pd, Rh) chuyển thành CO₂ (xanh dương), N₂ (xanh lá) và H₂O ít độc hơn.',
  },
};

export const STREAM_NOTES: Record<GasStreamFilter, { title: string; text: string }> = {
  all: {
    title: 'Bộ xúc tác lõi tổ ong (CO → CO₂ & Oxide N → N₂)',
    text: 'Luồng trên: Hạt vàng cam + xám (CO độc) → Xanh dương + xám (CO₂). Luồng dưới: Hạt đỏ hồng (Oxide N độc) → Xanh lá đôi (N₂) cùng hơi nước H₂O.',
  },
  co: {
    title: 'Luồng 1: CO (vàng cam + xám) → CO₂ (xanh dương + xám)',
    text: 'Khí độc CO từ động cơ tiếp xúc lớp xúc tác trên lõi gốm tổ ong, được chuyển hóa thành CO₂ không độc hại trước khi thoát ra ống xả.',
  },
  nox: {
    title: 'Luồng 2: Oxide của nitrogen (đỏ hồng) → N₂ (xanh lá đôi)',
    text: 'Các oxide của nitrogen độc hại đi qua vùng chất xúc tác được chuyển hóa thành khí nitrogen (N₂) không độc hại thoát ra ngoài.',
  },
};

export const SCIENTIFIC_LIMITATIONS: string[] = [
  'Kiến thức cốt lõi bám sát SGK THCS: vị trí hộp chứa chất xúc tác trong ống xả, vai trò thúc đẩy phản ứng không bị tiêu hao và hai chuyển hóa CO → CO₂, oxide của nitrogen → N₂.',
  'Cụm động cơ 4 xi-lanh cắt mặt, lõi gốm tổ ong phủ kim loại quý (Pt, Pd, Rh), hơi nước H₂O và mật độ hạt CO theo lượng O₂ là mô phỏng minh họa mở rộng giúp học sinh hiểu rõ nguyên nhân sinh khí độc và cấu tạo thực tế.',
  'Các hạt phân tử và màu sắc là sơ đồ trực quan khái niệm để dễ quan sát bằng mắt thường, không mô phỏng tỉ lệ kích thước nguyên tử hay động học phản ứng ở mức lượng tử.',
];

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    question: 'Hộp chứa chất xúc tác được đặt ở đâu trên ô tô theo nội dung SGK?',
    options: [
      'Trong thùng chứa nhiên liệu của ô tô',
      'Trong ống xả thải (ống bô) của ô tô',
      'Bên trong cabin hành khách',
      'Ở hệ thống làm mát két nước phía trước',
    ],
    correctIndex: 1,
    explanation:
      'Theo quy định được nêu trong SGK, hộp chứa chất xúc tác được đặt trong ống xả thải (ống bô) của ô tô.',
  },
  {
    id: 2,
    question: 'Chất xúc tác trong hộp xúc tác có chức năng gì?',
    options: [
      'Làm tăng công suất động cơ khi xe tăng tốc',
      'Lọc bụi rắn và giữ lại toàn bộ khí thải trong hộp',
      'Thúc đẩy phản ứng chuyển hóa một số khí thải độc hại thành các khí không độc hại',
      'Làm nguội động cơ và tiết kiệm nhiên liệu',
    ],
    correctIndex: 2,
    explanation:
      'Chất xúc tác thúc đẩy phản ứng chuyển hóa carbon monoxide thành carbon dioxide và các oxide của nitrogen thành nitrogen mà không bị tiêu hao sau phản ứng.',
  },
  {
    id: 3,
    question: 'Khi đi qua hộp chứa chất xúc tác, khí carbon monoxide (CO) được chuyển hóa thành chất nào?',
    options: [
      'Nitrogen (N₂)',
      'Oxygen (O₂)',
      'Carbon dioxide (CO₂)',
      'Hydrogen (H₂)',
    ],
    correctIndex: 2,
    explanation:
      'Chất xúc tác thúc đẩy chuyển hóa khí độc carbon monoxide (CO) thành carbon dioxide (CO₂) không độc hại.',
  },
  {
    id: 4,
    question: 'Các oxide của nitrogen được chuyển hóa thành chất nào theo nội dung SGK?',
    options: [
      'Carbon dioxide (CO₂)',
      'Nitrogen (N₂)',
      'Carbon monoxide (CO)',
      'Hơi nước',
    ],
    correctIndex: 1,
    explanation:
      'Chất xúc tác thúc đẩy chuyển hóa các oxide của nitrogen thành nitrogen (N₂) — là khí không độc hại.',
  },
  {
    id: 5,
    question: 'Vì sao lượng khí độc CO sinh ra từ động cơ ô tô lại tăng cao khi thiếu không khí (O₂)?',
    options: [
      'Vì xăng cháy không hoàn toàn tạo ra nhiều khí carbon monoxide (CO)',
      'Vì chất xúc tác bị tiêu hao hết sau một lần cháy',
      'Vì pit-tông ngừng chuyển động khi thiếu O₂',
      'Vì ống xả phía sau xe tự sinh thêm khí CO',
    ],
    correctIndex: 0,
    explanation:
      'Khi thiếu oxygen (O₂), nhiên liệu trong xi-lanh cháy không hoàn toàn nên sinh ra lượng lớn khí độc CO đi vào hệ thống ống xả.',
  },
];
