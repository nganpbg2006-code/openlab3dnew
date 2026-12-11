/**
 * Validator & Default Sample Registry for "Khoa học trong đời sống" (Science in Life)
 * OpenLab 3D — 7-Gate Automated Safety & Pedagogical Quality Verification
 */

export interface ScienceInLifeManifest {
  appId: string;
  title: string;
  subject: string;
  grade: string;
  textbook: string;
  lessonName: string;
  pageNumber: string;
  sectionType: string;
  realLifeApplication: string;
  scientificPrinciple: string;
  summary: string;
  version: string;
}

export interface ScienceInLifeProject extends ScienceInLifeManifest {
  projectId: string;
  rawHtml: string;
  nativeAppKey?: 'blast-furnace' | 'khtn6-bai13' | 'am-thanh-khtn' | 'bomxedap' | 'xeoto' | 'apsuatruaxe' | 'binhnc' | 'xitnc' | 'nhatthuc' | 'dongdinh' | 'bancung' | 'quanghophohap' | 'ph' | 'songam' | 'dan';
  createdAt: string;
  updatedAt: string;
  approvalStatus: 'approved';
  validationScore: string;
}

export interface ScienceInLifeGateResult {
  gateId: string;
  gateName: string;
  status: 'PASS' | 'WARN' | 'FAIL';
  message: string;
  fixHint?: string;
}

export interface ScienceInLifeValidationReport {
  canApprove: boolean;
  passedCount: number;
  totalGates: 7;
  gates: ScienceInLifeGateResult[];
  extractedManifest: Partial<ScienceInLifeManifest> | null;
}

export const SCIENCE_IN_LIFE_STORAGE_KEY = 'ol3d_science_in_life_projects_v1';
export const SCIENCE_IN_LIFE_DELETED_DEFAULTS_KEY =
  'ol3d_science_in_life_deleted_defaults_v1';

