import React, { useState, useMemo, useRef, useEffect, Suspense, lazy } from 'react';
import {
  ScienceInLifeProject,
  ScienceInLifeValidationReport,
  validateScienceInLifeHtml,
} from '../../dich-vu/kiem-tra-khoa-hoc-doi-song';
import { formatExactSaveDateTime } from './khung-nhin-trang-chu-hoc-sinh';
import scienceInLifePromptMdRaw from '../../../public/templates/OPENLAB_SCIENCE_IN_LIFE_PROMPT.md?raw';

const BlastFurnaceSimulation = lazy(() =>
  import('./lo-cao/lo-cao-mo-phong').then((m) => ({ default: m.BlastFurnaceSimulation })),
);
const Khtn6Bai13Simulation = lazy(() =>
  import('./khtn6-bai13/khtn6-bai13-mo-phong').then((m) => ({ default: m.Khtn6Bai13Simulation })),
);
const AmThanhKhtnSimulation = lazy(() =>
  import('./am-thanh-khtn/am-thanh-khtn-mo-phong').then((m) => ({ default: m.AmThanhKhtnSimulation })),
);
const BomXeDapSimulation = lazy(() =>
  import('./bomxedap/bom-xe-dap-mo-phong').then((m) => ({ default: m.BomXeDapSimulation })),
);
const XeOtoSimulation = lazy(() =>
  import('./xeoto/xe-oto-mo-phong').then((m) => ({ default: m.XeOtoSimulation })),
);
const ApSuatRuaXeSimulation = lazy(() =>
  import('./apsuatruaxe/ap-suat-rua-xe-mo-phong').then((m) => ({ default: m.ApSuatRuaXeSimulation })),
);
const BinhNuocSimulation = lazy(() =>
  import('./binhnc/binh-nuoc-mo-phong').then((m) => ({ default: m.BinhNuocSimulation })),
);
const BinhXitNuocSimulation = lazy(() =>
  import('./xitnc/binh-xit-nuoc-mo-phong').then((m) => ({ default: m.BinhXitNuocSimulation })),
);
const NhatThucNguyetThucSimulation = lazy(() =>
  import('./nhatthuc/nhat-thuc-nguyet-thuc-mo-phong').then((m) => ({ default: m.NhatThucNguyetThucSimulation })),
);
const BuaMayDongCocSimulation = lazy(() =>
  import('./dongdinh/bua-may-dong-coc-mo-phong').then((m) => ({ default: m.BuaMayDongCocSimulation })),
);
const TheNangDanHoiSimulation = lazy(() =>
  import('./bancung/the-nang-dan-hoi-mo-phong').then((m) => ({ default: m.TheNangDanHoiSimulation })),
);
const QuangHopSimulation = lazy(() =>
  import('./quanghophohap/quang-hop-mo-phong').then((m) => ({ default: m.QuangHopSimulation })),
);
const ChiThiPhSimulation = lazy(() =>
  import('./ph/chi-thi-ph-mo-phong').then((m) => ({ default: m.ChiThiPhSimulation })),
);
const PhanXaAmSimulation = lazy(() =>
  import('./songam/phan-xa-am-mo-phong').then((m) => ({ default: m.PhanXaAmSimulation })),
);
const DanGhitaSimulation = lazy(() =>
  import('./dan/dan-ghita-mo-phong').then((m) => ({ default: m.DanGhitaSimulation })),
);
import {
  ArrowLeft,
  Download,
  Upload,
  Search,
  Play,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  X,
  BookOpen,
  Lightbulb,
  Sparkles,
  FileCode2,
  RotateCcw,
  PanelRightClose,
  PanelRightOpen,
  ShieldCheck,
} from 'lucide-react';

export interface ScienceInLifeHubViewProps {
  projects: ScienceInLifeProject[];
  isDarkMode: boolean;
  onBackToHome: () => void;
  onAddProject: (project: ScienceInLifeProject) => void;
  onUpdateProject: (project: ScienceInLifeProject) => void;
  onDeleteProject: (projectId: string) => void;
}

type TextbookFilterValue =
  | 'all'
  | 'Kết nối tri thức'
  | 'Chân trời sáng tạo'
  | 'Cánh diều';

const TEXTBOOK_FILTERS: ReadonlyArray<{
  value: TextbookFilterValue;
  label: string;
}> = [
  { value: 'all', label: 'Tất cả' },
  { value: 'Kết nối tri thức', label: 'Kết nối tri thức' },
  { value: 'Chân trời sáng tạo', label: 'Chân trời sáng tạo' },
  { value: 'Cánh diều', label: 'Cánh diều' },
];

function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function splitTextbookAndGrade(combined: string): {
  textbook: string;
  grade: string;
} {
  const cleaned = combined.trim();
  const gradeMatch = cleaned.match(/lớp\s*\d+|khtn\s*\d+/i);
  if (gradeMatch) {
    const numMatch = gradeMatch[0].match(/\d+/);
    const grade = numMatch ? `Lớp ${numMatch[0]}` : 'THCS';
    return { textbook: cleaned, grade };
  }
  return { textbook: cleaned || 'KHTN THCS', grade: 'THCS' };
}

function splitPageAndSection(combined: string): {
  pageNumber: string;
  sectionType: string;
} {
  const cleaned = combined.trim();
  if (!cleaned) {
    return { pageNumber: '', sectionType: 'Em có biết / Ứng dụng thực tiễn' };
  }
  const parts = cleaned.split(/\s*[—–\-|·]\s*/);
  if (parts.length >= 2) {
    return {
      pageNumber: parts[0].trim(),
      sectionType: parts.slice(1).join(' — ').trim(),
    };
  }
  return { pageNumber: cleaned, sectionType: 'Ứng dụng thực tiễn' };
}

function formatPageAndSection(pageNumber: string, sectionType: string): string {
  const p = pageNumber.trim();
  const s = sectionType.trim();
  if (p && s) return `${p} — ${s}`;
  return p || s;
}

