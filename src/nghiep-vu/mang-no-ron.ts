/**
 * OPENLAB 3D - NEURAL DEVICE TOPOLOGY DOMAIN DATA (BẢN TỐI ƯU SƯ PHẠM KHTN THCS)
 * Hệ tri thức topo Mạng Nơ-ron Thần kinh mô phỏng liên kết 123 thiết bị thí nghiệm
 * Bổ sung: Phân lớp THCS (Lớp 6, 7, 8, 9), Diễn giải ngôn ngữ học sinh, 
 * Tiến trình thực hành từng bước (Step-by-Step Guided Flows), Biểu tượng Vector & Mẹo an toàn.
 */

export type ThcsGrade = 'grade6' | 'grade7' | 'grade8' | 'grade9';

export interface NeuralDeviceNode {
  id: string;              // Slug archetype (ví dụ: 'electronic-balance')
  assetId: string;         // Mã chuẩn 'OL3D-EQP-BAL-0001'
  nameVi: string;          // Tên tiếng Việt chính quy
  nameStudent: string;     // Tên gọi thân mật, dễ nhớ cho học sinh
  shortKeyword: string;    // Từ khóa ngắn gọn (6-14 ký tự) hiển thị trên bản đồ không bị che chữ
  nameEn: string;          // Tên tiếng Anh
  category: DeviceCategory;
  subject: 'physics' | 'chemistry' | 'biology' | 'general';
  grades: ThcsGrade[];     // Thuộc chương trình lớp nào (6, 7, 8, 9)
  ports: string[];         // Các cổng connector sở hữu
  studentPorts: string[];  // Tên cổng thuần Việt thân thiện (ví dụ: "Đĩa cân", "Vòi xả")
  description: string;     // Vai trò sư phạm & nguyên lý hoạt động
  studentTip: string;      // Mẹo an toàn & hướng dẫn thao tác đúng
  mathFormula?: string;    // Công thức vật lý chuẩn quốc tế / giáo viên
  sgkFormula?: string;     // Công thức rút gọn quen thuộc trong SGK THCS
  glyphIcon: string;       // Biểu tượng cảm xúc / hình đại diện
}

export type DeviceCategory = 
  | 'G01_DIMENSION'     // Đo kích thước, chiều dài, góc
  | 'G02_MASS_FORCE'    // Cân, khối lượng, lực
  | 'G03_TIME_TEMP'     // Thời gian, nhiệt độ, điện môi trường
  | 'G04_VOLUMETRIC'    // Chứa & đo thể tích chất lỏng
  | 'G05_CHEM_HEATING'  // Hóa học, gia nhiệt, biến đổi
  | 'G06_OPTICS'        // Quang học, nguồn sáng, thấu kính
  | 'G07_ELECTRICITY'   // Mạch điện, nguồn điện, cảm ứng
  | 'G08_MECHANICS'     // Cơ học, đòn bẩy, bình thông nhau
  | 'G09_BIOLOGY'       // Sinh học, kính hiển vi, di truyền
  | 'G10_FLUID_SUPPLY'; // Cung cấp lưu chất

export type SynapseKind = 
  | 'mechanical_support'       // Đỡ cơ học (đĩa cân, đợt kệ)
  | 'mechanical_clamp'         // Ngàm kẹp ôm khít (thước cặp)
  | 'mechanical_hook'          // Treo đàn hồi (lực kế lò xo)
  | 'mechanical_rail'          // Ray trượt định hướng 1D (ray quang học)
  | 'optical_carrier'          // Con trượt đế mang linh kiện quang
  | 'optical_alignment'        // Đồng trục truyền tia sáng và tạo ảnh
  | 'optical_refraction'       // Khúc xạ / tán sắc / phản xạ toàn phần
  | 'electrical_terminal'      // Cọc cắm đầu bắp chuối Ø4mm
  | 'electrical_interlock'     // Khóa liên động mạch kín có điều kiện
  | 'fluid_spout'              // Mỏ rót / vòi xả chất lỏng
  | 'fluid_receptacle'         // Miệng hứng / lỗ nhận vật mẫu
  | 'submersion'               // Thả chìm chiếm chỗ đo thể tích
  | 'buoyancy_force'           // Lực đẩy Archimedes ngược chiều trọng lực
  | 'electromagnetic_induction'// Cảm ứng điện từ biến thiên từ thông
  | 'thermal_exchange'         // Truyền nhiệt đối lưu và dẫn nhiệt
  | 'microscopy_dock';         // Gá mẫu soi vi thể trên bàn sa trượt

export interface NeuralSynapseEdge {
  id: string;
  source: string;        // ID node phát tín hiệu / tác nhân
  target: string;        // ID node nhận tín hiệu / đối tượng
  type: SynapseKind;
  connectorId?: string;  // Khớp với RWSS Connector Registry
  weight: number;        // Trọng số nơ-ron (độ bền vững / cường độ tương tác: 0.1 - 1.0)
  signalSpeed: number;   // Tốc độ truyền xung thần kinh mô phỏng
  causalRule: string;    // Quy tắc nhân quả chi phối (chuyên gia)
  studentCausal: string; // Giải thích nhân quả tự nhiên cho học sinh
  experimentContext: string; // Bài thí nghiệm tiêu biểu SGK
}

export interface ExperimentStep {
  stepNumber: number;
  title: string;
  instruction: string;
  activeDeviceIds: string[];
  activeSynapseIds: string[];
  focusNote: string;
}

export interface ExperimentMacroCluster {
  id: string;
  title: string;
  subject: string;
  grade: 'KHTN 6' | 'KHTN 7' | 'KHTN 8' | 'KHTN 9';
  gradeCode: ThcsGrade;
  deviceIds: string[];
  description: string;
  studentGoal: string;   // Mục tiêu bài học dạng hỏi - đáp dễ nhớ
  coreEquation: string;
  sgkFormula: string;
  steps: ExperimentStep[]; // Các bước thực hành theo SGK
}