const MANIFEST_SCRIPT_REGEX =
  /<script\b(?=[^>]*\bid\s*=\s*["']ol3d-life-app-manifest["'])(?=[^>]*\btype\s*=\s*["']application\/json["'])[^>]*>([\s\S]*?)<\/script>/i;

const MANIFEST_FIELDS: ReadonlyArray<keyof ScienceInLifeManifest> = [
  'appId',
  'title',
  'subject',
  'grade',
  'textbook',
  'lessonName',
  'pageNumber',
  'sectionType',
  'realLifeApplication',
  'scientificPrinciple',
  'summary',
  'version',
];

function normalizeManifestField(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return undefined;
}

function extractNormalizedManifest(
  raw: Record<string, unknown>,
): Partial<ScienceInLifeManifest> {
  const result: Partial<ScienceInLifeManifest> = {};
  for (const field of MANIFEST_FIELDS) {
    const normalized = normalizeManifestField(raw[field]);
    if (normalized !== undefined) {
      result[field] = normalized;
    }
  }
  return result;
}

/**
 * Strip manifest JSON script block before scanning executable HTML/JS for network/sandbox rules
 * so descriptive text inside JSON metadata does not cause false positives.
 */
function stripManifestScript(html: string): string {
  return html.replace(MANIFEST_SCRIPT_REGEX, '');
}

/**
 * Validate a standalone HTML simulation for the "Khoa học trong đời sống" section
 * across 7 automated gates.
 */
export function validateScienceInLifeHtml(
  rawHtml: string,
): ScienceInLifeValidationReport {
  const html = typeof rawHtml === 'string' ? rawHtml : '';
  const trimmedHtml = html.trim();
  const executableHtml = stripManifestScript(html);

  const gates: ScienceInLifeGateResult[] = [];
  let extractedManifest: Partial<ScienceInLifeManifest> | null = null;

  // ---------------------------------------------------------------------------
  // Cổng 1: Manifest JSON
  // ---------------------------------------------------------------------------
  const manifestMatch = html.match(MANIFEST_SCRIPT_REGEX);
  if (!manifestMatch) {
    gates.push({
      gateId: 'gate-1-manifest',
      gateName: 'Cổng 1 — Manifest JSON',
      status: 'FAIL',
      message:
        'Thiếu thẻ <script id="ol3d-life-app-manifest" type="application/json"> khai báo siêu dữ liệu mô phỏng.',
      fixHint:
        'Thêm thẻ <script id="ol3d-life-app-manifest" type="application/json">{ ... }</script> với đầy đủ các trường title, lessonName, textbook, realLifeApplication, scientificPrinciple.',
    });
  } else {
    const jsonText = (manifestMatch[1] || '').trim();
    try {
      const parsed: unknown = JSON.parse(jsonText);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        gates.push({
          gateId: 'gate-1-manifest',
          gateName: 'Cổng 1 — Manifest JSON',
          status: 'FAIL',
          message: 'Nội dung Manifest JSON không phải đối tượng JSON hợp lệ.',
          fixHint:
            'Đảm bảo thẻ manifest chứa một JSON object phẳng dạng { "title": "...", "lessonName": "...", ... }.',
        });
      } else {
        extractedManifest = extractNormalizedManifest(
          parsed as Record<string, unknown>,
        );
        const requiredFields: ReadonlyArray<{
          key: keyof ScienceInLifeManifest;
          label: string;
        }> = [
          { key: 'title', label: 'title' },
          { key: 'lessonName', label: 'lessonName' },
          { key: 'textbook', label: 'textbook' },
          { key: 'realLifeApplication', label: 'realLifeApplication' },
        ];
        const missing = requiredFields
          .filter((item) => !extractedManifest?.[item.key])
          .map((item) => item.label);

        if (missing.length > 0) {
          gates.push({
            gateId: 'gate-1-manifest',
            gateName: 'Cổng 1 — Manifest JSON',
            status: 'FAIL',
            message: `Manifest JSON thiếu trường bắt buộc: ${missing.join(', ')}.`,
            fixHint: `Bổ sung đầy đủ giá trị chuỗi không rỗng cho: ${missing.join(', ')}.`,
          });
        } else {
          gates.push({
            gateId: 'gate-1-manifest',
            gateName: 'Cổng 1 — Manifest JSON',
            status: 'PASS',
            message: `Manifest hợp lệ: "${extractedManifest.title}" (${extractedManifest.textbook} — ${extractedManifest.lessonName}).`,
          });
        }
      }
    } catch (error) {
      const errMsg =
        error instanceof Error ? error.message : 'Lỗi cú pháp JSON';
      gates.push({
        gateId: 'gate-1-manifest',
        gateName: 'Cổng 1 — Manifest JSON',
        status: 'FAIL',
        message: `Không thể phân tích Manifest JSON: ${errMsg}.`,
        fixHint:
          'Kiểm tra dấu ngoặc kép, dấu phẩy thừa và ký tự xuống dòng trong thẻ <script id="ol3d-life-app-manifest" type="application/json">.',
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Cổng 2: Đồ họa mô phỏng
  // ---------------------------------------------------------------------------
  const detectedVisuals: string[] = [];
  if (/<canvas\b/i.test(executableHtml)) detectedVisuals.push('<canvas>');
  if (/<svg\b/i.test(executableHtml)) detectedVisuals.push('<svg>');
  if (/(?:id\s*=\s*["']sim-stage["']|#sim-stage\b)/i.test(executableHtml)) {
    detectedVisuals.push('#sim-stage');
  }
  if (/\bthree\b/i.test(executableHtml)) detectedVisuals.push('Three.js');

  if (detectedVisuals.length > 0) {
    gates.push({
      gateId: 'gate-2-graphics',
      gateName: 'Cổng 2 — Đồ họa mô phỏng',
      status: 'PASS',
      message: `Phát hiện phần tử đồ họa trực quan: ${detectedVisuals.join(', ')}.`,
    });
  } else {
    gates.push({
      gateId: 'gate-2-graphics',
      gateName: 'Cổng 2 — Đồ họa mô phỏng',
      status: 'FAIL',
      message:
        'Không tìm thấy phần tử đồ họa mô phỏng (<canvas>, <svg>, #sim-stage hoặc Three.js).',
      fixHint:
        'Bổ sung khung mô phỏng trực quan bằng <canvas>, <svg> hoặc vùng dựng hình id="sim-stage".',
    });
  }

  // ---------------------------------------------------------------------------
  // Cổng 3: Tương tác
  // ---------------------------------------------------------------------------
  const detectedControls: string[] = [];
  if (/<input\b/i.test(executableHtml)) detectedControls.push('<input>');
  if (/<button\b/i.test(executableHtml)) detectedControls.push('<button>');
  if (/<select\b/i.test(executableHtml)) detectedControls.push('<select>');
  if (/\baddEventListener\s*\(/i.test(executableHtml)) {
    detectedControls.push('addEventListener');
  }

  if (detectedControls.length > 0) {
    gates.push({
      gateId: 'gate-3-interactivity',
      gateName: 'Cổng 3 — Tương tác người học',
      status: 'PASS',
      message: `Hỗ trợ tương tác trực tiếp với: ${detectedControls.join(', ')}.`,
    });
  } else {
    gates.push({
      gateId: 'gate-3-interactivity',
      gateName: 'Cổng 3 — Tương tác người học',
      status: 'FAIL',
      message:
        'Thiếu điều khiển tương tác (<input>, <button>, <select> hoặc addEventListener).',
      fixHint:
        'Thêm ít nhất một thanh trượt (<input type="range">), nút bấm (<button>) hoặc bộ lắng nghe sự kiện addEventListener để học sinh tự thay đổi thông số.',
    });
  }

  // ---------------------------------------------------------------------------
  // Cổng 4: Nội dung khoa học
  // ---------------------------------------------------------------------------
  const principle = extractedManifest?.scientificPrinciple?.trim() || '';
  const application = extractedManifest?.realLifeApplication?.trim() || '';

  if (!principle || !application) {
    const missingScience: string[] = [];
    if (!principle) missingScience.push('scientificPrinciple (nguyên lý khoa học)');
    if (!application) {
      missingScience.push('realLifeApplication (ứng dụng đời sống)');
    }
    gates.push({
      gateId: 'gate-4-science-content',
      gateName: 'Cổng 4 — Nội dung khoa học',
      status: 'FAIL',
      message: `Chưa khai báo rõ: ${missingScience.join(' và ')}.`,
      fixHint:
        'Điền đầy đủ trường scientificPrinciple và realLifeApplication trong Manifest JSON để liên kết chặt kiến thức SGK với thực tiễn.',
    });
  } else if (principle.length < 12 || application.length < 12) {
    gates.push({
      gateId: 'gate-4-science-content',
      gateName: 'Cổng 4 — Nội dung khoa học',
      status: 'WARN',
      message:
        'Đã khai báo nguyên lý khoa học và ứng dụng đời sống nhưng mô tả còn khá ngắn.',
      fixHint:
        'Nên viết chi tiết hơn (tối thiểu 1–2 câu rõ nghĩa) cho scientificPrinciple và realLifeApplication để học sinh dễ hiểu.',
    });
  } else {
    gates.push({
      gateId: 'gate-4-science-content',
      gateName: 'Cổng 4 — Nội dung khoa học',
      status: 'PASS',
      message:
        'Khai báo đầy đủ nguyên lý khoa học và ứng dụng thực tiễn trong đời sống.',
    });
  }

  // ---------------------------------------------------------------------------
  // Cổng 5: Độ tự chủ (Không gọi API ngoài trái phép)
  // ---------------------------------------------------------------------------
  const forbiddenNetworkCalls: string[] = [];
  if (/\bfetch\s*\(/i.test(executableHtml)) {
    forbiddenNetworkCalls.push('fetch(');
  }
  if (/\bXMLHttpRequest\b/i.test(executableHtml)) {
    forbiddenNetworkCalls.push('XMLHttpRequest');
  }

  if (forbiddenNetworkCalls.length > 0) {
    gates.push({
      gateId: 'gate-5-self-contained',
      gateName: 'Cổng 5 — Độ tự chủ (Offline-ready)',
      status: 'FAIL',
      message: `Phát hiện lời gọi mạng bị cấm: ${forbiddenNetworkCalls.join(', ')}.`,
      fixHint:
        'Xóa toàn bộ lệnh fetch(...) và XMLHttpRequest; đóng gói toàn bộ dữ liệu, thuật toán và đồ họa trực tiếp trong tệp HTML.',
    });
  } else {
    const hasExternalResource =
      /<(?:script|link)\b[^>]+(?:src|href)\s*=\s*["']https?:\/\//i.test(
        executableHtml,
      );
    if (hasExternalResource) {
      gates.push({
        gateId: 'gate-5-self-contained',
        gateName: 'Cổng 5 — Độ tự chủ (Offline-ready)',
        status: 'WARN',
        message:
          'Không gọi fetch/XMLHttpRequest, nhưng có dẫn tài nguyên CDN ngoài (http/https).',
        fixHint:
          'Khuyến nghị dùng CSS/JS thuần nội bộ để mô phỏng chạy ổn định kể cả khi mất mạng.',
      });
    } else {
      gates.push({
        gateId: 'gate-5-self-contained',
        gateName: 'Cổng 5 — Độ tự chủ (Offline-ready)',
        status: 'PASS',
        message:
          'Tệp HTML hoàn toàn tự chủ, không gọi fetch() hay XMLHttpRequest ra API bên ngoài.',
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Cổng 6: An toàn Sandbox
  // ---------------------------------------------------------------------------
  const forbiddenSandboxRules: ReadonlyArray<{ label: string; pattern: RegExp }> =
    [
      { label: 'document.cookie', pattern: /\bdocument\s*\.\s*cookie\b/i },
      { label: 'window.parent', pattern: /\bwindow\s*\.\s*parent\b/i },
      { label: 'window.top', pattern: /\bwindow\s*\.\s*top\b/i },
      { label: 'localStorage', pattern: /\blocalStorage\b/ },
      { label: 'sessionStorage', pattern: /\bsessionStorage\b/ },
      { label: 'eval(', pattern: /\beval\s*\(/ },
    ];

  const foundForbiddenApis = forbiddenSandboxRules
    .filter((rule) => rule.pattern.test(executableHtml))
    .map((rule) => rule.label);

  if (foundForbiddenApis.length > 0) {
    gates.push({
      gateId: 'gate-6-sandbox-safety',
      gateName: 'Cổng 6 — An toàn Sandbox',
      status: 'FAIL',
      message: `Phát hiện API không an toàn bị chặn trong sandbox: ${foundForbiddenApis.join(', ')}.`,
      fixHint: `Loại bỏ hoàn toàn ${foundForbiddenApis.join(', ')} khỏi mã nguồn trước khi gửi duyệt.`,
    });
  } else {
    gates.push({
      gateId: 'gate-6-sandbox-safety',
      gateName: 'Cổng 6 — An toàn Sandbox',
      status: 'PASS',
      message:
        'An toàn tuyệt đối trong iframe sandbox (không truy cập cookie, parent/top, storage hay eval).',
    });
  }

  // ---------------------------------------------------------------------------
  // Cổng 7: Khả năng nhúng iframe
  // ---------------------------------------------------------------------------
  const hasValidHtmlStructure =
    trimmedHtml.length > 0 &&
    (/<!DOCTYPE\s+html\b/i.test(trimmedHtml) ||
      /<html\b/i.test(trimmedHtml) ||
      /<body\b/i.test(trimmedHtml));

  if (hasValidHtmlStructure) {
    gates.push({
      gateId: 'gate-7-embeddable',
      gateName: 'Cổng 7 — Khả năng nhúng Iframe',
      status: 'PASS',
      message:
        'Cấu trúc tài liệu HTML hợp lệ, sẵn sàng chạy trong <iframe sandbox="allow-scripts">.',
    });
  } else {
    gates.push({
      gateId: 'gate-7-embeddable',
      gateName: 'Cổng 7 — Khả năng nhúng Iframe',
      status: 'FAIL',
      message:
        'Thiếu cấu trúc HTML chuẩn (<!DOCTYPE html>, <html> hoặc <body>) để nhúng vào iframe.',
      fixHint:
        'Bọc mã nguồn trong cấu trúc tài liệu HTML đầy đủ gồm <!DOCTYPE html>, <html>, <head> và <body>.',
    });
  }

  const canApprove = !gates.some((g) => g.status === 'FAIL');
  const passedCount = gates.filter((g) => g.status === 'PASS').length;

  return {
    canApprove,
    passedCount,
    totalGates: 7,
    gates,
    extractedManifest,
  };
}

// =============================================================================
// DỰ ÁN MẪU MẶC ĐỊNH: ỨNG DỤNG PHẢN XẠ TOÀN PHẦN TRONG CÁP QUANG (KHTN 9 KNTT)
// =============================================================================

const OPTICAL_FIBER_SAMPLE_HTML = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Ứng dụng Phản xạ toàn phần trong Cáp quang — KHTN 9 KNTT</title>
  <script id="ol3d-life-app-manifest" type="application/json">
  {
    "appId": "ol3d-life-khtn9-kntt-b6-cap-quang",
    "title": "Ứng dụng Phản xạ toàn phần trong Cáp quang",
    "subject": "Vật lí (KHTN 9)",
    "grade": "Lớp 9",
    "textbook": "KHTN 9 — Kết nối tri thức với cuộc sống",
    "lessonName": "Bài 6: Phản xạ toàn phần",
    "pageNumber": "Trang 32",
    "sectionType": "Em có biết / Ứng dụng thực tiễn",
    "realLifeApplication": "Truyền tín hiệu Internet tốc độ cao bằng sợi cáp quang và ống nội soi quang học trong y học.",
    "scientificPrinciple": "Khi ánh sáng truyền từ lõi thủy tinh chiết suất lớn (n1) sang vỏ bọc chiết suất nhỏ hơn (n2) với góc tới i >= i_gh (sin i_gh = n2 / n1), toàn bộ tia sáng bị phản xạ trở lại lõi (phản xạ toàn phần), giúp ánh sáng truyền đi rất xa kể cả khi sợi cáp uốn cong.",
    "summary": "Mô phỏng trực quan đường truyền tia sáng trong sợi cáp quang, cho phép học sinh điều chỉnh góc tới, chiết suất lõi n1, chiết suất vỏ n2 và độ uốn cong để quan sát ranh giới giữa phản xạ toàn phần và khúc xạ thoát tia.",
    "version": "1.0.0"
  }
  </script>
  <style>
    :root {
      --bg: #081224;
      --panel: #0f1d36;
      --panel-2: #142647;
      --border: #253d6b;
      --text: #f1f5f9;
      --muted: #94a3b8;
      --cyan: #38bdf8;
      --emerald: #34d399;
      --amber: #fbbf24;
      --rose: #fb7185;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, "Segoe UI", system-ui, -apple-system, sans-serif;
      background: radial-gradient(circle at top right, #102447, var(--bg) 60%);
      color: var(--text);
      min-height: 100vh;
      padding: 14px;
    }
    .app {
      max-width: 1080px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: minmax(0, 1.55fr) minmax(280px, 1fr);
      gap: 14px;
    }
    @media (max-width: 820px) {
      .app { grid-template-columns: 1fr; }
    }
    .card {
      background: rgba(15, 29, 54, 0.92);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 14px 16px;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.28);
    }
    .header {
      grid-column: 1 / -1;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .title-wrap h1 {
      margin: 0;
      font-size: 18px;
      font-weight: 800;
      color: #ffffff;
    }
    .meta {
      margin-top: 4px;
      font-size: 12.5px;
      color: #7dd3fc;
      font-weight: 600;
    }
    .status-badge {
      padding: 7px 12px;
      border-radius: 10px;
      font-size: 12.5px;
      font-weight: 800;
      border: 1px solid transparent;
    }
    .status-tir {
      background: rgba(16, 185, 129, 0.16);
      border-color: rgba(52, 211, 153, 0.55);
      color: #6ee7b7;
    }
    .status-leak {
      background: rgba(244, 63, 94, 0.16);
      border-color: rgba(251, 113, 133, 0.55);
      color: #fda4af;
    }
    #sim-stage {
      position: relative;
      width: 100%;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid #2b4578;
      background: #060d1c;
    }
    canvas {
      display: block;
      width: 100%;
      height: 330px;
    }
    .metrics {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      margin-top: 12px;
    }
    .metric {
      background: var(--panel-2);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 9px 10px;
    }
    .metric-label {
      font-size: 11px;
      color: var(--muted);
      font-weight: 600;
    }
    .metric-value {
      margin-top: 3px;
      font-size: 15px;
      font-weight: 800;
      font-family: "JetBrains Mono", Consolas, monospace;
      color: #ffffff;
    }
    .control-group {
      margin-bottom: 13px;
    }
    .control-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12.5px;
      font-weight: 700;
      margin-bottom: 5px;
    }
    .val {
      font-family: "JetBrains Mono", Consolas, monospace;
      color: var(--cyan);
    }
    input[type="range"] {
      width: 100%;
      accent-color: #38bdf8;
      cursor: pointer;
    }
    .btn-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 10px;
    }
    button {
      border: 1px solid #35548d;
      background: #172b52;
      color: #e2e8f0;
      border-radius: 9px;
      padding: 8px 11px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      transition: background 0.15s, border-color 0.15s;
    }
    button:hover {
      background: #1f3b70;
      border-color: var(--cyan);
    }
    button.primary {
      background: #1d4ed8;
      border-color: #60a5fa;
      color: #ffffff;
    }
    .info-box {
      margin-top: 12px;
      padding: 10px 12px;
      border-radius: 10px;
      background: rgba(56, 189, 248, 0.08);
      border: 1px solid rgba(56, 189, 248, 0.28);
      font-size: 12.5px;
      line-height: 1.5;
      color: #cbd5e1;
    }
    .info-box strong {
      color: #7dd3fc;
    }
  </style>
</head>
<body>
  <div class="app">
    <div class="card header">
      <div class="title-wrap">
        <h1>Ứng dụng Phản xạ toàn phần trong Cáp quang</h1>
        <div class="meta">KHTN 9 — Kết nối tri thức với cuộc sống · Bài 6: Phản xạ toàn phần · Trang 32</div>
      </div>
      <div id="statusBadge" class="status-badge status-tir">PHẢN XẠ TOÀN PHẦN — Tín hiệu truyền trọn vẹn</div>
    </div>

    <div class="card">
      <div id="sim-stage">
        <canvas id="fiberCanvas" width="760" height="330"></canvas>
      </div>
      <div class="metrics">
        <div class="metric">
          <div class="metric-label">Góc tới tại thành lõi (i)</div>
          <div id="metricAngle" class="metric-value">72.0°</div>
        </div>
        <div class="metric">
          <div class="metric-label">Góc tới hạn (i_gh)</div>
          <div id="metricCritical" class="metric-value">68.5°</div>
        </div>
        <div class="metric">
          <div class="metric-label">Hiệu suất truyền tín hiệu</div>
          <div id="metricEfficiency" class="metric-value" style="color:#34d399">100%</div>
        </div>
      </div>
      <div class="info-box" id="explainText">
        <strong>Nguyên lý SGK:</strong> Vì chiết suất lõi n₁ &gt; chiết suất vỏ n₂ và góc tới i &ge; i_gh, tia sáng phản xạ toàn phần liên tiếp bên trong lõi cáp quang, giúp truyền dữ liệu Internet tốc độ cao và ứng dụng trong ống nội soi y tế.
      </div>
    </div>

    <div class="card">
      <div class="control-group">
        <div class="control-top">
          <label for="angleSlider">Góc tới tại thành lõi (i)</label>
          <span id="angleVal" class="val">72°</span>
        </div>
        <input id="angleSlider" type="range" min="42" max="85" step="0.5" value="72" />
      </div>

      <div class="control-group">
        <div class="control-top">
          <label for="n1Slider">Chiết suất lõi thủy tinh (n₁)</label>
          <span id="n1Val" class="val">1.52</span>
        </div>
        <input id="n1Slider" type="range" min="1.44" max="1.72" step="0.01" value="1.52" />
      </div>

      <div class="control-group">
        <div class="control-top">
          <label for="n2Slider">Chiết suất lớp vỏ bọc (n₂)</label>
          <span id="n2Val" class="val">1.41</span>
        </div>
        <input id="n2Slider" type="range" min="1.28" max="1.50" step="0.01" value="1.41" />
      </div>

      <div class="control-group">
        <div class="control-top">
          <label for="bendSlider">Độ uốn cong sợi cáp</label>
          <span id="bendVal" class="val">15%</span>
        </div>
        <input id="bendSlider" type="range" min="0" max="45" step="1" value="15" />
      </div>

      <div class="btn-row">
        <button id="togglePulseBtn" class="primary" type="button">Tạm dừng xung sáng</button>
        <button id="presetStandardBtn" type="button">Cáp quang chuẩn</button>
        <button id="presetLeakBtn" type="button">Thử góc nhỏ (Thoát tia)</button>
        <button id="presetEndoscopeBtn" type="button">Nội soi y tế</button>
      </div>

      <div class="info-box">
        <strong>Công thức góc tới hạn:</strong><br />
        sin(i_gh) = n₂ / n₁ (điều kiện bắt buộc: n₁ &gt; n₂).<br />
        Khi <strong>i &ge; i_gh</strong>: Xảy ra <strong>Phản xạ toàn phần</strong> (không có tia khúc xạ lọt ra vỏ).
      </div>
    </div>
  </div>

  <script>
    (function () {
      const canvas = document.getElementById('fiberCanvas');
      const ctx = canvas.getContext('2d');

      const angleSlider = document.getElementById('angleSlider');
      const n1Slider = document.getElementById('n1Slider');
      const n2Slider = document.getElementById('n2Slider');
      const bendSlider = document.getElementById('bendSlider');

      const angleVal = document.getElementById('angleVal');
      const n1Val = document.getElementById('n1Val');
      const n2Val = document.getElementById('n2Val');
      const bendVal = document.getElementById('bendVal');

      const metricAngle = document.getElementById('metricAngle');
      const metricCritical = document.getElementById('metricCritical');
      const metricEfficiency = document.getElementById('metricEfficiency');
      const statusBadge = document.getElementById('statusBadge');
      const explainText = document.getElementById('explainText');
      const togglePulseBtn = document.getElementById('togglePulseBtn');

      let pulseRunning = true;
      let pulsePhase = 0;

      function getState() {
        const incidentDeg = parseFloat(angleSlider.value);
        const n1 = parseFloat(n1Slider.value);
        const n2 = parseFloat(n2Slider.value);
        const bendPct = parseFloat(bendSlider.value);
        const effectiveAngle = Math.max(30, incidentDeg - bendPct * 0.22);
        let criticalDeg = null;
        if (n1 > n2) {
          criticalDeg = (Math.asin(n2 / n1) * 180) / Math.PI;
        }
        const isTIR = criticalDeg !== null && effectiveAngle >= criticalDeg;
        return { incidentDeg, effectiveAngle, n1, n2, bendPct, criticalDeg, isTIR };
      }

      function fiberCenterY(x, bendPct) {
        const t = (x - 45) / (canvas.width - 90);
        const amp = bendPct * 1.05;
        return canvas.height * 0.5 + Math.sin(t * Math.PI) * amp;
      }

      function updateUI(st) {
        angleVal.textContent = st.incidentDeg.toFixed(1) + '°';
        n1Val.textContent = st.n1.toFixed(2);
        n2Val.textContent = st.n2.toFixed(2);
        bendVal.textContent = st.bendPct.toFixed(0) + '%';

        metricAngle.textContent = st.effectiveAngle.toFixed(1) + '°';
        metricCritical.textContent =
          st.criticalDeg !== null ? st.criticalDeg.toFixed(1) + '°' : 'Không tồn tại';

        if (st.isTIR) {
          statusBadge.className = 'status-badge status-tir';
          statusBadge.textContent = 'PHẢN XẠ TOÀN PHẦN — Tín hiệu truyền trọn vẹn';
          metricEfficiency.textContent = '100%';
          metricEfficiency.style.color = '#34d399';
          explainText.innerHTML =
            '<strong>Hiện tượng:</strong> Góc tới hiệu dụng i = ' +
            st.effectiveAngle.toFixed(1) +
            '° &ge; i_gh = ' +
            st.criticalDeg.toFixed(1) +
            '° (với n₁ = ' +
            st.n1.toFixed(2) +
            ' &gt; n₂ = ' +
            st.n2.toFixed(2) +
            '). Toàn bộ chùm sáng bị giữ lại trong lõi cáp quang và truyền tới đầu thu.';
        } else {
          const lossReason =
            st.n1 <= st.n2
              ? 'Chiết suất lõi n₁ đang nhỏ hơn hoặc bằng chiết suất vỏ n₂ nên không thể xảy ra phản xạ toàn phần.'
              : 'Góc tới hiệu dụng i = ' +
                st.effectiveAngle.toFixed(1) +
                '° &lt; i_gh = ' +
                st.criticalDeg.toFixed(1) +
                '°. Một phần lớn ánh sáng bị khúc xạ thoát ra ngoài lớp vỏ gây suy hao tín hiệu.';
          statusBadge.className = 'status-badge status-leak';
          statusBadge.textContent = 'KHÚC XẠ THOÁT TIA — Suy hao tín hiệu';
          metricEfficiency.textContent = st.n1 <= st.n2 ? '12%' : '35%';
          metricEfficiency.style.color = '#fb7185';
          explainText.innerHTML = '<strong>Cảnh báo suy hao:</strong> ' + lossReason;
        }
      }

      function drawScene() {
        const st = getState();
        updateUI(st);

        const w = canvas.width;
        const h = canvas.height;
        const startX = 48;
        const endX = w - 48;
        const coreHalf = 42;
        const cladHalf = 68;

        ctx.clearRect(0, 0, w, h);

        // Background subtle grid
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
        ctx.lineWidth = 1;
        for (let gx = 0; gx < w; gx += 38) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, h);
          ctx.stroke();
        }
        for (let gy = 0; gy < h; gy += 38) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(w, gy);
          ctx.stroke();
        }

        // Draw cladding (vỏ bọc n2)
        ctx.beginPath();
        for (let x = startX; x <= endX; x += 6) {
          const y = fiberCenterY(x, st.bendPct) - cladHalf;
          if (x === startX) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let x = endX; x >= startX; x -= 6) {
          const y = fiberCenterY(x, st.bendPct) + cladHalf;
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Draw core (lõi thủy tinh n1)
        ctx.beginPath();
        for (let x = startX; x <= endX; x += 6) {
          const y = fiberCenterY(x, st.bendPct) - coreHalf;
          if (x === startX) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let x = endX; x >= startX; x -= 6) {
          const y = fiberCenterY(x, st.bendPct) + coreHalf;
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(30, 107, 255, 0.24)';
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Build zigzag light path inside core
        const slopeRad = ((90 - st.effectiveAngle) * Math.PI) / 180;
        const stepDx = Math.max(46, Math.min(185, (coreHalf * 2) / Math.max(0.18, Math.tan(slopeRad))));
        const points = [];
        let curX = startX;
        let dir = -1; // -1 hits top core wall, +1 hits bottom core wall
        points.push({ x: curX, y: fiberCenterY(curX, st.bendPct) });

        let bounceCount = 0;
        while (curX < endX && bounceCount < 14) {
          const nextX = Math.min(endX, curX + (bounceCount === 0 ? stepDx * 0.5 : stepDx));
          const ratio = (nextX - curX) / (bounceCount === 0 ? stepDx * 0.5 : stepDx);
          const cy = fiberCenterY(nextX, st.bendPct);
          const nextY =
            nextX >= endX
              ? cy + dir * coreHalf * (ratio * 2 - 1)
              : cy + dir * coreHalf;
          points.push({ x: nextX, y: nextY, bounceDir: dir, isBounce: nextX < endX });
          curX = nextX;
          dir = -dir;
          bounceCount++;
          if (!st.isTIR && bounceCount >= 2) {
            break;
          }
        }

        // Draw light ray path
        ctx.save();
        ctx.beginPath();
        points.forEach(function (pt, idx) {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.strokeStyle = st.isTIR ? '#34d399' : '#fbbf24';
        ctx.lineWidth = 3;
        ctx.shadowColor = st.isTIR ? '#34d399' : '#fb7185';
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.restore();

        // Draw normal line at first bounce + refracted leak rays when not TIR
        if (points.length >= 2 && points[1].isBounce) {
          const bp = points[1];
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(bp.x, bp.y - 26);
          ctx.lineTo(bp.x, bp.y + 30);
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = '#e2e8f0';
          ctx.font = '600 11px Inter, sans-serif';
          ctx.fillText('Pháp tuyến', bp.x + 6, bp.y - 12);

          if (!st.isTIR) {
            const leakLen = 82;
            const outAngle = Math.min(1.25, ((90 - st.effectiveAngle * 0.65) * Math.PI) / 180);
            const lx = bp.x + Math.cos(outAngle) * leakLen;
            const ly = bp.y + bp.bounceDir * Math.sin(outAngle) * leakLen;
            ctx.save();
            ctx.strokeStyle = '#fb7185';
            ctx.lineWidth = 2.6;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.moveTo(bp.x, bp.y);
            ctx.lineTo(lx, ly);
            ctx.stroke();
            ctx.restore();

            ctx.fillStyle = '#fda4af';
            ctx.font = '700 11.5px Inter, sans-serif';
            ctx.fillText('Tia khúc xạ thoát ra vỏ', lx - 24, ly + (bp.bounceDir < 0 ? -8 : 14));
          }
        }

        // Animated photon pulse along ray
        if (points.length >= 2) {
          let totalLen = 0;
          const segLens = [];
          for (let i = 0; i < points.length - 1; i++) {
            const dx = points[i + 1].x - points[i].x;
            const dy = points[i + 1].y - points[i].y;
            const len = Math.hypot(dx, dy);
            segLens.push(len);
            totalLen += len;
          }
          const targetDist = (pulsePhase % 1) * totalLen;
          let acc = 0;
          for (let i = 0; i < segLens.length; i++) {
            if (acc + segLens[i] >= targetDist) {
              const localT = (targetDist - acc) / Math.max(1, segLens[i]);
              const px = points[i].x + (points[i + 1].x - points[i].x) * localT;
              const py = points[i].y + (points[i + 1].y - points[i].y) * localT;
              ctx.save();
              ctx.beginPath();
              ctx.arc(px, py, 5.5, 0, Math.PI * 2);
              ctx.fillStyle = '#ffffff';
              ctx.shadowColor = st.isTIR ? '#34d399' : '#fb7185';
              ctx.shadowBlur = 14;
              ctx.fill();
              ctx.restore();
              break;
            }
            acc += segLens[i];
          }
        }

        // Labels for core, cladding, emitter, receiver
        ctx.fillStyle = '#93c5fd';
        ctx.font = '700 12px Inter, sans-serif';
        ctx.fillText('Vỏ bọc (n₂ = ' + st.n2.toFixed(2) + ')', startX + 12, 26);
        ctx.fillStyle = '#38bdf8';
        ctx.fillText('Lõi thủy tinh (n₁ = ' + st.n1.toFixed(2) + ')', startX + 12, h - 16);

        ctx.fillStyle = '#fbbf24';
        ctx.fillText('Nguồn laser', 8, fiberCenterY(startX, st.bendPct) - 10);
        ctx.fillStyle = st.isTIR ? '#34d399' : '#fb7185';
        ctx.fillText(
          st.isTIR ? 'Đầu thu (100%)' : 'Suy hao',
          endX - 42,
          fiberCenterY(endX, st.bendPct) - 10
        );
      }

      function animate() {
        if (pulseRunning) {
          pulsePhase += 0.0085;
        }
        drawScene();
        requestAnimationFrame(animate);
      }

      [angleSlider, n1Slider, n2Slider, bendSlider].forEach(function (el) {
        el.addEventListener('input', drawScene);
      });

      togglePulseBtn.addEventListener('click', function () {
        pulseRunning = !pulseRunning;
        togglePulseBtn.textContent = pulseRunning
          ? 'Tạm dừng xung sáng'
          : 'Tiếp tục xung sáng';
      });

      document.getElementById('presetStandardBtn').addEventListener('click', function () {
        angleSlider.value = '74';
        n1Slider.value = '1.52';
        n2Slider.value = '1.41';
        bendSlider.value = '12';
        drawScene();
      });

      document.getElementById('presetLeakBtn').addEventListener('click', function () {
        angleSlider.value = '56';
        n1Slider.value = '1.50';
        n2Slider.value = '1.44';
        bendSlider.value = '28';
        drawScene();
      });

      document.getElementById('presetEndoscopeBtn').addEventListener('click', function () {
        angleSlider.value = '78';
        n1Slider.value = '1.62';
        n2Slider.value = '1.42';
        bendSlider.value = '38';
        drawScene();
      });

      animate();
    })();
  </script>
</body>
</html>
`;

export const DEFAULT_SCIENCE_IN_LIFE_PROJECTS: ScienceInLifeProject[] = [
  {
    projectId: 'sil-default-khtn7-b13-dan-ghita-do-to-do-cao-3d',
    appId: 'ol3d-life-khtn7-b13-dan-ghita-do-to-do-cao-3d',
    title: 'Mô Phỏng 3D Đàn Ghita — KHTN 7 Bài 13: Độ To và Độ Cao của Âm',
    subject: 'Vật lí (KHTN 7)',
    grade: 'Lớp 7',
    textbook: 'KHTN 7',
    lessonName: 'Bài 13: Độ to và độ cao của âm',
    pageNumber: '',
    sectionType: 'Mô phỏng 3D · Tần số, Biên độ & Âm học',
    realLifeApplication:
      'Khám phá trực quan cơ chế phát âm trên cây đàn Ghita 6 dây trong đời sống: độ dày dây đàn quyết định tần số dao động (độ cao – âm trầm/bổng) và lực gảy quyết định biên độ dao động (độ to – âm nhỏ/to).',
    scientificPrinciple:
      'Độ cao của âm phụ thuộc vào tần số dao động: dây mảnh (dây 1, 330 Hz) dao động nhanh hơn, tần số lớn hơn nên phát ra âm cao (bổng); dây dày (dây 6, 82 Hz) dao động chậm hơn, tần số nhỏ hơn nên phát ra âm thấp (trầm). Độ to của âm phụ thuộc vào biên độ dao động: gảy mạnh tạo biên độ lớn phát ra âm to, gảy nhẹ tạo biên độ nhỏ phát ra âm nhỏ.',
    summary:
      'Ứng dụng mô phỏng Vật lí 3D tương tác cây đàn Ghita 6 dây minh họa Bài 13 SGK KHTN 7: Độ to và độ cao của âm — bấm trực tiếp vào từng dây đàn hoặc phím 1–6 để gảy, nghe âm thanh Web Audio API, quan sát dao động kí thời gian thực, chỉnh lực gảy, so sánh nhanh Dây 1 & Dây 6, đổi góc nhìn Toàn đàn/Cận cảnh và làm Ô đố kiểm tra chuẩn SGK.',
    version: '1.0.0',
    rawHtml: '',
    nativeAppKey: 'dan',
    createdAt: '2026-02-02 08:15',
    updatedAt: '2026-02-02 08:15',
    approvalStatus: 'approved',
    validationScore: '7/7',
  },
  {
    projectId: 'sil-default-khtn7-h142-phan-xa-am-song-sieu-am-3d',
    appId: 'ol3d-life-khtn7-h142-phan-xa-am-song-sieu-am-3d',
    title: 'Mô phỏng Phản xạ âm & Sóng siêu âm — KHTN 7',
    subject: 'Vật lí (KHTN 7)',
    grade: 'Lớp 7',
    textbook: 'KHTN 7',
    lessonName: 'Phản xạ âm — Ứng dụng sóng siêu âm đo độ sâu biển & Tiếng vang',
    pageNumber: 'Hình 14.2',
    sectionType: 'Mô phỏng 3D · Phản xạ âm, Sóng siêu âm & Tiếng vang',
    realLifeApplication:
      'Ứng dụng hiện tượng phản xạ sóng siêu âm (> 20.000 Hz) trên tàu khảo sát để đo độ sâu đáy biển và vẽ địa hình đáy đại dương (Hình 14.2), đồng thời giải thích vì sao ta nghe thấy tiếng vang trong phòng lớn nhưng không nghe thấy trong phòng nhỏ.',
    scientificPrinciple:
      'Sóng siêu âm truyền trong nước biển với tốc độ v ≈ 1500 m/s từ đáy tàu xuống đáy biển rồi phản xạ ngược lại bộ thu sau thời gian t, cho phép tính độ sâu h = (v × t) / 2. Trong không khí (v ≈ 340 m/s), tai người phân biệt được tiếng vang khi âm phản xạ đến chậm hơn âm trực tiếp ít nhất 1/15 s (tương ứng khoảng cách tối thiểu đến tường d ≥ 11,35 m).',
    summary:
      'Ứng dụng mô phỏng Vật lí 3D tương tác minh họa bài học KHTN 7 với 2 khung cảnh: (1) Tàu phát sóng siêu âm đo độ sâu đáy biển (Hình 14.2) có thể chỉnh độ sâu 150–3000 m, di chuyển tàu hoặc cho tàu tự chạy khảo sát; (2) Thí nghiệm phòng lớn vs phòng nhỏ (3–30 m) kiểm chứng ngưỡng tiếng vang 11,35 m, kèm tốc độ quay chậm 0,1×–2,5×, âm thanh mô phỏng và nhãn chú thích 3D.',
    version: '1.0.0',
    rawHtml: '',
    nativeAppKey: 'songam',
    createdAt: '2026-02-02 08:10',
    updatedAt: '2026-02-02 08:10',
    approvalStatus: 'approved',
    validationScore: '7/7',
  },
  {
    projectId: 'sil-default-khtn8-chi-thi-ph-tu-nhien-3d',
    appId: 'ol3d-life-khtn8-chi-thi-ph-tu-nhien-3d',
    title: 'Chỉ thị pH Tự nhiên — Anthocyanin & Hoa Cẩm Tú Cầu (KHTN 8)',
    subject: 'Hóa học (KHTN 8)',
    grade: 'Lớp 8',
    textbook: 'KHTN 8',
    lessonName: 'Chất chỉ thị pH tự nhiên — Hoa cẩm tú cầu & Bắp cải tím',
    pageNumber: '',
    sectionType: 'Thí nghiệm 3D · Độ pH & Chất chỉ thị tự nhiên',
    realLifeApplication:
      'Giải thích hiện tượng hoa cẩm tú cầu đổi màu từ xanh lam sang tím đến hồng/đỏ theo độ pH đất trong trồng trọt (bón phèn chua/lưu huỳnh hoặc vôi bột) và cách chiết xuất nước bắp cải tím làm chất chỉ thị pH tự nhiên nhận biết dung dịch Acid, Trung tính, Base.',
    scientificPrinciple:
      'Hợp chất Anthocyanin là sắc tố tự nhiên đổi màu theo độ pH: trong bắp cải tím (Anthocyanin tự do), dung dịch chuyển Đỏ trong môi trường Acid, Tím trong môi trường Trung tính và Xanh lục/lam trong môi trường Base. Ở hoa cẩm tú cầu, đất chua (pH < 5,5) giải phóng ion Al³⁺ hòa tan giúp rễ hút lên liên kết với Anthocyanin tạo màu xanh lam, còn đất kiềm (pH > 6,5) làm kết tủa Al³⁺ nên hoa có màu hồng/đỏ.',
    summary:
      'Mô phỏng Khoa học Tự nhiên 8 tương tác 3D gồm 2 thí nghiệm: (1) Hoa cẩm tú cầu đổi màu theo độ pH đất (4,0–8,5) kèm mặt cắt rễ & ion Al³⁺, tương tác bón Phèn chua/Vôi bột trực tiếp; (2) Chiết xuất bắp cải tím (Anthocyanin) và nhỏ thử vào 3 cốc dung dịch không màu (Acid, Trung tính, Base) để quan sát sự đổi màu.',
    version: '1.0.0',
    rawHtml: '',
    nativeAppKey: 'ph',
    createdAt: '2026-02-01 08:15',
    updatedAt: '2026-02-01 08:15',
    approvalStatus: 'approved',
    validationScore: '7/7',
  },
  {
    projectId: 'sil-default-khtn8-quang-hop-ho-hap-3d',
    appId: 'ol3d-life-khtn8-quang-hop-ho-hap-3d',
    title: 'Mô Phỏng 3D Quá Trình Quang Hợp — KHTN 8',
    subject: 'Sinh học & Hóa học (KHTN 8)',
    grade: 'Lớp 8',
    textbook: 'KHTN 8',
    lessonName: 'Quá trình quang hợp và hô hấp ở thực vật — Biến đổi hóa học',
    pageNumber: '',
    sectionType: 'Mô phỏng 3D · Quang hợp & Hô hấp ở thực vật',
    realLifeApplication:
      'Quan sát trực quan cách cây xanh sử dụng ánh sáng mặt trời, nước và khí CO₂ để tổng hợp chất hữu cơ và giải phóng O₂ (quang hợp), cũng như cách thực vật phân giải chất hữu cơ tạo năng lượng ATP (hô hấp hiếu khí và lên men kị khí khi ngập úng).',
    scientificPrinciple:
      'Quang hợp là sự biến đổi hóa học diễn ra dưới ánh sáng mặt trời nhờ diệp lục: Nước + CO₂ → Chất hữu cơ (Glucose, tinh bột) + O₂. Hô hấp tế bào diễn ra cả ngày lẫn đêm tại ti thể (Glucose + O₂ → CO₂ + H₂O + Năng lượng ATP + Nhiệt); khi đất ngập úng thiếu O₂, rễ chuyển sang hô hấp kị khí tạo ít năng lượng.',
    summary:
      'Ứng dụng mô phỏng 3D tương tác minh họa quá trình quang hợp và hô hấp ở thực vật (SGK Khoa học Tự nhiên 8): chuyển đổi giữa Quang hợp / Hô hấp, góc nhìn Toàn cảnh / Tế bào lá, điều chỉnh cường độ ánh sáng (Ngày/Đêm), độ ẩm đất (Khô hạn/Ngập úng), lượng khí CO₂, O₂, tốc độ chuyển động và nhãn chú thích 3D trực tiếp.',
    version: '1.0.0',
    rawHtml: '',
    nativeAppKey: 'quanghophohap',
    createdAt: '2026-02-01 08:10',
    updatedAt: '2026-02-01 08:10',
    approvalStatus: 'approved',
    validationScore: '7/7',
  },
  {
    projectId: 'sil-default-khtn9-h24-the-nang-dan-hoi-cay-cung',
    appId: 'ol3d-life-khtn9-h24-the-nang-dan-hoi-cay-cung',
    title: 'Mô Phỏng Thế Năng Đàn Hồi — Cây Cung KHTN 9',
    subject: 'Vật lí (KHTN 9)',
    grade: 'Lớp 9',
    textbook: 'KHTN 9',
    lessonName: 'Thế năng đàn hồi — Cây cung',
    pageNumber: 'Hình 2.4',
    sectionType: 'Thí nghiệm 3D · Thế năng đàn hồi & Động năng',
    realLifeApplication:
      'Minh họa cơ chế tích trữ thế năng đàn hồi khi kéo căng cánh cung và dây cung, sau đó chuyển hóa thành động năng đẩy mũi tên bay về phía bia trong môn bắn cung và các hệ đàn hồi thực tiễn.',
    scientificPrinciple:
      'Khi vật bị biến dạng đàn hồi như cây cung đang bị kéo căng (Hình 2.4 - SGK KHTN 9), vật tích trữ thế năng đàn hồi Wt = ½·k·x² phụ thuộc vào độ cứng k và độ biến dạng x. Khi thả dây cung, thế năng đàn hồi chuyển hóa thành động năng Wđ = ½·m·v² giúp mũi tên bay đi với vận tốc lớn và thực hiện công khi cắm vào bia.',
    summary:
      'Thí nghiệm Vật lí 3D tương tác minh họa thế năng đàn hồi của cây cung đang bị kéo căng và sự chuyển hóa thành động năng (Hình 2.4 - SGK KHTN 9): điều chỉnh độ kéo dây x, độ cứng k, góc ngắm lên/xuống và hướng ngang, chế độ ngắm Sau cung (giữ kéo & thả bắn), quay chậm, dáng gốc tham chiếu, 5 góc camera và biểu đồ chuyển hóa Wt ↔ Wđ thời gian thực.',
    version: '1.0.0',
    rawHtml: '',
    nativeAppKey: 'bancung',
    createdAt: '2026-01-30 08:15',
    updatedAt: '2026-01-30 08:15',
    approvalStatus: 'approved',
    validationScore: '7/7',
  },
  {
    projectId: 'sil-default-khtn7-nhat-thuc-nguyet-thuc-3d',
    appId: 'ol3d-life-khtn7-nhat-thuc-nguyet-thuc-3d',
    title: 'Mô phỏng Nhật thực và Nguyệt thực',
    subject: 'Vật lí (KHTN 7)',
    grade: 'Lớp 7',
    textbook: 'KHTN 7',
    lessonName: 'Hiện tượng Nhật thực và Nguyệt thực',
    pageNumber: 'Bóng của thiên thể',
    sectionType: 'Hiện tượng thiên văn · Bóng tối & Bóng nửa tối',
    realLifeApplication:
      'Giải thích các hiện tượng thiên văn kỳ thú trong tự nhiên như Nhật thực toàn phần, Nhật thực một phần, Nguyệt thực toàn phần (Trăng Máu), hướng dẫn quan sát Nhật thực an toàn và giải đáp vì sao không có nhật thực/nguyệt thực hàng tháng.',
    scientificPrinciple:
      'Ánh sáng truyền đi theo đường thẳng trong môi trường trong suốt và đồng tính. Khi Mặt Trăng nằm giữa Mặt Trời và Trái Đất, bóng tối và bóng nửa tối của Mặt Trăng rơi xuống Trái Đất gây ra Nhật thực; khi Trái Đất nằm giữa Mặt Trời và Mặt Trăng, Mặt Trăng đi vào vùng bóng tối của Trái Đất gây ra Nguyệt thực. Do mặt phẳng quỹ đạo Mặt Trăng nghiêng ~5,14° so với mặt phẳng Hoàng đạo nên hiện tượng chỉ xảy ra gần các điểm nút.',
    summary:
      'Mô phỏng 3D tương tác bằng Three.js hiện tượng Nhật thực và Nguyệt thực môn Khoa học tự nhiên 7: quan sát Mặt Trời – Trái Đất – Mặt Trăng 3D với nhiều góc camera, tia sáng, hình nón bóng tối (Umbra) và bóng nửa tối (Penumbra), bầu trời nhìn từ Trái Đất, mô hình góc nghiêng quỹ đạo 5,14° (3D), mục giải đáp hiểu lầm phổ biến và trắc nghiệm kiến thức song ngữ Việt – Anh.',
    version: '2.0.0',
    rawHtml: '',
    nativeAppKey: 'nhatthuc',
    createdAt: '2026-01-29 08:10',
    updatedAt: '2026-01-29 08:10',
    approvalStatus: 'approved',
    validationScore: '7/7',
  },
  {
    projectId: 'sil-default-bua-may-dong-coc-3d',
    appId: 'ol3d-life-bua-may-dong-coc-3d',
    title: 'Mô Phỏng Búa Máy Đóng Cọc 3D — Chuyển Hóa Cơ Năng',
    subject: 'Vật lí',
    grade: '',
    textbook: '',
    lessonName: 'Chuyển hóa cơ năng (Thế năng ↔ Động năng)',
    pageNumber: '',
    sectionType: 'Ứng dụng thực tiễn · Thế năng & Động năng',
    realLifeApplication:
      'Ứng dụng sự chuyển hóa qua lại giữa thế năng trọng trường và động năng trong thi công xây dựng: nâng đầu búa nặng lên độ cao lớn để tích trữ thế năng, sau đó thả rơi tự do tạo động năng cực đại đập cọc lún sâu xuống nền đất.',
    scientificPrinciple:
      'Khi đầu búa khối lượng m được nâng lên độ cao h, nó tích trữ thế năng trọng trường Wt = m·g·h. Khi thả rơi, độ cao giảm làm thế năng giảm dần và chuyển hóa thành động năng Wđ = ½·m·v². Tại thời điểm va chạm vào đỉnh cọc, động năng đạt cực đại và thực hiện công thắng lực cản của đất để đẩy cọc lún sâu xuống dưới.',
    summary:
      'Mô phỏng 3D tương tác búa máy đóng cọc: kéo trực tiếp đầu búa hoặc chỉnh độ cao h và khối lượng m, chạy chế độ thả tay / đóng tự động / quay chậm 0.25x, bật/tắt mặt cắt lòng đất, quan sát biểu đồ cột Thế năng – Động năng – Cơ năng theo thời gian thực, 4 giai đoạn đóng cọc, góc camera cận cảnh và âm thanh va chạm.',
    version: '1.0.0',
    rawHtml: '',
    nativeAppKey: 'dongdinh',
    createdAt: '2026-01-29 08:05',
    updatedAt: '2026-01-29 08:05',
    approvalStatus: 'approved',
    validationScore: '7/7',
  },
  {
    projectId: 'sil-default-khtn8-kntt-b16-binh-xit-nuoc-don-gian',
    appId: 'ol3d-life-khtn8-kntt-b16-binh-xit-nuoc-don-gian',
    title: 'Bình xịt nước đơn giản',
    subject: 'Vật lí (KHTN 8)',
    grade: 'Lớp 8',
    textbook: 'KHTN 8 — Kết nối tri thức với cuộc sống',
    lessonName: 'Bài 16: Áp suất chất lỏng. Áp suất khí quyển',
    pageNumber: 'Hình 16.11',
    sectionType: 'Ứng dụng thực tiễn · Áp suất khí nén & khí quyển',
    realLifeApplication:
      'Ứng dụng nguyên tắc tạo chênh lệch áp suất trong bình xịt nước tưới cây, bình xịt rửa, bình phun sương cầm tay: bơm khí nén vào phần không gian phía trên mặt nước để đẩy nước phun mạnh qua vòi khi mở van.',
    scientificPrinciple:
      'Khi kéo và đẩy tay bơm pit-tông, không khí được đưa thêm vào khoang kín phía trên mặt nước làm áp suất không khí trong bình (p_khí) tăng lớn hơn áp suất khí quyển bên ngoài (p₀ ≈ 101,3 kPa). Áp suất chênh lệch (p_khí − p₀) ép lên mặt thoáng chất lỏng, đẩy nước dâng theo ống dẫn và phun thành tia mạnh ra ngoài khi mở van phun.',
    summary:
      'Mô phỏng 3D tương tác cấu tạo và hoạt động của bình xịt nước đơn giản theo Hình 16.11 SGK KHTN 8: kéo trực tiếp tay bơm vàng hoặc dùng chế độ bơm từng nhịp / bơm liên tục, nhấn giữ hoặc khóa mở van phun 3D, quan sát độ chênh áp (p_khí − p₀), mực nước, tia phun, nhãn bộ phận kèm mũi tên áp suất và lời giải thích vật lí tự động theo trạng thái.',
    version: '1.0.0',
    rawHtml: '',
    nativeAppKey: 'xitnc',
    createdAt: '2026-01-28 08:05',
    updatedAt: '2026-01-28 08:05',
    approvalStatus: 'approved',
    validationScore: '7/7',
  },
  {
    projectId: 'sil-default-khtn8-kntt-b16-ap-suat-binh-nuoc-20l',
    appId: 'ol3d-life-khtn8-kntt-b16-ap-suat-binh-nuoc-20l',
    title: 'Áp suất khí quyển & Bình nước 20L',
    subject: 'Vật lí (KHTN 8)',
    grade: 'Lớp 8',
    textbook: 'KHTN 8 — Kết nối tri thức với cuộc sống',
    lessonName: 'Bài 16: Áp suất chất lỏng. Áp suất khí quyển',
    pageNumber: 'Bình nước 20L 3D',
    sectionType: 'Ứng dụng thực tiễn · Áp suất khí quyển & cột chất lỏng',
    realLifeApplication:
      'Giải thích hiện tượng quen thuộc trong đời sống: vì sao muốn nước trong bình nước uống 20L (hoặc ấm trà, hộp sữa đặc) chảy ra đều qua vòi khi mở thì trên nắp bình phải có một lỗ thông khí nhỏ.',
    scientificPrinciple:
      'Khi mở lỗ nhỏ trên nắp bình, không khí bên ngoài đi vào giúp áp suất khí trên mặt thoáng luôn bằng áp suất khí quyển p₀, nên tổng áp suất tại vòi p_trong = p₀ + p_nước > p₀, đẩy nước chảy đều ra ngoài. Nếu bịt kín lỗ nhỏ, nước chảy ra làm thể tích khí trong bình tăng và p_khí giảm nhanh cho tới khi p_khí + p_nước = p₀ thì áp suất khí quyển ngoài chặn lại làm nước ngừng chảy.',
    summary:
      'Mô phỏng 3D tương tác thí nghiệm bình nước 20L: bấm trực tiếp trên nắp bình, kính lúp phóng to nắp bình hoặc bảng điều khiển để đóng/mở lỗ thông khí và vòi nước; quan sát mũi tên áp suất p₀, p_khí, p_nước, thông số áp suất thời gian thực, mực nước, các góc camera (toàn cảnh, nắp bình, vòi nước) và giải thích vật lí theo từng trạng thái.',
    version: '1.0.0',
    rawHtml: '',
    nativeAppKey: 'binhnc',
    createdAt: '2026-01-28 08:00',
    updatedAt: '2026-01-28 08:00',
    approvalStatus: 'approved',
    validationScore: '7/7',
  },
  {
    projectId: 'sil-default-khtn8-kntt-b16-may-nen-thuy-luc',
    appId: 'ol3d-life-khtn8-kntt-b16-may-nen-thuy-luc',
    title: 'Nguyên lí máy nén thủy lực',
    subject: 'Vật lí (KHTN 8)',
    grade: 'Lớp 8',
    textbook: 'KHTN 8 — Kết nối tri thức với cuộc sống',
    lessonName: 'Bài 16: Áp suất chất lỏng. Áp suất khí quyển',
    pageNumber: 'Hình 16.5',
    sectionType: 'Ứng dụng thực tiễn · Định luật Pascal & máy nén thủy lực',
    realLifeApplication:
      'Ứng dụng nguyên lí máy nén thủy lực (cầu nâng 1 trụ rửa/sửa xe ô tô, kích thủy lực, phanh dầu ô tô) giúp dùng một lực tay nhỏ tác dụng lên pit-tông nhỏ để tạo ra lực nâng cực lớn ở pit-tông lớn, dễ dàng nâng bổng cả chiếc ô tô nặng hàng tấn.',
    scientificPrinciple:
      'Theo định luật Pascal, chất lỏng đứng yên trong bình kín truyền nguyên vẹn áp suất tác dụng lên nó theo mọi hướng: p = F₁ / S₁ = F₂ / S₂, suy ra F₂ / F₁ = S₂ / S₁. Khi diện tích pit-tông lớn S₂ lớn hơn S₁ bao nhiêu lần thì lực nâng F₂ lớn hơn lực tác dụng F₁ bấy nhiêu lần, đồng thời quãng đường dịch chuyển giảm tương ứng theo bảo toàn thể tích (S₁·h₁ = S₂·h₂).',
    summary:
      'Mô phỏng 3D tương tác cầu nâng rửa xe thủy lực theo Hình 16.5 SGK KHTN 8: kéo trực tiếp tay cầm đòn bẩy 3D hoặc điều chỉnh lực F₁, tỉ số tiết diện S₂/S₁ và khối lượng ô tô; bật/tắt mặt cắt ống ngầm Z = 0 và chế độ sàn gara thực tế, quan sát tia áp suất Pascal đẳng hướng, vectơ lực F₁/F₂/P, thước đo h₁/h₂, bảng so sánh nhánh nhỏ – nhánh lớn, âm thanh thủy lực và hướng dẫn nguyên lí SGK.',
    version: '1.0.0',
    rawHtml: '',
    nativeAppKey: 'apsuatruaxe',
    createdAt: '2026-01-27 08:00',
    updatedAt: '2026-01-27 08:00',
    approvalStatus: 'approved',
    validationScore: '7/7',
  },
  {
    projectId: 'sil-default-khtn8-kntt-b7-xu-li-khi-doc-o-to',
    appId: 'ol3d-life-khtn8-kntt-b7-xu-li-khi-doc-o-to',
    title: 'Xử lí khí độc của xe ô tô',
    subject: 'Hóa học (KHTN 8)',
    grade: 'Lớp 8',
    textbook: 'KHTN 8 — Kết nối tri thức với cuộc sống',
    lessonName: 'Bài 7: Tốc độ phản ứng và chất xúc tác',
    pageNumber: 'Bộ xúc tác khí thải 3D',
    sectionType: 'Ứng dụng thực tiễn · Chất xúc tác & diện tích bề mặt',
    realLifeApplication:
      'Lắp đặt bộ chuyển đổi xúc tác lõi tổ ong (phủ kim loại quý Pt, Pd, Rh) trong hệ thống ống xả xe ô tô giúp nhanh chóng chuyển hóa khí thải độc hại (CO, các oxide của nitrogen) thành khí ít độc hại hơn (CO₂, N₂, H₂O) trước khi thải ra môi trường.',
    scientificPrinciple:
      'Chất xúc tác làm tăng tốc độ phản ứng hóa học nhưng vẫn giữ nguyên về khối lượng và tính chất hóa học sau phản ứng. Kết hợp lõi gốm dạng tổ ong gồm nhiều kênh lục giác nhỏ giúp tăng diện tích bề mặt tiếp xúc giữa khí thải và lớp xúc tác, đẩy nhanh quá trình chuyển hóa CO thành CO₂ và các oxide của nitrogen thành khí N₂.',
    summary:
      'Mô phỏng 3D tương tác hệ thống động cơ đốt trong 4 xi-lanh và bộ xúc tác tổ ong trên ô tô: 4 giai đoạn quan sát, chế độ xe đầy đủ / X-quang / mặt cắt, điều chỉnh vòng tua động cơ và lượng O₂, lọc từng luồng khí (CO → CO₂, Oxide N → N₂), âm thanh động cơ thực tế, thuyết minh giọng nữ 5 phần, nghiên cứu SGK và 5 câu hỏi kiểm tra nhanh.',
    version: '1.0.0',
    rawHtml: '',
    nativeAppKey: 'xeoto',
    createdAt: '2026-01-26 08:00',
    updatedAt: '2026-01-26 08:00',
    approvalStatus: 'approved',
    validationScore: '7/7',
  },
  {
    projectId: 'sil-default-khtn8-kntt-b15-ap-suat-chat-khi',
    appId: 'ol3d-life-khtn8-kntt-b15-ap-suat-chat-khi',
    title: 'Áp suất của chất khí lên bình chứa',
    subject: 'Vật lí (KHTN 8)',
    grade: 'Lớp 8',
    textbook: 'KHTN 8 — Kết nối tri thức với cuộc sống',
    lessonName: 'Bài 15: Áp suất lên một bề mặt',
    pageNumber: 'Bơm xe đạp 3D',
    sectionType: 'Ứng dụng thực tiễn · Áp suất chất khí',
    realLifeApplication:
      'Ứng dụng nguyên lý bơm pít-tông, van một chiều và áp suất chất khí tác dụng lên thành bình chứa khi bơm lốp xe đạp, bơm bóng và vận hành thiết bị khí nén.',
    scientificPrinciple:
      'Các phân tử chất khí chuyển động không ngừng và va chạm lên thành bình chứa gây ra áp suất. Khi đẩy pít-tông bơm xe đạp xuống, thể tích khoang xi-lanh giảm làm áp suất khí tăng mạnh thắng áp suất trong lốp, mở van xả và van xe để đưa thêm khí vào lốp; lượng khí tăng trong thể tích lốp gần như không đổi làm áp suất khí lên thành lốp tăng giúp lốp căng cứng.',
    summary:
      'Mô phỏng 3D tương tác mặt cắt bơm xe đạp và lốp xe: kéo trực tiếp tay cầm pít-tông hoặc chạy nhịp bơm tự động, quan sát đóng/mở van nạp – van xả – van xe, chuyển động hạt khí, độ căng lốp biến dạng, đồ thị áp suất thời gian thực, thay đổi thể tích lốp và bảng kiến thức.',
    version: '1.0.0',
    rawHtml: '',
    nativeAppKey: 'bomxedap',
    createdAt: '2026-01-25 08:00',
    updatedAt: '2026-01-25 08:00',
    approvalStatus: 'approved',
    validationScore: '7/7',
  },
  {
    projectId: 'sil-default-khtn7-kntt-b12-song-am',
    appId: 'ol3d-life-khtn7-kntt-b12-song-am',
    title: 'Bài 12: Sóng Âm',
    subject: 'Vật lí (KHTN 7)',
    grade: 'Lớp 7',
    textbook: 'KHTN 7 — Kết nối tri thức với cuộc sống',
    lessonName: 'Bài 12: Sóng Âm',
    pageNumber: 'Hình 12.8',
    sectionType: 'Thí nghiệm 3D · Âm thanh trong chân không',
    realLifeApplication:
      'Giải thích vì sao các phi hành gia ngoài không gian vũ trụ (chân không) phải liên lạc bằng sóng vô tuyến thay vì nói chuyện trực tiếp, và ứng dụng cửa kính cách âm hút chân không giảm tiếng ồn.',
    scientificPrinciple:
      'Sóng âm là sự lan truyền dao động trong các môi trường vật chất (rắn, lỏng, khí). Khi hút dần không khí ra khỏi chuông thủy tinh bằng bơm chân không, mật độ phân tử khí giảm làm tiếng chuông đồng hồ nhỏ dần rồi tắt hẳn — chứng tỏ sóng âm không truyền được trong chân không.',
    summary:
      'Mô phỏng phòng thí nghiệm Vật lí 3D tương tác gồm đồng hồ báo thức trong chuông thủy tinh, bơm hút chân không và áp kế; cho phép hút/nạp không khí, quan sát dao động búa chuông, sóng âm, áp suất kPa, nghe cường độ âm thanh thay đổi theo thời gian thực và xem kết luận SGK.',
    version: '1.0.0',
    rawHtml: '',
    nativeAppKey: 'am-thanh-khtn',
    createdAt: '2026-01-24 08:00',
    updatedAt: '2026-01-24 08:00',
    approvalStatus: 'approved',
    validationScore: '7/7',
  },
  {
    projectId: 'sil-default-khtn6-kntt-b13-mot-so-nguyen-lieu',
    appId: 'ol3d-life-khtn6-kntt-b13-mot-so-nguyen-lieu',
    title: 'Bài 13: Một số nguyên liệu',
    subject: 'Khoa học tự nhiên (KHTN 6)',
    grade: 'Lớp 6',
    textbook: 'KHTN 6 — Kết nối tri thức với cuộc sống',
    lessonName: 'Bài 13: Một số nguyên liệu',
    pageNumber: 'Hình 13.3 & 13.4',
    sectionType: 'Quy trình sản xuất vôi sống & clinker (xi măng)',
    realLifeApplication:
      'Nung đá vôi trong lò đứng để sản xuất vôi sống (CaO) phục vụ xây dựng, nông nghiệp và nung hỗn hợp đá vôi – đất sét trong lò quay để sản xuất clinker làm xi măng.',
    scientificPrinciple:
      'Đá vôi (CaCO₃) bị nhiệt phân ở ~900°C–1000°C tạo vôi sống (CaO) và khí CO₂ (CaCO₃ → CaO + CO₂). Trong lò quay xi măng (~1400°C–1450°C), hỗn hợp đá vôi và đất sét phản ứng thiêu kết tạo hạt clinker, sau đó nghiền cùng phụ gia thạch cao để tạo xi măng.',
    summary:
      'Mô phỏng 3D tương tác hai quy trình công nghiệp từ đá vôi: lò đứng nung vôi sống (Hình 13.3) và lò quay sản xuất clinker xi măng (Hình 13.4), kèm góc nhìn mặt cắt, điều chỉnh tốc độ, phương trình hóa học, bảng so sánh và kết luận bài học.',
    version: '1.0.0',
    rawHtml: '',
    nativeAppKey: 'khtn6-bai13',
    createdAt: '2026-01-22 08:00',
    updatedAt: '2026-01-22 08:00',
    approvalStatus: 'approved',
    validationScore: '7/7',
  },
  {
    projectId: 'sil-default-khtn9-kntt-b20-lo-luyen-gang',
    appId: 'ol3d-life-khtn9-kntt-b20-lo-luyen-gang',
    title: 'Lò luyện gang',
    subject: 'Hóa học (KHTN 9)',
    grade: 'Lớp 9',
    textbook: 'KHTN 9 — Kết nối tri thức với cuộc sống',
    lessonName: 'Bài 20: Tách kim loại và việc sử dụng hợp kim',
    pageNumber: 'Sản xuất gang',
    sectionType: 'Ứng dụng thực tiễn · Lò cao luyện gang',
    realLifeApplication:
      'Sản xuất gang quy mô công nghiệp trong lò cao từ quặng sắt, than cốc và đá vôi để đúc khuôn, chế tạo máy móc và làm nguyên liệu luyện thép trong xây dựng, giao thông.',
    scientificPrinciple:
      'Ở nhiệt độ cao trong lò cao (~1800°C), than cốc cháy tạo khí CO khử iron oxide trong quặng sắt (Fe₂O₃ + 3CO → 2Fe + 3CO₂) thành sắt nóng chảy hòa tan carbon tạo gang lỏng (>95% Fe, 2–5% C) lắng xuống đáy lò; đá vôi phân hủy tạo CaO kết hợp tạp chất SiO₂ tạo xỉ lỏng (CaSiO₃) nhẹ hơn nổi lên trên và tháo ra ở cửa trên.',
    summary:
      'Mô phỏng 3D tương tác mặt cắt dọc lò cao sản xuất gang: nạp 3 nguyên liệu (quặng sắt, than cốc, đá vôi), thổi không khí nóng ngược dòng, phân vùng nhiệt độ, mở cửa tháo xỉ/tháo gang, quy trình 6 bước, âm thanh lò cao và đối chiếu luyện gang thành thép.',
    version: '1.0.0',
    rawHtml: '',
    nativeAppKey: 'blast-furnace',
    createdAt: '2026-01-20 08:00',
    updatedAt: '2026-01-20 08:00',
    approvalStatus: 'approved',
    validationScore: '7/7',
  },
  {
    projectId: 'sil-default-khtn9-kntt-b6-cap-quang',
    appId: 'ol3d-life-khtn9-kntt-b6-cap-quang',
    title: 'Ứng dụng Phản xạ toàn phần trong Cáp quang',
    subject: 'Vật lí (KHTN 9)',
    grade: 'Lớp 9',
    textbook: 'KHTN 9 — Kết nối tri thức với cuộc sống',
    lessonName: 'Bài 6: Phản xạ toàn phần',
    pageNumber: 'Trang 32',
    sectionType: 'Em có biết / Ứng dụng thực tiễn',
    realLifeApplication:
      'Truyền tín hiệu Internet tốc độ cao bằng sợi cáp quang và ống nội soi quang học trong y học.',
    scientificPrinciple:
      'Khi ánh sáng truyền từ lõi thủy tinh chiết suất lớn (n₁) sang vỏ bọc chiết suất nhỏ hơn (n₂) với góc tới i ≥ i_gh (sin i_gh = n₂ / n₁), toàn bộ tia sáng bị phản xạ trở lại lõi (phản xạ toàn phần), giúp ánh sáng truyền đi rất xa kể cả khi sợi cáp uốn cong.',
    summary:
      'Mô phỏng trực quan đường truyền tia sáng trong sợi cáp quang, cho phép học sinh điều chỉnh góc tới, chiết suất lõi n₁, chiết suất vỏ n₂ và độ uốn cong để quan sát ranh giới giữa phản xạ toàn phần và khúc xạ thoát tia.',
    version: '1.0.0',
    rawHtml: OPTICAL_FIBER_SAMPLE_HTML,
    createdAt: '2026-01-15 08:00',
    updatedAt: '2026-01-15 08:00',
    approvalStatus: 'approved',
    validationScore: '7/7',
  },
];

/**
 * Merge newly shipped built-in projects into a user's stored project list
 * while respecting any built-in project IDs the user previously deleted.
 */
const SUPERSEDED_DEFAULT_IDS = new Set([
  'sil-default-khtn7-nhat-thuc-nguyet-thuc',
  'sil-default-khtn8-hien-tuong-mua-acid-3d',
  'sil-default-khtn9-h23-co-nang-3d',
]);

const SUPERSEDED_APP_IDS = new Set([
  'ol3d-life-khtn8-hien-tuong-mua-acid-3d',
  'ol3d-life-khtn9-h23-co-nang-3d',
]);

export function mergeBuiltInScienceInLifeProjects(
  storedProjects: ScienceInLifeProject[],
  deletedDefaultIds: ReadonlyArray<string> = [],
): ScienceInLifeProject[] {
  const deletedSet = new Set(deletedDefaultIds);
  const filteredStored = storedProjects.filter(
    (p) =>
      !SUPERSEDED_DEFAULT_IDS.has(p.projectId) &&
      !SUPERSEDED_APP_IDS.has(p.appId) &&
      (p.nativeAppKey as string | undefined) !== 'muacid' &&
      (p.nativeAppKey as string | undefined) !== 'dongcothenag',
  );
  const existingIds = new Set(filteredStored.map((p) => p.projectId));
  const defaultsById = new Map(
    DEFAULT_SCIENCE_IN_LIFE_PROJECTS.map((p) => [p.projectId, p]),
  );

  // Preserve nativeAppKey if a stored copy of a built-in project exists
  const normalizedStored = filteredStored.map((proj) => {
    const builtIn = defaultsById.get(proj.projectId);
    if (builtIn?.nativeAppKey && !proj.nativeAppKey) {
      return { ...proj, nativeAppKey: builtIn.nativeAppKey };
    }
    return proj;
  });

  const missingDefaults = DEFAULT_SCIENCE_IN_LIFE_PROJECTS.filter(
    (def) => !existingIds.has(def.projectId) && !deletedSet.has(def.projectId),
  );

  return [...missingDefaults, ...normalizedStored];
}
