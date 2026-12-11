/**
 * LƯU / MỞ PHÒNG LAB 3D (file JSON) — Tran 06/12/2026.
 *
 * Khác với "Xuất bản file HTML" (Cách E: đóng gói báo cáo + trình xem 3D
 * tĩnh để trình bày/in): tính năng này lưu lại TOÀN BỘ cảnh lab đang làm —
 * bàn làm việc và mọi dụng cụ đã đặt ra (loại/mã dụng cụ, vị trí, góc xoay,
 * trạng thái bền theo từng instance) — thành file `phong-lab-3d.json` để
 * mở lại sau. Khi mở file: cảnh hiện tại được thay bằng cảnh trong file.
 *
 * Tái dùng đúng cấu trúc dữ liệu sẵn có của app (SceneInstance / LabScene
 * trong nghiep-vu/kieu-du-lieu) — không bịa cấu trúc lưu mới. Mọi hàm ở đây
 * đều thuần (không chạm DOM) để test được bằng `npx tsx`.
 */
import type {
  AssetDefinition,
  LabScene,
  SceneInstance,
} from '../nghiep-vu/kieu-du-lieu';

/** Loại file + phiên bản — dùng để từ chối file lạ/sai định dạng. */
export const LAB_SCENE_FILE_KIND = 'openlab-3d-phong-lab';
export const LAB_SCENE_FILE_VERSION = 1;
/** Tên file tải về khi bấm "Lưu phòng lab". */
export const LAB_SCENE_FILE_NAME = 'phong-lab-3d.json';

const PARENT_ZONES = [
  'bench-main',
  'bench-scale',
  'bench-glassware',
  'retort-holder',
  'room-floor',
] as const;
type ParentZone = (typeof PARENT_ZONES)[number];

export interface ParsedLabScene {
  /** Tên phòng lab trong file (mặc định 'Phòng lab đã lưu'). */
  name: string;
  /** Mã môi trường trong file (null = giữ môi trường hiện tại). */
  environmentId: string | null;
  /** Góc camera trong file (null = giữ góc hiện tại). */
  cameraPreset: {
    position: [number, number, number];
    target: [number, number, number];
  } | null;
  /** Các dụng cụ hợp lệ, đã sẵn sàng đặt vào cảnh. */
  instances: SceneInstance[];
  /** Mã dụng cụ trong file nhưng không có trong danh mục (đã bỏ qua). */
  skippedAssetIds: string[];
  /** Số món đã bỏ qua (kể cả món thiếu mã, sai vị trí, trùng id...). */
  skippedInstanceCount: number;
}

export type ParseLabSceneResult =
  | { ok: true; data: ParsedLabScene }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteTriple(value: unknown): value is [number, number, number] {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((v) => typeof v === 'number' && Number.isFinite(v))
  );
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  const proto = Object.getPrototypeOf(value) as unknown;
  return proto === Object.prototype || proto === null;
}

/**
 * Gói cảnh lab hiện tại thành chuỗi JSON để tải về.
 * Giữ nguyên toàn bộ instance (mã, vị trí, góc xoay, trạng thái bền).
 */
export function serializeLabScene(scene: LabScene): string {
  const file = {
    app: 'openlab-3d',
    kind: LAB_SCENE_FILE_KIND,
    version: LAB_SCENE_FILE_VERSION,
    savedAt: new Date().toISOString(),
    name: scene.name,
    environmentId: scene.environmentId,
    cameraPreset: scene.cameraPreset,
    instances: scene.instances,
  };
  return JSON.stringify(file, null, 2);
}

/**
 * Đọc + kiểm tra file phòng lab đã lưu.
 *
 * - File sai JSON / sai loại / sai phiên bản / thiếu danh sách dụng cụ
 *   → lỗi rõ ràng bằng tiếng Việt, không crash.
 * - Mã dụng cụ lạ (không có trong danh mục) → BỎ QUA món đó, ghi vào
 *   `skippedAssetIds`, các món còn lại vẫn nạp bình thường.
 * - Món thiếu vị trí hợp lệ / trùng id → bỏ qua, đếm vào
 *   `skippedInstanceCount` (không dừng cả file vì một món hỏng).
 */
