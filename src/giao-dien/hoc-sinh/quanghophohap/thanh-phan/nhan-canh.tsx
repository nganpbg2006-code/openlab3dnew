import type {
  LabelId,
  ProcessMode,
  RespirationMetrics,
  ViewMode,
} from '../kieu-du-lieu/mo-phong';
import { SCENE_LABELS } from '../kieu-du-lieu/mo-phong';

interface SceneLabelsProps {
  processMode: ProcessMode;
  viewMode: ViewMode;
  showLabels: boolean;
  isNight: boolean;
  photosynthesisRate: number;
  respiration: RespirationMetrics;
  lightIntensity: number;
  soilMoisture: number;
  co2Level: number;
  oxygenLevel: number;
  onRegisterRef: (id: LabelId, el: HTMLElement | null) => void;
}

export function SceneLabels({
  processMode,
  viewMode,
  showLabels,
  isNight,
  photosynthesisRate,
  respiration,
  lightIntensity,
  soilMoisture,
  co2Level,
  oxygenLevel,
  onRegisterRef,
}: SceneLabelsProps) {
  const isAnaerobic = respiration.pathway === 'anaerobic';

  const visibleLabels = SCENE_LABELS.filter((item) => {
    if (item.viewMode !== 'both' && item.viewMode !== viewMode) return false;

    if (processMode === 'photosynthesis') {
      return item.process === 'photosynthesis' || item.process === 'shared';
    }
    return item.process === 'respiration' || item.process === 'shared';
  });

  const isInactiveLabel = (id: LabelId): boolean => {
    if (id === 'sunlight' && lightIntensity <= 0) return true;
    if (id === 'water' && soilMoisture <= 5) return true;
    if (id === 'co2' && co2Level <= 0) return true;
    if (id === 'o2' && photosynthesisRate <= 0) return true;
    if (id === 'organic' && processMode === 'photosynthesis' && photosynthesisRate <= 0) return true;
    if (id === 'respO2' && (isAnaerobic || oxygenLevel <= 8)) return true;
    return false;
  };

  const getDynamicText = (id: LabelId, fallback: string): string => {
    if (id === 'germination') {
      return respiration.isWaterlogged
        ? 'Rễ ngập úng (Lên men kị khí)'
        : 'Hạt nảy mầm & Rễ (Hô hấp mạnh)';
    }
    if (id === 'atp') {
      return isAnaerobic
        ? 'Ít năng lượng ATP (Lên men)'
        : 'Năng lượng ATP & Nhiệt năng';
    }
    if (id === 'mitochondria') {
      return isAnaerobic
        ? 'Ti thể (Thiếu O₂ · Kị khí)'
        : 'Ti thể (Hô hấp hiếu khí)';
    }
    if (id === 'respO2' && isAnaerobic) {
      return 'Thiếu O₂ (Không hô hấp hiếu khí)';
    }
    return fallback;
  };

  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      aria-hidden={!showLabels}
    >
      {visibleLabels.map((item) => {
        const inactive = isInactiveLabel(item.id);
        const labelText = getDynamicText(item.id, item.text);
        return (
          <div
            key={item.id}
            ref={(el) => onRegisterRef(item.id, el)}
            style={{
              opacity: 0,
              willChange: 'transform, opacity',
            }}
            className={`absolute top-0 left-0 flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold tracking-tight transition-opacity duration-200 ${
              isNight
                ? 'glass-surface-night text-slate-100'
                : 'glass-surface-day text-slate-800'
            }`}
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{
                backgroundColor: inactive ? '#94a3b8' : item.dotColor,
              }}
            />
            <span className={`whitespace-nowrap ${inactive ? 'line-through opacity-60' : ''}`}>
              {labelText}
            </span>
          </div>
        );
      })}
    </div>
  );
}