// -------------------------------------------------------------
// 1. DANH MỤC 36 THIẾT BỊ NƠ-RON TỐI ƯU CHO HỌC SINH THCS
// -------------------------------------------------------------
export const NEURAL_DEVICE_NODES: NeuralDeviceNode[] = [
  // G01 - Chiều dài & Kích thước

  // G02 - Cân, khối lượng, lực
  {
    id: 'electronic-balance',
    assetId: 'OL3D-EQP-BAL-0001',
    nameVi: 'Cân điện tử hiện số 500 g',
    nameStudent: 'Cân điện tử hiện số',
    shortKeyword: 'Cân điện tử',
    nameEn: 'Precision Electronic Balance 500g',
    category: 'G02_MASS_FORCE',
    subject: 'physics',
    grades: ['grade6', 'grade8'],
    ports: ['CONN_BALANCE_PAN'],
    studentPorts: ['Đĩa cân inox', 'Nút trừ bì TARE'],
    description: 'Đo khối lượng tịnh với độ phân giải 0.01 g, tích hợp nút trừ bì TARE.',
    studentTip: 'Nhớ bấm nút TARE để đưa màn hình về 0.00g khi đã đặt cốc lên đĩa cân trước khi rót nước!',
    mathFormula: 'm_{\\text{net}} = \\max(0, m_{\\text{gross}} - m_{\\text{tare}})',
    sgkFormula: 'Khối lượng = Số chỉ trên màn hình (gam)',
    glyphIcon: '⚖️'
  },
  {
    id: 'calibration-weight',
    assetId: 'OL3D-EQP-WGT-0001',
    nameVi: 'Bộ quả cân chuẩn bằng đồng 50 g',
    nameStudent: 'Quả cân chuẩn 50g',
    shortKeyword: 'Quả cân 50g',
    nameEn: '50g Brass Calibration Weight',
    category: 'G02_MASS_FORCE',
    subject: 'physics',
    grades: ['grade6', 'grade8'],
    ports: [],
    studentPorts: ['Khuyên móc đỉnh', 'Đáy phẳng tiếp xúc'],
    description: 'Chuẩn khối lượng đối chứng, dùng kiểm định cân và tạo tải trọng.',
    studentTip: 'Cầm quả cân ở phần núm trên đỉnh, tránh chạm tay vào thân để không dính mồ hôi làm sai số!',
    mathFormula: 'm_{\\text{ref}} = 50.00 \\pm 0.005\\,\\text{g}',
    sgkFormula: 'Khối lượng chuẩn: m = 50 gam',
    glyphIcon: '🥉'
  },
  {
    id: 'solid-cylinder',
    assetId: 'OL3D-EQP-SLD-0001',
    nameVi: 'Khối trụ đặc hợp kim nhôm',
    nameStudent: 'Khối nhôm hình trụ',
    shortKeyword: 'Khối nhôm',
    nameEn: 'Solid Aluminum Cylinder Specimen',
    category: 'G02_MASS_FORCE',
    subject: 'physics',
    grades: ['grade6', 'grade8'],
    ports: [],
    studentPorts: ['Thân trụ kim loại', 'Quai móc treo'],
    description: 'Mẫu vật khảo sát khối lượng riêng và thể tích chiếm chỗ.',
    studentTip: 'Khối nhôm nhẹ hơn đồng thau, chìm trong nước nhưng chịu lực đẩy Archimedes nâng lên.',
    mathFormula: 'D = \\frac{m}{V} \\approx 2.70\\,\\text{g/cm}^3',
    sgkFormula: 'Khối lượng riêng: D = m / V',
    glyphIcon: '🔩'
  },
  {
    id: 'solid-sphere',
    assetId: 'OL3D-EQP-SPH-0001',
    nameVi: 'Khối bi cầu thép không gỉ',
    nameStudent: 'Viên bi thép tròn',
    shortKeyword: 'Bi thép',
    nameEn: 'Stainless Steel Sphere Specimen',
    category: 'G02_MASS_FORCE',
    subject: 'physics',
    grades: ['grade6', 'grade8'],
    ports: [],
    studentPorts: ['Bề mặt cầu trơn'],
    description: 'Mẫu vật đo thể tích qua đường kính d = 2R và thí nghiệm thả chìm.',
    studentTip: 'Thả nhẹ tay vào ống đong nghiêng để bi trượt xuống từ từ, không làm vỡ đáy thủy tinh!',
    mathFormula: 'V = \\frac{4}{3}\\pi R^3',
    sgkFormula: 'Thể tích: V = 4/3 · 3.14 · R³',
    glyphIcon: '⚪'
  },
  {
    id: 'solid-block',
    assetId: 'OL3D-EQP-BLK-0001',
    nameVi: 'Khối hộp chữ nhật đồng thau',
    nameEn: 'Rectangular Brass Block Specimen',
    nameStudent: 'Khối đồng hình hộp',
    shortKeyword: 'Khối đồng',
    category: 'G02_MASS_FORCE',
    subject: 'physics',
    grades: ['grade6', 'grade8'],
    ports: [],
    studentPorts: ['6 mặt phẳng đồng thau'],
    description: 'Mẫu vật khối lượng riêng lớn, kích thước lớn hơn miệng ống đong.',
    studentTip: 'Khối này to hơn miệng ống đong (chiều ngang 30mm > 28mm), các em phải dùng Bình tràn Eureka nhé!',
    mathFormula: 'V = a \\cdot b \\cdot c',
    sgkFormula: 'V = Dài × Rộng × Cao',
    glyphIcon: '📦'
  },
  {
    id: 'hollow-cylinder',
    assetId: 'OL3D-EQP-HLW-0001',
    nameVi: 'Ống trụ kim loại rỗng khoang kín',
    nameStudent: 'Ống kim loại rỗng ruột',
    shortKeyword: 'Ống rỗng',
    nameEn: 'Hollow Metallic Cylinder',
    category: 'G02_MASS_FORCE',
    subject: 'physics',
    grades: ['grade8'],
    ports: [],
    studentPorts: ['Khoang rỗng bên trong'],
    description: 'Mẫu vật khảo sát vật nổi/chìm và lực đẩy Archimedes.',
    studentTip: 'Mặc dù làm bằng kim loại nhưng có ruột rỗng chứa không khí nên vật có thể nổi trên mặt nước!',
    mathFormula: 'F_A = \\rho_{\\text{nước}} \\cdot g \\cdot V_{\\text{chìm}}',
    sgkFormula: 'Lực đẩy Ac-si-met: F_A = d · V_chìm',
    glyphIcon: '🕳️'
  },
  {
    id: 'spring-dynamometer-stb-1n',
    assetId: 'OL3D-EQP-DYN-1N',
    nameVi: 'Lực kế lò xo STB 1 N (ĐCNN 0,02 N)',
    nameStudent: 'Lực kế lò xo 1N',
    shortKeyword: 'Lực kế 1N',
    nameEn: 'STB Spring Dynamometer 1 N',
    category: 'G02_MASS_FORCE',
    subject: 'physics',
    grades: ['grade6', 'grade8'],
    ports: ['CONN_SPRING_DYNO_HOOK'],
    studentPorts: ['Khuyên treo trên', 'Móc Inox dưới'],
    description: 'Lực kế lò xo ống trụ vỏ vàng STB giới hạn đo 1 N, độ chia nhỏ nhất 0,02 N cho phép đo lực nhỏ với độ nhạy cao.',
    studentTip: 'Treo thẳng đứng lên Giá đỡ lực kế, kiểm tra kim đỏ ở vạch 0 trước khi kéo móc dưới.',
    mathFormula: 'F = k \\cdot \\Delta l \\quad (F_{\\max} = 1\\text{ N})',
    sgkFormula: 'GHĐ 1 N · ĐCNN 0,02 N',
    glyphIcon: '⚖️'
  },
  {
    id: 'spring-dynamometer-stb-2-5n',
    assetId: 'OL3D-EQP-DYN-2V5N',
    nameVi: 'Lực kế lò xo STB 2,5 N (ĐCNN 0,05 N)',
    nameStudent: 'Lực kế lò xo 2.5N',
    shortKeyword: 'Lực kế 2.5N',
    nameEn: 'STB Spring Dynamometer 2.5 N',
    category: 'G02_MASS_FORCE',
    subject: 'physics',
    grades: ['grade6', 'grade8'],
    ports: ['CONN_SPRING_DYNO_HOOK'],
    studentPorts: ['Khuyên treo trên', 'Móc Inox dưới'],
    description: 'Lực kế lò xo ống trụ vỏ vàng STB giới hạn đo 2,5 N, độ chia nhỏ nhất 0,05 N phù hợp các vật nặng trung bình.',
    studentTip: 'So sánh độ giãn của lực kế 2,5 N với lực kế 1 N khi kéo cùng một lực 1 N!',
    mathFormula: 'F = k \\cdot \\Delta l \\quad (F_{\\max} = 2.5\\text{ N})',
    sgkFormula: 'GHĐ 2,5 N · ĐCNN 0,05 N',
    glyphIcon: '⚖️'
  },
  {
    id: 'spring-dynamometer-stb-5n',
    assetId: 'OL3D-EQP-DYN-5N',
    nameVi: 'Lực kế lò xo STB 5 N (ĐCNN 0,1 N)',
    nameStudent: 'Lực kế lò xo 5N',
    shortKeyword: 'Lực kế 5N',
    nameEn: 'STB Spring Dynamometer 5 N',
    category: 'G02_MASS_FORCE',
    subject: 'physics',
    grades: ['grade6', 'grade8'],
    ports: ['CONN_SPRING_DYNO_HOOK'],
    studentPorts: ['Khuyên treo trên', 'Móc Inox dưới'],
    description: 'Lực kế lò xo ống trụ vỏ vàng STB giới hạn đo 5 N, độ chia nhỏ nhất 0,1 N dùng đo trọng lượng và lực kéo lớn hơn.',
    studentTip: 'Chọn lực kế 5 N khi ước lượng lực lớn hơn 2,5 N để tránh làm dãn hỏng lò xo nhỏ.',
    mathFormula: 'F = k \\cdot \\Delta l \\quad (F_{\\max} = 5\\text{ N})',
    sgkFormula: 'GHĐ 5 N · ĐCNN 0,1 N',
    glyphIcon: '⚖️'
  },
  {
    id: 'spring-dynamometer-stb-stand',
    assetId: 'OL3D-EQP-DYN-STAND',
    nameVi: 'Giá đỡ hỗ trợ lực kế (3 móc treo)',
    nameStudent: 'Giá đỡ lực kế',
    shortKeyword: 'Giá đỡ lực kế',
    nameEn: '3-Hook Support Stand for Spring Dynamometers',
    category: 'G08_MECHANICS',
    subject: 'physics',
    grades: ['grade6', 'grade8', 'grade9'],
    ports: ['CONN_DYN_STAND_HOOKS'],
    studentPorts: ['Khuyên treo số 1', 'Khuyên treo số 2', 'Khuyên treo số 3'],
    description: 'Giá đỡ đế nặng kèm trụ đứng, khớp nối con bọ và thanh ngang 3 khuyên treo dùng giữ thẳng đứng các lực kế 1N, 2.5N, 5N.',
    studentTip: 'Kéo lực kế lại gần 1 trong 3 khuyên phát sáng trên thanh ngang để treo cố định trước khi kéo đo lực.',
    mathFormula: '\\sum \\vec{F}_{\\text{giá đỡ}} = \\vec{0}',
    sgkFormula: 'Giá đỡ giữ lực kế thẳng đứng khi đo',
    glyphIcon: '🏗️'
  },

  // G03 - Thời gian, nhiệt độ
  {
    id: 'thermometer',
    assetId: 'OL3D-EQP-THM-0001',
    nameVi: 'Nhiệt kế rượu chia độ -10..110°C',
    nameStudent: 'Nhiệt kế đo nhiệt độ',
    shortKeyword: 'Nhiệt kế',
    nameEn: 'Alcohol Thermometer -10..110°C',
    category: 'G03_TIME_TEMP',
    subject: 'general',
    grades: ['grade6', 'grade7', 'grade8'],
    ports: [],
    studentPorts: ['Bầu cảm ứng nhiệt', 'Ống mao dẫn đỏ'],
    description: 'Cảm ứng nhiệt độ chất lỏng và môi trường phòng lab theo dãn nở nhiệt.',
    studentTip: 'Không để bầu nhiệt kế chạm đáy cốc đang đun để tránh đo sai nhiệt độ của ngọn lửa!',
    mathFormula: '\\Delta V = V_0 \\cdot \\beta \\cdot \\Delta T',
    sgkFormula: 'Nhiệt độ đọc theo mực đỏ (°C)',
    glyphIcon: '🌡️'
  },
  {
    id: 'stopwatch',
    assetId: 'OL3D-EQP-STW-0001',
    nameVi: 'Đồng hồ bấm giây hiện số 0.01 s',
    nameStudent: 'Đồng hồ bấm giây',
    shortKeyword: 'Đồng hồ bấm',
    nameEn: 'Digital Precision Stopwatch',
    category: 'G03_TIME_TEMP',
    subject: 'general',
    grades: ['grade6', 'grade7'],
    ports: [],
    studentPorts: ['Nút Start/Stop', 'Nút Reset về 0'],
    description: 'Đo chu kỳ dao động, thời gian rơi tự do và tốc độ phản ứng.',
    studentTip: 'Bấm Start ngay khi bắt đầu hiện tượng và bấm Stop ngay khi kết thúc.',
    mathFormula: 't = t_{\\text{stop}} - t_{\\text{start}}',
    sgkFormula: 'Thời gian: giây (s)',
    glyphIcon: '⏱️'
  },

  // G04 - Thể tích & Dụng cụ thủy tinh
  {
    id: 'graduated-cylinder',
    assetId: 'OL3D-EQP-CYL-0001',
    nameVi: 'Ống đong thủy tinh 100 ml',
    nameStudent: 'Ống đong đo thể tích',
    shortKeyword: 'Ống đong',
    nameEn: '100ml Graduated Cylinder',
    category: 'G04_VOLUMETRIC',
    subject: 'physics',
    grades: ['grade6', 'grade8'],
    ports: ['CONN_CYLINDER_APERTURE'],
    studentPorts: ['Miệng rót trên', 'Vạch chia mililit'],
    description: 'Đo thể tích chất lỏng và vật chìm với đường kính miệng trong 28 mm.',
    studentTip: 'Đọc thể tích tại đáy của mặt khum chất lỏng cong lõm nhé các em!',
    mathFormula: 'V = V_2 - V_1',
    sgkFormula: 'Thể tích vật = Nước dâng lên (V2 - V1)',
    glyphIcon: '🧪'
  },
  {
    id: 'beaker-250',
    assetId: 'OL3D-EQP-BKR-0001',
    nameVi: 'Cốc thủy tinh chịu nhiệt 250 ml',
    nameStudent: 'Cốc thủy tinh 250ml',
    shortKeyword: 'Cốc 250ml',
    nameEn: '250ml Low-Form Beaker',
    category: 'G04_VOLUMETRIC',
    subject: 'general',
    grades: ['grade6', 'grade7', 'grade8', 'grade9'],
    ports: ['CONN_BEAKER_RIM'],
    studentPorts: ['Miệng vòi rót', 'Đáy chịu nhiệt'],
    description: 'Cốc hứng nước, pha hóa chất và thực hiện đun nóng đối lưu.',
    studentTip: 'Cốc thủy tinh khi đun phải đặt trên lưới tản nhiệt amiăng để không bị nứt vỡ.',
    mathFormula: 'V \\approx 250\\,\\text{ml}',
    sgkFormula: 'Dung tích chứa: 250 mL',
    glyphIcon: '🥛'
  },
  {
    id: 'overflow-can',
    assetId: 'OL3D-EQP-OVF-0001',
    nameVi: 'Bình tràn Eureka 250 ml',
    nameStudent: 'Bình tràn Eureka có vòi',
    shortKeyword: 'Bình tràn',
    nameEn: 'Eureka Overflow Can 250ml',
    category: 'G04_VOLUMETRIC',
    subject: 'physics',
    grades: ['grade6', 'grade8'],
    ports: ['CONN_OVERFLOW_CAN_APERTURE', 'CONN_OVERFLOW_CAN_SPOUT'],
    studentPorts: ['Miệng bình thả vật', 'Vòi xả tràn nghiêng'],
    description: 'Đo thể tích các vật không lọt ống đong qua vòi xả tràn nghiêng 30°.',
    studentTip: 'Chờ nước chảy hết qua vòi tràn trước khi thả vật vào, để chỉ hứng đúng lượng nước bị chiếm chỗ!',
    mathFormula: 'V_{\\text{vật}} = V_{\\text{nước tràn}}',
    sgkFormula: 'Vật chìm đẩy nước tràn ra cốc hứng',
    glyphIcon: '🫗'
  },
  {
    id: 'erlenmeyer-flask',
    assetId: 'OL3D-EQP-FLK-0001',
    nameVi: 'Bình tam giác Erlenmeyer 250 ml',
    nameStudent: 'Bình tam giác',
    shortKeyword: 'Bình tam giác',
    nameEn: '250ml Erlenmeyer Flask',
    category: 'G04_VOLUMETRIC',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Cổ bình thon', 'Đáy rộng'],
    description: 'Bình lắc phản ứng hóa học, chuẩn độ và chứa dung dịch.',
    studentTip: 'Cổ thon giúp các em lắc tròn dung dịch mà không bị bắn hóa chất ra ngoài.',
    mathFormula: 'C_1 V_1 = C_2 V_2',
    sgkFormula: 'Bình pha chế & lắc dung dịch',
    glyphIcon: '⚗️'
  },

  // G05 - Hóa học & Gia nhiệt
  {
    id: 'alcohol-lamp',
    assetId: 'OL3D-EQP-ALC-0001',
    nameVi: 'Đèn cồn thí nghiệm',
    nameStudent: 'Đèn cồn đốt nóng',
    shortKeyword: 'Đèn cồn',
    nameEn: 'Glass Spirit Alcohol Lamp',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade6', 'grade8', 'grade9'],
    ports: [],
    studentPorts: ['Tim bấc đèn', 'Nắp đậy dập lửa'],
    description: 'Nguồn gia nhiệt bằng cồn 90°, nhiệt độ ngọn lửa 600 - 800°C.',
    studentTip: 'Tuyệt đối không thổi bằng miệng! Hãy đậy nắp đèn cồn lại để dập tắt ngọn lửa an toàn.',
    mathFormula: 'Q = m_{\\text{cồn}} \\cdot q_{\\text{cháy}}',
    sgkFormula: 'Nguồn nhiệt đun sôi dung dịch',
    glyphIcon: '🔥'
  },
  {
    id: 'distillation-flask',
    assetId: 'OL3D-EQP-DST-0001',
    nameVi: 'Bình cầu có nhánh chưng cất 250 ml',
    nameStudent: 'Bình cầu chưng cất',
    shortKeyword: 'Bình cầu',
    nameEn: 'Side-Arm Distillation Flask 250ml',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Nhánh dẫn hơi', 'Miệng cắm nhiệt kế'],
    description: 'Chưng cất phân đoạn tách các chất có nhiệt độ sôi khác nhau.',
    studentTip: 'Hơi rượu bay lên nhánh nghiêng gặp lạnh sẽ ngưng tụ thành giọt lỏng chảy ra.',
    mathFormula: 'T_{\\text{boil, 1}} < T_{\\text{boil, 2}}',
    sgkFormula: 'Tách rượu ra khỏi nước bằng nhiệt độ sôi',
    glyphIcon: '🍶'
  },

  // G06 - Quang học & Ánh sáng
  {
    id: 'optical-lens',
    assetId: 'OL3D-EQP-OPT-0001',
    nameVi: 'Thấu kính hội tụ/phân kỳ trên đế trượt',
    nameStudent: 'Thấu kính tạo ảnh',
    shortKeyword: 'Thấu kính',
    nameEn: 'Optical Lens on Rider Saddle',
    category: 'G06_OPTICS',
    subject: 'physics',
    grades: ['grade9'],
    ports: ['CONN_LENS_HOLDER_SOCKET'],
    studentPorts: ['Vành giữ kính tròn', 'Đế trượt khóa ốc'],
    description: 'Tạo ảnh thực và ảo theo phương trình thấu kính Gauss.',
    studentTip: 'Thấu kính hội tụ có rìa mỏng, thấu kính phân kỳ có rìa dày hơn phần giữa.',
    mathFormula: '\\frac{1}{f} = \\frac{1}{d} + \\frac{1}{d\'}',
    sgkFormula: '1/f = 1/d + 1/d\' (Tiêu cự f = 10 cm)',
    glyphIcon: '🔍'
  },

  // G07 - Mạch điện & Cảm ứng
  {
    id: 'galvanometer',
    assetId: 'OL3D-EQP-GLV-0001',
    nameVi: 'Điện kế nhạy vạch 0 ở giữa',
    nameStudent: 'Điện kế nhạy (Kim ở giữa)',
    shortKeyword: 'Điện kế nhạy',
    nameEn: 'Center-Zero Sensitive Galvanometer',
    category: 'G07_ELECTRICITY',
    subject: 'physics',
    grades: ['grade9'],
    ports: [],
    studentPorts: ['Cọc nối dây bên trái', 'Cọc nối dây bên phải'],
    description: 'Phát hiện dòng điện cảm ứng siêu nhỏ và xác định chiều dòng điện.',
    studentTip: 'Khi có dòng điện chạy qua, kim sẽ lệch sang trái hoặc sang phải báo hiệu chiều dòng điện.',
    mathFormula: 'I \\propto \\theta',
    sgkFormula: 'Phát hiện dòng điện cảm ứng siêu nhỏ',
    glyphIcon: '🧭'
  },
  {
    id: 'induction-coil',
    assetId: 'OL3D-EQP-COIL-0001',
    nameVi: 'Cuộn dây dẫn kín kèm 2 LED & Nam châm',
    nameStudent: 'Cuộn dây cảm ứng & Nam châm',
    shortKeyword: 'Cuộn cảm ứng',
    nameEn: 'Closed Induction Coil with LEDs & Magnet',
    category: 'G07_ELECTRICITY',
    subject: 'physics',
    grades: ['grade9'],
    ports: [],
    studentPorts: ['Lòng ống cuộn dây', '2 đèn LED đỏ & xanh'],
    description: 'Thực nghiệm cảm ứng điện từ Faraday: nam châm dịch chuyển kích hoạt 2 LED.',
    studentTip: 'Đẩy nam châm vào thì đèn đỏ sáng, rút nam châm ra thì đèn xanh sáng! Nam châm đứng yên thì đèn tắt.',
    mathFormula: '\\mathcal{E} = -N \\frac{\\Delta \\Phi}{\\Delta t}',
    sgkFormula: 'Di chuyển nam châm sinh ra dòng điện',
    glyphIcon: '🧲'
  },

  // G09 - Sinh học
  {
    id: 'microscope',
    assetId: 'OL3D-EQP-MIC-0001',
    nameVi: 'Kính hiển vi quang học 4 vật kính DIN',
    nameStudent: 'Kính hiển vi quang học',
    shortKeyword: 'Kính hiển vi',
    nameEn: 'Compound Optical Microscope',
    category: 'G09_BIOLOGY',
    subject: 'biology',
    grades: ['grade6', 'grade9'],
    ports: [],
    studentPorts: ['Ống thị kính nhìn', 'Mâm 4 vật kính 4x, 10x, 40x, 100x', 'Ốc sơ cấp & vi cấp'],
    description: 'Phóng đại 40x..1000x quan sát tế bào sinh học, điều khiển vi cấp & sơ cấp.',
    studentTip: 'Dùng ốc to (sơ cấp) để tìm thấy hình mẫu mờ mờ, sau đó vặn ốc nhỏ (vi cấp) thật khẽ để hình ảnh nét căng!',
    mathFormula: 'M = M_{\\text{thị}} \\times M_{\\text{vật}}',
    sgkFormula: 'Độ phóng đại = Thị kính × Vật kính (Ví dụ: 10 × 40 = 400 lần)',
    glyphIcon: '🔬'
  },

  // G10 - Nguồn cấp lưu chất
  {
    id: 'water-dispenser',
    assetId: 'OL3D-EQP-WDP-1000',
    nameVi: 'Bình chứa nước có van xả định lượng 1000 ml',
    nameStudent: 'Bình cấp nước sạch có van',
    shortKeyword: 'Bình cấp nước',
    nameEn: 'Water Dispenser Carboy 1000ml',
    category: 'G10_FLUID_SUPPLY',
    subject: 'physics',
    grades: ['grade6', 'grade8'],
    ports: ['CONN_WATER_DISPENSER_SPOUT'],
    studentPorts: ['Vòi xả nước có van vặn'],
    description: 'Cấp nước định lượng vào các bình chứa với lưu lượng 15 ml/s.',
    studentTip: 'Mở van vừa phải để nước không bắn tung tóe ra ngoài mặt bàn thí nghiệm.',
    mathFormula: 'Q = 15.0\\,\\text{ml/s}',
    sgkFormula: 'Bình cung cấp nước làm thí nghiệm',
    glyphIcon: '🚰'
  },
  {
    id: 'retort-stand',
    assetId: 'OL3D-EQP-STD-0001',
    nameVi: 'Giá đỡ thí nghiệm kèm khớp nối & kẹp',
    nameStudent: 'Giá sắt đỡ thí nghiệm',
    shortKeyword: 'Giá thí nghiệm',
    nameEn: 'Laboratory Retort Stand & Clamp',
    category: 'G08_MECHANICS',
    subject: 'general',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Chân đế gang nặng', 'Cột sắt', 'Tay kẹp có ốc siết'],
    description: 'Giá đỡ giữ cố định phễu chiết, bình cầu, nhiệt kế ở các cao độ khác nhau.',
    studentTip: 'Siết chặt ốc giữ ngàm kẹp để dụng cụ thủy tinh không bị trượt rơi vỡ.',
    mathFormula: 'H \\in [0.1, 0.6]\\,\\text{m}',
    sgkFormula: 'Giữ cố định các dụng cụ trên cao',
    glyphIcon: '📐'
  },
  // --- CÁC THIẾT BỊ MỚI BỔ SUNG (CỐC ĐONG BOMEX 100ML, HÓA CHẤT NaOH/AgNO3/Cu, NHIỆT HỌC, PASCAL, MẠCH ĐIỆN DC) ---
  {
    id: 'beaker-bomex-100',
    assetId: 'OL3D-EQP-BKR-100',
    nameVi: 'Cốc đong thí nghiệm thủy tinh 100ml (BOMEX Low-Form)',
    nameStudent: 'Cốc đong thủy tinh 100ml BOMEX',
    shortKeyword: 'Cốc đong 100ml',
    nameEn: '100ml Low-Form Borosilicate Glass Beaker (BOMEX)',
    category: 'G04_VOLUMETRIC',
    subject: 'chemistry',
    grades: ['grade6', 'grade7', 'grade8', 'grade9'],
    ports: ['CONN_BEAKER_100_APERTURE', 'CONN_BEAKER_100_SPOUT'],
    studentPorts: ['Miệng cốc hứng dung dịch (Chốt bắt dính)', 'Mỏ rót chữ V', 'Thang vạch 20-40-60-80ml APPROX.'],
    description: 'Cốc thủy tinh borosilicate 100ml trong suốt có mỏ rót chữ V và chốt bắt dính từ tính giúp nhận chất lỏng chính xác theo thể tích (ml) hoặc khối lượng (g).',
    studentTip: 'Kéo các lọ hóa chất hoặc cốc chứa chất lỏng lại gần miệng cốc 100ml để chốt bắt dính tự hút vào và nhập số ml hoặc gam muốn rót.',
    mathFormula: 'V \\in [0, 100]\\,\\text{ml}, \\quad m = \\rho \\cdot V',
    sgkFormula: 'Đong và pha chế dung dịch hóa học từ 0 đến 100 ml',
    glyphIcon: '🥛'
  },
  {
    id: 'reagent-bottle-agno3-400',
    assetId: 'OL3D-EQP-AGNO3-0001',
    nameVi: 'Lọ hóa chất AgNO₃ 0,1M 400ml (Thủy tinh nâu tránh sáng)',
    nameStudent: 'Lọ dung dịch Bạc Nitrat AgNO₃ 0,1M',
    shortKeyword: 'Lọ AgNO₃ 0,1M',
    nameEn: 'Amber Glass 400ml AgNO3 0.1M Reagent Bottle',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: ['CONN_AGNO3_POUR_LIP'],
    studentPorts: ['Miệng rót dung dịch AgNO₃ (Chốt bắt dính)', 'Vỏ thủy tinh nâu cản quang'],
    description: 'Lọ thủy tinh màu hổ phách bảo vệ dung dịch Bạc Nitrat (AgNO₃ 0,1M) khỏi bị phân hủy bởi ánh sáng, dùng cho phản ứng trao đổi và thế kim loại.',
    studentTip: 'Rót dung dịch AgNO₃ vào cốc đong 100ml rồi thả vòng dây đồng Cu vào để quan sát tinh thể bạc kết tủa bám trên mặt đồng.',
    mathFormula: '\\text{Cu} + 2\\text{AgNO}_3 \\rightarrow \\text{Cu(NO}_3)_2 + 2\\text{Ag}\\downarrow',
    sgkFormula: 'Kim loại Đồng đẩy Bạc ra khỏi dung dịch muối AgNO3',
    glyphIcon: '🍾'
  },
  {
    id: 'copper-wire-ring-3g',
    assetId: 'OL3D-EQP-CU-RING-0001',
    nameVi: 'Mẫu vòng dây đồng nguyên chất Cu (m = 3,00g, M = 64)',
    nameStudent: 'Vòng dây đồng đỏ Cu 3g (M=64)',
    shortKeyword: 'Vòng đồng Cu',
    nameEn: 'Pure Copper Wire Coil Sample 3.00g (M=64)',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade7', 'grade8', 'grade9'],
    ports: ['CONN_CU_RING_HOOK'],
    studentPorts: ['Thân vòng dây đồng xoắn lò xo', 'Đầu móc treo nhúng dung dịch'],
    description: 'Mẫu kim loại đồng nguyên chất 99,9% uốn dạng vòng xoắn lò xo nặng 3,00g (khối lượng mol M = 64 g/mol), dẫn điện, dẫn nhiệt và phản ứng thế với muối bạc.',
    studentTip: 'Có thể đặt vòng dây đồng lên cân điện tử (3.00g) hoặc thả vào cốc đong 100ml chứa dung dịch AgNO₃ 0,1M.',
    mathFormula: 'M_{\\text{Cu}} = 64\\,\\text{g/mol}, \\quad m = 3.00\\,\\text{g}',
    sgkFormula: 'Đồng (Cu) có M = 64, màu đỏ gạch ánh kim, tác dụng với dung dịch AgNO3',
    glyphIcon: '➰'
  },
  {
    id: 'bent-iron-rod',
    assetId: 'OL3D-EQP-FE-ROD-0001',
    nameVi: 'Thanh sắt uốn cong (Fe, M = 56)',
    nameStudent: 'Thanh sắt uốn cong (Fe)',
    shortKeyword: 'Thanh sắt (Fe)',
    nameEn: 'Bent Iron Rod (Fe)',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: ['CONN_FE_ROD_HOOK'],
    studentPorts: ['Thân trên thanh sắt (tay cầm)', 'Đầu dưới uốn cong chữ U nhúng dung dịch'],
    description: 'Thanh sắt tinh khiết (Fe, M = 56) uốn cong nhỏ gọn ở đầu dưới để nhúng vừa qua cổ lọ AgNO₃ hoặc cốc/ống nghiệm.',
    studentTip: 'Mở nắp lọ AgNO₃ rồi kéo Thanh sắt uốn cong lại gần miệng lọ hoặc cốc chứa AgNO₃ để nhúng xuống và quan sát lớp bạc trắng bám trên phần sắt ngập dung dịch.',
    mathFormula: '\\text{Fe} + 2\\text{AgNO}_3 \\rightarrow \\text{Fe(NO}_3)_2 + 2\\text{Ag}\\downarrow',
    sgkFormula: 'Sắt (Fe) hoạt động hóa học mạnh hơn bạc (Ag) nên đẩy được Ag ra khỏi dung dịch muối AgNO₃',
    glyphIcon: '🪝'
  },
  {
    id: 'thermal-heating-vessel',
    assetId: 'OL3D-EQP-THV-0001',
    nameVi: 'Bình thủy tinh chịu nhiệt 250ml (Khảo sát плав/sôi nước đá)',
    nameStudent: 'Bình đun nước đá chịu nhiệt 250ml',
    shortKeyword: 'Bình đun nóng',
    nameEn: '250ml Borosilicate Thermal Heating Vessel',
    category: 'G03_TIME_TEMP',
    subject: 'physics',
    grades: ['grade6', 'grade8'],
    ports: ['CONN_THERMAL_VESSEL_TOP', 'CONN_THERMAL_VESSEL_SPOUT'],
    studentPorts: ['Miệng bình nhận nước đá & cắm nhiệt kế', 'Đáy bình đặt lên lưới amiăng'],
    description: 'Bình thủy tinh chịu nhiệt chuyên dụng đặt trên kiềng sắt đun bằng đèn cồn để khảo sát sự nóng chảy của nước đá (0°C) và sự sôi của nước (100°C).',
    studentTip: 'Cho nước đá từ khay vào bình, cắm nhiệt kế và bật đèn cồn để theo dõi đường biểu diễn nhiệt độ theo thời gian.',
    mathFormula: 'Q = m \\cdot c \\cdot \\Delta t + m \\cdot \\lambda',
    sgkFormula: 'Nước đá nóng chảy ở 0°C và nước sôi ở 100°C',
    glyphIcon: '🍲'
  },
  {
    id: 'ice-cubes-tray',
    assetId: 'OL3D-EQP-ICE-0001',
    nameVi: 'Khay Nước đá viên thí nghiệm (-5°C .. 0°C)',
    nameStudent: 'Khay nước đá viên tinh khiết',
    shortKeyword: 'Khay nước đá',
    nameEn: 'Laboratory Pure Ice Cubes Tray',
    category: 'G03_TIME_TEMP',
    subject: 'physics',
    grades: ['grade6', 'grade8'],
    ports: ['CONN_ICE_TRAY_OUT'],
    studentPorts: ['Các viên đá tinh khiết -5°C'],
    description: 'Khay cung cấp các viên nước đá tinh khiết ở trạng thái rắn (-5°C đến 0°C) phục vụ bài thực hành sự chuyển thể (nóng chảy) trong KHTN 6.',
    studentTip: 'Kéo thả nước đá vào bình thủy tinh chịu nhiệt hoặc cốc đong 100ml để làm lạnh và theo dõi quá trình tan chảy.',
    mathFormula: '\\lambda_{\\text{đá}} = 3.34 \\times 10^5\\,\\text{J/kg}',
    sgkFormula: 'Trong suốt thời gian nước đá đang tan, nhiệt độ giữ nguyên ở 0°C',
    glyphIcon: '🧊'
  },
  {
    id: 'tripod-wire-gauze',
    assetId: 'OL3D-EQP-TRP-0001',
    nameVi: 'Kiềng sắt 3 chân & Lưới tản nhiệt Amiăng',
    nameStudent: 'Kiềng đun 3 chân & Lưới tản nhiệt',
    shortKeyword: 'Kiềng 3 chân',
    nameEn: 'Laboratory Tripod Stand with Wire Gauze',
    category: 'G05_CHEM_HEATING',
    subject: 'general',
    grades: ['grade6', 'grade7', 'grade8', 'grade9'],
    ports: ['CONN_TRIPOD_TOP_GAUZE', 'CONN_TRIPOD_UNDER_LAMP'],
    studentPorts: ['Mặt lưới tản nhiệt đỡ cốc/bình đun', 'Khoảng gầm đặt đèn cồn'],
    description: 'Kiềng sắt 3 chân kèm tấm lưới thép tản nhiệt giúp phân bố đều nhiệt lượng từ ngọn lửa đèn cồn lên đáy cốc thủy tinh mà không làm nứt vỡ kính.',
    studentTip: 'Luôn đặt đèn cồn ngay dưới tâm lưới tản nhiệt và đặt cốc thủy tinh hoặc bát sứ lên trên mặt lưới.',
    mathFormula: '\\Phi_q = \\frac{Q}{A \\cdot \\Delta t}',
    sgkFormula: 'Lưới tản nhiệt giúp đáy cốc thủy tinh nóng đều, tránh nứt vỡ',
    glyphIcon: '🔥'
  },
  {
    id: 'pascal-hydraulic-press',
    assetId: 'OL3D-EQP-PAS-0001',
    nameVi: 'Bình thông nhau & Máy nén thủy lực Pascal (S₁ = 2·S₂)',
    nameStudent: 'Máy nén thủy lực Pascal 2 nhánh',
    shortKeyword: 'Máy nén Pascal',
    nameEn: 'Pascal Hydraulic Press & Communicating Pistons',
    category: 'G08_MECHANICS',
    subject: 'physics',
    grades: ['grade8'],
    ports: ['CONN_PASCAL_PISTON_LARGE', 'CONN_PASCAL_PISTON_SMALL'],
    studentPorts: ['Đĩa pít-tông lớn S₁', 'Đĩa pít-tông nhỏ S₂', 'Van xả cân bằng'],
    description: 'Mô hình hai nhánh thông nhau có pít-tông tiết diện S₁ = 2·S₂ chứa chất lỏng, minh họa nguyên lý truyền áp suất Pascal trong chất lỏng.',
    studentTip: 'Đặt 1 quả nặng 100g lên nhánh nhỏ S₂ sẽ cân bằng với 2 quả nặng 100g đặt trên nhánh lớn S₁!',
    mathFormula: '\\frac{F_1}{F_2} = \\frac{S_1}{S_2} = 2',
    sgkFormula: 'Áp suất truyền nguyên vẹn theo mọi hướng: F1 / S1 = F2 / S2',
    glyphIcon: '🗜️'
  },
  {
    id: 'pascal-weight-100g',
    assetId: 'OL3D-EQP-PWT-0001',
    nameVi: 'Quả nặng chuẩn Pascal 100g (P = 1,0 N)',
    nameStudent: 'Quả nặng đồng 100g (1 Newton)',
    shortKeyword: 'Quả nặng 100g',
    nameEn: '100g Brass Calibration Slotted Weight (1.0 N)',
    category: 'G02_MASS_FORCE',
    subject: 'physics',
    grades: ['grade6', 'grade8'],
    ports: ['CONN_PASCAL_WEIGHT_BASE'],
    studentPorts: ['Đế đặt lên đĩa pít-tông hoặc đĩa cân', 'Móc treo lực kế'],
    description: 'Quả nặng chuẩn bằng đồng mạ bóng khối lượng 100g (trọng lượng P ≈ 1,0 N) dùng để đặt lên pít-tông máy nén thủy lực Pascal hoặc cân điện tử.',
    studentTip: 'Kéo thả quả nặng 100g lên nhánh trái hoặc nhánh phải của máy nén Pascal để quan sát độ chênh lệch pít-tông.',
    mathFormula: 'm = 100\\,\\text{g}, \\quad P = m \\cdot g \\approx 1.0\\,\\text{N}',
    sgkFormula: 'Quả nặng 100g gây ra áp lực P = 1 Newton',
    glyphIcon: '🏋️'
  },
  {
    id: 'dc-battery-holder',
    assetId: 'OL3D-EQP-DC-HOLDER-0001',
    nameVi: 'Giá đỡ 2 Pin đại nối tiếp (Nguồn DC 3,0V)',
    nameStudent: 'Đế lắp 2 pin đại nối tiếp (3V)',
    shortKeyword: 'Đế 2 Pin 3V',
    nameEn: 'Dual D-Cell Series Battery Holder (3.0V DC)',
    category: 'G07_ELECTRICITY',
    subject: 'physics',
    grades: ['grade8', 'grade9'],
    ports: ['CONN_DC_HOLDER_POS', 'CONN_DC_HOLDER_NEG'],
    studentPorts: ['Cọc dương (+) màu đỏ', 'Cọc âm (-) màu đen', 'Khay lắp 2 viên pin Con Ó'],
    description: 'Hộp đế nhựa ABS chứa 2 khay lắp pin đại nối tiếp nhau tạo thành bộ nguồn điện một chiều U = 3,0V cung cấp cho mạch điện thực hành KHTN 8.',
    studentTip: 'Lắp đủ 2 viên pin đại Con Ó 1,5V vào khay trước khi nối dây tới cầu dao và bóng đèn.',
    mathFormula: 'U_{\\text{nguồn}} = E_1 + E_2 = 1.5 + 1.5 = 3.0\\,\\text{V}',
    sgkFormula: 'Hai pin 1,5V mắc nối tiếp tạo thành bộ nguồn 3,0V',
    glyphIcon: '🔋'
  },
  {
    id: 'dc-con-o-battery',
    assetId: 'OL3D-EQP-DC-BAT-0001',
    nameVi: 'Viên Pin đại Con Ó 1,5V (Pin khô R20/UM-1)',
    nameStudent: 'Pin đại Con Ó 1,5V',
    shortKeyword: 'Pin Con Ó 1.5V',
    nameEn: '1.5V D-Size Dry Cell Battery (Con O)',
    category: 'G07_ELECTRICITY',
    subject: 'physics',
    grades: ['grade8'],
    ports: ['CONN_BATTERY_POS_CAP', 'CONN_BATTERY_NEG_BASE'],
    studentPorts: ['Đầu núm đồng cực Dương (+)', 'Đáy kẽm phẳng cực Âm (-)'],
    description: 'Viên pin khô R20 1,5V truyền thống vỏ vàng đỏ thương hiệu Con Ó, chuyển hóa năng lượng hóa học thành điện năng một chiều an toàn.',
    studentTip: 'Kéo thả viên pin vào đúng chiều (+) và (-) trên giá đỡ pin để tạo thành nguồn điện.',
    mathFormula: '\\mathcal{E} = 1.5\\,\\text{V}',
    sgkFormula: 'Mỗi viên pin cung cấp hiệu điện thế 1,5 Vôn',
    glyphIcon: '🪫'
  },
  {
    id: 'dc-knife-switch',
    assetId: 'OL3D-EQP-DC-SWITCH-0001',
    nameVi: 'Cầu dao đơn đóng ngắt mạch điện (Công tắc K)',
    nameStudent: 'Công tắc cầu dao K đóng/ngắt mạch',
    shortKeyword: 'Cầu dao K',
    nameEn: 'Single-Pole Knife Switch (Switch K)',
    category: 'G07_ELECTRICITY',
    subject: 'physics',
    grades: ['grade8', 'grade9'],
    ports: ['CONN_SWITCH_IN', 'CONN_SWITCH_OUT'],
    studentPorts: ['Cọc đấu điện vào', 'Lưỡi dao đồng đóng/mở', 'Cọc đấu điện ra'],
    description: 'Công tắc cầu dao lưỡi đồng lộ thiên giúp học sinh quan sát trực quan trạng thái mạch hở (K mở, I = 0) và mạch kín (K đóng, có dòng điện chạy qua).',
    studentTip: 'Luôn mở công tắc K khi đang lắp mạch điện, chỉ đóng cầu dao K sau khi đã kiểm tra đúng sơ đồ mạch.',
    mathFormula: 'K_{\\text{đóng}} \\Rightarrow I = \\frac{U}{R_{\\text{tđ}}}, \\quad K_{\\text{mở}} \\Rightarrow I = 0',
    sgkFormula: 'Đóng công tắc K để mạch điện kín, bóng đèn mới sáng',
    glyphIcon: '🕹️'
  },
  {
    id: 'dc-rheostat-20',
    assetId: 'OL3D-EQP-DC-RHEO-0001',
    nameVi: 'Biến trở con chạy 20Ω - 2A',
    nameStudent: 'Biến trở con chạy điều chỉnh độ sáng đèn',
    shortKeyword: 'Biến trở 20Ω',
    nameEn: '20 Ohm Sliding Coil Rheostat (2A)',
    category: 'G07_ELECTRICITY',
    subject: 'physics',
    grades: ['grade8', 'grade9'],
    ports: ['CONN_RHEOSTAT_A', 'CONN_RHEOSTAT_SLIDER'],
    studentPorts: ['Cọc cố định đầu cuộn dây', 'Con chạy trượt thay đổi chiều dài dây dẫn'],
    description: 'Biến trở dây quấn có con chạy trượt dọc thanh dẫn, dùng để thay đổi điện trở R từ 0Ω đến 20Ω nhằm điều chỉnh cường độ dòng điện trong mạch.',
    studentTip: 'Kéo con chạy sang phải làm tăng điện trở R khiến dòng điện giảm và bóng đèn tối dần.',
    mathFormula: 'R_b = \\rho \\frac{l}{S} \\in [0, 20]\\,\\Omega',
    sgkFormula: 'Dịch chuyển con chạy để thay đổi điện trở và điều chỉnh cường độ dòng điện',
    glyphIcon: '🎚️'
  },
  {
    id: 'dc-light-bulb-126',
    assetId: 'OL3D-EQP-DC-BULB-0001',
    nameVi: 'Bóng đèn dây tóc 2,5V - 3V trên đế nhựa',
    nameStudent: 'Bóng đèn dây tóc thí nghiệm trên đế',
    shortKeyword: 'Bóng đèn',
    nameEn: 'Mounted Miniature Incandescent Light Bulb (3V)',
    category: 'G07_ELECTRICITY',
    subject: 'physics',
    grades: ['grade8', 'grade9'],
    ports: ['CONN_BULB_LEFT', 'CONN_BULB_RIGHT'],
    studentPorts: ['2 cọc nối dây dẫn', 'Dây tóc vonfram phát sáng'],
    description: 'Bóng đèn dây tóc gắn trên đế có 2 cọc đấu dây, phát sáng rực rỡ khi có dòng điện chạy qua theo tác dụng nhiệt và tác dụng phát sáng của dòng điện.',
    studentTip: 'Quan sát độ sáng của dây tóc bóng đèn khi thay đổi vị trí con chạy biến trở hoặc khi đóng/ngắt cầu dao K.',
    mathFormula: 'P = U \\cdot I = I^2 \\cdot R_{\\text{đèn}}',
    sgkFormula: 'Dòng điện càng mạnh thì bóng đèn dây tóc càng sáng rõ',
    glyphIcon: '💡'
  },
  {
    id: 'dc-ammeter',
    assetId: 'OL3D-EQP-DC-AMM-0001',
    nameVi: 'Ampe kế một chiều DC (Thang đo 0,6A / 3A)',
    nameStudent: 'Ampe kế đo cường độ dòng điện (A)',
    shortKeyword: 'Ampe kế DC',
    nameEn: 'DC Analog Ammeter (0.6A / 3A Dual Range)',
    category: 'G07_ELECTRICITY',
    subject: 'physics',
    grades: ['grade8', 'grade9'],
    ports: ['CONN_AMMETER_NEG', 'CONN_AMMETER_06A', 'CONN_AMMETER_3A'],
    studentPorts: ['Cọc âm (-)', 'Cọc dương (+) thang 0,6A', 'Cọc dương (+) thang 3A'],
    description: 'Đồng hồ Ampe kế chỉ thị kim dùng để đo cường độ dòng điện một chiều I (đơn vị Ampe - A), luôn được mắc nối tiếp với dụng cụ cần đo.',
    studentTip: 'Luôn mắc Ampe kế NỐI TIẾP trong mạch điện, chốt (+) nối về phía cực dương của nguồn пин. Tuyệt đối không mắc trực tiếp vào 2 cực nguồn!',
    mathFormula: 'I = \\frac{U}{R}\\,\\text{(A)}',
    sgkFormula: 'Ampe kế dùng để đo cường độ dòng điện, mắc nối tiếp vào mạch',
    glyphIcon: '🧭'
  },
  {
    id: 'dc-voltmeter',
    assetId: 'OL3D-EQP-DC-VOLT-0001',
    nameVi: 'Vôn kế một chiều DC (Thang đo 6V / 12V)',
    nameStudent: 'Vôn kế đo hiệu điện thế (V)',
    shortKeyword: 'Vôn kế DC',
    nameEn: 'DC Analog Voltmeter (6V / 12V Dual Range)',
    category: 'G07_ELECTRICITY',
    subject: 'physics',
    grades: ['grade8', 'grade9'],
    ports: ['CONN_VOLTMETER_NEG', 'CONN_VOLTMETER_6V', 'CONN_VOLTMETER_12V'],
    studentPorts: ['Cọc âm (-)', 'Cọc dương (+) thang 6V', 'Cọc dương (+) thang 12V'],
    description: 'Đồng hồ Vôn kế chỉ thị kim dùng để đo hiệu điện thế U (đơn vị Vôn - V) giữa hai đầu bóng đèn hoặc hai cực của nguồn điện.',
    studentTip: 'Luôn mắc Vôn kế SONG SONG với hai đầu bóng đèn hoặc dụng cụ cần đo hiệu điện thế.',
    mathFormula: 'U = I \\cdot R\\,\\text{(V)}',
    sgkFormula: 'Vôn kế dùng để đo hiệu điện thế, mắc song song với bóng đèn',
    glyphIcon: '⏲️'
  },
  {
    id: 'laser-3beam-source',
    assetId: 'OL3D-EQP-LSR-3BEAM',
    nameVi: 'Đèn Laser 3 tia (3 công tắc đỏ)',
    nameStudent: 'Đèn Laser 3 tia',
    shortKeyword: 'Laser 3 tia',
    nameEn: '3-Beam Optical Laser Source',
    category: 'G06_OPTICS',
    subject: 'physics',
    grades: ['grade7', 'grade9'],
    ports: ['CONN_LASER_BEAM_OUT'],
    studentPorts: ['3 khe phát tia laser (TIA 1–3)', '3 công tắc đỏ bật/tắt'],
    description: 'Hộp đèn Laser 3 tia tách rời có 3 công tắc bấm đỏ bật/tắt độc lập và vòng xoay 360°. Mặc định đang tắt khi đặt ra bàn.',
    studentTip: 'Bấm trực tiếp 3 công tắc đỏ trên thân đèn để bật tia, kéo thân đèn để di chuyển hoặc xoay 360°.',
    mathFormula: '\\vec{k}_1 \\parallel \\vec{k}_2 \\parallel \\vec{k}_3',
    sgkFormula: 'Nguồn phát chùm 3 tia laser đỏ song song',
    glyphIcon: '🔴'
  },
  {
    id: 'optic-prism-60',
    assetId: 'OL3D-EQP-OPT-PRISM',
    nameVi: 'Lăng kính tam giác đều (60°)',
    nameStudent: 'Lăng kính 60°',
    shortKeyword: 'Lăng kính',
    nameEn: 'Equilateral Optical Prism (60°)',
    category: 'G06_OPTICS',
    subject: 'physics',
    grades: ['grade9'],
    ports: ['CONN_OPTICAL_REFRACT_IN'],
    studentPorts: ['3 mặt bên thủy tinh A=60°'],
    description: 'Khối lăng kính thủy tinh pha lê góc chiết quang 60° đo khúc xạ, phản xạ toàn phần và tán sắc ánh sáng trắng.',
    studentTip: 'Đặt trước Đèn Laser 3 tia, bật công tắc đỏ và xoay 360° hoặc bật Tán sắc trắng.',
    mathFormula: 'n_1 \\sin i_1 = n_2 \\sin r_1',
    sgkFormula: 'Tia ló qua lăng kính lệch về phía đáy',
    glyphIcon: '🔺'
  },
  {
    id: 'optic-lens-converging',
    assetId: 'OL3D-EQP-OPT-CONV',
    nameVi: 'Thấu kính hội tụ (2 mặt lồi)',
    nameStudent: 'Thấu kính hội tụ',
    shortKeyword: 'TK Hội tụ',
    nameEn: 'Biconvex Converging Lens',
    category: 'G06_OPTICS',
    subject: 'physics',
    grades: ['grade9'],
    ports: ['CONN_OPTICAL_REFRACT_IN'],
    studentPorts: ['Quang tâm O', 'Tiêu điểm F & F\''],
    description: 'Thấu kính rìa mỏng hai mặt lồi bằng thủy tinh pha lê hội tụ chùm tia laser song song tại tiêu điểm F\'.',
    studentTip: 'Chiếu 3 tia song song qua thấu kính để quan sát điểm hội tụ F\'.',
    mathFormula: '\\frac{1}{f} = (n-1)\\left(\\frac{1}{R_1}-\\frac{1}{R_2}\\right)',
    sgkFormula: 'Chùm tia tới song song hội tụ tại F\'',
    glyphIcon: '🔎'
  },
  {
    id: 'optic-lens-diverging',
    assetId: 'OL3D-EQP-OPT-DIV',
    nameVi: 'Thấu kính phân kì (2 mặt lõm)',
    nameStudent: 'Thấu kính phân kì',
    shortKeyword: 'TK Phân kì',
    nameEn: 'Biconcave Diverging Lens',
    category: 'G06_OPTICS',
    subject: 'physics',
    grades: ['grade9'],
    ports: ['CONN_OPTICAL_REFRACT_IN'],
    studentPorts: ['Quang tâm O', 'Tiêu điểm ảo F\''],
    description: 'Thấu kính rìa dày hai mặt lõm làm loe rộng chùm tia laser và hiển thị đường kéo dài ảo cắt tại tiêu điểm F\'.',
    studentTip: 'Chiếu 3 tia song song qua thấu kính để quan sát chùm tia loe rộng và đường kéo dài nét đứt.',
    mathFormula: 'f < 0',
    sgkFormula: 'Chùm tia ló loe rộng có đường kéo dài qua F\'',
    glyphIcon: '🔷'
  },
  {
    id: 'optic-lens-plano-convex',
    assetId: 'OL3D-EQP-OPT-PCONV',
    nameVi: 'Thấu kính phẳng – lồi',
    nameStudent: 'TK Phẳng – Lồi',
    shortKeyword: 'Phẳng lồi',
    nameEn: 'Plano-Convex Lens',
    category: 'G06_OPTICS',
    subject: 'physics',
    grades: ['grade9'],
    ports: ['CONN_OPTICAL_REFRACT_IN'],
    studentPorts: ['Mặt phẳng & Mặt lồi'],
    description: 'Bản thấu kính thủy tinh phẳng – lồi hội tụ chùm tia laser song song tại tiêu điểm ảnh F\'.',
    studentTip: 'Xoay 180° để thử nghiệm chiếu vào mặt phẳng hoặc mặt lồi.',
    mathFormula: '\\frac{1}{f} = \\frac{n-1}{R}',
    sgkFormula: 'Thấu kính rìa mỏng phẳng – lồi hội tụ tia sáng',
    glyphIcon: '🔎'
  },
  {
    id: 'optic-lens-plano-concave',
    assetId: 'OL3D-EQP-OPT-PCONC',
    nameVi: 'Thấu kính phẳng – lõm',
    nameStudent: 'TK Phẳng – Lõm',
    shortKeyword: 'Phẳng lõm',
    nameEn: 'Plano-Concave Lens',
    category: 'G06_OPTICS',
    subject: 'physics',
    grades: ['grade9'],
    ports: ['CONN_OPTICAL_REFRACT_IN'],
    studentPorts: ['Mặt phẳng & Mặt lõm'],
    description: 'Bản thấu kính thủy tinh phẳng – lõm làm phân kì chùm tia sáng và vẽ đường kéo dài ảo.',
    studentTip: 'Chiếu tia laser qua mặt phẳng hoặc mặt lõm để quan sát tia phân kì.',
    mathFormula: '\\frac{1}{f} = -\\frac{n-1}{R}',
    sgkFormula: 'Thấu kính rìa dày phẳng – lõm phân kì tia sáng',
    glyphIcon: '🔷'
  },

  // --- BỔ SUNG ĐỢT HÓA HỌC MỚI (H₂SO₄, NaOH rắn, giấy pH, quỳ tím) ---
  {
    id: 'chemical-bottle-h2so4',
    assetId: 'OL3D-EQP-CHM-H2SO4',
    nameVi: 'Lọ Sulfuric Acid loãng · H₂SO₄ 1 M (250 mL)',
    nameStudent: 'Lọ acid H₂SO₄ 1M',
    shortKeyword: 'Lọ H₂SO₄ 1M',
    nameEn: 'Dilute Sulfuric Acid H2SO4 1M 250mL Bottle',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Nút mài thủy tinh', 'Nhãn GHS ăn mòn'],
    description: 'Lọ thủy tinh nút mài chứa dung dịch sulfuric acid loãng 1 M trong suốt không màu, dùng cho phản ứng với kẽm, đá vôi và trung hòa với NaOH.',
    studentTip: 'Acid ăn mòn mạnh — mở nút mài nhẹ nhàng, rót từ từ; tuyệt đối không rót nước vào acid đặc.',
    mathFormula: 'C_M = 1\\,\\text{M}, \\quad \\text{pH} \\approx 0',
    sgkFormula: 'H₂SO₄ loãng + Zn → H₂↑; + CaCO₃ → CO₂↑',
    glyphIcon: '🧪'
  },
  {
    id: 'chemical-bottle-naoh-solid',
    assetId: 'OL3D-EQP-CHM-NAOH',
    nameVi: 'Lọ Sodium hydroxide rắn · NaOH 500 g (AR)',
    nameStudent: 'Lọ NaOH rắn',
    shortKeyword: 'Lọ NaOH rắn',
    nameEn: 'Solid Sodium Hydroxide NaOH 500g Bottle',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Nắp vặn đen', 'Viên NaOH trắng'],
    description: 'Lọ nhựa HDPE trắng đục chứa viên sodium hydroxide rắn, dùng thìa inox múc viên thả vào nước hoặc dung dịch — tan nhanh, tỏa nhiệt, tạo dung dịch kiềm mạnh.',
    studentTip: 'NaOH rắn ăn mòn da — chỉ múc bằng thìa inox, không cầm tay; đậy kín ngay vì NaOH hút ẩm và hút CO₂.',
    mathFormula: 'M_{\\text{NaOH}} = 40\\,\\text{g/mol}',
    sgkFormula: 'NaOH rắn tan trong nước tỏa nhiệt, pH ≈ 13–14',
    glyphIcon: '🧴'
  },
  {
    id: 'ph-paper-booklet',
    assetId: 'OL3D-EQP-PHP-0001',
    nameVi: 'Giấy chỉ thị pH vạn năng · pH 1–14 (tập giấy)',
    nameStudent: 'Tập giấy pH',
    shortKeyword: 'Giấy pH 1–14',
    nameEn: 'Universal pH Indicator Paper Booklet 1-14',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Xấp giấy vàng', 'Bảng so màu pH 1–14'],
    description: 'Tập giấy chỉ thị pH vạn năng gập đôi: xấp giấy vàng tươi chia sẵn đường răng cưa và bảng so màu chuẩn pH 1–14 để đọc pH gần đúng của dung dịch.',
    studentTip: 'Xé 1 mẩu, nhúng vào dung dịch rồi so màu với bảng chuẩn — không dùng màu để suy ra pH chính xác ở giá trị rất cao.',
    mathFormula: '1 \\leq \\text{pH} \\leq 14',
    sgkFormula: 'Giấy pH vạn năng đọc pH 1–14 bằng bảng so màu',
    glyphIcon: '📖'
  },
  {
    id: 'ph-paper-strip',
    assetId: 'OL3D-EQP-PHP-0002',
    nameVi: 'Mẩu giấy chỉ thị pH vạn năng · 5 × 0,8 cm',
    nameStudent: 'Mẩu giấy pH',
    shortKeyword: 'Mẩu giấy pH',
    nameEn: 'Universal pH Indicator Paper Strip',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Đầu giấy nhúng dung dịch'],
    description: 'Một mẩu giấy chỉ thị pH vạn năng đã xé ra từ tập giấy, đổi màu loang trong 0,8 giây theo pH dung dịch rồi so với bảng chuẩn để đọc pH gần đúng.',
    studentTip: 'Nhúng nhẹ đầu giấy vào dung dịch hoặc nhỏ 1 giọt lên giữa dải rồi đợi màu loang đều mới so màu.',
    sgkFormula: 'Mẩu giấy pH đổi màu theo pH dung dịch',
    glyphIcon: '📄'
  },
  {
    id: 'litmus-paper-booklet-blue',
    assetId: 'OL3D-EQP-LTM-0001',
    nameVi: 'Giấy quỳ tím xanh (tập giấy)',
    nameStudent: 'Tập quỳ xanh',
    shortKeyword: 'Quỳ xanh',
    nameEn: 'Blue Litmus Paper Booklet',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Xấp quỳ xanh', 'Đường răng cưa xé mẩu'],
    description: 'Tập giấy quỳ tím xanh: nhúng vào dung dịch acid thì quỳ hóa đỏ, dung dịch base thì quỳ giữ màu xanh. Chất chỉ thị azolitmin chiết từ địa y, đổi màu thuận nghịch trong khoảng pH 4,5–8,3.',
    studentTip: 'Quỳ xanh gặp acid → đỏ; gặp base → vẫn xanh. Quỳ chỉ phân biệt acid/base, không cho số pH.',
    mathFormula: '4,5 < \\text{pH} < 8,3',
    sgkFormula: 'Quỳ tím: acid → đỏ, base → xanh',
    glyphIcon: '🟦'
  },
  {
    id: 'litmus-paper-booklet-red',
    assetId: 'OL3D-EQP-LTM-0002',
    nameVi: 'Giấy quỳ tím đỏ (tập giấy)',
    nameStudent: 'Tập quỳ đỏ',
    shortKeyword: 'Quỳ đỏ',
    nameEn: 'Red Litmus Paper Booklet',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Xấp quỳ đỏ', 'Đường răng cưa xé mẩu'],
    description: 'Tập giấy quỳ tím đỏ: nhúng vào dung dịch base thì quỳ hóa xanh, dung dịch acid thì quỳ giữ màu đỏ. Chất chỉ thị azolitmin chiết từ địa y, đổi màu thuận nghịch trong khoảng pH 4,5–8,3.',
    studentTip: 'Quỳ đỏ gặp base → xanh; gặp acid → vẫn đỏ. Quỳ chỉ phân biệt acid/base, không cho số pH.',
    mathFormula: '4,5 < \\text{pH} < 8,3',
    sgkFormula: 'Quỳ tím: acid → đỏ, base → xanh',
    glyphIcon: '🟥'
  },

  // --- BỔ SUNG ĐỢT Na+Cl₂ / Fe+Cl₂ / Na+H₂O + cầu chì 3.10 ---
  {
    id: 'iron-wire-coil',
    assetId: 'OL3D-EQP-WIR-0001',
    nameVi: 'Dây sắt cuộn lò xo',
    nameStudent: 'Dây sắt lò xo',
    shortKeyword: 'Dây sắt cuộn',
    nameEn: 'Coiled Iron Wire Spring',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade9'],
    ports: [],
    studentPorts: ['Dây sắt lò xo', 'Mẩu than mồi lửa'],
    description: 'Dây sắt mỏng Ø ~1 mm, dài ~15 cm, cuộn thành hình lò xo dài ~3 cm (khối lượng ~1 g, ước tính — SGK không quy định số gam). Đầu dây gắn một mẩu than nhỏ làm mồi lửa: than cháy trước tạo nhiệt độ đủ lớn cho sắt cháy trong khí clo.',
    studentTip: 'Hơ dây nóng đỏ trên đèn cồn rồi đưa NHANH vào bình clo; đáy bình phải có lớp cát hoặc nước mỏng để hứng hạt nóng.',
    mathFormula: '2\\text{Fe} + 3\\text{Cl}_2 \\rightarrow 2\\text{FeCl}_3',
    sgkFormula: 'Sắt cháy trong khí clo tạo FeCl₃ đỏ nâu',
    glyphIcon: '🌀'
  },
  {
    id: 'glass-basin',
    assetId: 'OL3D-EQP-GBS-0001',
    nameVi: 'Chậu thủy tinh lớn (500 mL)',
    nameStudent: 'Chậu thủy tinh',
    shortKeyword: 'Chậu thủy tinh',
    nameEn: 'Large Glass Basin 500mL',
    category: 'G04_VOLUMETRIC',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Miệng chậu rộng', 'Mực nước 500 mL'],
    description: 'Chậu/bát thủy tinh borosilicate rộng, nông, đáy phẳng, Ø ~20–25 cm, chứa ~500 mL nước. Dùng cho thí nghiệm natri tác dụng với nước: mẩu natri nổi, nóng chảy thành viên cầu bạc và chạy trên mặt nước.',
    studentTip: 'Thả mẩu natri bằng kẹp dài từ khoảng cách an toàn — không cúi mặt sát chậu, không bấm xem gần khi đang cháy.',
    mathFormula: '2\\text{Na} + 2\\text{H}_2\\text{O} \\rightarrow 2\\text{NaOH} + \\text{H}_2\\uparrow',
    sgkFormula: 'Chậu nước cho natri tác dụng với nước',
    glyphIcon: '🌊'
  },
  {
    id: 'petri-dish',
    assetId: 'OL3D-EQP-PD-0001',
    nameVi: 'Đĩa Petri thủy tinh',
    nameStudent: 'Đĩa Petri',
    shortKeyword: 'Đĩa Petri',
    nameEn: 'Glass Petri Dish',
    category: 'G04_VOLUMETRIC',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Đáy đĩa', 'Nắp đậy lỏng'],
    description: 'Đĩa thủy tinh borosilicate nông, có nắp đậy lỏng; 2 cỡ trong một bộ: đĩa lớn Ø ~15 cm chứa ~20 mL nước làm đĩa phản ứng, đĩa nhỏ Ø ~9 cm đựng các mẩu natri khô và đặt khối natri khi cắt.',
    studentTip: 'Đặt khối natri lên đĩa nhỏ để cắt bằng dao; đĩa lớn chứa nước để thả mẩu natri có phenolphthalein.',
    sgkFormula: 'Đĩa Petri đựng mẫu, đậy cốc/bình',
    glyphIcon: '🧫'
  },
  {
    id: 'crystallizing-dish',
    assetId: 'OL3D-EQP-CRD-0001',
    nameVi: 'Đĩa kết tinh thủy tinh borosilicate 1000 mL (có mỏ rót)',
    nameStudent: 'Đĩa kết tinh thủy tinh',
    shortKeyword: 'Đĩa kết tinh',
    nameEn: 'Borosilicate Glass Crystallizing Dish 1000 mL',
    category: 'G04_VOLUMETRIC',
    subject: 'chemistry',
    grades: ['grade9'],
    ports: [],
    studentPorts: ['Mỏ rót', 'Đáy phẳng dày'],
    description: 'Đĩa thủy tinh borosilicate trong suốt, thành cao, đáy phẳng dày, có mỏ rót, Ø ~190 mm, dung tích 1000 mL. Đĩa là nơi đốt bột nhôm: đốt lửa trong đĩa bằng đèn cồn rồi rắc từng nhúm bột vào lửa; sau khi cháy xong đĩa còn bột trắng Al₂O₃ và rất nóng — đợi nguội hẳn (4 s) mới được chạm vào hay dọn dẹp.',
    studentTip: 'Đĩa thủy tinh nóng trông vẫn trong suốt như lúc nguội nên rất dễ chủ quan — chạm vào đĩa vừa cháy xong gây bỏng nặng. Đợi đèn báo "Đã nguội" rồi mới dọn.',
    mathFormula: '4\\text{Al} + 3\\text{O}_2 \\rightarrow 2\\text{Al}_2\\text{O}_3',
    sgkFormula: 'Đĩa kết tinh: nơi đốt bột nhôm, chứa sản phẩm Al₂O₃',
    glyphIcon: '🥣'
  },
  {
    id: 'dc-fuse-1a',
    assetId: 'OL3D-EQP-DC-FUSE-0001',
    nameVi: 'Cầu chì 1A bảo vệ mạch điện (FUSE_IN, FUSE_OUT)',
    nameStudent: 'Cầu chì 1A',
    shortKeyword: 'Cầu chì 1A',
    nameEn: '1A Circuit Protection Fuse',
    category: 'G07_ELECTRICITY',
    subject: 'physics',
    grades: ['grade8'],
    ports: ['FUSE_IN', 'FUSE_OUT'],
    studentPorts: ['Cọc vào FUSE_IN', 'Cọc ra FUSE_OUT'],
    description: 'Cầu chì 1A mắc nối tiếp vào mạch chính để bảo vệ mạch: dây chì bên trong ống thủy tinh nóng chảy và đứt khi dòng điện vượt quá 1A (đoản mạch hoặc ampe kế mắc song song), mạch ngắt ngay.',
    studentTip: 'Cầu chì đứt thì thay cầu chì mới 1A — không nối tắt hai cọc bằng dây đồng.',
    mathFormula: 'I > 1\\,\\text{A} \\Rightarrow \\text{cầu chì đứt}',
    sgkFormula: 'Cầu chì 1A đứt khi đoản mạch',
    glyphIcon: '⚡'
  },
  {
    id: 'dc-resistor',
    assetId: 'OL3D-EQP-DC-RES-0001',
    nameVi: 'Điện trở cố định 4 vạch màu (RES_A, RES_B)',
    nameStudent: 'Điện trở cố định mẫu R',
    shortKeyword: 'Điện trở R',
    nameEn: 'Fixed Color-Band Resistor (RES_A, RES_B)',
    category: 'G07_ELECTRICITY',
    subject: 'physics',
    grades: ['grade9'],
    ports: ['RES_A', 'RES_B'],
    studentPorts: ['Cọc đấu dây RES_A', 'Cọc đấu dây RES_B'],
    description: 'Điện trở gốm 4 vạch màu cố định (5Ω – 300Ω) dùng để khảo sát sự phụ thuộc của cường độ dòng điện vào hiệu điện thế và điện trở theo Định luật Ohm I = U / R.',
    studentTip: 'Đọc giá trị điện trở qua 4 vạch màu trên thân hoặc đổi trị số (10Ω, 20Ω, 300Ω...) trong bảng điều khiển để kiểm chứng Định luật Ohm!',
    mathFormula: 'I = \\frac{U}{R}, \\quad P = I^2 R',
    sgkFormula: 'Cường độ dòng điện tỉ lệ thuận với U và tỉ lệ nghịch với R',
    glyphIcon: '🟧'
  },

  // --- BỔ SUNG LỌ HÓA CHẤT GỐC (đợt 1) + pipette / muỗng inox ---
  {
    id: 'chemical-bottle-zn',
    assetId: 'OL3D-EQP-CHM-ZN',
    nameVi: 'Zinc (kẽm) · Zn (100 g)',
    nameStudent: 'Lọ kẽm Zn',
    shortKeyword: 'Lọ kẽm Zn',
    nameEn: 'Zinc Metal Zn Granules 100g Bottle',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Nắp vặn đen', 'Hạt kẽm'],
    description: 'Lọ nhựa HDPE mờ chứa kim loại kẽm dạng hạt (Zn 100 g, độ tinh khiết 99%). Dùng muỗng inox múc hạt kẽm cho vào cốc thí nghiệm để phản ứng với acid HCl, H₂SO₄, dung dịch CuSO₄, Br₂ và lưu huỳnh.',
    studentTip: 'Múc hạt kẽm bằng muỗng inox, không bốc tay; đậy kín nắp sau khi lấy.',
    mathFormula: '\\text{Zn} + 2\\text{HCl} \\rightarrow \\text{ZnCl}_2 + \\text{H}_2\\uparrow',
    sgkFormula: 'Kẽm + acid → muối + khí H₂',
    glyphIcon: '⚙️'
  },
  {
    id: 'chemical-bottle-s',
    assetId: 'OL3D-EQP-CHM-S',
    nameVi: 'Sulfur (bột) · S (250 g)',
    nameStudent: 'Lọ lưu huỳnh',
    shortKeyword: 'Lọ lưu huỳnh',
    nameEn: 'Sulfur Powder S 250g Bottle',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Nắp vặn kem', 'Bột S vàng chanh'],
    description: 'Lọ nhựa HDPE trắng đục chứa bột lưu huỳnh màu vàng chanh (S 250 g). Dùng muỗng inox múc bột S để đun với kẽm tạo ZnS hoặc quan sát tính chất của phi kim lưu huỳnh.',
    studentTip: 'Bột lưu huỳnh dễ cháy — để xa nguồn lửa; múc bằng muỗng inox rồi đậy kín nắp.',
    mathFormula: '\\text{Zn} + \\text{S} \\xrightarrow{t^\\circ} \\text{ZnS}',
    sgkFormula: 'Kẽm + lưu huỳnh —(t°)→ kẽm sulfide',
    glyphIcon: '🟡'
  },
  {
    id: 'chemical-bottle-caco3',
    assetId: 'OL3D-EQP-CHM-CACO3',
    nameVi: 'Calcium carbonate · CaCO₃ (250 g)',
    nameStudent: 'Lọ đá vôi CaCO₃',
    shortKeyword: 'Lọ CaCO₃',
    nameEn: 'Calcium Carbonate CaCO3 Powder 250g Bottle',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Nắp vặn xanh', 'Bột trắng CaCO₃'],
    description: 'Lọ nhựa HDPE chứa bột trắng calcium carbonate (CaCO₃ 250 g). Dùng muỗng inox múc bột CaCO₃ cho vào cốc rồi rót acid HCl hoặc H₂SO₄ để tạo khí CO₂.',
    studentTip: 'CaCO₃ + acid → CO₂↑: rót acid từ từ để khí thoát đều, không trào dung dịch ra ngoài.',
    mathFormula: '\\text{CaCO}_3 + 2\\text{HCl} \\rightarrow \\text{CaCl}_2 + \\text{H}_2\\text{O} + \\text{CO}_2\\uparrow',
    sgkFormula: 'Đá vôi + acid → khí CO₂',
    glyphIcon: '⬜'
  },
  {
    id: 'chemical-bottle-cuso4',
    assetId: 'OL3D-EQP-CHM-CUSO4',
    nameVi: 'Copper(II) sulfate · CuSO₄ 10% (100 mL)',
    nameStudent: 'Lọ CuSO₄ xanh lam',
    shortKeyword: 'Lọ CuSO₄',
    nameEn: 'Copper II Sulfate CuSO4 10 Percent Solution Bottle',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Nút mài thủy tinh', 'Dung dịch xanh lam'],
    description: 'Lọ thủy tinh nút mài chứa dung dịch copper(II) sulfate màu xanh lam (CuSO₄ 10%, 100 mL). Dùng để phản ứng với kẽm (phủ đồng đỏ nâu), với NaOH tạo kết tủa Cu(OH)₂ xanh lam, và thử giấy pH.',
    studentTip: 'Dung dịch CuSO₄ có tính acid yếu (pH ≈ 4–5); rót từ từ, tránh đổ ra bàn.',
    mathFormula: '\\text{Zn} + \\text{CuSO}_4 \\rightarrow \\text{ZnSO}_4 + \\text{Cu}\\downarrow',
    sgkFormula: 'Kẽm đẩy đồng ra khỏi dung dịch CuSO₄',
    glyphIcon: '🔵'
  },
  {
    id: 'chemical-bottle-br2',
    assetId: 'OL3D-EQP-CHM-BR2',
    nameVi: 'Bromine · Br₂ (1 M, 100 mL)',
    nameStudent: 'Lọ nước brom',
    shortKeyword: 'Lọ Br₂',
    nameEn: 'Bromine Water Br2 Solution Bottle',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade9'],
    ports: [],
    studentPorts: ['Nút mài thủy tinh', 'Dung dịch vàng cam'],
    description: 'Lọ thủy tinh nút mài chứa dung dịch nước bromine màu vàng cam (Br₂ 100 mL, nhãn 1 M — nồng độ bão hòa thực tế ~0,21 M). Có lớp hơi Br₂ bốc lên khi mở nắp; phản ứng với kẽm làm mất màu vàng cam và bị NaOH khử màu.',
    studentTip: 'Hơi brom độc và ăn mòn — mở nắp thì hiện cảnh báo khí 3 giây, không hít trực tiếp hơi bốc lên.',
    mathFormula: '\\text{Zn} + \\text{Br}_2 \\rightarrow \\text{ZnBr}_2',
    sgkFormula: 'Kẽm làm mất màu vàng cam của nước brom',
    glyphIcon: '🟠'
  },
  {
    id: 'chemical-bottle-hcl',
    assetId: 'OL3D-EQP-CHM-HCL',
    nameVi: 'Hydrochloric Acid · HCl 1 M (250 mL)',
    nameStudent: 'Lọ acid HCl 1M',
    shortKeyword: 'Lọ HCl 1M',
    nameEn: 'Hydrochloric Acid HCl 1M 250mL Bottle',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Nút mài đầu nấm', 'Nhãn GHS'],
    description: 'Lọ thủy tinh trắng đế dày có nút mài đầu nấm nhám chứa dung dịch hydrochloric acid 1 M (250 mL). Dùng cho phản ứng với kẽm, đá vôi, trung hòa với NaOH và thử giấy pH, quỳ tím.',
    studentTip: 'Acid HCl ăn mòn — mở nút mài nhẹ nhàng, rót từ từ; rửa ngay nếu dính vào da.',
    mathFormula: '\\text{Zn} + 2\\text{HCl} \\rightarrow \\text{ZnCl}_2 + \\text{H}_2\\uparrow',
    sgkFormula: 'HCl 1 M: pH ≈ 1, làm quỳ tím hóa đỏ',
    glyphIcon: '🧪'
  },
  {
    id: 'chemical-lab-spoon',
    assetId: 'OL3D-EQP-SPOON-0001',
    nameVi: 'Muỗng lấy hóa chất (Thép không gỉ)',
    nameStudent: 'Muỗng inox',
    shortKeyword: 'Muỗng inox',
    nameEn: 'Stainless Steel Chemical Lab Spoon',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Đầu thìa lõm', 'Đầu xẻng phẳng'],
    description: 'Muỗng lấy hóa chất bằng thép không gỉ hai đầu (1 đầu thìa lõm múc bột/hạt, 1 đầu xẻng phẳng dài 18 cm). Múc các hóa chất rắn (Zn, S, CaCO₃) từ lọ đã mở nắp và thả vào cốc, bát sứ hoặc đĩa thủy tinh.',
    studentTip: 'Dùng đúng đầu thìa cho từng loại chất rắn; rửa sạch muỗng sau mỗi lần múc hóa chất khác nhau.',
    sgkFormula: 'Muỗng inox múc hóa chất rắn',
    glyphIcon: '🥄'
  },

  // --- BỔ SUNG TỪ PHỔ / NAM CHÂM + ÂM HỌC / DAO ĐỘNG KÍ ---
  {
    id: 'magnetic-spectrum-bar',
    assetId: 'OL3D-EQP-MST-0001',
    nameVi: 'Tấm Từ Phổ & Mạt Sắt 3D (Hình 19.2 SGK)',
    nameStudent: 'Tấm từ phổ',
    shortKeyword: 'Tấm từ phổ',
    nameEn: 'Magnetic Spectrum Plate with Iron Filings 3D',
    category: 'G07_ELECTRICITY',
    subject: 'physics',
    grades: ['grade7'],
    ports: [],
    studentPorts: ['Mặt tấm chia lưới mm', 'Viền nhôm'],
    description: 'Tấm nhựa trong phẳng chia lưới mm kèm viền nhôm, 4.200 hạt mạt sắt mô phỏng thời gian thực. Đặt thanh nam châm thẳng lên tấm để quan sát hình ảnh từ phổ: mạt sắt gần cực thì dính/chụm, mạt xa thì đứng yên.',
    studentTip: 'Đặt nam châm xuống và đợi đứng yên mới tính từ trường — đang kéo trên không hoặc nhấc cao thì mạt sắt không hút theo.',
    mathFormula: '\\vec{B} \\text{ giảm theo khoảng cách}',
    sgkFormula: 'Mạt sắt xếp theo đường sức từ',
    glyphIcon: '🧲'
  },
  {
    id: 'bar-magnet-3d',
    assetId: 'OL3D-EQP-MGB-0001',
    nameVi: 'Thanh Nam Châm Thẳng 3D (Cực S–N)',
    nameStudent: 'Nam châm thẳng',
    shortKeyword: 'Nam châm thẳng',
    nameEn: 'Straight Bar Magnet 3D S-N Poles',
    category: 'G07_ELECTRICITY',
    subject: 'physics',
    grades: ['grade7'],
    ports: [],
    studentPorts: ['Cực S xanh navy', 'Cực N đỏ cam'],
    description: 'Thanh nam châm thẳng bằng thép Alnico sơn men bóng hai cực S (xanh navy) và N (đỏ cam). Kéo đặt lên tấm từ phổ để tạo hình ảnh từ phổ thực tế, trượt hoặc xoay 360° ngay trên tấm.',
    studentTip: 'Cực cùng tên đẩy nhau, cực khác tên hút nhau — đặt cực N gần mạt sắt để xem mạt chụm về cực.',
    sgkFormula: 'Cực N hút cực S, cùng cực đẩy nhau',
    glyphIcon: '🧭'
  },
  {
    id: 'compass-needle-stand',
    assetId: 'OL3D-EQP-CMP-0001',
    nameVi: 'Kim nam châm trên trục thẳng đứng (La bàn thí nghiệm)',
    nameStudent: 'Kim nam châm (La bàn)',
    shortKeyword: 'Kim nam châm',
    nameEn: 'Vertical-Pivot Magnetic Needle',
    category: 'G07_ELECTRICITY',
    subject: 'physics',
    grades: ['grade7'],
    ports: [],
    studentPorts: ['Đầu đỏ cực N', 'Đầu xanh cực S', 'Vòng N-S-E-W'],
    description: 'Kim nam châm hình thoi đặt cân bằng trên đỉnh trục inox nhọn gắn đế tròn xám bạc (Hình 19.1 SGK KHTN 7). Bình thường chỉ hướng Bắc – Nam địa lí; khi gần nam châm hoặc dây dẫn có dòng điện sẽ dao động tắt dần và lệch theo từ trường tổng hợp.',
    studentTip: 'Đưa lại gần Thanh nam châm hoặc mạch điện đang đóng khóa K để xem kim quay lệch khỏi hướng Bắc – Nam.',
    mathFormula: '\\vec{B}_{\\text{tổng}} = \\vec{B}_{\\text{Trái Đất}} + \\vec{B}_{\\text{nguồn từ}}',
    sgkFormula: 'Kim nam châm định hướng theo từ trường tổng hợp',
    glyphIcon: '🧭'
  },
  {
    id: 'acoustic-fork-rack',
    assetId: 'OL3D-EQP-TFK-0001',
    nameVi: 'Giá 4 âm thoa (C3 → C6)',
    nameStudent: 'Giá âm thoa',
    shortKeyword: 'Giá âm thoa',
    nameEn: 'Tuning Fork Rack C3 to C6',
    category: 'G03_TIME_TEMP',
    subject: 'physics',
    grades: ['grade7'],
    ports: [],
    studentPorts: ['4 khe gắn âm thoa', 'Âm thoa C3–C6'],
    description: 'Giá đỡ gỗ thông 4 khe gắn 4 thanh âm thoa thép chuẩn tần số C3 (128 Hz), C4 (256 Hz), C5 (512 Hz) và C6 (1024 Hz) có chiều dài nhánh giảm dần theo tần số tăng.',
    studentTip: 'Âm thoa càng ngắn thì tần số càng cao — gõ thử từng âm thoa để nghe cao độ tăng dần từ C3 lên C6.',
    mathFormula: 'f_{C4} = 256\\,\\text{Hz}, \\quad f_{C5} = 512\\,\\text{Hz}',
    sgkFormula: 'Âm thoa ngắn → tần số cao',
    glyphIcon: '🎵'
  },
  {
    id: 'acoustic-resonance-box',
    assetId: 'OL3D-EQP-RSB-0001',
    nameVi: 'Hộp cộng hưởng (1 lỗ)',
    nameStudent: 'Hộp cộng hưởng',
    shortKeyword: 'Hộp cộng hưởng',
    nameEn: 'Acoustic Resonance Box',
    category: 'G03_TIME_TEMP',
    subject: 'physics',
    grades: ['grade7'],
    ports: [],
    studentPorts: ['Lỗ cắm âm thoa', 'Hộp gỗ rỗng'],
    description: 'Hộp cộng hưởng bằng gỗ thông rỗng hai đầu, mặt trên có 1 lỗ cắm trụ gỗ chính giữa. Khuếch đại sóng âm từ âm thoa đang dao động phát tới micro thu âm.',
    studentTip: 'Cắm âm thoa vào đúng lỗ giữa hộp để âm to và rõ nhất — hộp rỗng cộng hưởng theo tần số của âm thoa.',
    sgkFormula: 'Hộp cộng hưởng khuếch đại âm thoa',
    glyphIcon: '📦'
  },
  {
    id: 'acoustic-rubber-mallet',
    assetId: 'OL3D-EQP-MLT-0001',
    nameVi: 'Búa cao su',
    nameStudent: 'Búa cao su',
    shortKeyword: 'Búa cao su',
    nameEn: 'Rubber Mallet for Tuning Fork',
    category: 'G03_TIME_TEMP',
    subject: 'physics',
    grades: ['grade7'],
    ports: [],
    studentPorts: ['Cán gỗ', 'Đầu bi cao su'],
    description: 'Búa cao su gõ âm thoa cán gỗ thông tiện tròn, đầu bi cao su đen đàn hồi. Gõ vào nhánh âm thoa đang lắp trên hộp cộng hưởng để kích thích dao động và phát âm thanh.',
    studentTip: 'Gõ nhẹ vừa đủ vào nhánh âm thoa — gõ mạnh quá làm âm thoa văng khỏi hộp.',
    sgkFormula: 'Gõ búa → âm thoa dao động',
    glyphIcon: '🔨'
  },
  {
    id: 'acoustic-microphone',
    assetId: 'OL3D-EQP-ACM-0001',
    nameVi: 'Micro thu âm',
    nameStudent: 'Micro thu âm',
    shortKeyword: 'Micro thu âm',
    nameEn: 'Acoustic Microphone',
    category: 'G03_TIME_TEMP',
    subject: 'physics',
    grades: ['grade7'],
    ports: [],
    studentPorts: ['Đầu micro bọc mút', 'Giắc XLR'],
    description: 'Micro thu âm điện động bọc mút lọc âm, vòng LED xanh báo cường độ tín hiệu và đuôi giắc XLR. Lắp vào ngàm chữ U trên giá đỡ micro hoặc dời gần/xa hộp cộng hưởng để thu sóng âm truyền qua không khí.',
    studentTip: 'Đặt micro đối diện nhánh âm thoa, càng gần thì tín hiệu càng mạnh — xem vòng LED xanh báo cường độ.',
    sgkFormula: 'Micro đổi sóng âm thành tín hiệu điện',
    glyphIcon: '🎙️'
  },
  {
    id: 'acoustic-mic-stand',
    assetId: 'OL3D-EQP-MST-0002',
    nameVi: 'Giá đỡ micro',
    nameStudent: 'Giá đỡ micro',
    shortKeyword: 'Giá micro',
    nameEn: 'Microphone Stand',
    category: 'G03_TIME_TEMP',
    subject: 'physics',
    grades: ['grade7'],
    ports: [],
    studentPorts: ['Chân đế tròn', 'Ngàm kẹp chữ U'],
    description: 'Giá đỡ micro để bàn chân đế tròn nặng phủ đen nhám, trụ đứng có khớp khóa cao su và ngàm kẹp chữ U hai núm vặn. Cố định micro thu âm ở độ cao chuẩn đối diện nhánh âm thoa.',
    studentTip: 'Siết núm vặn ngàm chữ U sau khi đặt micro vào đúng độ cao đối diện âm thoa.',
    sgkFormula: 'Giá đỡ giữ micro đúng độ cao',
    glyphIcon: '📌'
  },
  {
    id: 'acoustic-oscilloscope',
    assetId: 'OL3D-EQP-OSC-0001',
    nameVi: 'Dao động kí',
    nameStudent: 'Dao động kí',
    shortKeyword: 'Dao động kí',
    nameEn: 'Cathode Ray Oscilloscope',
    category: 'G03_TIME_TEMP',
    subject: 'physics',
    grades: ['grade7', 'grade9'],
    ports: [],
    studentPorts: ['Màn hình CRT', 'Nút VOLTS/DIV', 'Cổng CH1 INPUT'],
    description: 'Dao động kí điện tử để bàn với màn hình CRT huỳnh quang xanh hiển thị đồ thị sóng âm theo thời gian thực. Cắm cáp BNC vào cổng CH1 INPUT để xem sóng âm từ micro, cắm phích nguồn 3 chân vào ổ điện âm sàn.',
    studentTip: 'Màn hình CRT chỉ sáng khi phích đã cắm điện VÀ công tắc nguồn đã bật — bật nguồn mà chưa cắm điện thì màn hình vẫn đen.',
    mathFormula: 'T = \\frac{1}{f}',
    sgkFormula: 'Dao động kí vẽ sóng âm theo thời gian',
    glyphIcon: '📈'
  },
  {
    id: 'acoustic-bnc-cable',
    assetId: 'OL3D-EQP-BNC-0001',
    nameVi: 'Cáp BNC → CH1 INPUT',
    nameStudent: 'Cáp BNC',
    shortKeyword: 'Cáp BNC',
    nameEn: 'BNC Cable to CH1 Input',
    category: 'G07_ELECTRICITY',
    subject: 'physics',
    grades: ['grade7'],
    ports: [],
    studentPorts: ['Đầu BNC', 'Dây cáp'],
    description: 'Cáp BNC truyền tín hiệu điện từ micro thu âm (hoặc đầu đo khác) vào cổng CH1 INPUT của dao động kí để hiển thị dạng sóng.',
    studentTip: 'Cắm đầu BNC vào đúng cổng CH1 INPUT rồi xoay khóa — cắm lỏng thì màn hình không có sóng.',
    sgkFormula: 'Cáp BNC dẫn tín hiệu vào CH1',
    glyphIcon: '🔗'
  },

  // --- BỔ SUNG CƠ HỌC / MẪU VẬT / CÂN ROBERVAL / MÔMEN LỰC ---
  {
    id: 'friction-wood-block',
    assetId: 'OL3D-EQP-WDB-0001',
    nameVi: 'Khối Gỗ Ma Sát (Đo Ma Sát / Newton)',
    nameStudent: 'Khối gỗ ma sát',
    shortKeyword: 'Khối gỗ ma sát',
    nameEn: 'Wood Friction Block',
    category: 'G08_MECHANICS',
    subject: 'physics',
    grades: ['grade7', 'grade8'],
    ports: [],
    studentPorts: ['Móc đồng thau', 'Đáy vải bọc'],
    description: 'Khối gỗ ma sát kích thước 10×6×5 cm, đầu gắn móc đồng thau để móc lực kế kéo ngang đo lực ma sát nghỉ và ma sát trượt. Chồng thêm vật nặng 100 g lên khối để đo lực ma sát tăng theo áp lực.',
    studentTip: 'Móc lực kế vào móc đồng thau rồi kéo ngang chậm và đều — đọc số lực kế lúc khối bắt đầu trượt là lực ma sát nghỉ cực đại.',
    mathFormula: 'F_{ms} = \\mu N',
    sgkFormula: 'Lực ma sát tỉ lệ với áp lực N',
    glyphIcon: '🪵'
  },
  {
    id: 'rolls-royce-phantom',
    assetId: 'OL3D-EQP-RRC-0001',
    nameVi: 'Mô hình Rolls-Royce Phantom 1:8',
    nameStudent: 'Xe mô hình',
    shortKeyword: 'Xe mô hình',
    nameEn: 'Rolls-Royce Phantom Model Car 1:8',
    category: 'G08_MECHANICS',
    subject: 'physics',
    grades: ['grade7', 'grade8'],
    ports: [],
    studentPorts: ['Kéo lùi để lên dây cót', 'Bánh xe quay tự do'],
    description: 'Mô hình xe hơi Rolls-Royce Phantom tỉ lệ 1:8 dài 70 cm, kéo lùi thẳng để lên dây cót rồi thả cho xe chạy thẳng. Dùng làm mẫu vật chuyển động để đo tốc độ qua cổng quang điện.',
    studentTip: 'Kéo lùi xe để lên dây cót rồi thả thẳng tay — xe chạy qua khe cổng quang điện để đo thời gian và tính vận tốc.',
    mathFormula: 'v = \\frac{s}{t}',
    sgkFormula: 'Vận tốc = quãng đường / thời gian',
    glyphIcon: '🚗'
  },
  {
    id: 'roberval-balance',
    assetId: 'OL3D-EQP-RBL-0001',
    nameVi: 'Cân Roberval',
    nameStudent: 'Cân Roberval',
    shortKeyword: 'Cân Roberval',
    nameEn: 'Roberval Balance Scale',
    category: 'G02_MASS_FORCE',
    subject: 'physics',
    grades: ['grade6'],
    ports: [],
    studentPorts: ['Hai đĩa cân', 'Kim chỉ thăng bằng'],
    description: 'Cân Roberval hai đĩa bằng đồng thau với cơ cấu đòn bẩy song song bên trong, đo khối lượng bằng cách so sánh với quả cân chuẩn đặt lên đĩa đối diện. Dùng kèm hộp quả cân, cục tẩy, hộp phấn và khối gỗ mẫu.',
    studentTip: 'Đặt vật cần cân lên một đĩa, quả cân lên đĩa kia — khi kim chỉ giữa vạch thì hai bên bằng nhau.',
    mathFormula: 'm_1 = m_2 \\text{ khi thăng bằng}',
    sgkFormula: 'Cân thăng bằng khi hai đĩa bằng nhau',
    glyphIcon: '⚖️'
  },
  {
    id: 'roberval-eraser',
    assetId: 'OL3D-EQP-ERS-0001',
    nameVi: 'Cục Tẩy (Mẫu Vật Cân Roberval)',
    nameStudent: 'Cục tẩy',
    shortKeyword: 'Cục tẩy',
    nameEn: 'Eraser Specimen',
    category: 'G02_MASS_FORCE',
    subject: 'physics',
    grades: ['grade6'],
    ports: [],
    studentPorts: ['Đặt lên đĩa cân', 'Mẫu vật nhẹ'],
    description: 'Cục tẩy là mẫu vật nhẹ dùng để đo khối lượng bằng cân Roberval hoặc cân điện tử, minh họa phép đo khối lượng vật nhỏ.',
    studentTip: 'Cân cục tẩy bằng cân Roberval rồi kiểm tra lại bằng cân điện tử để so sánh độ chính xác.',
    sgkFormula: 'Đo khối lượng vật nhẹ bằng cân',
    glyphIcon: '🧽'
  },
  {
    id: 'roberval-chalk-box',
    assetId: 'OL3D-EQP-CHK-0001',
    nameVi: 'Hộp Phấn (Mẫu Vật Cân Roberval)',
    nameStudent: 'Hộp phấn',
    shortKeyword: 'Hộp phấn',
    nameEn: 'Chalk Box Specimen',
    category: 'G02_MASS_FORCE',
    subject: 'physics',
    grades: ['grade6'],
    ports: [],
    studentPorts: ['Đặt lên đĩa cân', 'Mẫu vật nhẹ'],
    description: 'Hộp phấn là mẫu vật nhẹ dùng để đo khối lượng bằng cân Roberval hoặc cân điện tử trong bài thực hành đo khối lượng.',
    studentTip: 'Đặt hộp phấn lên đĩa cân Roberval, thêm quả cân cho tới khi kim chỉ giữa.',
    sgkFormula: 'Đo khối lượng vật nhẹ bằng cân',
    glyphIcon: '🖍️'
  },
  {
    id: 'roberval-wood-block',
    assetId: 'OL3D-EQP-SMW-0001',
    nameVi: 'Khối Gỗ Mẫu (Mẫu Vật Cân Roberval)',
    nameStudent: 'Khối gỗ mẫu',
    shortKeyword: 'Khối gỗ mẫu',
    nameEn: 'Wood Block Specimen',
    category: 'G02_MASS_FORCE',
    subject: 'physics',
    grades: ['grade6'],
    ports: [],
    studentPorts: ['Đặt lên đĩa cân', 'Mẫu vật gỗ'],
    description: 'Khối gỗ mẫu vật dùng để đo khối lượng bằng cân Roberval hoặc cân điện tử trong bài thực hành đo khối lượng.',
    studentTip: 'Cân khối gỗ bằng cân Roberval rồi đối chiếu với cân điện tử.',
    sgkFormula: 'Đo khối lượng vật bằng cân',
    glyphIcon: '🧱'
  },
  {
    id: 'roberval-mystery-weight',
    assetId: 'OL3D-EQP-MYS-0001',
    nameVi: 'Vật Bí Ẩn (Mẫu Vật Cân Roberval)',
    nameStudent: 'Vật bí ẩn',
    shortKeyword: 'Vật bí ẩn',
    nameEn: 'Mystery Weight Specimen',
    category: 'G02_MASS_FORCE',
    subject: 'physics',
    grades: ['grade6'],
    ports: [],
    studentPorts: ['Đặt lên đĩa cân', 'Khối lượng chưa biết'],
    description: 'Vật bí ẩn có khối lượng chưa biết, dùng làm bài tập đo khối lượng: học sinh tự cân bằng cân Roberval với hộp quả cân rồi suy ra khối lượng của vật.',
    studentTip: 'Cân vật bí ẩn bằng cân Roberval — thử quả cân 100 g trước rồi cộng dồn cho tới khi thăng bằng.',
    sgkFormula: 'Đo khối lượng vật chưa biết',
    glyphIcon: '❓'
  },
  {
    id: 'moment-torque-stand',
    assetId: 'OL3D-EQP-TRQ-0001',
    nameVi: 'Giá Đỡ Mômen Lực (Quy Tắc Mômen)',
    nameStudent: 'Giá đỡ mômen',
    shortKeyword: 'Giá mômen lực',
    nameEn: 'Moment Torque Stand',
    category: 'G08_MECHANICS',
    subject: 'physics',
    grades: ['grade8'],
    ports: [],
    studentPorts: ['Thanh ngang có lỗ treo', 'Trục quay'],
    description: 'Giá đỡ mômen lực gồm trụ đứng, thanh ngang có lỗ treo quả nặng có móc hai bên trục quay. Treo quả nặng ở hai phía với khoảng cách khác nhau để kiểm chứng quy tắc mômen lực.',
    studentTip: 'Treo quả nặng hai bên sao cho mômen trái bằng mômen phải thì thanh ngang thăng bằng.',
    mathFormula: 'M = F \\cdot d',
    sgkFormula: 'Mômen lực = lực × cánh tay đòn',
    glyphIcon: '🔩'
  },
  {
    id: 'optical-beam-lamp',
    assetId: 'OL3D-EQP-OPL-0001',
    nameVi: 'Đèn Chiếu Chùm Sáng',
    nameStudent: 'Đèn chiếu chùm sáng',
    shortKeyword: 'Đèn chiếu sáng',
    nameEn: 'Optical Beam Lamp',
    category: 'G06_OPTICS',
    subject: 'physics',
    grades: ['grade7'],
    ports: [],
    studentPorts: ['Mặt cắt khe', 'Chế độ 1/3/5 tia'],
    description: 'Đèn chiếu chùm sáng tạo chùm sáng song song, hội tụ hoặc phân kì với chế độ 1, 3 hoặc 5 tia sáng. Đặt trên giá quang học để chiếu qua lăng kính, thấu kính hoặc mặt phẳng gương.',
    studentTip: 'Chuyển chế độ 1 tia để đo góc tới, 3 tia để xem chùm hội tụ qua thấu kính.',
    mathFormula: '\\angle i = \\angle r',
    sgkFormula: 'Chùm sáng chiếu qua thấu kính, gương',
    glyphIcon: '💡'
  },
  {
    id: 'test-tube-rack-6',
    assetId: 'OL3D-EQP-RACK-0001',
    nameVi: 'Giá Ống Nghiệm 6 Vị Trí',
    nameStudent: 'Giá ống nghiệm',
    shortKeyword: 'Giá ống nghiệm',
    nameEn: 'Test Tube Rack 6 Positions',
    category: 'G04_VOLUMETRIC',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['6 lỗ giữ ống', 'Ống nghiệm 15 cm'],
    description: 'Giá ống nghiệm gỗ/nhựa 6 vị trí kèm 4 ống nghiệm thủy tinh 15 cm, giữ ống nghiệm thẳng đứng khi pha chế, đun nóng hoặc quan sát phản ứng hóa học.',
    studentTip: 'Đặt ống nghiệm vào giá ngay sau khi rót hóa chất — không để ống nghiệm nằm ngang trên bàn.',
    sgkFormula: 'Giá giữ ống nghiệm thẳng đứng',
    glyphIcon: '🧪'
  },
  {
    id: 'wooden-test-tube-clamp',
    assetId: 'OL3D-EQP-CLAMP-0001',
    nameVi: 'Kẹp Ống Nghiệm Gỗ',
    nameStudent: 'Kẹp ống nghiệm gỗ',
    shortKeyword: 'Kẹp ống nghiệm',
    nameEn: 'Wooden Test Tube Clamp',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Ngàm kẹp gỗ', 'Cán dài'],
    description: 'Kẹp ống nghiệm bằng gỗ dài 18 cm với ngàm kẹp và lò xo, dùng để kẹp ống nghiệm khi đun nóng trên đèn cồn hoặc khi hơ nóng chất rắn.',
    studentTip: 'Kẹp ống nghiệm ở 1/3 trên miệng ống rồi hơ nghiêng trên lửa đèn cồn — miệng ống hướng ra xa người.',
    sgkFormula: 'Kẹp giữ ống nghiệm khi đun nóng',
    glyphIcon: '🗜️'
  },
  {
    id: 'watch-glass-dish',
    assetId: 'OL3D-EQP-WGL-0001',
    nameVi: 'Đĩa Thủy Tinh (Watch Glass)',
    nameStudent: 'Đĩa thủy tinh',
    shortKeyword: 'Đĩa thủy tinh',
    nameEn: 'Watch Glass Dish',
    category: 'G04_VOLUMETRIC',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Mặt lõm trưng bày', 'Đậy miệng cốc'],
    description: 'Đĩa thủy tinh mặt lõm dùng để trưng bày sản phẩm rắn (tinh thể NaCl sau phản ứng), đậy miệng cốc thủy tinh hoặc làm đế cân mẫu nhỏ.',
    studentTip: 'Dùng đĩa thủy tinh bày tinh thể NaCl trắng sau phản ứng natri + clo để quan sát rõ sản phẩm.',
    sgkFormula: 'Đĩa thủy tinh trưng bày tinh thể',
    glyphIcon: '🍽️'
  },
  {
    id: 'glass-stirring-rod',
    assetId: 'OL3D-EQP-ROD-0001',
    nameVi: 'Đũa Thủy Tinh',
    nameStudent: 'Đũa thủy tinh',
    shortKeyword: 'Đũa thủy tinh',
    nameEn: 'Glass Stirring Rod',
    category: 'G04_VOLUMETRIC',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Đầu tròn', 'Thân thủy tinh'],
    description: 'Đũa thủy tinh dùng để khuấy dung dịch trong cốc hoặc ống nghiệm, giúp chất tan hòa tan nhanh và đều, đồng thời dẫn dòng khi rót dung dịch.',
    studentTip: 'Khuấy tròn nhẹ theo một chiều khi hòa tan muối — không gõ đũa vào thành cốc.',
    sgkFormula: 'Đũa khuấy giúp hòa tan nhanh',
    glyphIcon: '🥢'
  },
  {
    id: 'evaporating-porcelain-dish',
    assetId: 'OL3D-EQP-EVAP-0001',
    nameVi: 'Bát Sứ Cô Cạn (Có Vòi Rót)',
    nameStudent: 'Bát sứ cô cạn',
    shortKeyword: 'Bát sứ cô cạn',
    nameEn: 'Evaporating Porcelain Dish',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade8', 'grade9'],
    ports: [],
    studentPorts: ['Vòi rót', 'Đáy chịu nhiệt'],
    description: 'Bát sứ cô cạn có vòi rót, chịu nhiệt cao, dùng để đun cô cạn dung dịch trên đèn cồn (đặt trên kiềng 3 chân) để thu chất rắn, ví dụ cô cạn dung dịch muối.',
    studentTip: 'Đặt bát sứ lên kiềng 3 chân rồi đun trên đèn cồn — khi nước bay hơi hết thì còn lại chất rắn trong bát.',
    sgkFormula: 'Cô cạn dung dịch thu chất rắn',
    glyphIcon: '🍲'
  },
  {
    id: 'bohr-atomic-model',
    assetId: 'asset-bohr-atomic-model',
    nameVi: 'Mô Hình Nguyên Tử Bohr 3D (118 Nguyên Tố)',
    nameStudent: 'Mô hình nguyên tử Bohr',
    shortKeyword: 'Nguyên tử Bohr',
    nameEn: 'Bohr Atomic Model 3D',
    category: 'G05_CHEM_HEATING',
    subject: 'chemistry',
    grades: ['grade7'],
    ports: [],
    studentPorts: ['Hạt nhân', 'Lớp vỏ electron'],
    description: 'Mô hình nguyên tử Bohr 3D mô phỏng cấu tạo nguyên tử cho toàn bộ 118 nguyên tố: hạt nhân với proton và neutron ở giữa, electron quay trên các lớp vỏ theo đúng số lớp electron của nguyên tố.',
    studentTip: 'Chọn nguyên tố bất kỳ (ví dụ Na, Cl, Fe) để xem số proton, neutron và cách electron xếp lớp vỏ.',
    mathFormula: 'Z = \\text{số proton} = \\text{số electron}',
    sgkFormula: 'Nguyên tử: hạt nhân + lớp vỏ electron',
    glyphIcon: '⚛️'
  },
  {
    id: 'narrow-wide-beam-kit',
    assetId: 'OL3D-EQP-NWB-0001',
    nameVi: 'Bộ Đèn Tạo Chùm Sáng Hẹp – Rộng (3 Khe & Giấy A3)',
    nameStudent: 'Bộ đèn chùm sáng',
    shortKeyword: 'Đèn chùm sáng',
    nameEn: 'Ray Box & Slit Plates Optics Kit',
    category: 'G06_OPTICS',
    subject: 'physics',
    grades: ['grade7', 'grade9'],
    ports: [],
    studentPorts: ['Tấm chắn 1–3 khe', 'Giấy A3 hứng tia'],
    description: 'Bộ đèn tạo chùm sáng hẹp – rộng gồm đèn nguồn sáng, các tấm chắn 1 khe và 3 khe trên nền giấy A3 giúp quan sát chùm sáng song song, hội tụ và phân kì theo Hình 15.2–15.4 SGK KHTN 7.',
    studentTip: 'Đặt tấm chắn khe trước đèn trên tờ giấy A3 và đưa thấu kính vào đường đi tia sáng để quan sát chùm tia ló.',
    sgkFormula: 'Quan sát chùm sáng hẹp/rộng qua khe & thấu kính',
    glyphIcon: '🔦'
  }
];