export const ScienceInLifeHubView: React.FC<ScienceInLifeHubViewProps> = ({
  projects,
  isDarkMode,
  onBackToHome,
  onAddProject,
  onUpdateProject,
  onDeleteProject,
}) => {
  // Search & filter state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [textbookFilter, setTextbookFilter] =
    useState<TextbookFilterValue>('all');

  // Upload & Validation Modal state
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [uploadFileName, setUploadFileName] = useState<string>('');
  const [uploadFileSizeKb, setUploadFileSizeKb] = useState<number>(0);
  const [uploadRawHtml, setUploadRawHtml] = useState<string>('');
  const [validationReport, setValidationReport] =
    useState<ScienceInLifeValidationReport | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [uploadReadError, setUploadReadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Upload Form fields (auto-filled from extractedManifest, editable before publishing)
  const [formTitle, setFormTitle] = useState<string>('');
  const [formLessonName, setFormLessonName] = useState<string>('');
  const [formTextbookGrade, setFormTextbookGrade] = useState<string>('');
  const [formPageSection, setFormPageSection] = useState<string>('');
  const [formRealLifeApplication, setFormRealLifeApplication] =
    useState<string>('');
  const [formScientificPrinciple, setFormScientificPrinciple] =
    useState<string>('');

  // Edit Metadata Modal state
  const [editingProject, setEditingProject] =
    useState<ScienceInLifeProject | null>(null);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editLessonName, setEditLessonName] = useState<string>('');
  const [editTextbookGrade, setEditTextbookGrade] = useState<string>('');
  const [editPageSection, setEditPageSection] = useState<string>('');
  const [editRealLifeApplication, setEditRealLifeApplication] =
    useState<string>('');
  const [editScientificPrinciple, setEditScientificPrinciple] =
    useState<string>('');

  // Delete confirmation state (in-app dialog, no window.confirm)
  const [pendingDeleteProject, setPendingDeleteProject] =
    useState<ScienceInLifeProject | null>(null);

  // Fullscreen Simulation Modal state
  const [viewingProject, setViewingProject] =
    useState<ScienceInLifeProject | null>(null);
  const [isSummaryDrawerOpen, setIsSummaryDrawerOpen] = useState<boolean>(true);
  const [iframeReloadKey, setIframeReloadKey] = useState<number>(0);

  // Close active modal on Escape
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (pendingDeleteProject) {
        setPendingDeleteProject(null);
      } else if (viewingProject) {
        setViewingProject(null);
      } else if (editingProject) {
        setEditingProject(null);
      } else if (isUploadModalOpen) {
        setIsUploadModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    pendingDeleteProject,
    viewingProject,
    editingProject,
    isUploadModalOpen,
  ]);

  const filteredProjects = useMemo(() => {
    const normQuery = normalizeSearchText(searchQuery);
    const normFilter =
      textbookFilter === 'all' ? '' : normalizeSearchText(textbookFilter);

    return projects.filter((proj) => {
      if (normFilter) {
        const normTextbook = normalizeSearchText(proj.textbook || '');
        if (!normTextbook.includes(normFilter)) {
          return false;
        }
      }
      if (!normQuery) return true;
      const haystack = normalizeSearchText(
        [
          proj.title,
          proj.lessonName,
          proj.textbook,
          proj.grade,
          proj.pageNumber,
          proj.sectionType,
          proj.realLifeApplication,
          proj.scientificPrinciple,
        ].join(' '),
      );
      return haystack.includes(normQuery);
    });
  }, [projects, searchQuery, textbookFilter]);

  const resetUploadModalState = () => {
    setUploadFileName('');
    setUploadFileSizeKb(0);
    setUploadRawHtml('');
    setValidationReport(null);
    setUploadReadError(null);
    setFormTitle('');
    setFormLessonName('');
    setFormTextbookGrade('');
    setFormPageSection('');
    setFormRealLifeApplication('');
    setFormScientificPrinciple('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleOpenUploadModal = () => {
    resetUploadModalState();
    setIsUploadModalOpen(true);
  };

  const processSelectedHtmlFile = async (file: File) => {
    setUploadReadError(null);
    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.html') && !lowerName.endsWith('.htm')) {
      setUploadReadError(
        'Vui lòng chọn tệp mô phỏng có định dạng .html hoặc .htm.',
      );
      return;
    }

    try {
      const text = await file.text();
      setUploadFileName(file.name);
      setUploadFileSizeKb(Math.max(1, Math.round(file.size / 1024)));
      setUploadRawHtml(text);

      const report = validateScienceInLifeHtml(text);
      setValidationReport(report);

      const manifest = report.extractedManifest;
      setFormTitle(manifest?.title || file.name.replace(/\.html?$/i, ''));
      setFormLessonName(manifest?.lessonName || '');

      const tb = manifest?.textbook || '';
      const gr = manifest?.grade || '';
      if (tb && gr && !tb.toLowerCase().includes(gr.toLowerCase())) {
        setFormTextbookGrade(`${tb} (${gr})`);
      } else {
        setFormTextbookGrade(tb || gr);
      }

      setFormPageSection(
        formatPageAndSection(
          manifest?.pageNumber || '',
          manifest?.sectionType || '',
        ),
      );
      setFormRealLifeApplication(manifest?.realLifeApplication || '');
      setFormScientificPrinciple(manifest?.scientificPrinciple || '');
    } catch {
      setUploadReadError(
        'Không thể đọc nội dung tệp HTML. Vui lòng thử lại với tệp hợp lệ.',
      );
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processSelectedHtmlFile(file);
    }
  };

  const handleDropFile = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processSelectedHtmlFile(file);
    }
  };

  const canSubmitUpload =
    Boolean(validationReport?.canApprove) &&
    formTitle.trim().length > 0 &&
    formLessonName.trim().length > 0 &&
    uploadRawHtml.trim().length > 0;

  const handleConfirmApproveUpload = () => {
    if (!canSubmitUpload || !validationReport) return;
    const manifest = validationReport.extractedManifest;
    const nowText = formatExactSaveDateTime(new Date());
    const { textbook, grade } = splitTextbookAndGrade(formTextbookGrade);
    const { pageNumber, sectionType } = splitPageAndSection(formPageSection);

    const newProject: ScienceInLifeProject = {
      projectId: `sil-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      appId: manifest?.appId || `ol3d-life-${Date.now()}`,
      title: formTitle.trim(),
      subject: manifest?.subject || 'Khoa học tự nhiên',
      grade: manifest?.grade || grade,
      textbook: textbook || manifest?.textbook || 'KHTN THCS',
      lessonName: formLessonName.trim(),
      pageNumber: pageNumber || manifest?.pageNumber || 'SGK',
      sectionType:
        sectionType || manifest?.sectionType || 'Em có biết / Ứng dụng thực tiễn',
      realLifeApplication:
        formRealLifeApplication.trim() ||
        manifest?.realLifeApplication ||
        'Ứng dụng kiến thức khoa học tự nhiên vào đời sống.',
      scientificPrinciple:
        formScientificPrinciple.trim() ||
        manifest?.scientificPrinciple ||
        'Dựa trên nguyên lý khoa học tự nhiên trong sách giáo khoa.',
      summary:
        manifest?.summary ||
        formRealLifeApplication.trim() ||
        formTitle.trim(),
      version: manifest?.version || '1.0.0',
      rawHtml: uploadRawHtml,
      createdAt: nowText,
      updatedAt: nowText,
      approvalStatus: 'approved',
      validationScore: `${validationReport.passedCount}/${validationReport.totalGates}`,
    };

    onAddProject(newProject);
    setIsUploadModalOpen(false);
    resetUploadModalState();
  };

  const handleOpenEditModal = (project: ScienceInLifeProject) => {
    setEditingProject(project);
    setEditTitle(project.title);
    setEditLessonName(project.lessonName);
    setEditTextbookGrade(
      project.grade &&
        !project.textbook.toLowerCase().includes(project.grade.toLowerCase())
        ? `${project.textbook} (${project.grade})`
        : project.textbook,
    );
    setEditPageSection(
      formatPageAndSection(project.pageNumber, project.sectionType),
    );
    setEditRealLifeApplication(project.realLifeApplication);
    setEditScientificPrinciple(project.scientificPrinciple);
  };

  const handleSaveEditProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    if (!editTitle.trim() || !editLessonName.trim()) return;

    const { textbook, grade } = splitTextbookAndGrade(editTextbookGrade);
    const { pageNumber, sectionType } = splitPageAndSection(editPageSection);

    onUpdateProject({
      ...editingProject,
      title: editTitle.trim(),
      lessonName: editLessonName.trim(),
      textbook: textbook || editingProject.textbook,
      grade: grade || editingProject.grade,
      pageNumber: pageNumber || editingProject.pageNumber,
      sectionType: sectionType || editingProject.sectionType,
      realLifeApplication:
        editRealLifeApplication.trim() || editingProject.realLifeApplication,
      scientificPrinciple:
        editScientificPrinciple.trim() || editingProject.scientificPrinciple,
      updatedAt: formatExactSaveDateTime(new Date()),
    });
    setEditingProject(null);
  };

  const handleOpenSimulation = (project: ScienceInLifeProject) => {
    setViewingProject(project);
    setIsSummaryDrawerOpen(!project.nativeAppKey);
    setIframeReloadKey((k) => k + 1);
  };

  const handleDownloadPromptMd = () => {
    const blob = new Blob([scienceInLifePromptMdRaw], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'OPENLAB_SCIENCE_IN_LIFE_PROMPT.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Shared theme classes aligned with OpenLab 3D palette
  const pageBg = isDarkMode
    ? 'bg-[#081222] text-slate-100'
    : 'bg-[#EEF5FF] text-[#09234C]';
  const surfaceCard = isDarkMode
    ? 'bg-[#0F1E36] border-[#264B82]'
    : 'bg-white border-[#C5DCFA]';
  const subtleSurface = isDarkMode
    ? 'bg-[#132644] border-[#264B82]'
    : 'bg-[#F5F9FF] border-[#C5DCFA]';
  const textMuted = isDarkMode ? 'text-slate-300' : 'text-[#425B80]';
  const textSubtle = isDarkMode ? 'text-slate-400' : 'text-[#5A7396]';
  const inputCls = isDarkMode
    ? 'bg-[#091426] border-[#2D5087] text-slate-100 placeholder:text-slate-400 focus:border-[#A78BFA] focus:ring-2 focus:ring-[#7C3AED]/35'
    : 'bg-white border-[#B4CEE8] text-[#09234C] placeholder:text-[#6B84A6] focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/20';

  return (
    <div
      id="science-in-life-hub-view"
      className={`flex-1 w-full overflow-y-auto transition-colors ${pageBg}`}
    >
      <div className="w-full max-w-[1360px] mx-auto px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* TOP TOOLBAR & HEADER */}
        <section
          className={`rounded-[18px] border p-5 sm:p-6 space-y-5 ${surfaceCard}`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
              <button
                type="button"
                onClick={onBackToHome}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-[11px] border text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isDarkMode
                    ? 'bg-[#132644] border-[#2D5087] text-slate-100 hover:bg-[#1A335C] hover:border-[#38BDF8]'
                    : 'bg-[#F1F6FE] border-[#BDD6F7] text-[#0D2750] hover:bg-[#E2EEFC]'
                }`}
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Trang chủ</span>
              </button>

              <div className="min-w-0">
                <h1
                  className={`text-xl sm:text-2xl font-black tracking-tight text-balance ${
                    isDarkMode ? 'text-white' : 'text-[#09234C]'
                  }`}
                >
                  Khoa học trong đời sống
                </h1>
                <p className={`text-xs sm:text-sm font-medium mt-0.5 ${textMuted}`}>
                  Mô phỏng ứng dụng thực tiễn &amp; mục &quot;Em có biết&quot; SGK ·{' '}
                  <span className="font-mono tabular-nums font-bold">
                    {projects.length}
                  </span>{' '}
                  dự án đã duyệt
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleDownloadPromptMd}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-[11px] border text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isDarkMode
                    ? 'bg-[#132644] border-[#385E9C] text-[#E2E8F0] hover:bg-[#1B345E] hover:border-[#7DD3FC]'
                    : 'bg-white border-[#B9D3F5] text-[#0F2C59] hover:bg-[#F0F7FF]'
                }`}
              >
                <Download className="w-4 h-4 shrink-0 text-[#0EA5E9]" />
                <span>Tải file hướng dẫn AI (.md)</span>
              </button>

              <button
                type="button"
                onClick={handleOpenUploadModal}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[11px] bg-gradient-to-r from-[#7C3AED] to-[#D97706] hover:from-[#6D28D9] hover:to-[#B45309] text-white text-sm font-extrabold whitespace-nowrap shrink-0 shadow-sm transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>+ Tải lên dự án ứng dụng (.html)</span>
              </button>
            </div>
          </div>

          {/* Search & Textbook Filter Row */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-4 border-t border-slate-200/70 dark:border-[#1E3A66]">
            <div className="relative flex-1 max-w-xl">
              <Search
                className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${textSubtle}`}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo tên ứng dụng, tên bài học, số trang hoặc nguyên lý..."
                aria-label="Tìm kiếm dự án Khoa học trong đời sống"
                className={`w-full pl-10 pr-9 py-2.5 rounded-[11px] border text-sm font-medium outline-none transition-colors ${inputCls}`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md cursor-pointer ${
                    isDarkMode
                      ? 'text-slate-400 hover:text-white'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="Lọc theo bộ sách giáo khoa"
              className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-[12px] border ${
                isDarkMode
                  ? 'bg-[#091426] border-[#264B82]'
                  : 'bg-[#EEF5FF] border-[#C5DCFA]'
              }`}
            >
              {TEXTBOOK_FILTERS.map((opt) => {
                const isActive = textbookFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setTextbookFilter(opt.value)}
                    className={`px-3 py-1.5 rounded-[8px] text-xs sm:text-[13px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#7C3AED] text-white shadow-xs'
                        : isDarkMode
                          ? 'text-slate-300 hover:text-white hover:bg-[#132644]'
                          : 'text-[#334E73] hover:text-[#09234C] hover:bg-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* PROJECTS GRID (1-3 RESPONSIVE COLUMNS) */}
        {filteredProjects.length === 0 ? (
          <div
            className={`rounded-[18px] border p-10 text-center space-y-4 ${surfaceCard}`}
          >
            <div className="w-12 h-12 mx-auto rounded-[12px] bg-[#7C3AED]/15 text-[#A78BFA] flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2
                className={`text-lg font-extrabold ${
                  isDarkMode ? 'text-white' : 'text-[#09234C]'
                }`}
              >
                {projects.length === 0
                  ? 'Chưa có dự án Khoa học trong đời sống nào'
                  : 'Không tìm thấy dự án phù hợp'}
              </h2>
              <p className={`text-sm max-w-md mx-auto ${textMuted}`}>
                {projects.length === 0
                  ? 'Hãy tải file hướng dẫn AI (.md) để tạo mô phỏng từ ảnh SGK, sau đó tải tệp .html lên để hệ thống tự kiểm duyệt 7 cổng.'
                  : 'Thử xóa từ khóa tìm kiếm hoặc chọn bộ sách "Tất cả" để xem đầy đủ danh sách.'}
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-1">
              {(searchQuery || textbookFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setTextbookFilter('all');
                  }}
                  className={`px-4 py-2 rounded-[10px] border text-sm font-bold cursor-pointer ${
                    isDarkMode
                      ? 'bg-[#132644] border-[#2D5087] text-slate-100 hover:bg-[#1B345E]'
                      : 'bg-white border-[#B9D3F5] text-[#0D2750] hover:bg-[#F0F7FF]'
                  }`}
                >
                  Đặt lại bộ lọc
                </button>
              )}
              <button
                type="button"
                onClick={handleOpenUploadModal}
                className="px-4 py-2 rounded-[10px] bg-gradient-to-r from-[#7C3AED] to-[#D97706] text-white text-sm font-extrabold cursor-pointer"
              >
                + Tải lên dự án (.html)
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-stretch">
            {filteredProjects.map((project) => (
              <article
                key={project.projectId}
                className={`rounded-[16px] border p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isDarkMode
                    ? 'bg-[#0F1E36] border-[#264B82] hover:border-[#8B5CF6]'
                    : 'bg-white border-[#C5DCFA] hover:border-[#7C3AED] shadow-xs'
                }`}
              >
                <div className="space-y-3">
                  {/* Top verification & subject line */}
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 font-extrabold font-mono tabular-nums ${
                        isDarkMode ? 'text-[#34D399]' : 'text-[#047857]'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Đã duyệt {project.validationScore}</span>
                    </span>
                    <span className={`font-semibold truncate ${textSubtle}`}>
                      {[project.subject, project.grade].filter(Boolean).join(' · ')}
                    </span>
                  </div>

                  {/* Title & Lesson */}
                  <div className="space-y-1">
                    <h2
                      className={`text-lg font-extrabold leading-snug ${
                        isDarkMode ? 'text-white' : 'text-[#09234C]'
                      }`}
                    >
                      {project.title}
                    </h2>
                    <p
                      className={`text-sm font-bold ${
                        isDarkMode ? 'text-[#FCD34D]' : 'text-[#6D28D9]'
                      }`}
                    >
                      {project.lessonName}
                    </p>
                  </div>

                  {/* Textbook & Page metadata */}
                  <div
                    className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold ${textMuted}`}
                  >
                    {project.textbook && <span>{project.textbook}</span>}
                    {project.pageNumber && (
                      <>
                        {project.textbook && <span aria-hidden="true">·</span>}
                        <span className="font-mono tabular-nums">
                          {project.pageNumber}
                        </span>
                      </>
                    )}
                    {project.sectionType && (
                      <>
                        {(project.textbook || project.pageNumber) && (
                          <span aria-hidden="true">·</span>
                        )}
                        <span>{project.sectionType}</span>
                      </>
                    )}
                  </div>

                  {/* Real-life application summary */}
                  <div
                    className={`pt-3 border-t text-[13.5px] leading-relaxed ${
                      isDarkMode
                        ? 'border-[#1E3A66] text-slate-300'
                        : 'border-[#E2EEFC] text-[#334E73]'
                    }`}
                  >
                    <span
                      className={`font-bold ${
                        isDarkMode ? 'text-slate-100' : 'text-[#09234C]'
                      }`}
                    >
                      Ứng dụng đời sống:{' '}
                    </span>
                    <span className="line-clamp-3">
                      {project.realLifeApplication}
                    </span>
                  </div>
                </div>

                {/* Card actions */}
                <div
                  className={`pt-3.5 border-t flex flex-wrap items-center gap-2 ${
                    isDarkMode ? 'border-[#1E3A66]' : 'border-[#E2EEFC]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleOpenSimulation(project)}
                    className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-[10px] bg-gradient-to-r from-[#7C3AED] to-[#D97706] hover:from-[#6D28D9] hover:to-[#B45309] text-white text-xs sm:text-[13px] font-extrabold whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                    <span>Mở mô phỏng</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenEditModal(project)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-[10px] border text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      isDarkMode
                        ? 'bg-[#132644] border-[#2D5087] text-slate-200 hover:bg-[#1B345E]'
                        : 'bg-[#F5F9FF] border-[#C5DCFA] text-[#1E3A5F] hover:bg-[#E6F0FD]'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5 shrink-0" />
                    <span>Sửa thông tin</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPendingDeleteProject(project)}
                    aria-label={`Xóa dự án ${project.title}`}
                    className={`inline-flex items-center gap-1 px-3 py-2.5 rounded-[10px] border text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      isDarkMode
                        ? 'bg-[#2A1424] border-[#7F1D3A] text-[#FDA4AF] hover:bg-[#3F1932]'
                        : 'bg-[#FFF1F2] border-[#FECDD3] text-[#BE123C] hover:bg-[#FFE4E6]'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Xóa</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* =====================================================================
          MODAL 1: TẢI LÊN & KIỂM DUYỆT TỰ ĐỘNG 7 CỔNG (.html)
         ===================================================================== */}
      {isUploadModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sil-upload-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3 sm:p-5"
        >
          <div
            className={`w-full max-w-6xl max-h-[92vh] rounded-[18px] border flex flex-col overflow-hidden shadow-2xl ${
              isDarkMode
                ? 'bg-[#0B172B] border-[#2D5087] text-slate-100'
                : 'bg-white border-[#BDD6F7] text-[#09234C]'
            }`}
          >
            {/* Modal Header */}
            <div
              className={`px-5 py-4 border-b flex items-center justify-between gap-4 shrink-0 ${
                isDarkMode
                  ? 'bg-[#0F1E36] border-[#264B82]'
                  : 'bg-[#F5F9FF] border-[#D5E6FA]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-[10px] bg-gradient-to-br from-[#7C3AED] to-[#D97706] text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="sil-upload-modal-title"
                    className={`text-base sm:text-lg font-extrabold truncate ${
                      isDarkMode ? 'text-white' : 'text-[#09234C]'
                    }`}
                  >
                    Tải lên &amp; Kiểm duyệt dự án ứng dụng (.html)
                  </h2>
                  <p className={`text-xs font-medium ${textMuted}`}>
                    Hệ thống tự động kiểm tra 7 cổng an toàn &amp; học thuật trước khi lưu vào kho
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(false)}
                aria-label="Đóng cửa sổ tải lên"
                className={`p-2 rounded-lg cursor-pointer transition-colors ${
                  isDarkMode
                    ? 'text-slate-300 hover:bg-[#1A335C] hover:text-white'
                    : 'text-slate-600 hover:bg-[#E2EEFC]'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* File Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={handleDropFile}
                className={`rounded-[14px] border-2 border-dashed p-5 transition-colors flex flex-col sm:flex-row items-center justify-between gap-4 ${
                  isDraggingFile
                    ? 'border-[#A78BFA] bg-[#7C3AED]/10'
                    : isDarkMode
                      ? 'border-[#2D5087] bg-[#0F1E36]/70'
                      : 'border-[#AFCBF2] bg-[#F8FBFF]'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-[10px] flex items-center justify-center shrink-0 ${
                      isDarkMode
                        ? 'bg-[#162D52] text-[#7DD3FC]'
                        : 'bg-[#E5F0FF] text-[#1E6BFF]'
                    }`}
                  >
                    <FileCode2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    {uploadFileName ? (
                      <>
                        <p className="text-sm font-extrabold truncate">
                          {uploadFileName}
                        </p>
                        <p className={`text-xs font-mono tabular-nums ${textMuted}`}>
                          Dung lượng: {uploadFileSizeKb} KB · Đã chạy kiểm duyệt tự động 7 cổng
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-sm font-bold">
                          Chọn hoặc kéo thả tệp mô phỏng (.html) từ máy tính
                        </p>
                        <p className={`text-xs ${textMuted}`}>
                          Tệp HTML độc lập được tạo từ khuôn mẫu OPENLAB_SCIENCE_IN_LIFE_PROMPT.md
                        </p>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".html,.htm,text/html"
                    onChange={handleFileInputChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2.5 rounded-[10px] bg-[#1E6BFF] hover:bg-[#1557D6] text-white text-xs sm:text-sm font-extrabold whitespace-nowrap cursor-pointer transition-colors"
                  >
                    {uploadFileName ? 'Chọn tệp .html khác' : 'Chọn tệp .html'}
                  </button>
                </div>
              </div>

              {uploadReadError && (
                <div className="rounded-[12px] border border-rose-500/50 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-400 flex items-center gap-2">
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>{uploadReadError}</span>
                </div>
              )}

              {/* Validation Report + Live Preview + Editable Form */}
              {validationReport && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* Left 7 cols: 7-Gate Table + Live Sandbox Preview */}
                  <div className="lg:col-span-7 space-y-5">
                    {/* 7-Gate Validation Report */}
                    <div className={`rounded-[14px] border p-4 space-y-3 ${subtleSurface}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold">
                          Kết quả kiểm duyệt tự động (7 cổng)
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-extrabold font-mono tabular-nums ${
                            validationReport.canApprove
                              ? isDarkMode
                                ? 'text-[#34D399]'
                                : 'text-[#047857]'
                              : isDarkMode
                                ? 'text-[#FB7185]'
                                : 'text-[#BE123C]'
                          }`}
                        >
                          {validationReport.canApprove ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                          ) : (
                            <XCircle className="w-4 h-4 shrink-0" />
                          )}
                          <span>
                            Đạt {validationReport.passedCount}/
                            {validationReport.totalGates} cổng ·{' '}
                            {validationReport.canApprove
                              ? 'ĐỦ ĐIỀU KIỆN DUYỆT'
                              : 'CHƯA ĐẠT — CẦN SỬA CỔNG FAIL'}
                          </span>
                        </span>
                      </div>

                      <div className="divide-y divide-slate-200/60 dark:divide-[#244375]">
                        {validationReport.gates.map((gate) => {
                          const isPass = gate.status === 'PASS';
                          const isWarn = gate.status === 'WARN';
                          return (
                            <div
                              key={gate.gateId}
                              className="py-2.5 first:pt-1 last:pb-0 flex items-start gap-3"
                            >
                              <div className="mt-0.5 shrink-0">
                                {isPass ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                ) : isWarn ? (
                                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                                ) : (
                                  <XCircle className="w-4 h-4 text-rose-500" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-xs font-extrabold">
                                    {gate.gateName}
                                  </span>
                                  <span
                                    className={`text-[11px] font-extrabold font-mono ${
                                      isPass
                                        ? isDarkMode
                                          ? 'text-emerald-400'
                                          : 'text-emerald-700'
                                        : isWarn
                                          ? isDarkMode
                                            ? 'text-amber-300'
                                            : 'text-amber-700'
                                          : isDarkMode
                                            ? 'text-rose-400'
                                            : 'text-rose-700'
                                    }`}
                                  >
                                    {isPass
                                      ? 'PASS · Đạt'
                                      : isWarn
                                        ? 'WARN · Cảnh báo'
                                        : 'FAIL · Chặn'}
                                  </span>
                                </div>
                                <p className={`text-xs leading-relaxed ${textMuted}`}>
                                  {gate.message}
                                </p>
                                {gate.fixHint && (
                                  <p
                                    className={`text-xs font-semibold leading-relaxed ${
                                      isWarn
                                        ? isDarkMode
                                          ? 'text-amber-300'
                                          : 'text-amber-800'
                                        : isDarkMode
                                          ? 'text-rose-300'
                                          : 'text-rose-700'
                                    }`}
                                  >
                                    Gợi ý sửa: {gate.fixHint}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Live Sandbox Preview */}
                    <div className={`rounded-[14px] border overflow-hidden ${subtleSurface}`}>
                      <div
                        className={`px-4 py-2.5 border-b flex items-center justify-between text-xs font-bold ${
                          isDarkMode
                            ? 'border-[#264B82] text-slate-200'
                            : 'border-[#C5DCFA] text-[#0D2750]'
                        }`}
                      >
                        <span>Xem thử trực tiếp trong Sandbox (allow-scripts)</span>
                        <span className={`font-mono ${textSubtle}`}>
                          iframe isolated
                        </span>
                      </div>
                      <iframe
                        sandbox="allow-scripts"
                        srcDoc={uploadRawHtml}
                        title="Xem trước mô phỏng Khoa học trong đời sống"
                        className="w-full h-[320px] bg-white border-0 block"
                      />
                    </div>
                  </div>

                  {/* Right 5 cols: Auto-filled Editable Metadata Form */}
                  <div className={`lg:col-span-5 rounded-[14px] border p-4 space-y-3.5 ${subtleSurface}`}>
                    <div>
                      <h3 className="text-sm font-extrabold">
                        Thông tin dự án trước khi đăng
                      </h3>
                      <p className={`text-xs mt-0.5 ${textMuted}`}>
                        Tự động điền từ Manifest JSON — bạn có thể chỉnh lại trước khi lưu.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="sil-form-title"
                        className="block text-xs font-bold"
                      >
                        Tên dự án ứng dụng <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="sil-form-title"
                        type="text"
                        value={formTitle}
                        onChange={(e) => setFormTitle(e.target.value)}
                        placeholder="VD: Ứng dụng Phản xạ toàn phần trong Cáp quang"
                        className={`w-full px-3 py-2 rounded-[10px] border text-sm font-medium outline-none ${inputCls}`}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="sil-form-lesson"
                        className="block text-xs font-bold"
                      >
                        Tên bài học trong SGK <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="sil-form-lesson"
                        type="text"
                        value={formLessonName}
                        onChange={(e) => setFormLessonName(e.target.value)}
                        placeholder="VD: Bài 6: Phản xạ toàn phần"
                        className={`w-full px-3 py-2 rounded-[10px] border text-sm font-medium outline-none ${inputCls}`}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="sil-form-textbook"
                        className="block text-xs font-bold"
                      >
                        Bộ sách giáo khoa &amp; Lớp
                      </label>
                      <input
                        id="sil-form-textbook"
                        type="text"
                        value={formTextbookGrade}
                        onChange={(e) => setFormTextbookGrade(e.target.value)}
                        placeholder="VD: KHTN 9 — Kết nối tri thức với cuộc sống"
                        className={`w-full px-3 py-2 rounded-[10px] border text-sm font-medium outline-none ${inputCls}`}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="sil-form-page"
                        className="block text-xs font-bold"
                      >
                        Số trang / Mục
                      </label>
                      <input
                        id="sil-form-page"
                        type="text"
                        value={formPageSection}
                        onChange={(e) => setFormPageSection(e.target.value)}
                        placeholder="VD: Trang 32 — Em có biết"
                        className={`w-full px-3 py-2 rounded-[10px] border text-sm font-medium outline-none ${inputCls}`}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="sil-form-application"
                        className="block text-xs font-bold"
                      >
                        Ứng dụng trong vấn đề gì của đời sống?
                      </label>
                      <textarea
                        id="sil-form-application"
                        rows={3}
                        value={formRealLifeApplication}
                        onChange={(e) =>
                          setFormRealLifeApplication(e.target.value)
                        }
                        placeholder="Mô tả ngắn gọn ứng dụng thực tiễn của kiến thức bài học..."
                        className={`w-full px-3 py-2 rounded-[10px] border text-sm font-medium outline-none resize-y ${inputCls}`}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="sil-form-principle"
                        className="block text-xs font-bold"
                      >
                        Nguyên lý khoa học (tóm tắt)
                      </label>
                      <textarea
                        id="sil-form-principle"
                        rows={3}
                        value={formScientificPrinciple}
                        onChange={(e) =>
                          setFormScientificPrinciple(e.target.value)
                        }
                        placeholder="Tóm tắt quy luật, công thức hoặc nguyên lý khoa học cốt lõi..."
                        className={`w-full px-3 py-2 rounded-[10px] border text-sm font-medium outline-none resize-y ${inputCls}`}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div
              className={`px-5 py-3.5 border-t flex flex-wrap items-center justify-between gap-3 shrink-0 ${
                isDarkMode
                  ? 'bg-[#0F1E36] border-[#264B82]'
                  : 'bg-[#F5F9FF] border-[#D5E6FA]'
              }`}
            >
              <p className={`text-xs font-medium ${textMuted}`}>
                {!validationReport
                  ? 'Hãy chọn tệp .html để kích hoạt kiểm duyệt tự động.'
                  : validationReport.canApprove
                    ? 'Tất cả cổng bắt buộc đã đạt. Kiểm tra Tên dự án & Tên bài rồi bấm Duyệt & Lưu.'
                    : 'Không thể duyệt khi vẫn còn cổng FAIL. Hãy sửa tệp HTML theo gợi ý rồi tải lại.'}
              </p>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className={`px-4 py-2 rounded-[10px] border text-sm font-bold cursor-pointer ${
                    isDarkMode
                      ? 'bg-[#132644] border-[#2D5087] text-slate-200 hover:bg-[#1B345E]'
                      : 'bg-white border-[#BDD6F7] text-[#0D2750] hover:bg-[#EDF5FF]'
                  }`}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={!canSubmitUpload}
                  onClick={handleConfirmApproveUpload}
                  className={`inline-flex items-center gap-2 px-5 py-2 rounded-[10px] text-sm font-extrabold transition-colors ${
                    canSubmitUpload
                      ? 'bg-gradient-to-r from-[#7C3AED] to-[#D97706] hover:from-[#6D28D9] hover:to-[#B45309] text-white cursor-pointer shadow-xs'
                      : isDarkMode
                        ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Duyệt &amp; Lưu dự án</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2: SỬA THÔNG TIN DỰ ÁN (KHÔNG CẦN TẢI LẠI FILE HTML)
         ===================================================================== */}
      {editingProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sil-edit-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
        >
          <form
            onSubmit={handleSaveEditProject}
            className={`w-full max-w-xl rounded-[18px] border overflow-hidden shadow-2xl ${
              isDarkMode
                ? 'bg-[#0B172B] border-[#2D5087] text-slate-100'
                : 'bg-white border-[#BDD6F7] text-[#09234C]'
            }`}
          >
            <div
              className={`px-5 py-4 border-b flex items-center justify-between ${
                isDarkMode
                  ? 'bg-[#0F1E36] border-[#264B82]'
                  : 'bg-[#F5F9FF] border-[#D5E6FA]'
              }`}
            >
              <h2
                id="sil-edit-modal-title"
                className="text-base font-extrabold"
              >
                Sửa thông tin dự án ứng dụng
              </h2>
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                aria-label="Đóng cửa sổ sửa thông tin"
                className={`p-1.5 rounded-lg cursor-pointer ${
                  isDarkMode
                    ? 'text-slate-300 hover:bg-[#1A335C]'
                    : 'text-slate-600 hover:bg-[#E2EEFC]'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 max-h-[72vh] overflow-y-auto">
              <div className="space-y-1.5">
                <label
                  htmlFor="sil-edit-title"
                  className="block text-xs font-bold"
                >
                  Tên dự án ứng dụng <span className="text-rose-500">*</span>
                </label>
                <input
                  id="sil-edit-title"
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className={`w-full px-3 py-2 rounded-[10px] border text-sm font-medium outline-none ${inputCls}`}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="sil-edit-lesson"
                  className="block text-xs font-bold"
                >
                  Tên bài học trong SGK <span className="text-rose-500">*</span>
                </label>
                <input
                  id="sil-edit-lesson"
                  type="text"
                  required
                  value={editLessonName}
                  onChange={(e) => setEditLessonName(e.target.value)}
                  className={`w-full px-3 py-2 rounded-[10px] border text-sm font-medium outline-none ${inputCls}`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="sil-edit-textbook"
                    className="block text-xs font-bold"
                  >
                    Bộ sách giáo khoa &amp; Lớp
                  </label>
                  <input
                    id="sil-edit-textbook"
                    type="text"
                    value={editTextbookGrade}
                    onChange={(e) => setEditTextbookGrade(e.target.value)}
                    className={`w-full px-3 py-2 rounded-[10px] border text-sm font-medium outline-none ${inputCls}`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="sil-edit-page"
                    className="block text-xs font-bold"
                  >
                    Số trang / Mục
                  </label>
                  <input
                    id="sil-edit-page"
                    type="text"
                    value={editPageSection}
                    onChange={(e) => setEditPageSection(e.target.value)}
                    className={`w-full px-3 py-2 rounded-[10px] border text-sm font-medium outline-none ${inputCls}`}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="sil-edit-app"
                  className="block text-xs font-bold"
                >
                  Ứng dụng trong vấn đề gì của đời sống?
                </label>
                <textarea
                  id="sil-edit-app"
                  rows={3}
                  value={editRealLifeApplication}
                  onChange={(e) => setEditRealLifeApplication(e.target.value)}
                  className={`w-full px-3 py-2 rounded-[10px] border text-sm font-medium outline-none resize-y ${inputCls}`}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="sil-edit-principle"
                  className="block text-xs font-bold"
                >
                  Nguyên lý khoa học
                </label>
                <textarea
                  id="sil-edit-principle"
                  rows={3}
                  value={editScientificPrinciple}
                  onChange={(e) => setEditScientificPrinciple(e.target.value)}
                  className={`w-full px-3 py-2 rounded-[10px] border text-sm font-medium outline-none resize-y ${inputCls}`}
                />
              </div>
            </div>

            <div
              className={`px-5 py-3.5 border-t flex items-center justify-end gap-2.5 ${
                isDarkMode
                  ? 'bg-[#0F1E36] border-[#264B82]'
                  : 'bg-[#F5F9FF] border-[#D5E6FA]'
              }`}
            >
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className={`px-4 py-2 rounded-[10px] border text-sm font-bold cursor-pointer ${
                  isDarkMode
                    ? 'bg-[#132644] border-[#2D5087] text-slate-200 hover:bg-[#1B345E]'
                    : 'bg-white border-[#BDD6F7] text-[#0D2750] hover:bg-[#EDF5FF]'
                }`}
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={!editTitle.trim() || !editLessonName.trim()}
                className="px-5 py-2 rounded-[10px] bg-[#1E6BFF] hover:bg-[#1557D6] disabled:opacity-50 text-white text-sm font-extrabold cursor-pointer transition-colors"
              >
                Lưu thay đổi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =====================================================================
          MODAL 3: XÁC NHẬN XÓA DỰ ÁN
         ===================================================================== */}
      {pendingDeleteProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sil-delete-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
        >
          <div
            className={`w-full max-w-md rounded-[16px] border p-5 space-y-4 shadow-2xl ${
              isDarkMode
                ? 'bg-[#0F1E36] border-[#2D5087] text-slate-100'
                : 'bg-white border-[#BDD6F7] text-[#09234C]'
            }`}
          >
            <div className="space-y-1.5">
              <h2
                id="sil-delete-modal-title"
                className="text-base font-extrabold"
              >
                Xóa dự án ứng dụng?
              </h2>
              <p className={`text-sm leading-relaxed ${textMuted}`}>
                Bạn có chắc muốn xóa dự án{' '}
                <strong className={isDarkMode ? 'text-white' : 'text-[#09234C]'}>
                  &quot;{pendingDeleteProject.title}&quot;
                </strong>{' '}
                khỏi phân khu Khoa học trong đời sống không?
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingDeleteProject(null)}
                className={`px-4 py-2 rounded-[10px] border text-sm font-bold cursor-pointer ${
                  isDarkMode
                    ? 'bg-[#132644] border-[#2D5087] text-slate-200 hover:bg-[#1B345E]'
                    : 'bg-white border-[#BDD6F7] text-[#0D2750] hover:bg-[#EDF5FF]'
                }`}
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteProject(pendingDeleteProject.projectId);
                  setPendingDeleteProject(null);
                }}
                className="px-4 py-2 rounded-[10px] bg-rose-600 hover:bg-rose-700 text-white text-sm font-extrabold cursor-pointer transition-colors"
              >
                Xóa dự án
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 4: XEM MÔ PHỎNG TOÀN MÀN HÌNH + THẺ TÓM TẮT KIẾN THỨC SGK
         ===================================================================== */}
      {viewingProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Mô phỏng ${viewingProject.title}`}
          className={`fixed inset-0 z-50 flex flex-col ${
            isDarkMode
              ? 'bg-[#060E1B] text-slate-100'
              : 'bg-[#EEF5FF] text-[#09234C]'
          }`}
        >
          {/* Fullscreen Top Bar */}
          <header
            className={`px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-3 shrink-0 ${
              isDarkMode
                ? 'bg-[#0D1A30] border-[#244375]'
                : 'bg-white border-[#C5DCFA]'
            }`}
          >
            <div className="min-w-0 flex-1">
              <h2 className="text-sm sm:text-base font-extrabold truncate">
                {viewingProject.title}
              </h2>
              <p className={`text-xs font-medium truncate ${textMuted}`}>
                {[
                  viewingProject.lessonName,
                  viewingProject.textbook,
                  viewingProject.pageNumber,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIframeReloadKey((k) => k + 1)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[9px] border text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  isDarkMode
                    ? 'bg-[#132644] border-[#2D5087] text-slate-200 hover:bg-[#1B345E]'
                    : 'bg-[#F5F9FF] border-[#C5DCFA] text-[#0D2750] hover:bg-[#E5F0FE]'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Chạy lại</span>
              </button>

              <button
                type="button"
                onClick={() => setIsSummaryDrawerOpen((open) => !open)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[9px] border text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  isSummaryDrawerOpen
                    ? 'bg-[#7C3AED] border-[#8B5CF6] text-white'
                    : isDarkMode
                      ? 'bg-[#132644] border-[#2D5087] text-slate-200 hover:bg-[#1B345E]'
                      : 'bg-[#F5F9FF] border-[#C5DCFA] text-[#0D2750] hover:bg-[#E5F0FE]'
                }`}
              >
                {isSummaryDrawerOpen ? (
                  <PanelRightClose className="w-4 h-4 shrink-0" />
                ) : (
                  <PanelRightOpen className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {isSummaryDrawerOpen
                    ? 'Ẩn tóm tắt SGK'
                    : 'Hiện tóm tắt SGK'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setViewingProject(null)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[9px] bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors"
              >
                <X className="w-4 h-4 shrink-0" />
                <span>Đóng</span>
              </button>
            </div>
          </header>

          {/* Fullscreen Content Area */}
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
            {/* Simulation stage taking maximum space */}
            <div className="flex-1 min-w-0 min-h-0 bg-[#060d1c] relative overflow-hidden">
              <Suspense
                fallback={
                  <div className="w-full h-full flex items-center justify-center text-sm font-bold text-slate-300">
                    Đang tải mô phỏng...
                  </div>
                }
              >
                {viewingProject.nativeAppKey === 'blast-furnace' ? (
                  <BlastFurnaceSimulation
                    key={`${viewingProject.projectId}-${iframeReloadKey}`}
                  />
                ) : viewingProject.nativeAppKey === 'khtn6-bai13' ? (
                  <Khtn6Bai13Simulation
                    key={`${viewingProject.projectId}-${iframeReloadKey}`}
                  />
                ) : viewingProject.nativeAppKey === 'am-thanh-khtn' ? (
                  <AmThanhKhtnSimulation
                    key={`${viewingProject.projectId}-${iframeReloadKey}`}
                  />
                ) : viewingProject.nativeAppKey === 'bomxedap' ? (
                  <BomXeDapSimulation
                    key={`${viewingProject.projectId}-${iframeReloadKey}`}
                  />
                ) : viewingProject.nativeAppKey === 'xeoto' ? (
                  <XeOtoSimulation
                    key={`${viewingProject.projectId}-${iframeReloadKey}`}
                  />
                ) : viewingProject.nativeAppKey === 'apsuatruaxe' ? (
                  <ApSuatRuaXeSimulation
                    key={`${viewingProject.projectId}-${iframeReloadKey}`}
                  />
                ) : viewingProject.nativeAppKey === 'binhnc' ? (
                  <BinhNuocSimulation
                    key={`${viewingProject.projectId}-${iframeReloadKey}`}
                  />
                ) : viewingProject.nativeAppKey === 'xitnc' ? (
                  <BinhXitNuocSimulation
                    key={`${viewingProject.projectId}-${iframeReloadKey}`}
                  />
                ) : viewingProject.nativeAppKey === 'nhatthuc' ? (
                  <NhatThucNguyetThucSimulation
                    key={`${viewingProject.projectId}-${iframeReloadKey}`}
                  />
                ) : viewingProject.nativeAppKey === 'dongdinh' ? (
                  <BuaMayDongCocSimulation
                    key={`${viewingProject.projectId}-${iframeReloadKey}`}
                  />
                ) : viewingProject.nativeAppKey === 'bancung' ? (
                  <TheNangDanHoiSimulation
                    key={`${viewingProject.projectId}-${iframeReloadKey}`}
                  />
                ) : viewingProject.nativeAppKey === 'quanghophohap' ? (
                  <QuangHopSimulation
                    key={`${viewingProject.projectId}-${iframeReloadKey}`}
                  />
                ) : viewingProject.nativeAppKey === 'ph' ? (
                  <ChiThiPhSimulation
                    key={`${viewingProject.projectId}-${iframeReloadKey}`}
                  />
                ) : viewingProject.nativeAppKey === 'songam' ? (
                  <PhanXaAmSimulation
                    key={`${viewingProject.projectId}-${iframeReloadKey}`}
                  />
                ) : viewingProject.nativeAppKey === 'dan' ? (
                  <DanGhitaSimulation
                    key={`${viewingProject.projectId}-${iframeReloadKey}`}
                  />
                ) : (
                  <iframe
                    key={`${viewingProject.projectId}-${iframeReloadKey}`}
                    sandbox="allow-scripts"
                    srcDoc={viewingProject.rawHtml}
                    title={viewingProject.title}
                    className="w-full h-full border-0 block"
                  />
                )}
              </Suspense>
            </div>

            {/* Collapsible SGK Knowledge Summary Panel */}
            {isSummaryDrawerOpen && (
              <aside
                className={`w-full lg:w-[340px] xl:w-[370px] max-h-[38vh] lg:max-h-none overflow-y-auto border-t lg:border-t-0 lg:border-l p-5 space-y-4 shrink-0 ${
                  isDarkMode
                    ? 'bg-[#0F1E36] border-[#244375]'
                    : 'bg-white border-[#C5DCFA]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <BookOpen
                    className={`w-4 h-4 shrink-0 ${
                      isDarkMode ? 'text-[#FCD34D]' : 'text-[#7C3AED]'
                    }`}
                  />
                  <h3 className="text-sm font-extrabold">
                    Tóm tắt kiến thức SGK
                  </h3>
                </div>

                <dl className="space-y-3 text-sm">
                  <div
                    className={`pb-3 border-b ${
                      isDarkMode ? 'border-[#1E3A66]' : 'border-[#E2EEFC]'
                    }`}
                  >
                    <dt className={`text-xs font-bold ${textSubtle}`}>
                      Tên bài học
                    </dt>
                    <dd className="mt-0.5 font-extrabold">
                      {viewingProject.lessonName}
                    </dd>
                  </div>

                  <div
                    className={`pb-3 border-b ${
                      isDarkMode ? 'border-[#1E3A66]' : 'border-[#E2EEFC]'
                    }`}
                  >
                    <dt className={`text-xs font-bold ${textSubtle}`}>
                      Bộ sách &amp; Vị trí
                    </dt>
                    <dd className="mt-0.5 font-semibold">
                      {viewingProject.textbook}
                      {viewingProject.pageNumber
                        ? ` · ${viewingProject.pageNumber}`
                        : ''}
                      {viewingProject.sectionType
                        ? ` · ${viewingProject.sectionType}`
                        : ''}
                    </dd>
                  </div>

                  <div
                    className={`pb-3 border-b space-y-1 ${
                      isDarkMode ? 'border-[#1E3A66]' : 'border-[#E2EEFC]'
                    }`}
                  >
                    <dt
                      className={`text-xs font-bold flex items-center gap-1.5 ${
                        isDarkMode ? 'text-[#7DD3FC]' : 'text-[#1557D6]'
                      }`}
                    >
                      <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                      <span>Nguyên lý khoa học</span>
                    </dt>
                    <dd className={`text-[13.5px] leading-relaxed ${textMuted}`}>
                      {viewingProject.scientificPrinciple}
                    </dd>
                  </div>

                  <div className="space-y-1">
                    <dt
                      className={`text-xs font-bold flex items-center gap-1.5 ${
                        isDarkMode ? 'text-[#FCD34D]' : 'text-[#7C3AED]'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>Ứng dụng thực tế trong đời sống</span>
                    </dt>
                    <dd className={`text-[13.5px] leading-relaxed ${textMuted}`}>
                      {viewingProject.realLifeApplication}
                    </dd>
                  </div>
                </dl>
              </aside>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