export function parseLabSceneFile(
  text: string,
  assetsMap: Map<string, AssetDefinition>,
): ParseLabSceneResult {
  let root: unknown;
  try {
    root = JSON.parse(text) as unknown;
  } catch {
    return {
      ok: false,
      error:
        'File không phải là JSON hợp lệ. Hãy chọn đúng file phong-lab-3d.json đã lưu từ OpenLab.',
    };
  }
  if (!isRecord(root)) {
    return {
      ok: false,
      error:
        'File không đúng định dạng phòng lab. Hãy chọn đúng file phong-lab-3d.json đã lưu từ OpenLab.',
    };
  }
  if (root.kind !== LAB_SCENE_FILE_KIND || root.version !== LAB_SCENE_FILE_VERSION) {
    return {
      ok: false,
      error:
        'File này không phải file phòng lab của OpenLab 3D (sai loại hoặc sai phiên bản). Hãy chọn đúng file phong-lab-3d.json đã lưu từ OpenLab.',
    };
  }
  if (!Array.isArray(root.instances)) {
    return {
      ok: false,
      error: 'File phòng lab thiếu danh sách dụng cụ. File này có thể đã hỏng.',
    };
  }

  const skippedAssetIds: string[] = [];
  let skippedInstanceCount = 0;
  const usedInstanceIds = new Set<string>();
  let generatedIdCounter = 0;
  const instances: SceneInstance[] = [];

  for (const raw of root.instances as unknown[]) {
    if (!isRecord(raw)) {
      skippedInstanceCount += 1;
      continue;
    }
    const assetId = raw.assetId;
    if (typeof assetId !== 'string' || assetId.length === 0) {
      skippedInstanceCount += 1;
      continue;
    }
    const asset = assetsMap.get(assetId);
    if (!asset) {
      skippedAssetIds.push(assetId);
      skippedInstanceCount += 1;
      continue;
    }
    const transform = isRecord(raw.transform) ? raw.transform : null;
    if (
      !transform ||
      !isFiniteTriple(transform.positionM) ||
      !isFiniteTriple(transform.rotationRad) ||
      !isFiniteTriple(transform.displayScale)
    ) {
      skippedInstanceCount += 1;
      continue;
    }
    const parentZone: ParentZone = PARENT_ZONES.includes(
      raw.parentZone as ParentZone,
    )
      ? (raw.parentZone as ParentZone)
      : 'bench-main';
    let instanceId =
      typeof raw.instanceId === 'string' && raw.instanceId.length > 0
        ? raw.instanceId
        : '';
    if (instanceId === '' || usedInstanceIds.has(instanceId)) {
      generatedIdCounter += 1;
      instanceId = `mo-${Date.now().toString(36)}-${generatedIdCounter}`;
      while (usedInstanceIds.has(instanceId)) {
        generatedIdCounter += 1;
        instanceId = `mo-${Date.now().toString(36)}-${generatedIdCounter}`;
      }
    }
    usedInstanceIds.add(instanceId);
    // Sao chép sâu trạng thái bền (tránh dùng chung tham chiếu với file).
    const instanceState: Record<string, unknown> = isPlainObject(
      raw.instanceState,
    )
      ? (JSON.parse(JSON.stringify(raw.instanceState)) as Record<
          string,
          unknown
        >)
      : {};
    instances.push({
      instanceId,
      assetId,
      assetVersion:
        typeof raw.assetVersion === 'string' && raw.assetVersion.length > 0
          ? raw.assetVersion
          : asset.assetVersion,
      customLabel:
        typeof raw.customLabel === 'string' && raw.customLabel.length > 0
          ? raw.customLabel
          : undefined,
      parentZone,
      transform: {
        positionM: [...transform.positionM] as [number, number, number],
        rotationRad: [...transform.rotationRad] as [number, number, number],
        displayScale: [...transform.displayScale] as [number, number, number],
      },
      visible: raw.visible !== false,
      locked: raw.locked === true,
      labelVisible: raw.labelVisible !== false,
      instanceState: instanceState as SceneInstance['instanceState'],
    });
  }

  const cameraPreset =
    isRecord(root.cameraPreset) &&
    isFiniteTriple(root.cameraPreset.position) &&
    isFiniteTriple(root.cameraPreset.target)
      ? {
          position: [...root.cameraPreset.position] as [number, number, number],
          target: [...root.cameraPreset.target] as [number, number, number],
        }
      : null;

  return {
    ok: true,
    data: {
      name:
        typeof root.name === 'string' && root.name.length > 0
          ? root.name
          : 'Phòng lab đã lưu',
      environmentId:
        typeof root.environmentId === 'string' && root.environmentId.length > 0
          ? root.environmentId
          : null,
      cameraPreset,
      instances,
      skippedAssetIds,
      skippedInstanceCount,
    },
  };
}