// -------------------------------------------------------------
// 2. KHỚP NỐI NƠ-RON (SYNAPSE EDGES) CÓ DIỄN GIẢI HỌC SINH
// -------------------------------------------------------------
export const NEURAL_SYNAPSE_EDGES: NeuralSynapseEdge[] = [
  // Cân điện tử
  {
    id: 'SYN-WGT-BAL',
    source: 'calibration-weight',
    target: 'electronic-balance',
    type: 'mechanical_support',
    connectorId: 'CONN_BALANCE_PAN',
    weight: 0.95,
    signalSpeed: 1.2,
    causalRule: 'Đặt vật lên đĩa cân làm lún mâm cảm biến loadcell, chốt số đo tịnh m_gross',
    studentCausal: 'Đặt quả cân lên đĩa → Màn hình cân hiện đúng số gam 50.00g',
    experimentContext: 'Đo khối lượng chính xác & hiệu chuẩn cân'
  },
  {
    id: 'SYN-CYL-BAL',
    source: 'solid-cylinder',
    target: 'electronic-balance',
    type: 'mechanical_support',
    connectorId: 'CONN_BALANCE_PAN',
    weight: 0.90,
    signalSpeed: 1.2,
    causalRule: 'Truyền khối lượng vật m_Al lên đĩa cân phục vụ xác định khối lượng riêng',
    studentCausal: 'Cân khối nhôm → Biết khối lượng m để tính D = m / V',
    experimentContext: 'Xác định khối lượng riêng của nhôm'
  },
  {
    id: 'SYN-SPH-BAL',
    source: 'solid-sphere',
    target: 'electronic-balance',
    type: 'mechanical_support',
    connectorId: 'CONN_BALANCE_PAN',
    weight: 0.90,
    signalSpeed: 1.2,
    causalRule: 'Truyền khối lượng vật m_thep lên đĩa cân',
    studentCausal: 'Cân viên bi thép → Biết khối lượng vật đặc',
    experimentContext: 'Đo khối lượng mẫu vật hình cầu'
  },
  {
    id: 'SYN-BLK-BAL',
    source: 'solid-block',
    target: 'electronic-balance',
    type: 'mechanical_support',
    connectorId: 'CONN_BALANCE_PAN',
    weight: 0.90,
    signalSpeed: 1.2,
    causalRule: 'Truyền khối lượng đồng thau lên đĩa cân',
    studentCausal: 'Cân khối đồng thau → Hiện khối lượng m',
    experimentContext: 'Đo khối lượng vật hình hộp chữ nhật'
  },
  {
    id: 'SYN-BKR-BAL',
    source: 'beaker-250',
    target: 'electronic-balance',
    type: 'mechanical_support',
    connectorId: 'CONN_BALANCE_PAN',
    weight: 0.85,
    signalSpeed: 1.0,
    causalRule: 'Đặt cốc lên đĩa cân, kích hoạt phím TARE để trừ bì khối lượng vỏ thủy tinh',
    studentCausal: 'Đặt cốc lên rồi bấm nút TARE → Cân về 0.00g để chỉ cân nước bên trong',
    experimentContext: 'Đo khối lượng chất lỏng bằng cách trừ bì'
  },
  {
    id: 'SYN-GCY-BAL',
    source: 'graduated-cylinder',
    target: 'electronic-balance',
    type: 'mechanical_support',
    connectorId: 'CONN_BALANCE_PAN',
    weight: 0.85,
    signalSpeed: 1.0,
    causalRule: 'Cân trực tiếp ống đong chứa nước để xác minh tỷ trọng ρ = 1.0 g/ml',
    studentCausal: 'Cân ống đong có nước → Thấy 1 ml nước nặng đúng 1 gam',
    experimentContext: 'Kiểm chứng khối lượng riêng của nước'
  },

  // Ống đong thể tích
  {
    id: 'SYN-CYL-GCY',
    source: 'solid-cylinder',
    target: 'graduated-cylinder',
    type: 'submersion',
    connectorId: 'CONN_CYLINDER_APERTURE',
    weight: 0.95,
    signalSpeed: 1.5,
    causalRule: 'Vật lọt khẩu độ Ø28mm chìm xuống làm dâng cột chất lỏng đúng thể tích V_vật',
    studentCausal: 'Thả khối nhôm chìm vào nước → Cột nước dâng lên đúng bằng thể tích của nhôm',
    experimentContext: 'Đo thể tích vật rắn bằng ống đong'
  },
  {
    id: 'SYN-SPH-GCY',
    source: 'solid-sphere',
    target: 'graduated-cylinder',
    type: 'submersion',
    connectorId: 'CONN_CYLINDER_APERTURE',
    weight: 0.95,
    signalSpeed: 1.5,
    causalRule: 'Bi cầu thép chìm xuống nước đẩy dâng thể tích ΔV',
    studentCausal: 'Thả bi thép vào ống đong → Nước dâng lên để đọc thể tích',
    experimentContext: 'Đo thể tích viên bi hình cầu'
  },

  // Bình tràn Eureka
  {
    id: 'SYN-BLK-OVF',
    source: 'solid-block',
    target: 'overflow-can',
    type: 'submersion',
    connectorId: 'CONN_OVERFLOW_CAN_APERTURE',
    weight: 0.95,
    signalSpeed: 1.6,
    causalRule: 'Vật kích thước > 28mm thả vào bình tràn kích hoạt xả nước qua vòi tràn',
    studentCausal: 'Khối đồng to không vừa ống đong → Thả vào bình tràn làm nước trào qua vòi',
    experimentContext: 'Đo thể tích vật không bỏ lọt ống đong'
  },
  {
    id: 'SYN-OVF-BKR',
    source: 'overflow-can',
    target: 'beaker-250',
    type: 'fluid_spout',
    connectorId: 'CONN_OVERFLOW_CAN_SPOUT',
    weight: 0.90,
    signalSpeed: 1.4,
    causalRule: 'Nước tràn từ vòi bình Eureka chảy vào cốc hứng',
    studentCausal: 'Nước chảy từ vòi bình tràn → Hứng vào cốc thủy tinh',
    experimentContext: 'Hứng nước tràn'
  },
  {
    id: 'SYN-OVF-GCY',
    source: 'overflow-can',
    target: 'graduated-cylinder',
    type: 'fluid_spout',
    connectorId: 'CONN_OVERFLOW_CAN_SPOUT',
    weight: 0.92,
    signalSpeed: 1.4,
    causalRule: 'Nước tràn chảy trực tiếp vào ống đong để đọc chính xác thể tích nước tràn',
    studentCausal: 'Nước tràn chảy thẳng vào ống đong → Đọc ngay thể tích chất lỏng bị chiếm chỗ',
    experimentContext: 'Kiểm chứng định luật Archimedes'
  },

  // Bình cấp nước
  {
    id: 'SYN-WDP-GCY',
    source: 'water-dispenser',
    target: 'graduated-cylinder',
    type: 'fluid_spout',
    connectorId: 'CONN_WATER_DISPENSER_SPOUT',
    weight: 0.90,
    signalSpeed: 1.3,
    causalRule: 'Van xả cấp nước 15 ml/s làm dâng mực nước ống đong',
    studentCausal: 'Vặn van xả nước → Rót nước vào ống đong chuẩn bị thí nghiệm',
    experimentContext: 'Chuẩn bị nước trong ống đong'
  },
  {
    id: 'SYN-WDP-BKR',
    source: 'water-dispenser',
    target: 'beaker-250',
    type: 'fluid_spout',
    connectorId: 'CONN_WATER_DISPENSER_SPOUT',
    weight: 0.90,
    signalSpeed: 1.3,
    causalRule: 'Cấp nước đầy cốc 250ml phục vụ khảo sát lực đẩy Archimedes',
    studentCausal: 'Rót nước sạch vào cốc thủy tinh',
    experimentContext: 'Chuẩn bị cốc nước'
  },
  {
    id: 'SYN-WDP-OVF',
    source: 'water-dispenser',
    target: 'overflow-can',
    type: 'fluid_spout',
    connectorId: 'CONN_WATER_DISPENSER_SPOUT',
    weight: 0.95,
    signalSpeed: 1.3,
    causalRule: 'Nạp nước chạm vòi bình tràn Eureka đạt trạng thái sẵn sàng thí nghiệm',
    studentCausal: 'Đổ nước vào bình tràn cho tới khi nước vừa chớm mấp mé vòi tràn',
    experimentContext: 'Nạp nước đầy bình tràn Eureka'
  },

  // Lực kế lò xo

  // Thước cặp

  // Hệ quang học

  // Khúc xạ & Tán sắc


  // Điện từ học
  {
    id: 'SYN-COIL-GLV',
    source: 'induction-coil',
    target: 'galvanometer',
    type: 'electromagnetic_induction',
    weight: 0.98,
    signalSpeed: 2.0,
    causalRule: 'Đẩy nam châm vào/rút ra khỏi cuộn dây kín tạo biến thiên từ thông dΦ/dt làm lệch kim điện kế',
    studentCausal: 'Đẩy nhanh nam châm vào cuộn dây → Kim điện kế lập tức lệch sang một bên!',
    experimentContext: 'Hiện tượng cảm ứng điện từ'
  },

  // Nhiệt học & Hóa học
  {
    id: 'SYN-ALC-DST',
    source: 'alcohol-lamp',
    target: 'distillation-flask',
    type: 'thermal_exchange',
    weight: 0.92,
    signalSpeed: 1.3,
    causalRule: 'Gia nhiệt bình cầu cất đến nhiệt độ sôi của cấu tử nhẹ để thu hồi cất',
    studentCausal: 'Đun nóng bình cầu cất → Rượu sôi trước ở 78°C bay hơi qua ống sinh hàn ngưng tụ',
    experimentContext: 'Chưng cất rượu'
  },
  {
    id: 'SYN-THM-BKR',
    source: 'thermometer',
    target: 'beaker-250',
    type: 'thermal_exchange',
    weight: 0.88,
    signalSpeed: 0.9,
    causalRule: 'Theo dõi sự tăng nhiệt độ chất lỏng trong cốc trong suốt quá trình đun',
    studentCausal: 'Cắm nhiệt kế vào cốc nước đun → Cột màu đỏ dâng dần lên đến 100°C khi nước sôi',
    experimentContext: 'Theo dõi nhiệt độ khi nước sôi'
  },

  // Cơ học & Sinh học

  // --- CÁC KHỚP NỐI NƠ-RON MỚI: CỐC ĐONG 100ML BOMEX & HÓA CHẤT (NaOH, AgNO3, Cu) ---
  {
    id: 'SYN-AGNO3-BKR100',
    source: 'reagent-bottle-agno3-400',
    target: 'beaker-bomex-100',
    type: 'fluid_spout',
    connectorId: 'CONN_BEAKER_100_APERTURE',
    weight: 0.98,
    signalSpeed: 1.6,
    causalRule: 'Chốt bắt dính từ tính khớp cổ lọ AgNO₃ 0,1M với cốc đong 100ml, hiển thị khung nhập thể tích/khối lượng dung dịch muốn rót',
    studentCausal: 'Kéo lọ AgNO₃ 0,1M bắt dính vào cốc đong 100ml → Nhập lượng ml/g muốn lấy và nhấn OK để rót vào cốc',
    experimentContext: 'Chuẩn bị dung dịch AgNO₃ 0,1M trong cốc đong 100ml'
  },
  {
    id: 'SYN-WDP-BKR100',
    source: 'water-dispenser',
    target: 'beaker-bomex-100',
    type: 'fluid_spout',
    connectorId: 'CONN_WATER_DISPENSER_SPOUT',
    weight: 0.94,
    signalSpeed: 1.4,
    causalRule: 'Xả nước cất từ bình cấp nước vào cốc đong 100ml theo vạch chia 20-40-60-80ml',
    studentCausal: 'Rót nước cất từ vòi bình cấp nước vào cốc đong 100ml',
    experimentContext: 'Lấy nước cất pha loãng dung dịch trong cốc 100ml'
  },
  {
    id: 'SYN-BKR250-BKR100',
    source: 'beaker-250',
    target: 'beaker-bomex-100',
    type: 'fluid_spout',
    connectorId: 'CONN_BEAKER_100_APERTURE',
    weight: 0.95,
    signalSpeed: 1.5,
    causalRule: 'Chốt bắt dính mỏ rót cốc 250ml vào miệng cốc đong 100ml, nhập thể tích (ml) hoặc khối lượng (g) cần san chiết',
    studentCausal: 'Kéo cốc 250ml bắt dính vào cốc đong 100ml → Nhập số ml/g chất lỏng muốn rót sang',
    experimentContext: 'San chiết chất lỏng chính xác sang cốc đong 100ml'
  },
  {
    id: 'SYN-GCY-BKR100',
    source: 'graduated-cylinder',
    target: 'beaker-bomex-100',
    type: 'fluid_spout',
    connectorId: 'CONN_BEAKER_100_APERTURE',
    weight: 0.94,
    signalSpeed: 1.5,
    causalRule: 'Rót chất lỏng từ ống đong 100ml sang cốc đong thủy tinh 100ml BOMEX qua chốt bắt dính',
    studentCausal: 'Kéo ống đong bắt dính vào miệng cốc 100ml → Nhập lượng nước muốn rót vào cốc',
    experimentContext: 'Chuyển chất lỏng từ ống đong sang cốc 100ml'
  },
  {
    id: 'SYN-BKR100-BAL',
    source: 'beaker-bomex-100',
    target: 'electronic-balance',
    type: 'mechanical_support',
    connectorId: 'CONN_BALANCE_PAN',
    weight: 0.96,
    signalSpeed: 1.3,
    causalRule: 'Cân khối lượng tịnh của cốc đong 100ml (vỏ cốc 55g + khối lượng dung dịch đã rót vào)',
    studentCausal: 'Đặt cốc đong 100ml lên đĩa cân điện tử → Kiểm tra khối lượng dung dịch vừa rót vào',
    experimentContext: 'Kiểm chứng khối lượng dung dịch trong cốc 100ml'
  },
  {
    id: 'SYN-BKR100-ERL',
    source: 'beaker-bomex-100',
    target: 'erlenmeyer-flask',
    type: 'fluid_spout',
    weight: 0.92,
    signalSpeed: 1.4,
    causalRule: 'Rót dung dịch đã đong từ cốc 100ml sang bình tam giác Erlenmeyer để lắc phản ứng chuẩn độ',
    studentCausal: 'Rót dung dịch từ cốc đong 100ml vào bình tam giác cổ hẹp để lắc đều',
    experimentContext: 'Pha chế và chuẩn độ dung dịch hóa học'
  },
  {
    id: 'SYN-CU-BKR100',
    source: 'copper-wire-ring-3g',
    target: 'beaker-bomex-100',
    type: 'submersion',
    connectorId: 'CONN_BEAKER_100_APERTURE',
    weight: 0.97,
    signalSpeed: 1.6,
    causalRule: 'Thả vòng dây đồng Cu (M=64, 3g) vào cốc đong 100ml chứa dung dịch AgNO₃ làm kết tủa bạc trắng xám và dung dịch hóa xanh lam Cu(NO₃)₂',
    studentCausal: 'Thả vòng dây đồng Cu vào cốc 100ml đựng AgNO₃ → Tinh thể bạc bám trắng quanh dây đồng, nước chuyển màu xanh!',
    experimentContext: 'Phản ứng của Đồng (Cu) với dung dịch Bạc Nitrat (AgNO₃)'
  },
  {
    id: 'SYN-CU-AGNO3',
    source: 'copper-wire-ring-3g',
    target: 'reagent-bottle-agno3-400',
    type: 'submersion',
    weight: 0.95,
    signalSpeed: 1.5,
    causalRule: 'Tương tác hóa học đặc trưng: Cu + 2AgNO₃ → Cu(NO₃)₂ + 2Ag↓ (Kim loại mạnh đẩy kim loại yếu ra khỏi muối)',
    studentCausal: 'Đồng (M=64) tác dụng với dung dịch AgNO₃ 0,1M tạo muối đồng(II) nitrat màu xanh và kim loại bạc',
    experimentContext: 'Tính chất hóa học của kim loại Đồng (Cu)'
  },
  {
    id: 'SYN-CU-BAL',
    source: 'copper-wire-ring-3g',
    target: 'electronic-balance',
    type: 'mechanical_support',
    connectorId: 'CONN_BALANCE_PAN',
    weight: 0.93,
    signalSpeed: 1.2,
    causalRule: 'Đặt mẫu vòng dây đồng nguyên chất lên đĩa cân hiển thị chính xác m = 3,00g (M = 64 g/mol)',
    studentCausal: 'Đặt vòng dây đồng lên cân điện tử → Màn hình hiện đúng 3.00g',
    experimentContext: 'Cân khối lượng mẫu kim loại đồng trước và sau phản ứng'
  },
  {
    id: 'SYN-AGNO3-BKR250',
    source: 'reagent-bottle-agno3-400',
    target: 'beaker-250',
    type: 'fluid_spout',
    weight: 0.92,
    signalSpeed: 1.4,
    causalRule: 'Rót dung dịch AgNO₃ 0,1M vào cốc 250ml qua chốt bắt dính từ tính',
    studentCausal: 'Kéo lọ AgNO₃ bắt dính vào cốc 250ml → Nhập lượng ml/g muốn rót',
    experimentContext: 'Lấy dung dịch muối bạc vào cốc thủy tinh'
  },

  // --- CÁC KHỚP NỐI NƠ-RON MỚI: NHIỆT HỌC (ĐUN NƯỚC ĐÁ, KIỀNG SẮT, NHIỆT KẾ) ---
  {
    id: 'SYN-ICE-THV',
    source: 'ice-cubes-tray',
    target: 'thermal-heating-vessel',
    type: 'submersion',
    weight: 0.96,
    signalSpeed: 1.4,
    causalRule: 'Đổ các viên nước đá tinh khiết (-5°C) từ khay vào bình thủy tinh chịu nhiệt để chuẩn bị khảo sát sự nóng chảy',
    studentCausal: 'Bỏ các viên nước đá vào bình thủy tinh chịu nhiệt → Nhiệt độ ban đầu hạ xuống dưới 0°C',
    experimentContext: 'Sự nóng chảy và sự sôi của nước đá (KHTN 6)'
  },
  {
    id: 'SYN-THV-TRP',
    source: 'thermal-heating-vessel',
    target: 'tripod-wire-gauze',
    type: 'mechanical_support',
    weight: 0.95,
    signalSpeed: 1.2,
    causalRule: 'Đặt bình thủy tinh chịu nhiệt lên mặt lưới amiăng của kiềng sắt 3 chân để truyền nhiệt đều',
    studentCausal: 'Đặt bình đựng nước đá lên trên lưới tản nhiệt của kiềng sắt 3 chân',
    experimentContext: 'Lắp bộ dụng cụ đun nước đá'
  },
  {
    id: 'SYN-BKR100-TRP',
    source: 'beaker-bomex-100',
    target: 'tripod-wire-gauze',
    type: 'mechanical_support',
    weight: 0.92,
    signalSpeed: 1.2,
    causalRule: 'Đặt cốc đong borosilicate 100ml lên lưới tản nhiệt của kiềng sắt để đun nóng dung dịch hóa học',
    studentCausal: 'Đặt cốc đong 100ml lên kiềng sắt có lưới tản nhiệt để đun nóng an toàn',
    experimentContext: 'Đun nóng dung dịch trong cốc đong 100ml'
  },
  {
    id: 'SYN-ALC-TRP',
    source: 'alcohol-lamp',
    target: 'tripod-wire-gauze',
    type: 'thermal_exchange',
    weight: 0.97,
    signalSpeed: 1.5,
    causalRule: 'Ngọn lửa đèn cồn đặt dưới gầm kiềng sắt truyền nhiệt qua lưới amiăng lên đáy bình đun',
    studentCausal: 'Đặt đèn cồn đang cháy dưới kiềng sắt → Lưới tản nhiệt nóng đỏ truyền nhiệt đều lên bình',
    experimentContext: 'Cung cấp nhiệt lượng đun nóng chảy và đun sôi'
  },
  {
    id: 'SYN-THM-THV',
    source: 'thermometer',
    target: 'thermal-heating-vessel',
    type: 'thermal_exchange',
    weight: 0.96,
    signalSpeed: 1.3,
    causalRule: 'Bầu nhiệt kế nhúng trong bình đun ghi nhận nhiệt độ dừng ở 0°C khi đá đang tan và dừng ở 100°C khi nước đang sôi',
    studentCausal: 'Cắm nhiệt kế vào bình nước đá đang đun → Thấy nhiệt kế dừng ở 0°C khi đá tan và 100°C khi nước sôi!',
    experimentContext: 'Theo dõi nhiệt độ nóng chảy (0°C) và nhiệt độ sôi (100°C)'
  },
  {
    id: 'SYN-THM-BKR100',
    source: 'thermometer',
    target: 'beaker-bomex-100',
    type: 'thermal_exchange',
    weight: 0.90,
    signalSpeed: 1.2,
    causalRule: 'Đo nhiệt độ dung dịch phản ứng trong cốc đong 100ml',
    studentCausal: 'Nhúng nhiệt kế vào cốc đong 100ml → Đọc nhiệt độ của dung dịch',
    experimentContext: 'Khảo sát biến thiên nhiệt độ trong phản ứng hóa học'
  },

  // --- CÁC KHỚP NỐI NƠ-RON MỚI: MÁY NÉN THỦY LỰC PASCAL ---
  {
    id: 'SYN-PWT-PAS',
    source: 'pascal-weight-100g',
    target: 'pascal-hydraulic-press',
    type: 'mechanical_support',
    weight: 0.98,
    signalSpeed: 1.6,
    causalRule: 'Đặt quả nặng 100g (1N) lên pít-tông tạo áp suất p = F/S truyền nguyên vẹn qua chất lỏng sang nhánh kia theo nguyên lý Pascal',
    studentCausal: 'Đặt quả nặng 100g lên nhánh nhỏ S2 → Đẩy pít-tông nhánh lớn S1 nâng được vật nặng gấp đôi (200g)!',
    experimentContext: 'Nguyên lý Pascal và Máy nén thủy lực'
  },
  {
    id: 'SYN-PWT-BAL',
    source: 'pascal-weight-100g',
    target: 'electronic-balance',
    type: 'mechanical_support',
    connectorId: 'CONN_BALANCE_PAN',
    weight: 0.90,
    signalSpeed: 1.2,
    causalRule: 'Kiểm tra khối lượng chuẩn m = 100,00g của quả nặng Pascal trên cân điện tử',
    studentCausal: 'Đặt quả nặng Pascal lên cân điện tử → Hiện đúng 100.00g',
    experimentContext: 'Kiểm tra khối lượng quả nặng chuẩn'
  },

  // --- CÁC KHỚP NỐI NƠ-RON MỚI: MẠCH ĐIỆN MỘT CHIỀU DC (KHTN 8 & 9) ---
  {
    id: 'SYN-BAT-HLD',
    source: 'dc-con-o-battery',
    target: 'dc-battery-holder',
    type: 'electrical_interlock',
    weight: 0.99,
    signalSpeed: 1.8,
    causalRule: 'Lắp 2 viên pin đại Con Ó 1,5V nối tiếp vào khay tạo suất điện động tổng E_b = 3,0V tại hai cọc (+/-) của đế pin',
    studentCausal: 'Lắp 2 viên pin Con Ó 1,5V vào đế pin → Tạo thành nguồn điện 3,0V sẵn sàng cấp điện',
    experimentContext: 'Lắp bộ nguồn pin nối tiếp 3V'
  },
  {
    id: 'SYN-HLD-SWK',
    source: 'dc-battery-holder',
    target: 'dc-knife-switch',
    type: 'electrical_terminal',
    weight: 0.96,
    signalSpeed: 1.9,
    causalRule: 'Dây dẫn nối cực dương (+) của đế pin tới cọc vào của cầu dao K để điều khiển đóng/ngắt toàn mạch',
    studentCausal: 'Nối dây điện từ cực (+) của đế pin sang cầu dao K',
    experimentContext: 'Mắc công tắc điều khiển mạch điện một chiều'
  },
  {
    id: 'SYN-SWK-RHEO',
    source: 'dc-knife-switch',
    target: 'dc-rheostat-20',
    type: 'electrical_terminal',
    weight: 0.95,
    signalSpeed: 1.9,
    causalRule: 'Khi đóng cầu dao K, dòng điện đi qua biến trở con chạy R_b để điều chỉnh cường độ dòng điện trong mạch',
    studentCausal: 'Đóng cầu dao K → Dòng điện truyền qua biến trở con chạy 20Ω',
    experimentContext: 'Điều chỉnh cường độ dòng điện bằng biến trở'
  },
  {
    id: 'SYN-RHEO-AMM',
    source: 'dc-rheostat-20',
    target: 'dc-ammeter',
    type: 'electrical_terminal',
    weight: 0.96,
    signalSpeed: 1.9,
    causalRule: 'Ampe kế mắc nối tiếp sau biến trở đo trực tiếp cường độ dòng điện I = U / (R_đèn + R_b)',
    studentCausal: 'Dịch chuyển con chạy biến trở → Kim Ampe kế lập tức thay đổi số chỉ cường độ dòng điện I (A)',
    experimentContext: 'Đo cường độ dòng điện bằng Ampe kế mắc nối tiếp'
  },
  {
    id: 'SYN-AMM-BLB',
    source: 'dc-ammeter',
    target: 'dc-light-bulb-126',
    type: 'electrical_terminal',
    weight: 0.97,
    signalSpeed: 2.0,
    causalRule: 'Dòng điện I từ Ampe kế chạy qua dây tóc bóng đèn làm dây tóc nóng sáng tương ứng với giá trị chỉ trên Ampe kế',
    studentCausal: 'Dòng điện đi qua Ampe kế tới bóng đèn → Kim Ampe kế chỉ càng cao thì bóng đèn càng sáng rực!',
    experimentContext: 'Khảo sát độ sáng bóng đèn và số chỉ Ampe kế'
  },
  {
    id: 'SYN-BLB-VLT',
    source: 'dc-light-bulb-126',
    target: 'dc-voltmeter',
    type: 'electrical_terminal',
    weight: 0.96,
    signalSpeed: 1.9,
    causalRule: 'Vôn kế mắc song song hai đầu bóng đèn đo độ sụt áp U_đèn = I · R_đèn trên bóng đèn',
    studentCausal: 'Mắc Vôn kế song song hai đầu bóng đèn → Kim Vôn kế chỉ đúng hiệu điện thế U (V) đặt vào đèn',
    experimentContext: 'Đo hiệu điện thế hai đầu bóng đèn bằng Vôn kế'
  },
  {
    id: 'SYN-HLD-BLB',
    source: 'dc-battery-holder',
    target: 'dc-light-bulb-126',
    type: 'electrical_interlock',
    weight: 0.95,
    signalSpeed: 2.0,
    causalRule: 'Khép kín mạch điện từ nguồn 2 pin 3V qua cầu dao K làm bóng đèn dây tóc phát sáng',
    studentCausal: 'Nối khép kín mạch về cực âm (-) của đế pin → Mạch kín làm bóng đèn sáng lên!',
    experimentContext: 'Lắp mạch điện đơn giản thắp sáng bóng đèn'
  },
  {
    id: 'SYN-RES-HLD',
    source: 'dc-battery-holder',
    target: 'dc-resistor',
    type: 'electrical_terminal',
    weight: 0.94,
    signalSpeed: 1.9,
    causalRule: 'Mắc điện trở cố định R với nguồn pin một chiều tạo độ sụt áp U = I · R theo Định luật Ohm',
    studentCausal: 'Nối nguồn pin qua Điện trở cố định R → Tạo mạch kín kiểm chứng Định luật Ohm I = U / R',
    experimentContext: 'Thí nghiệm Định luật Ohm với điện trở mẫu'
  },
  {
    id: 'SYN-RES-AMM',
    source: 'dc-resistor',
    target: 'dc-ammeter',
    type: 'electrical_terminal',
    weight: 0.95,
    signalSpeed: 1.9,
    causalRule: 'Ampe kế mắc nối tiếp với điện trở R đo cường độ dòng điện I giảm tỉ lệ nghịch khi tăng trị số R',
    studentCausal: 'Đổi trị số Điện trở R → Kim Ampe kế thay đổi ngay theo công thức I = U / R',
    experimentContext: 'Khảo sát sự phụ thuộc của I vào R'
  },
  // --- CÁC KHỚP NỐI NƠ-RON: HỆ LỰC KẾ LÒ XO STB TÁCH RỜI (1N, 2.5N, 5N) & GIÁ ĐỠ 3 MÓC ---
  {
    id: 'SYN-DYN1N-STAND',
    source: 'spring-dynamometer-stb-1n',
    target: 'spring-dynamometer-stb-stand',
    type: 'mechanical_support',
    connectorId: 'CONN_DYN_STAND_HOOKS',
    weight: 0.96,
    signalSpeed: 1.5,
    causalRule: 'Móc khuyên trên của lực kế 1 N khớp vào khuyên treo giá đỡ giữ trục lực kế thẳng đứng theo phương trọng lực',
    studentCausal: 'Treo Lực kế 1N lên khuyên giá đỡ → Lực kế đứng thẳng sẵn sàng kéo đo lực nhỏ đến 1N (ĐCNN 0,02N)',
    experimentContext: 'Thực hành đo lực bằng lực kế 1N trên giá đỡ'
  },
  {
    id: 'SYN-DYN25N-STAND',
    source: 'spring-dynamometer-stb-2-5n',
    target: 'spring-dynamometer-stb-stand',
    type: 'mechanical_support',
    connectorId: 'CONN_DYN_STAND_HOOKS',
    weight: 0.96,
    signalSpeed: 1.5,
    causalRule: 'Móc khuyên trên của lực kế 2,5 N khớp vào khuyên treo giá đỡ để đo lực tầm trung và đối chiếu độ giãn với lực kế 1N',
    studentCausal: 'Treo Lực kế 2.5N cạnh Lực kế 1N trên giá đỡ → So sánh độ giãn khác nhau khi cùng kéo lực 1N',
    experimentContext: 'So sánh độ nhạy và GHĐ của các lực kế lò xo'
  },
  {
    id: 'SYN-DYN5N-STAND',
    source: 'spring-dynamometer-stb-5n',
    target: 'spring-dynamometer-stb-stand',
    type: 'mechanical_support',
    connectorId: 'CONN_DYN_STAND_HOOKS',
    weight: 0.96,
    signalSpeed: 1.5,
    causalRule: 'Móc khuyên trên của lực kế 5 N khớp vào khuyên treo giá đỡ giúp đo lực kéo hoặc trọng lượng lớn tới 5 N',
    studentCausal: 'Treo Lực kế 5N lên giá đỡ → Kéo móc dưới đo lực đến 5N (ĐCNN 0,1N)',
    experimentContext: 'Đo lực bằng lực kế 5N trên giá đỡ'
  },
  {
    id: 'SYN-WGT-DYN25N',
    source: 'calibration-weight',
    target: 'spring-dynamometer-stb-2-5n',
    type: 'mechanical_hook',
    connectorId: 'CONN_SPRING_DYNO_HOOK',
    weight: 0.93,
    signalSpeed: 1.4,
    causalRule: 'Trọng lượng quả cân kéo giãn lò xo lực kế 2,5 N một đoạn Δl tỉ lệ thuận với lực F',
    studentCausal: 'Treo quả cân vào móc dưới lực kế 2.5N → Đọc trực tiếp trọng lượng trên thang chia độ',
    experimentContext: 'Đo trọng lượng bằng lực kế lò xo STB'
  },
  {
    id: 'SYN-LASER3-PRISM',
    source: 'laser-3beam-source',
    target: 'optic-prism-60',
    type: 'optical_refraction',
    weight: 0.95,
    signalSpeed: 1.8,
    causalRule: 'Chùm tia laser tới mặt bên lăng kính 60° bị khúc xạ hai lần và lệch về phía đáy (hoặc phản xạ toàn phần / tán sắc trắng)',
    studentCausal: 'Bật công tắc đỏ Đèn Laser 3 tia chiếu qua Lăng kính 60° → Tia ló lệch về phía đáy hoặc tán sắc 7 màu',
    experimentContext: 'Khảo sát đường truyền tia sáng qua lăng kính (Hình 4.4 KHTN 9)'
  },
  {
    id: 'SYN-LASER3-CONV',
    source: 'laser-3beam-source',
    target: 'optic-lens-converging',
    type: 'optical_refraction',
    weight: 0.96,
    signalSpeed: 1.8,
    causalRule: '3 tia laser song song trục chính hội tụ tại tiêu điểm ảnh F\' sau Thấu kính hội tụ',
    studentCausal: 'Bật công tắc đỏ Đèn Laser 3 tia chiếu qua Thấu kính hội tụ → Hội tụ tại F\'',
    experimentContext: 'Khảo sát thấu kính hội tụ (Hình 5.8 KHTN 9)'
  },
  {
    id: 'SYN-LASER3-DIV',
    source: 'laser-3beam-source',
    target: 'optic-lens-diverging',
    type: 'optical_refraction',
    weight: 0.94,
    signalSpeed: 1.8,
    causalRule: '3 tia laser song song loe rộng sau Thấu kính phân kì với đường kéo dài cắt tại F\' ảo',
    studentCausal: 'Bật công tắc đỏ Đèn Laser 3 tia chiếu qua Thấu kính phân kì → Chùm ló loe rộng',
    experimentContext: 'Khảo sát thấu kính phân kì (KHTN 9)'
  },
  {
    id: 'SYN-LASER3-PCONV',
    source: 'laser-3beam-source',
    target: 'optic-lens-plano-convex',
    type: 'optical_refraction',
    weight: 0.92,
    signalSpeed: 1.8,
    causalRule: 'Chùm tia laser song song hội tụ qua Thấu kính phẳng – lồi',
    studentCausal: 'Chiếu tia laser qua Thấu kính phẳng – lồi → Tia ló hội tụ về trục chính',
    experimentContext: 'Khảo sát thấu kính phẳng – lồi'
  },
  {
    id: 'SYN-LASER3-PCONC',
    source: 'laser-3beam-source',
    target: 'optic-lens-plano-concave',
    type: 'optical_refraction',
    weight: 0.92,
    signalSpeed: 1.8,
    causalRule: 'Chùm tia laser song song phân kì qua Thấu kính phẳng – lõm',
    studentCausal: 'Chiếu tia laser qua Thấu kính phẳng – lõm → Tia ló phân kì ra xa trục chính',
    experimentContext: 'Khảo sát thấu kính phẳng – lõm'
  },

  // --- CÁC KHỚP NỐI NƠ-RON MỚI: HÓA CHẤT GỐC ĐỢT 1 (Zn, S, CaCO3, CuSO4, Br2, HCl, pipette, muỗng) ---
  {
    id: 'SYN-SPN-ZN',
    source: 'chemical-lab-spoon',
    target: 'chemical-bottle-zn',
    type: 'mechanical_support',
    weight: 0.9,
    signalSpeed: 1.1,
    causalRule: 'Muỗng inox múc hạt kẽm Zn từ lọ ra để cho vào ống nghiệm hoặc cốc phản ứng',
    studentCausal: 'Dùng muỗng inox múc hạt kẽm ra khỏi lọ → Đừng dùng tay bốc kẽm',
    experimentContext: 'Lấy mẫu kẽm cho phản ứng với axit'
  },
  {
    id: 'SYN-SPN-S',
    source: 'chemical-lab-spoon',
    target: 'chemical-bottle-s',
    type: 'mechanical_support',
    weight: 0.9,
    signalSpeed: 1.1,
    causalRule: 'Muỗng inox múc bột lưu huỳnh S từ lọ ra để trộn với kẽm đun nóng tạo ZnS',
    studentCausal: 'Dùng muỗng inox múc bột lưu huỳnh vàng ra khỏi lọ → Trộn với kẽm rồi đun',
    experimentContext: 'Lấy mẫu lưu huỳnh cho phản ứng với kẽm'
  },
  {
    id: 'SYN-SPN-NAOHS',
    source: 'chemical-lab-spoon',
    target: 'chemical-bottle-naoh-solid',
    type: 'mechanical_support',
    weight: 0.9,
    signalSpeed: 1.1,
    causalRule: 'Muỗng inox múc viên NaOH rắn từ lọ HDPE ra để hòa tan hoặc cho vào dung dịch, tuyệt đối không dùng tay',
    studentCausal: 'Dùng muỗng inox múc viên NaOH rắn → NaOH ăn mòn da, không được bốc tay',
    experimentContext: 'Lấy mẫu NaOH rắn an toàn bằng muỗng'
  },
  {
    id: 'SYN-ZN-BKR250',
    source: 'chemical-bottle-zn',
    target: 'beaker-250',
    type: 'submersion',
    weight: 0.95,
    signalSpeed: 1.5,
    causalRule: 'Hạt kẽm Zn thả vào cốc 250ml chứa dung dịch HCl 1M tạo khí H₂ sủi bọt và dung dịch ZnCl₂',
    studentCausal: 'Thả hạt kẽm vào cốc đựng HCl → Sủi bọt khí H₂, kẽm tan dần!',
    experimentContext: 'Phản ứng của kẽm với axit clohidric'
  },
  {
    id: 'SYN-CACO3-BKR250',
    source: 'chemical-bottle-caco3',
    target: 'beaker-250',
    type: 'submersion',
    weight: 0.95,
    signalSpeed: 1.5,
    causalRule: 'Đá vôi CaCO₃ thả vào cốc 250ml chứa dung dịch HCl 1M tạo khí CO₂ sủi bọt mạnh, đá vôi tan dần',
    studentCausal: 'Thả đá vôi vào cốc đựng HCl → Sủi bọt khí CO₂ mạnh, đá vôi tan dần!',
    experimentContext: 'Phản ứng của đá vôi với axit clohidric'
  },
  {
    id: 'SYN-CUSO4-BKR250',
    source: 'chemical-bottle-cuso4',
    target: 'beaker-250',
    type: 'fluid_spout',
    weight: 0.92,
    signalSpeed: 1.4,
    causalRule: 'Rót dung dịch CuSO₄ 0,1M màu xanh lam vào cốc 250ml để làm phản ứng với kẽm hoặc NaOH',
    studentCausal: 'Rót dung dịch CuSO₄ xanh lam vào cốc → Chuẩn bị làm phản ứng tạo kết tủa',
    experimentContext: 'Lấy dung dịch đồng sunfat vào cốc'
  },
  {
    id: 'SYN-BR2-BKR250',
    source: 'chemical-bottle-br2',
    target: 'beaker-250',
    type: 'fluid_spout',
    weight: 0.92,
    signalSpeed: 1.4,
    causalRule: 'Rót nước brom Br₂ màu nâu đỏ vào cốc 250ml để làm phản ứng với kẽm hoặc quan sát tính tẩy màu',
    studentCausal: 'Rót nước brom nâu đỏ vào cốc → Cẩn thận, brom độc và ăn mòn!',
    experimentContext: 'Lấy nước brom vào cốc'
  },
  {
    id: 'SYN-HCL-BKR250',
    source: 'chemical-bottle-hcl',
    target: 'beaker-250',
    type: 'fluid_spout',
    weight: 0.92,
    signalSpeed: 1.4,
    causalRule: 'Rót dung dịch HCl 1M vào cốc 250ml để làm phản ứng với kẽm, đá vôi hoặc trung hòa kiềm',
    studentCausal: 'Rót dung dịch HCl vào cốc → Axit mạnh, cẩn thận không để bắn vào da',
    experimentContext: 'Lấy dung dịch axit clohidric vào cốc'
  },
  {
    id: 'SYN-HCL-BKR100',
    source: 'chemical-bottle-hcl',
    target: 'beaker-bomex-100',
    type: 'fluid_spout',
    weight: 0.92,
    signalSpeed: 1.4,
    causalRule: 'Rót dung dịch HCl 1M vào cốc đong 100ml để làm phản ứng quy mô nhỏ với kẽm hoặc đá vôi',
    studentCausal: 'Rót dung dịch HCl vào cốc 100ml → Làm phản ứng nhỏ để quan sát bọt khí',
    experimentContext: 'Lấy dung dịch axit clohidric vào cốc đong'
  },

  // --- CÁC KHỚP NỐI NƠ-RON MỚI: H2SO4 / NaOH RẮN / GIẤY pH / GIẤY QUỲ ---
  {
    id: 'SYN-H2SO4-BKR250',
    source: 'chemical-bottle-h2so4',
    target: 'beaker-250',
    type: 'fluid_spout',
    weight: 0.92,
    signalSpeed: 1.4,
    causalRule: 'Rót dung dịch H₂SO₄ 1M vào cốc 250ml để làm phản ứng với kẽm (tạo H₂) hoặc đá vôi (tạo CO₂ và vẩn đục CaSO₄)',
    studentCausal: 'Rót dung dịch H₂SO₄ vào cốc → Axit mạnh ăn mòn, cẩn thận khi rót',
    experimentContext: 'Lấy dung dịch axit sunfuric vào cốc'
  },
  {
    id: 'SYN-H2SO4-BKR100',
    source: 'chemical-bottle-h2so4',
    target: 'beaker-bomex-100',
    type: 'fluid_spout',
    weight: 0.92,
    signalSpeed: 1.4,
    causalRule: 'Rót dung dịch H₂SO₄ 1M vào cốc đong 100ml để làm phản ứng quy mô nhỏ',
    studentCausal: 'Rót dung dịch H₂SO₄ vào cốc 100ml → Làm phản ứng nhỏ để quan sát',
    experimentContext: 'Lấy dung dịch axit sunfuric vào cốc đong'
  },
  {
    id: 'SYN-NAOHS-BKR250',
    source: 'chemical-bottle-naoh-solid',
    target: 'beaker-250',
    type: 'submersion',
    weight: 0.93,
    signalSpeed: 1.4,
    causalRule: 'Viên NaOH rắn thả vào cốc 250ml chứa nước tan nhanh tỏa nhiệt, dung dịch nóng lên tới khoảng 40°C và có tính kiềm mạnh',
    studentCausal: 'Thả viên NaOH rắn vào cốc nước → Viên tan nhanh, nước nóng lên và có tính kiềm!',
    experimentContext: 'Hòa tan NaOH rắn trong nước'
  },
  {
    id: 'SYN-PHBOOK-STRIP',
    source: 'ph-paper-booklet',
    target: 'ph-paper-strip',
    type: 'mechanical_support',
    weight: 0.9,
    signalSpeed: 1.1,
    causalRule: 'Tập giấy pH vạn năng giữ xấp giấy vàng tươi bằng ghim bạc, xé 1 mẩu giấy ra để đo pH dung dịch',
    studentCausal: 'Xé 1 mẩu giấy ra khỏi tập giấy pH → Dùng mẩu giấy để đo pH',
    experimentContext: 'Lấy mẩu giấy pH từ tập giấy'
  },
  {
    id: 'SYN-PHSTRIP-BKR250',
    source: 'ph-paper-strip',
    target: 'beaker-250',
    type: 'submersion',
    weight: 0.93,
    signalSpeed: 1.3,
    causalRule: 'Nhúng mẩu giấy pH vào dung dịch trong cốc 250ml, mẩu giấy đổi màu loang trong 0,8 giây theo pH của dung dịch',
    studentCausal: 'Nhúng mẩu giấy pH vào cốc dung dịch → Giấy đổi màu, so với bảng màu để đọc pH',
    experimentContext: 'Đo pH dung dịch trong cốc bằng giấy pH'
  },
  {
    id: 'SYN-PHSTRIP-GBS',
    source: 'ph-paper-strip',
    target: 'glass-basin',
    type: 'submersion',
    weight: 0.93,
    signalSpeed: 1.3,
    causalRule: 'Nhúng mẩu giấy pH vào dung dịch trong chậu thủy tinh sau phản ứng natri + nước để đọc pH kiềm khoảng 12–13',
    studentCausal: 'Nhúng mẩu giấy pH vào chậu nước sau phản ứng → Giấy chuyển màu tím, dung dịch có tính kiềm mạnh!',
    experimentContext: 'Đo pH dung dịch sau phản ứng natri với nước'
  },
  {
    id: 'SYN-LTMB-BKR250',
    source: 'litmus-paper-booklet-blue',
    target: 'beaker-250',
    type: 'submersion',
    weight: 0.93,
    signalSpeed: 1.3,
    causalRule: 'Dùng tập giấy quỳ xanh thử dung dịch trong cốc 250ml: gặp axit thì hóa đỏ, gặp kiềm thì giữ nguyên màu xanh',
    studentCausal: 'Thử dung dịch trong cốc bằng giấy quỳ xanh → Giấy hóa đỏ là dung dịch có tính axit!',
    experimentContext: 'Thử tính axit bằng giấy quỳ xanh'
  },
  {
    id: 'SYN-LTMR-BKR250',
    source: 'litmus-paper-booklet-red',
    target: 'beaker-250',
    type: 'submersion',
    weight: 0.93,
    signalSpeed: 1.3,
    causalRule: 'Dùng tập giấy quỳ đỏ thử dung dịch trong cốc 250ml: gặp kiềm thì hóa xanh, gặp axit thì giữ nguyên màu đỏ',
    studentCausal: 'Thử dung dịch trong cốc bằng giấy quỳ đỏ → Giấy hóa xanh là dung dịch có tính kiềm!',
    experimentContext: 'Thử tính kiềm bằng giấy quỳ đỏ'
  },
  {
    id: 'SYN-LTMB-GBS',
    source: 'litmus-paper-booklet-blue',
    target: 'glass-basin',
    type: 'submersion',
    weight: 0.93,
    signalSpeed: 1.3,
    causalRule: 'Dùng tập giấy quỳ xanh thử dung dịch trong chậu thủy tinh sau phản ứng natri + nước: dung dịch kiềm NaOH giữ nguyên màu xanh',
    studentCausal: 'Thử nước sau phản ứng bằng giấy quỳ xanh → Giấy vẫn xanh, dung dịch có tính kiềm!',
    experimentContext: 'Thử dung dịch sau phản ứng natri với nước'
  },
  {
    id: 'SYN-LTMR-GBS',
    source: 'litmus-paper-booklet-red',
    target: 'glass-basin',
    type: 'submersion',
    weight: 0.93,
    signalSpeed: 1.3,
    causalRule: 'Dùng tập giấy quỳ đỏ thử dung dịch trong chậu thủy tinh sau phản ứng natri + nước: dung dịch kiềm NaOH làm giấy hóa xanh',
    studentCausal: 'Thử nước sau phản ứng bằng giấy quỳ đỏ → Giấy hóa xanh, dung dịch có tính kiềm!',
    experimentContext: 'Thử dung dịch sau phản ứng natri với nước'
  },

  // --- CÁC KHỚP NỐI NƠ-RON MỚI: CHUỖI NATRI + CLO / SẮT + CLO / NATRI + NƯỚC ---
  {
    id: 'SYN-WIR-ALC',
    source: 'iron-wire-coil',
    target: 'alcohol-lamp',
    type: 'thermal_exchange',
    weight: 0.94,
    signalSpeed: 1.4,
    causalRule: 'Đun nóng đỏ dây sắt cuộn lò xo trên ngọn lửa đèn cồn, mẩu than gắn ở đầu dây cháy trước tạo đủ nhiệt cho sắt cháy',
    studentCausal: 'Đun dây sắt trên đèn cồn tới khi nóng đỏ!',
    experimentContext: 'Đốt nóng đỏ dây sắt trên đèn cồn'
  },
  {
    id: 'SYN-ALC-CRD',
    source: 'alcohol-lamp',
    target: 'crystallizing-dish',
    type: 'thermal_exchange',
    weight: 0.94,
    signalSpeed: 1.4,
    causalRule: 'Đèn cồn đốt lửa trong đĩa kết tinh thủy tinh — ngọn lửa mồi để phản ứng nhiệt trên đĩa thủy tinh chịu nhiệt',
    studentCausal: 'Đốt lửa trong đĩa kết tinh bằng đèn cồn!',
    experimentContext: 'Đun nóng trên đĩa kết tinh'
  },
  {
    id: 'SYN-FUSE-HLD',
    source: 'dc-fuse-1a',
    target: 'dc-battery-holder',
    type: 'electrical_interlock',
    weight: 0.95,
    signalSpeed: 1.8,
    causalRule: 'Cầu chì 1A mắc nối tiếp với đế pin trong mạch điện một chiều, tự đứt khi dòng điện vượt quá 1A để bảo vệ bóng đèn và ampe kế khỏi đoản mạch',
    studentCausal: 'Mắc cầu chì 1A vào mạch với đế pin → Đoản mạch thì cầu chì đứt, bảo vệ bóng đèn và ampe kế!',
    experimentContext: 'Bảo vệ mạch điện bằng cầu chì 1A'
  },

  // --- CÁC KHỚP NỐI NƠ-RON MỚI: TỪ TRƯỜNG / ÂM HỌC / DAO ĐỘNG KÍ ---
  {
    id: 'SYN-MAG-MST',
    source: 'bar-magnet-3d',
    target: 'magnetic-spectrum-bar',
    type: 'electromagnetic_induction',
    weight: 0.95,
    signalSpeed: 1.5,
    causalRule: 'Đặt thanh nam châm thẳng lên tấm từ phổ, mạt sắt trên tấm xếp theo đường sức từ: gần cực thì dính chụm, xa cực thì đứng yên',
    studentCausal: 'Đặt nam châm lên tấm từ phổ → Mạt sắt xếp thành hình đường sức từ quanh hai cực!',
    experimentContext: 'Quan sát hình ảnh từ phổ của nam châm'
  },
  {
    id: 'SYN-MAG-COIL',
    source: 'bar-magnet-3d',
    target: 'induction-coil',
    type: 'electromagnetic_induction',
    weight: 0.96,
    signalSpeed: 1.8,
    causalRule: 'Đẩy nam châm vào hoặc rút ra khỏi cuộn dây kín làm biến thiên từ thông, xuất hiện dòng điện cảm ứng làm lệch kim điện kế',
    studentCausal: 'Đẩy nhanh nam châm vào cuộn dây → Kim điện kế lập tức lệch sang một bên!',
    experimentContext: 'Hiện tượng cảm ứng điện từ'
  },
  {
    id: 'SYN-MAG-CMP',
    source: 'bar-magnet-3d',
    target: 'compass-needle-stand',
    type: 'electromagnetic_induction',
    weight: 0.96,
    signalSpeed: 1.6,
    causalRule: 'Từ trường của thanh nam châm tổng hợp với từ trường Trái Đất làm kim nam châm trên trục thẳng đứng dao động tắt dần và xoay cực N về phía cực S của nam châm',
    studentCausal: 'Đưa thanh nam châm lại gần Kim nam châm → Đầu đỏ (N) xoay về cực S, đầu xanh (S) xoay về cực N!',
    experimentContext: 'Khảo sát từ trường quanh nam châm bằng kim nam châm thử (Hình 19.1)'
  },
  {
    id: 'SYN-RHEO-CMP',
    source: 'dc-rheostat-20',
    target: 'compass-needle-stand',
    type: 'electromagnetic_induction',
    weight: 0.9,
    signalSpeed: 1.6,
    causalRule: 'Dòng điện chạy qua mạch điện và dây dẫn tạo ra từ trường xung quanh (thí nghiệm Oersted), làm lệch kim nam châm đặt gần mạch khỏi hướng Bắc – Nam',
    studentCausal: 'Đóng mạch điện có dòng chạy gần Kim nam châm → Kim lập tức xoay lệch khỏi hướng Bắc – Nam!',
    experimentContext: 'Thí nghiệm Oersted về tác dụng từ của dòng điện'
  },
  {
    id: 'SYN-FRK-RSB',
    source: 'acoustic-fork-rack',
    target: 'acoustic-resonance-box',
    type: 'mechanical_support',
    weight: 0.92,
    signalSpeed: 1.2,
    causalRule: 'Cắm âm thoa vào lỗ giữa hộp cộng hưởng, hộp gỗ rỗng cộng hưởng theo tần số của âm thoa làm âm to và rõ hơn',
    studentCausal: 'Cắm âm thoa vào hộp cộng hưởng → Âm thoa kêu to và rõ hơn hẳn!',
    experimentContext: 'Khuếch đại âm thanh bằng hộp cộng hưởng'
  },
  {
    id: 'SYN-MLT-FRK',
    source: 'acoustic-rubber-mallet',
    target: 'acoustic-fork-rack',
    type: 'mechanical_clamp',
    weight: 0.92,
    signalSpeed: 1.2,
    causalRule: 'Đầu búa cao su gõ chạm vào nhánh âm thoa trên giá để kích thích âm thoa dao động và phát ra âm thanh đúng tần số',
    studentCausal: 'Gõ búa cao su vào nhánh âm thoa → Âm thoa rung và phát ra âm thanh!',
    experimentContext: 'Gõ âm thoa bằng búa cao su'
  },
  {
    id: 'SYN-MIC-STAND',
    source: 'acoustic-microphone',
    target: 'acoustic-mic-stand',
    type: 'mechanical_clamp',
    weight: 0.92,
    signalSpeed: 1.1,
    causalRule: 'Ngàm kẹp chữ U của giá đỡ ôm giữ thân micro ở độ cao chuẩn đối diện nhánh âm thoa để thu sóng âm',
    studentCausal: 'Gắn micro vào ngàm chữ U của giá đỡ → Micro đứng vững đúng độ cao thu âm!',
    experimentContext: 'Cố định micro thu âm trên giá đỡ'
  },
  {
    id: 'SYN-MIC-OSC',
    source: 'acoustic-microphone',
    target: 'acoustic-oscilloscope',
    type: 'electrical_terminal',
    weight: 0.94,
    signalSpeed: 1.7,
    causalRule: 'Tín hiệu điện từ micro thu âm truyền vào cổng CH1 của dao động kí, màn hình CRT vẽ dạng sóng âm theo thời gian thực',
    studentCausal: 'Nối micro vào dao động kí → Màn hình vẽ sóng âm của âm thoa đang rung!',
    experimentContext: 'Hiển thị sóng âm bằng dao động kí'
  },
  {
    id: 'SYN-BNC-OSC',
    source: 'acoustic-bnc-cable',
    target: 'acoustic-oscilloscope',
    type: 'electrical_terminal',
    weight: 0.94,
    signalSpeed: 1.7,
    causalRule: 'Cáp BNC cắm vào cổng CH1 INPUT của dao động kí để truyền tín hiệu điện từ micro hoặc đầu đo vào màn hình CRT',
    studentCausal: 'Cắm cáp BNC vào cổng CH1 của dao động kí → Tín hiệu vào màn hình, sóng hiện lên!',
    experimentContext: 'Nối cáp BNC vào dao động kí'
  },

  // --- CÁC KHỚP NỐI NƠ-RON MỚI: CƠ HỌC / MẪU VẬT / CÂN ROBERVAL / MÔMEN LỰC ---
  {
    id: 'SYN-ERS-RBL',
    source: 'roberval-eraser',
    target: 'roberval-balance',
    type: 'mechanical_support',
    weight: 0.9,
    signalSpeed: 1.1,
    causalRule: 'Đặt cục tẩy lên đĩa cân Roberval để đo khối lượng bằng cách so sánh với quả cân chuẩn',
    studentCausal: 'Đặt cục tẩy lên đĩa cân Roberval → Cân xem cục tẩy nặng bao nhiêu gam!',
    experimentContext: 'Đo khối lượng cục tẩy bằng cân Roberval'
  },
  {
    id: 'SYN-CHK-RBL',
    source: 'roberval-chalk-box',
    target: 'roberval-balance',
    type: 'mechanical_support',
    weight: 0.9,
    signalSpeed: 1.1,
    causalRule: 'Đặt hộp phấn lên đĩa cân Roberval để đo khối lượng bằng cách so sánh với quả cân chuẩn',
    studentCausal: 'Đặt hộp phấn lên đĩa cân Roberval → Cân xem hộp phấn nặng bao nhiêu gam!',
    experimentContext: 'Đo khối lượng hộp phấn bằng cân Roberval'
  },
  {
    id: 'SYN-SMW-RBL',
    source: 'roberval-wood-block',
    target: 'roberval-balance',
    type: 'mechanical_support',
    weight: 0.9,
    signalSpeed: 1.1,
    causalRule: 'Đặt khối gỗ mẫu lên đĩa cân Roberval để đo khối lượng bằng cách so sánh với quả cân chuẩn',
    studentCausal: 'Đặt khối gỗ mẫu lên đĩa cân Roberval → Cân xem khối gỗ nặng bao nhiêu gam!',
    experimentContext: 'Đo khối lượng khối gỗ bằng cân Roberval'
  },
  {
    id: 'SYN-MYS-RBL',
    source: 'roberval-mystery-weight',
    target: 'roberval-balance',
    type: 'mechanical_support',
    weight: 0.9,
    signalSpeed: 1.1,
    causalRule: 'Đặt vật bí ẩn lên đĩa cân Roberval, học sinh tự thêm quả cân chuẩn cho tới khi thăng bằng để suy ra khối lượng chưa biết của vật',
    studentCausal: 'Đặt vật bí ẩn lên đĩa cân Roberval → Đoán xem vật nặng bao nhiêu gam!',
    experimentContext: 'Đo khối lượng vật chưa biết bằng cân Roberval'
  },
  {
    id: 'SYN-ERS-BAL',
    source: 'roberval-eraser',
    target: 'electronic-balance',
    type: 'mechanical_support',
    connectorId: 'CONN_BALANCE_PAN',
    weight: 0.9,
    signalSpeed: 1.1,
    causalRule: 'Đặt cục tẩy lên đĩa cân điện tử để đối chiếu khối lượng đo được với kết quả cân Roberval',
    studentCausal: 'Đặt cục tẩy lên cân điện tử → So sánh với kết quả cân Roberval!',
    experimentContext: 'Đối chiếu khối lượng bằng cân điện tử'
  },

  // --- CÁC KHỚP NỐI NƠ-RON MỚI: QUANG HỌC / DỤNG CỤ CƠ BẢN ---
  {
    id: 'SYN-RACK-CLAMP',
    source: 'test-tube-rack-6',
    target: 'wooden-test-tube-clamp',
    type: 'mechanical_support',
    weight: 0.9,
    signalSpeed: 1.1,
    causalRule: 'Giá giữ ống nghiệm thẳng đứng, kẹp gỗ gắp ống nghiệm ra khỏi giá để đun nóng trên đèn cồn rồi đặt trở lại giá',
    studentCausal: 'Dùng kẹp gỗ gắp ống nghiệm ra khỏi giá → Đun nóng rồi đặt trở lại giá!',
    experimentContext: 'Lấy ống nghiệm ra khỏi giá bằng kẹp gỗ'
  },
  {
    id: 'SYN-CLAMP-ALC',
    source: 'wooden-test-tube-clamp',
    target: 'alcohol-lamp',
    type: 'thermal_exchange',
    weight: 0.93,
    signalSpeed: 1.3,
    causalRule: 'Kẹp gỗ giữ ống nghiệm hơ nóng nghiêng trên ngọn lửa đèn cồn, miệng ống hướng ra xa người để đun chất trong ống',
    studentCausal: 'Dùng kẹp gỗ giữ ống nghiệm hơ trên đèn cồn → Đun nóng chất trong ống!',
    experimentContext: 'Đun nóng ống nghiệm bằng kẹp gỗ và đèn cồn'
  },
  {
    id: 'SYN-WGL-BAL',
    source: 'watch-glass-dish',
    target: 'electronic-balance',
    type: 'mechanical_support',
    connectorId: 'CONN_BALANCE_PAN',
    weight: 0.9,
    signalSpeed: 1.1,
    causalRule: 'Đặt đĩa thủy tinh lên đĩa cân điện tử để cân mẫu rắn trưng bày trên đĩa, ví dụ tinh thể muối sau phản ứng',
    studentCausal: 'Đặt đĩa thủy tinh lên cân điện tử → Cân mẫu rắn trưng bày trên đĩa!',
    experimentContext: 'Cân mẫu rắn trên đĩa thủy tinh'
  },
  {
    id: 'SYN-ROD-BKR250',
    source: 'glass-stirring-rod',
    target: 'beaker-250',
    type: 'mechanical_support',
    weight: 0.9,
    signalSpeed: 1.1,
    causalRule: 'Đũa thủy tinh khuấy dung dịch trong cốc 250ml giúp chất tan hòa tan nhanh và đều, đồng thời dẫn dòng khi rót',
    studentCausal: 'Dùng đũa thủy tinh khuấy dung dịch trong cốc → Muối tan nhanh và đều!',
    experimentContext: 'Khuấy dung dịch trong cốc bằng đũa thủy tinh'
  },
  {
    id: 'SYN-ROD-ERL',
    source: 'glass-stirring-rod',
    target: 'erlenmeyer-flask',
    type: 'mechanical_support',
    weight: 0.9,
    signalSpeed: 1.1,
    causalRule: 'Đũa thủy tinh khuấy dung dịch trong bình nón Erlenmeyer giúp hòa tan chất rắn hoặc trộn đều dung dịch phản ứng',
    studentCausal: 'Dùng đũa thủy tinh khuấy dung dịch trong bình nón → Dung dịch trộn đều!',
    experimentContext: 'Khuấy dung dịch trong bình nón bằng đũa thủy tinh'
  },
  {
    id: 'SYN-EVAP-TRP',
    source: 'evaporating-porcelain-dish',
    target: 'tripod-wire-gauze',
    type: 'mechanical_support',
    weight: 0.92,
    signalSpeed: 1.2,
    causalRule: 'Bát sứ cô cạn đặt trên kiềng 3 chân có lưới thép để đun trên đèn cồn, lưới thép tản nhiệt đều cho đáy bát',
    studentCausal: 'Đặt bát sứ cô cạn lên kiềng 3 chân → Chuẩn bị đun cô cạn dung dịch!',
    experimentContext: 'Đặt bát sứ lên kiềng để đun cô cạn'
  },
  {
    id: 'SYN-EVAP-ALC',
    source: 'evaporating-porcelain-dish',
    target: 'alcohol-lamp',
    type: 'thermal_exchange',
    weight: 0.93,
    signalSpeed: 1.3,
    causalRule: 'Đun bát sứ cô cạn trên ngọn lửa đèn cồn, nước trong dung dịch bay hơi hết để lại chất rắn trong bát',
    studentCausal: 'Đun bát sứ trên đèn cồn → Nước bay hơi hết, còn lại chất rắn!',
    experimentContext: 'Cô cạn dung dịch muối bằng bát sứ'
  },

  // --- CÁC KHỚP NỐI NƠ-RON MỚI: NỐI 6 NÚT CŨ VỐN TRƠ TRỌI TRONG MẠNG CŨ ---
  // (Yêu cầu của Tran 19:54 +07: mọi nút trong mạng đều phải có liên hệ.)
  {
    id: 'SYN-HCY-BAL',
    source: 'hollow-cylinder',
    target: 'electronic-balance',
    type: 'mechanical_support',
    connectorId: 'CONN_BALANCE_PAN',
    weight: 0.9,
    signalSpeed: 1.2,
    causalRule: 'Đặt ống trụ rỗng lên đĩa cân điện tử để cân khối lượng phục vụ xác định khối lượng riêng, tương tự ống trụ đặc',
    studentCausal: 'Cân ống trụ rỗng → Biết khối lượng m để tính D = m / V',
    experimentContext: 'Xác định khối lượng riêng của vật rắn'
  },
  {
    id: 'SYN-HCY-GCY',
    source: 'hollow-cylinder',
    target: 'graduated-cylinder',
    type: 'submersion',
    connectorId: 'CONN_CYLINDER_APERTURE',
    weight: 0.95,
    signalSpeed: 1.5,
    causalRule: 'Thả ống trụ rỗng chìm vào ống đong chứa nước làm dâng cột chất lỏng đúng bằng thể tích của ống',
    studentCausal: 'Thả ống trụ rỗng chìm vào nước → Cột nước dâng lên đúng bằng thể tích của ống',
    experimentContext: 'Đo thể tích vật rắn bằng ống đong'
  },
  {
    id: 'SYN-STP-CAR',
    source: 'stopwatch',
    target: 'rolls-royce-phantom',
    type: 'mechanical_rail',
    weight: 0.92,
    signalSpeed: 1.3,
    causalRule: 'Dùng đồng hồ bấm giây đo thời gian xe mô hình chạy hết một đoạn đường thẳng để tính vận tốc trung bình v = s / t',
    studentCausal: 'Bấm đồng hồ khi thả xe, dừng khi xe tới đích → Tính ra vận tốc của xe!',
    experimentContext: 'Đo vận tốc xe mô hình bằng đồng hồ bấm giây'
  },
  {
    id: 'SYN-RST-ERL',
    source: 'retort-stand',
    target: 'erlenmeyer-flask',
    type: 'mechanical_clamp',
    weight: 0.93,
    signalSpeed: 1.2,
    causalRule: 'Kẹp của giá đỡ giữ cổ bình nón Erlenmeyer cố định khi đun nóng hoặc khi làm phản ứng trong bình',
    studentCausal: 'Kẹp giá đỡ giữ cổ bình nón → Bình đứng vững khi đun nóng!',
    experimentContext: 'Giữ bình nón bằng giá đỡ khi đun nóng'
  },
  {
    id: 'SYN-RST-DST',
    source: 'retort-stand',
    target: 'distillation-flask',
    type: 'mechanical_clamp',
    weight: 0.93,
    signalSpeed: 1.2,
    causalRule: 'Kẹp của giá đỡ giữ cổ bình cầu chưng cất cố định khi đun nóng để chưng cất rượu',
    studentCausal: 'Kẹp giá đỡ giữ cổ bình cầu → Bình đứng vững khi đun chưng cất!',
    experimentContext: 'Giữ bình cầu chưng cất bằng giá đỡ'
  },
  {
    id: 'SYN-WGT-DYN5N',
    source: 'calibration-weight',
    target: 'spring-dynamometer-stb-5n',
    type: 'mechanical_hook',
    weight: 0.92,
    signalSpeed: 1.2,
    causalRule: 'Treo quả cân chuẩn lên móc dưới lực kế lò xo 5N để kiểm chứng P = 10·m',
    studentCausal: 'Treo quả cân lên móc lực kế 5N → Số chỉ lực kế tăng đúng bằng trọng lượng quả cân!',
    experimentContext: 'Kiểm chứng lực kế bằng quả cân chuẩn'
  },
  {
    id: 'SYN-CYL-DYN5N',
    source: 'solid-cylinder',
    target: 'spring-dynamometer-stb-5n',
    type: 'mechanical_hook',
    weight: 0.94,
    signalSpeed: 1.2,
    causalRule: 'Treo mẫu vật hình trụ lên móc lực kế lò xo 5N để đo trọng lượng P1 ngoài không khí',
    studentCausal: 'Treo vật trụ vào lực kế 5N → Đọc trọng lượng P1 ngoài không khí!',
    experimentContext: 'Đo trọng lượng ngoài không khí'
  },
  {
    id: 'SYN-DYN5N-BKR',
    source: 'spring-dynamometer-stb-5n',
    target: 'beaker-250',
    type: 'buoyancy_force',
    weight: 0.95,
    signalSpeed: 1.3,
    causalRule: 'Nhúng vật đang treo trên lực kế 5N chìm trong cốc nước để đo lực đẩy Archimedes F_A = P1 - P2',
    studentCausal: 'Nhúng vật treo trên lực kế 5N vào nước → Số chỉ giảm xuống vì có lực đẩy Archimedes!',
    experimentContext: 'Khảo sát lực đẩy Archimedes'
  },
  {
    id: 'SYN-WDB-DYN5N',
    source: 'friction-wood-block',
    target: 'spring-dynamometer-stb-5n',
    type: 'mechanical_hook',
    weight: 0.93,
    signalSpeed: 1.2,
    causalRule: 'Móc lực kế lò xo 5N vào khối gỗ để kéo trượt đều trên mặt bàn, đo độ lớn lực ma sát trượt',
    studentCausal: 'Móc lực kế kéo khối gỗ trượt đều → Số chỉ lực kế bằng lực ma sát trượt!',
    experimentContext: 'Đo lực ma sát trượt bằng lực kế 5N'
  },
  {
    id: 'SYN-PWT-TRQ',
    source: 'pascal-weight-100g',
    target: 'moment-torque-stand',
    type: 'mechanical_hook',
    weight: 0.92,
    signalSpeed: 1.2,
    causalRule: 'Treo quả nặng chuẩn 100g lên hai cánh tay đòn của giá đỡ mômen lực để khảo sát cân bằng M1 = M2',
    studentCausal: 'Treo quả nặng lên tay đòn cân mômen → Thanh cân bằng khi F1·d1 = F2·d2!',
    experimentContext: 'Khảo sát quy tắc mômen lực'
  },
  {
    id: 'SYN-FEROD-AGNO3',
    source: 'bent-iron-rod',
    target: 'reagent-bottle-agno3-400',
    type: 'submersion',
    weight: 0.91,
    signalSpeed: 1.2,
    causalRule: 'Thanh sắt uốn cong tác dụng với dung dịch AgNO₃ tạo muối sắt(II) nitrat và kết tủa bạc bám trên thanh sắt',
    studentCausal: 'Nhúng thanh sắt vào dung dịch AgNO₃ → Bạc kết tủa bám trắng xám lên thanh sắt!',
    experimentContext: 'Khảo sát phản ứng kim loại Fe với muối AgNO₃'
  },
  {
    id: 'SYN-FEROD-BKR100',
    source: 'bent-iron-rod',
    target: 'beaker-bomex-100',
    type: 'submersion',
    weight: 0.9,
    signalSpeed: 1.1,
    causalRule: 'Đặt thanh sắt uốn cong vào cốc thủy tinh 100ml BOMEX chứa dung dịch muối hoặc axit để quan sát phản ứng',
    studentCausal: 'Thả thanh sắt vào cốc 100ml → Quan sát bọt khí hoặc kết tủa kim loại!',
    experimentContext: 'Nhúng thanh sắt vào dung dịch trong cốc 100ml'
  },
  {
    id: 'SYN-PD-MIC',
    source: 'petri-dish',
    target: 'microscope',
    type: 'microscopy_dock',
    weight: 0.9,
    signalSpeed: 1.1,
    causalRule: 'Đặt mẫu vật sinh học từ đĩa Petri lên lam kính để quan sát tế bào và cấu trúc vi thể qua kính hiển vi',
    studentCausal: 'Chuyển mẫu vật từ đĩa Petri lên kính hiển vi → Quan sát rõ cấu trúc tế bào!',
    experimentContext: 'Quan sát mẫu sinh học trên kính hiển vi'
  },
  {
    id: 'SYN-OPL-CONV',
    source: 'optical-beam-lamp',
    target: 'optic-lens-converging',
    type: 'optical_refraction',
    weight: 0.94,
    signalSpeed: 1.5,
    causalRule: 'Chiếu chùm sáng song song từ đèn chiếu quang học qua thấu kính hội tụ để quan sát chùm tia ló hội tụ tại tiêu điểm',
    studentCausal: 'Chiếu chùm tia qua thấu kính hội tụ → Các tia sáng giao nhau tại một điểm tiêu điểm!',
    experimentContext: 'Khảo sát chùm sáng qua thấu kính hội tụ'
  },
  {
    id: 'SYN-OPL-OPT',
    source: 'optical-beam-lamp',
    target: 'optical-lens',
    type: 'optical_alignment',
    weight: 0.92,
    signalSpeed: 1.4,
    causalRule: 'Chiếu chùm sáng từ đèn chiếu qua thấu kính trên đế trượt quang học để minh họa đường truyền tia sáng',
    studentCausal: 'Chiếu đèn qua thấu kính đế trượt → Quan sát rõ sự hội tụ của chùm tia!',
    experimentContext: 'Chiếu chùm tia qua thấu kính đế trượt'
  },
  {
    id: 'SYN-LASER3-OPT',
    source: 'laser-3beam-source',
    target: 'optical-lens',
    type: 'optical_refraction',
    weight: 0.94,
    signalSpeed: 1.5,
    causalRule: 'Ba tia laser song song truyền qua thấu kính hội tụ trên đế trượt quang học bị khúc xạ và giao nhau tại tiêu điểm chính F',
    studentCausal: 'Chiếu 3 tia laser qua thấu kính đế trượt → Ba tia hội tụ tại đúng tiêu điểm F!',
    experimentContext: 'Đo tiêu cự thấu kính bằng đèn laser 3 tia'
  },
  {
    id: 'SYN-NWB-CONV',
    source: 'narrow-wide-beam-kit',
    target: 'optic-lens-converging',
    type: 'optical_refraction',
    weight: 0.94,
    signalSpeed: 1.5,
    causalRule: 'Bộ đèn tạo chùm sáng hẹp – rộng chiếu chùm tia song song qua thấu kính hội tụ trên nền giấy A3 giúp thấy rõ vết tia ló hội tụ',
    studentCausal: 'Chiếu bộ đèn 3 khe qua thấu kính hội tụ trên giấy A3 → Thấy rõ vết tia hội tụ!',
    experimentContext: 'Tạo chùm sáng hẹp – rộng qua thấu kính hội tụ'
  },
  {
    id: 'SYN-NWB-PRISM',
    source: 'narrow-wide-beam-kit',
    target: 'optic-prism-60',
    type: 'optical_refraction',
    weight: 0.92,
    signalSpeed: 1.5,
    causalRule: 'Chiếu chùm tia sáng hẹp từ tấm 1 khe qua lăng kính tam giác 60° trên nền giấy A3 để quan sát sự lệch tia sáng',
    studentCausal: 'Chiếu chùm sáng hẹp qua lăng kính trên giấy A3 → Tia sáng bị lệch về phía đáy lăng kính!',
    experimentContext: 'Quan sát khúc xạ chùm tia hẹp qua lăng kính'
  }
];

