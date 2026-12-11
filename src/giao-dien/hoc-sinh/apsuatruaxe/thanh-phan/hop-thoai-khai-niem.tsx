import { X } from 'lucide-react';
import { SimulationDerived, SimulationParams } from '../kieu-du-lieu/mo-phong';

interface ConceptModalProps {
  open: boolean;
  params: SimulationParams;
  derived: SimulationDerived;
  onClose: () => void;
}

function fmt(n: number, dec = 0): string {
  return n.toLocaleString('vi-VN', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  });
}

export function ConceptModal({
  open,
  params,
  derived,
  onClose,
}: ConceptModalProps) {
  if (!open) return null;

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="concept-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-slate-800 bg-[#0f1520] p-6 shadow-2xl space-y-4 max-h-[90%] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
          <div>
            <h2
              id="concept-modal-title"
              className="font-display text-lg font-semibold text-slate-100"
            >
              Giải thích nguyên lí máy nén thủy lực (Hình 16.5)
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              SGK Khoa học tự nhiên 8 · Kết nối tri thức với cuộc sống · Bài 16
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 text-sm leading-relaxed text-slate-300">
          <p>
            <strong className="text-slate-100">1. Định luật Pascal:</strong>{' '}
            Chất lỏng đứng yên trong bình kín truyền nguyên vẹn áp suất tác dụng lên nó theo mọi hướng.
          </p>

          <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-3.5 space-y-2 text-xs">
            <div className="font-medium text-slate-100">
              Tính toán theo thông số hiện tại trong mô phỏng:
            </div>
            <div className="grid grid-cols-1 gap-1.5 font-mono-tabular text-slate-300">
              <div>
                • Áp suất tại pit-tông nhỏ: p = F₁ / S₁ = {fmt(params.f1)} /{' '}
                {derived.s1M2} ={' '}
                <strong className="text-sky-400">
                  {fmt(derived.pressureKpa, 1)} kPa
                </strong>
              </div>
              <div>
                • Áp suất truyền nguyên vẹn tới pit-tông lớn: p₂ = p₁ ={' '}
                <strong className="text-sky-400">
                  {fmt(derived.pressureKpa, 1)} kPa
                </strong>
              </div>
              <div>
                • Lực nâng sinh ra: F₂ = p · S₂ = F₁ · (S₂ / S₁) ={' '}
                {fmt(params.f1)} × {params.areaRatio} ={' '}
                <strong className="text-emerald-400">
                  {fmt(derived.f2N)} N
                </strong>
              </div>
              <div>
                • Bảo toàn thể tích: h₂ = h₁ · (S₁ / S₂) ={' '}
                {fmt(derived.h1Cm, 2)} / {params.areaRatio} ={' '}
                <strong className="text-slate-100">
                  {fmt(derived.h2Cm, 2)} cm
                </strong>
              </div>
            </div>
          </div>

          <p>
            <strong className="text-slate-100">
              2. Tại sao lực nhỏ nâng được ô tô nặng?
            </strong>{' '}
            Vì diện tích pit-tông lớn (S₂) lớn hơn nhiều lần diện tích pit-tông nhỏ (S₁), nên lực nâng{' '}
            <span className="font-mono-tabular font-medium text-slate-100">
              F₂ = F₁ · (S₂/S₁)
            </span>{' '}
            được khuếch đại lên bấy nhiêu lần. Khi{' '}
            <span className="font-mono-tabular font-medium text-slate-100">
              F₂ ≥ P<sub>xe</sub>
            </span>{' '}
            ({fmt(derived.pLoadN)} N), ô tô sẽ được nâng lên.
          </p>

          <p>
            <strong className="text-slate-100">
              3. Đánh đổi về đường đi:
            </strong>{' '}
            Chất lỏng không nén được nên thể tích dịch chuyển ở hai nhánh bằng nhau (
            <span className="font-mono-tabular text-slate-100">S₁·h₁ = S₂·h₂</span>). Lợi{' '}
            <span className="font-mono-tabular text-slate-100">{params.areaRatio}</span> lần về lực thì thiệt{' '}
            <span className="font-mono-tabular text-slate-100">{params.areaRatio}</span> lần về đường đi.
          </p>
        </div>

        <div className="flex justify-end border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors"
          >
            Quay lại thí nghiệm
          </button>
        </div>
      </div>
    </div>
  );
}