// -------------------------------------------------------------
// 3. BÀI THỰC HÀNH CÓ TIẾN TRÌNH TỪNG BƯỚC (STEP-BY-STEP FLOWS)
// -------------------------------------------------------------
export const EXPERIMENT_MACRO_CLUSTERS: ExperimentMacroCluster[] = [
  {
    id: 'EXP-ARCHIMEDES',
    title: 'Lực đẩy Archimedes (Bài 17 — KHTN 8)',
    subject: 'Cơ học',
    grade: 'KHTN 8',
    gradeCode: 'grade8',
    deviceIds: ['electronic-balance', 'graduated-cylinder', 'overflow-can', 'spring-dynamometer-stb-5n', 'solid-cylinder', 'beaker-250', 'water-dispenser'],
    description: 'Đo trọng lượng vật trong không khí và khi nhúng chìm trong nước. Chứng minh độ lớn lực đẩy Archimedes đúng bằng trọng lượng phần nước bị vật chiếm chỗ.',
    studentGoal: 'Tại sao khi nhúng một vật vào nước ta lại cảm thấy vật nhẹ hơn?',
    coreEquation: 'F_A = P_{\\text{khí}} - P_{\\text{nước}} = \\rho \\cdot g \\cdot V',
    sgkFormula: 'Độ giảm trọng lượng = Trọng lượng nước tràn ra (F_A = P1 - P2)',
    steps: [
      {
        stepNumber: 1,
        title: 'Bước 1: Đo trọng lượng vật ngoài không khí (P1)',
        instruction: 'Dùng lực kế lò xo 5N móc vào mẫu vật hình trụ nhôm và đọc số chỉ P1 ngoài không khí.',
        activeDeviceIds: ['solid-cylinder', 'spring-dynamometer-stb-5n'],
        activeSynapseIds: ['SYN-CYL-DYN5N'],
        focusNote: 'Ví dụ số chỉ P1 = 2.0 Newton.'
      },
      {
        stepNumber: 2,
        title: 'Bước 2: Nạp nước đầy bình tràn Eureka',
        instruction: 'Mở van bình cấp nước rót vào bình tràn cho tới khi nước vừa chớm tràn qua vòi xả nghiêng.',
        activeDeviceIds: ['water-dispenser', 'overflow-can'],
        activeSynapseIds: ['SYN-WDP-OVF'],
        focusNote: 'Chờ cho giọt nước cuối cùng ngừng chảy thì đặt cốc hứng dưới miệng vòi.'
      },
      {
        stepNumber: 3,
        title: 'Bước 3: Nhúng vật chìm vào nước và hứng nước tràn',
        instruction: 'Nhúng từ từ vật đang treo trên lực kế 5N vào bình tràn. Đọc số chỉ P2 trên lực kế và hứng toàn bộ nước tràn vào cốc.',
        activeDeviceIds: ['spring-dynamometer-stb-5n', 'solid-cylinder', 'overflow-can', 'beaker-250'],
        activeSynapseIds: ['SYN-DYN5N-BKR', 'SYN-OVF-BKR'],
        focusNote: 'Số chỉ lực kế giảm xuống còn P2 = 1.3 N (Nhẹ hơn 0.7 N!).'
      },
      {
        stepNumber: 4,
        title: 'Bước 4: Cân lượng nước tràn để đối chiếu',
        instruction: 'Đem cốc nước tràn đặt lên cân điện tử. Khối lượng nước tràn ra có trọng lượng đúng bằng 0.7 N!',
        activeDeviceIds: ['beaker-250', 'electronic-balance'],
        activeSynapseIds: ['SYN-BKR-BAL'],
        focusNote: 'Kết luận: Lực đẩy Archimedes đúng bằng trọng lượng nước bị chiếm chỗ!'
      }
    ]
  },
  {
    id: 'EXP-CHEM-POUR-CU-AGNO3',
    title: 'Phản ứng Cu + AgNO₃ — KHTN 9, Bài 19',
    subject: 'Hóa học',
    grade: 'KHTN 8',
    gradeCode: 'grade8',
    deviceIds: ['beaker-bomex-100', 'reagent-bottle-agno3-400', 'copper-wire-ring-3g', 'electronic-balance'],
    description: 'Sử dụng cốc đong thủy tinh 100ml BOMEX rỗng, kéo lọ hóa chất AgNO₃ 0,1M vào chốt bắt dính để nhập chính xác thể tích (ml) hoặc khối lượng (g) muốn rót, sau đó khảo sát phản ứng của vòng dây đồng Cu (M=64). (Phần đong rót vào cốc thuộc KHTN 8, Bài 1.)',
    studentGoal: 'Làm thế nào để lấy chính xác một lượng dung dịch hóa chất (theo ml hoặc gam) vào cốc đong 100ml và quan sát phản ứng của đồng với muối bạc?',
    coreEquation: '\\text{Cu} + 2\\text{AgNO}_3 \\rightarrow \\text{Cu(NO}_3)_2 + 2\\text{Ag}\\downarrow',
    sgkFormula: 'Rót dung dịch theo thể tích (ml) / khối lượng (g) và nhúng vòng đồng Cu (M=64)',
    steps: [
      {
        stepNumber: 1,
        title: 'Bước 1: Chuẩn bị Cốc đong thủy tinh 100ml rỗng (0 ml)',
        instruction: 'Đặt Cốc đong thí nghiệm thủy tinh 100ml (BOMEX) lên bàn thí nghiệm. Ban đầu cốc hoàn toàn rỗng (0 ml).',
        activeDeviceIds: ['beaker-bomex-100', 'electronic-balance'],
        activeSynapseIds: ['SYN-BKR100-BAL'],
        focusNote: 'Có thể đặt cốc 100ml rỗng lên cân điện tử và nhấn TARE để trừ bì vỏ cốc.'
      },
      {
        stepNumber: 2,
        title: 'Bước 2: Kéo lọ hóa chất vào Chốt bắt dính & Nhập lượng rót',
        instruction: 'Kéo lọ AgNO₃ 0,1M lại gần miệng cốc 100ml cho đến khi chốt bắt dính hút vào rồi thả chuột. Nhập thể tích (ví dụ 40 ml) hoặc khối lượng (40 g) vào khung và nhấn OK.',
        activeDeviceIds: ['reagent-bottle-agno3-400', 'beaker-bomex-100'],
        activeSynapseIds: ['SYN-AGNO3-BKR100'],
        focusNote: 'Dòng dung dịch sẽ tự động rót mượt mà vào cốc 100ml đúng số ml/g bạn đã nhập!'
      },
      {
        stepNumber: 3,
        title: 'Bước 3: Cân mẫu vòng dây đồng nguyên chất Cu (M=64)',
        instruction: 'Đặt mẫu vòng dây đồng Cu lên cân điện tử để xác nhận khối lượng ban đầu m = 3,00g (khối lượng mol M = 64).',
        activeDeviceIds: ['copper-wire-ring-3g', 'electronic-balance'],
        activeSynapseIds: ['SYN-CU-BAL'],
        focusNote: 'Vòng dây đồng có màu đỏ gạch ánh kim đặc trưng và đường kính gọn dễ lọt lòng cốc 100ml.'
      },
      {
        stepNumber: 4,
        title: 'Bước 4: Thả vòng dây đồng Cu vào cốc đong 100ml chứa AgNO₃',
        instruction: 'Kéo thả vòng dây đồng Cu vào lòng cốc đong 100ml vừa rót dung dịch AgNO₃ 0,1M và quan sát sự đổi màu.',
        activeDeviceIds: ['copper-wire-ring-3g', 'beaker-bomex-100', 'reagent-bottle-agno3-400'],
        activeSynapseIds: ['SYN-CU-BKR100', 'SYN-CU-AGNO3'],
        focusNote: 'Kim loại Bạc (Ag) kết tủa bám trắng xám lên vòng đồng và dung dịch dần chuyển màu xanh lam!'
      }
    ]
  },
  {
    id: 'EXP-THERMAL-ICE-BOILING',
    title: 'Các thể của chất và sự chuyển thể — KHTN 6, Bài 10',
    subject: 'Nhiệt học',
    grade: 'KHTN 6',
    gradeCode: 'grade6',
    deviceIds: ['ice-cubes-tray', 'thermal-heating-vessel', 'tripod-wire-gauze', 'alcohol-lamp', 'thermometer'],
    description: 'Đun nóng các viên nước đá tinh khiết trong bình thủy tinh chịu nhiệt đặt trên kiềng sắt và lưới tản nhiệt, theo dõi nhiệt độ ở 0°C và 100°C.',
    studentGoal: 'Trong suốt thời gian nước đá đang nóng chảy và khi nước đang sôi, nhiệt độ của nước có thay đổi không?',
    coreEquation: 't_{\\text{nc}} = 0^\\circ\\text{C}, \\quad t_{\\text{sôi}} = 100^\\circ\\text{C}',
    sgkFormula: 'Nước đá tan ở 0°C và nước sôi ở 100°C (nhiệt độ giữ không đổi khi đang chuyển thể)',
    steps: [
      {
        stepNumber: 1,
        title: 'Bước 1: Cho nước đá viên vào bình đun chịu nhiệt',
        instruction: 'Lấy các viên nước đá từ khay (-5°C) bỏ vào bình thủy tinh chịu nhiệt 250ml và cắm nhiệt kế vào bình.',
        activeDeviceIds: ['ice-cubes-tray', 'thermal-heating-vessel', 'thermometer'],
        activeSynapseIds: ['SYN-ICE-THV', 'SYN-THM-THV'],
        focusNote: 'Đầu bầu nhiệt kế phải ngập trong phần nước đá.'
      },
      {
        stepNumber: 2,
        title: 'Bước 2: Đặt bình lên kiềng sắt và châm lửa đèn cồn',
        instruction: 'Đặt bình lên lưới tản nhiệt của kiềng 3 chân, đặt đèn cồn bên dưới và bật lửa đun nóng.',
        activeDeviceIds: ['thermal-heating-vessel', 'tripod-wire-gauze', 'alcohol-lamp'],
        activeSynapseIds: ['SYN-THV-TRP', 'SYN-ALC-TRP'],
        focusNote: 'Quan sát ở 0°C: Nước đá bắt đầu tan và nhiệt độ giữ nguyên ở 0°C cho tới khi tan hết!'
      },
      {
        stepNumber: 3,
        title: 'Bước 3: Theo dõi nước nóng lên và sôi ở 100°C',
        instruction: 'Sau khi đá tan hết thành nước lỏng, tiếp tục đun cho tới khi bọt khí nổi lên ồ ạt trên mặt thoáng.',
        activeDeviceIds: ['thermal-heating-vessel', 'thermometer', 'alcohol-lamp'],
        activeSynapseIds: ['SYN-THM-THV', 'SYN-ALC-TRP'],
        focusNote: 'Khi nước đang sôi mạnh, vạch nhiệt kế dừng lại ở đúng 100°C!'
      }
    ]
  },
  {
    id: 'EXP-PASCAL-HYDRAULIC',
    title: 'Áp suất chất lỏng. Áp suất khí quyển (Bài 16 — KHTN 8)',
    subject: 'Cơ học',
    grade: 'KHTN 8',
    gradeCode: 'grade8',
    deviceIds: ['pascal-hydraulic-press', 'pascal-weight-100g', 'electronic-balance'],
    description: 'Khảo sát sự truyền áp suất trong chất lỏng bằng bình thông nhau có 2 pít-tông tiết diện S₁ = 2·S₂ và các quả nặng chuẩn 100g.',
    studentGoal: 'Vì sao dùng tay ấn nhẹ vào pít-tông nhỏ của kích thủy lực lại nâng được cả chiếc ô tô nặng hàng tấn?',
    coreEquation: 'p_1 = p_2 \\Leftrightarrow \\frac{F_1}{S_1} = \\frac{F_2}{S_2}',
    sgkFormula: 'Nhánh lớn có diện tích gấp mấy lần nhánh nhỏ thì lực nâng lớn gấp bấy nhiêu lần',
    steps: [
      {
        stepNumber: 1,
        title: 'Bước 1: Đặt quả nặng 100g lên pít-tông nhỏ S₂',
        instruction: 'Kéo thả 1 quả nặng chuẩn 100g (1N) đặt lên đĩa pít-tông nhỏ S₂ bên phải của máy nén Pascal.',
        activeDeviceIds: ['pascal-weight-100g', 'pascal-hydraulic-press'],
        activeSynapseIds: ['SYN-PWT-PAS'],
        focusNote: 'Áp suất truyền qua chất lỏng đẩy pít-tông lớn S₁ bên trái dâng cao lên.'
      },
      {
        stepNumber: 2,
        title: 'Bước 2: Đặt 2 quả nặng 100g lên pít-tông lớn S₁ để cân bằng',
        instruction: 'Đặt tiếp 2 quả nặng 100g (tổng 200g = 2N) lên đĩa pít-tông lớn S₁ (có diện tích gấp đôi S₂).',
        activeDeviceIds: ['pascal-weight-100g', 'pascal-hydraulic-press'],
        activeSynapseIds: ['SYN-PWT-PAS'],
        focusNote: 'Hai pít-tông trở lại vị trí cân bằng ngang nhau vì F₁/S₁ = 2N / 2S₂ = 1N / S₂!'
      }
    ]
  },
  {
    id: 'EXP-DC-CIRCUIT-OHM',
    title: 'Mạch điện một chiều, Ampe kế, Vôn kế & Biến trở — Bài 25 (KHTN 8) & Bài 11 (KHTN 9)',
    subject: 'Điện từ học',
    grade: 'KHTN 8',
    gradeCode: 'grade8',
    deviceIds: ['dc-battery-holder', 'dc-con-o-battery', 'dc-knife-switch', 'dc-rheostat-20', 'dc-ammeter', 'dc-light-bulb-126', 'dc-voltmeter', 'dc-resistor'],
    description: 'Lắp mạch điện một chiều gồm nguồn 2 pin Con Ó 3V, cầu dao K, biến trở con chạy 20Ω, điện trở mẫu / bóng đèn, Ampe kế mắc nối tiếp và Vôn kế mắc song song.',
    studentGoal: 'Làm thế nào để đo cường độ dòng điện, hiệu điện thế và điều chỉnh độ sáng của bóng đèn trong mạch điện?',
    coreEquation: 'I = \\frac{U}{R_{\\text{đèn}} + R_b}',
    sgkFormula: 'Ampe kế mắc nối tiếp đo dòng điện (A), Vôn kế mắc song song đo hiệu điện thế (V)',
    steps: [
      {
        stepNumber: 1,
        title: 'Bước 1: Lắp 2 viên Pin đại Con Ó 1,5V vào đế pin',
        instruction: 'Kéo 2 viên pin đại Con Ó 1,5V lắp vào khay của giá đỡ pin để tạo nguồn điện một chiều 3,0V.',
        activeDeviceIds: ['dc-con-o-battery', 'dc-battery-holder'],
        activeSynapseIds: ['SYN-BAT-HLD'],
        focusNote: 'Hai pin mắc nối tiếp cho hiệu điện thế tổng cộng U = 1,5V + 1,5V = 3,0V.'
      },
      {
        stepNumber: 2,
        title: 'Bước 2: Mắc nối tiếp Cầu dao K, Biến trở, Ampe kế và Bóng đèn',
        instruction: 'Mắc nối tiếp nguồn pin với cầu dao K (đang mở), biến trở con chạy 20Ω, Ampe kế và bóng đèn dây tóc.',
        activeDeviceIds: ['dc-battery-holder', 'dc-knife-switch', 'dc-rheostat-20', 'dc-ammeter', 'dc-light-bulb-126'],
        activeSynapseIds: ['SYN-HLD-SWK', 'SYN-SWK-RHEO', 'SYN-RHEO-AMM', 'SYN-AMM-BLB'],
        focusNote: 'Ampe kế phải mắc nối tiếp sao cho dòng điện đi vào chốt (+) và đi ra chốt (-).'
      },
      {
        stepNumber: 3,
        title: 'Bước 3: Mắc song song Vôn kế và đóng Cầu dao K',
        instruction: 'Mắc Vôn kế song song với hai đầu bóng đèn, sau đó đóng cầu dao K và kéo con chạy biến trở để quan sát.',
        activeDeviceIds: ['dc-knife-switch', 'dc-rheostat-20', 'dc-ammeter', 'dc-light-bulb-126', 'dc-voltmeter'],
        activeSynapseIds: ['SYN-BLB-VLT', 'SYN-HLD-BLB'],
        focusNote: 'Khi giảm điện trở biến trở, kim Ampe kế và Vôn kế đều tăng lên và bóng đèn sáng rực!'
      }
    ]
  },
  {
    id: 'EXP-FARADAY-INDUCTION',
    title: 'Cảm ứng điện từ. Nguyên tắc tạo ra dòng điện xoay chiều (Bài 14 — KHTN 9)',
    subject: 'Điện từ học',
    grade: 'KHTN 9',
    gradeCode: 'grade9',
    deviceIds: ['induction-coil', 'galvanometer'],
    description: 'Chuyển động tương đối giữa thanh nam châm và cuộn dây dẫn kín làm biến thiên từ thông, sinh ra dòng điện cảm ứng làm sáng 2 đèn LED đổi màu.',
    studentGoal: 'Làm thế nào để tạo ra dòng điện mà không cần đến pin hay ắc-quy?',
    coreEquation: '\\mathcal{E}_c = -N \\frac{\\Delta \\Phi}{\\Delta t}',
    sgkFormula: 'Di chuyển nam châm gần hoặc xa cuộn dây làm kim điện kế lệch',
    steps: [
      {
        stepNumber: 1,
        title: 'Bước 1: Nối cuộn dây với điện kế nhạy',
        instruction: 'Cắm 2 đầu dây của cuộn cảm vào 2 cọc đo của điện kế vạch 0 ở giữa.',
        activeDeviceIds: ['induction-coil', 'galvanometer'],
        activeSynapseIds: ['SYN-COIL-GLV'],
        focusNote: 'Khi nam châm đứng yên, kim điện kế chỉ số 0 (không có dòng điện).'
      },
      {
        stepNumber: 2,
        title: 'Bước 2: Đẩy nhanh cực Bắc nam châm vào lòng cuộn dây',
        instruction: 'Cầm thanh nam châm đưa nhanh vào trong lòng cuộn dây.',
        activeDeviceIds: ['induction-coil', 'galvanometer'],
        activeSynapseIds: ['SYN-COIL-GLV'],
        focusNote: 'Kim điện kế lập tức lệch sang phải và đèn LED đỏ lóe sáng!'
      },
      {
        stepNumber: 3,
        title: 'Bước 3: Rút thanh nam châm ra khỏi cuộn dây',
        instruction: 'Rút nhanh thanh nam châm ra khỏi cuộn dây theo chiều ngược lại.',
        activeDeviceIds: ['induction-coil', 'galvanometer'],
        activeSynapseIds: ['SYN-COIL-GLV'],
        focusNote: 'Kim điện kế đổi chiều lệch sang trái và đèn LED xanh lóe sáng!'
      }
    ]
  },
  {
    id: 'EXP-CELL-MICROSCOPY',
    title: 'Quan sát Tế bào Kính hiển vi 3D — Bài 21 (KHTN 6)',
    subject: 'Sinh học',
    grade: 'KHTN 6',
    gradeCode: 'grade6',
    deviceIds: ['microscope', 'petri-dish'],
    description: 'Điều chỉnh ốc sơ cấp và vi cấp để hội tụ trường nhìn vào lớp tế bào biểu bì hoặc tiêu bản mẫu sinh học trên đĩa Petri.',
    studentGoal: 'Tế bào sinh vật có hình dạng như thế nào dưới độ phóng đại hàng trăm lần?',
    coreEquation: 'M_{\\text{tổng}} = M_{\\text{thị}} \\times M_{\\text{vật}}',
    sgkFormula: 'Độ phóng đại = Thị kính 10x × Vật kính 40x = 400 lần',
    steps: [
      {
        stepNumber: 1,
        title: 'Bước 1: Đặt lam kính tiêu bản lên bàn sa trượt',
        instruction: 'Lấy mẫu từ đĩa Petri lên lam kính và kẹp vào giữa ngàm giữ trên bàn kính hiển vi.',
        activeDeviceIds: ['microscope', 'petri-dish'],
        activeSynapseIds: ['SYN-PD-MIC'],
        focusNote: 'Căn cho mẫu vật nằm ngay tâm lỗ tròn chiếu sáng bên dưới.'
      },
      {
        stepNumber: 2,
        title: 'Bước 2: Chỉnh ốc sơ cấp (ốc to) lấy nét sơ bộ',
        instruction: 'Vặn ốc sơ cấp từ từ nâng bàn kính lên cho đến khi nhìn thấy hình dạng tế bào mờ mờ.',
        activeDeviceIds: ['microscope'],
        activeSynapseIds: [],
        focusNote: 'Quan sát từ bên ngoài để vật kính không chạm vào vỡ lam kính!'
      },
      {
        stepNumber: 3,
        title: 'Bước 3: Chỉnh ốc vi cấp (ốc nhỏ) làm sắc nét tế bào',
        instruction: 'Vặn nhẹ ốc vi cấp tinh chỉnh để thấy rõ màng tế bào, tế bào chất và nhân tế bào.',
        activeDeviceIds: ['microscope'],
        activeSynapseIds: [],
        focusNote: 'Quan sát rõ cấu trúc màng tế bào, tế bào chất và nhân tế bào!'
      }
    ]
  },
  {
    id: 'EXP-FE-CL2',
    title: 'Sắt cháy trong khí clo tạo sắt(III) clorua — KHTN 9, Bài 18 (Hình 18.4)',
    subject: 'Hóa học',
    grade: 'KHTN 9',
    gradeCode: 'grade9',
    deviceIds: ['iron-wire-coil', 'alcohol-lamp'],
    description: 'Dây sắt quấn hình lò xo được đốt nóng đỏ trên đèn cồn tạo nhiệt độ cao cho sắt cháy.',
    studentGoal: 'Vì sao dây sắt nóng đỏ cháy mãnh liệt trong khí clo và tạo khói nâu đỏ?',
    coreEquation: '2\\text{Fe} + 3\\text{Cl}_2 \\rightarrow 2\\text{FeCl}_3',
    sgkFormula: 'SGK KHTN 9 Bài 18, Hình 18.4: dây sắt nóng đỏ cháy trong khí clo',
    steps: [
      {
        stepNumber: 1,
        title: 'Bước 1: Chuẩn bị an toàn',
        instruction: 'Bật nút bảo hộ (kính bảo hộ, găng tay) trên giao diện.',
        activeDeviceIds: [],
        activeSynapseIds: [],
        focusNote: 'Không chạm tay trực tiếp vào dây sắt nóng đỏ.'
      },
      {
        stepNumber: 2,
        title: 'Bước 2: Chuẩn bị dây sắt cuộn lò xo',
        instruction: 'Chuẩn bị dây sắt đã quấn hình lò xo, đầu dây có gắn một mẩu than nhỏ để tạo đủ nhiệt cho sắt cháy.',
        activeDeviceIds: ['iron-wire-coil'],
        activeSynapseIds: [],
        focusNote: 'Mẩu than cháy trước tạo đủ nhiệt để sắt bắt đầu cháy.'
      },
      {
        stepNumber: 3,
        title: 'Bước 3: Đốt nóng đỏ dây sắt trên đèn cồn',
        instruction: 'Đưa dây sắt lên ngọn lửa đèn cồn và đun nóng tới khi dây nóng đỏ, mẩu than ở đầu dây cháy sáng.',
        activeDeviceIds: ['iron-wire-coil', 'alcohol-lamp'],
        activeSynapseIds: ['SYN-WIR-ALC'],
        focusNote: 'Giữ khoảng cách an toàn khi đốt nóng dây sắt.'
      }
    ]
  }
];

export interface NodeContextFormula {
  /** Tên bài học của phương trình (để phân biệt khi một thiết bị dùng chung cho nhiều bài). */
  experimentTitle: string;
  /** Phương trình trọng tâm của bài (dạng LaTeX như coreEquation). */
  formula: string;
}

/**
 * Phương trình hiển thị trong bảng chi tiết của một nút nơ-ron — theo
 * NGỮ CẢNH bài đang chọn (sửa lỗi Preview 03/12: lọ natri hiện sai
 * phương trình trong bài Na+H₂O, vì nút `chemical-bottle-na-metal` chỉ
 * ghi một công thức riêng `2Na + Cl₂ → 2NaCl` của bài Na+Cl₂).
 *
 * - Đang chọn một bài mà nút thuộc bài đó → chỉ phương trình của bài đó
 *   (VD: lọ natri trong bài Na+H₂O hiện `2Na + 2H₂O → 2NaOH + H₂↑`).
 * - Không chọn bài mà nút dùng chung cho nhiều bài có phương trình khác
 *   nhau → liệt kê tất cả (mỗi phương trình kèm tên bài).
 * - Còn lại → [] (modal dùng công thức riêng của nút như cũ — giữ nguyên
 *   các định luật/công thức riêng của từng thiết bị, VD: thước cặp,
 *   lực kế).
 */
export function resolveNodeContextFormulas(
  nodeId: string,
  selectedExperimentId: string | null,
): NodeContextFormula[] {
  const clusters = EXPERIMENT_MACRO_CLUSTERS.filter(
    (c) => c.deviceIds.includes(nodeId) && c.coreEquation,
  );
  if (selectedExperimentId) {
    const current = clusters.find((c) => c.id === selectedExperimentId);
    if (current) return [{ experimentTitle: current.title, formula: current.coreEquation }];
    return [];
  }
  const seen = new Set<string>();
  const entries: NodeContextFormula[] = [];
  for (const c of clusters) {
    if (!seen.has(c.coreEquation)) {
      seen.add(c.coreEquation);
      entries.push({ experimentTitle: c.title, formula: c.coreEquation });
    }
  }
  return entries.length > 1 ? entries : [];
}

