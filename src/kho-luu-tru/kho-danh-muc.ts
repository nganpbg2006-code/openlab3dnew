import {
  AssetDefinition,
  EquipmentCategoryId,
  EquipmentKit,
  ExperimentDefinition,
  LabEnvironment,
  LabScene,
  ScienceSubject,
  TrashedEquipmentItem,
  VerificationStatus,
} from '../nghiep-vu/kieu-du-lieu';
import {
  INITIAL_DEMO_SCENE,
  MOCK_EQUIPMENT_ASSETS,
  MOCK_EQUIPMENT_KITS,
  MOCK_EXPERIMENTS,
  MOCK_LAB_ENVIRONMENTS,
} from '../du-lieu/danh-muc-dung-cu';
import persistedDeletedAssetsJson from '../du-lieu/permanentlyDeletedAssets.json';
import persistedTrashedEquipmentJson from '../du-lieu/trashedEquipment.json';
import { htmlEquipmentModuleRegistry } from '../phong-lab-3d/so-dang-ky-mo-dun-dung-cu';

export interface EquipmentQuery {
  search?: string;
  subject?: ScienceSubject | 'all';
  category?: EquipmentCategoryId | 'all';
  verificationStatus?: VerificationStatus | 'all';
  format?: 'all' | 'GLB' | 'glTF' | 'PROCEDURAL_PBR';
}

export interface CategoryMeta {
  id: EquipmentCategoryId | 'all';
  label: string;
}

export interface EquipmentRepository {
  list(query?: EquipmentQuery): AssetDefinition[];
  getById(assetId: string, version?: string): AssetDefinition | null;
  listCategories(): CategoryMeta[];
  deleteById(assetId: string): boolean;
}

export interface KitRepository {
  list(): EquipmentKit[];
  getById(kitId: string): EquipmentKit | null;
}

export interface EnvironmentRepository {
  list(): LabEnvironment[];
  getById(environmentId: string): LabEnvironment | null;
}

export interface ExperimentRepository {
  list(): ExperimentDefinition[];
  getById(experimentId: string): ExperimentDefinition | null;
}

export interface SceneRepository {
  getInitialScene(): LabScene;
  cloneInitialScene(): LabScene;
}

export const TRASH_BIN_STORAGE_KEY = 'ol3d_trash_bin_v1';

function loadInitialRemovedAssetIds(): Set<string> {
  const ids = new Set<string>();
  const rawList = persistedDeletedAssetsJson as unknown[];
  if (Array.isArray(rawList)) {
    for (const id of rawList) {
      if (typeof id === 'string' && id.trim()) {
        ids.add(id.trim());
      }
    }
  }
  if (typeof window !== 'undefined') {
    for (const storageKey of [
      'ol3d_deleted_catalog_assets_v1',
      'ol3d_permanently_deleted_equipment_v1',
    ]) {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            for (const id of parsed) {
              if (typeof id === 'string' && id.trim()) {
                ids.add(id.trim());
              }
            }
          }
        }
      } catch {
        // Ignore storage error
      }
    }
  }
  // Luôn giữ Dây dẫn / Dây nối mạch (OL3D-EQP-DC-WIRE-0001) khả dụng trong danh sách thiết bị độc lập
  ids.delete('OL3D-EQP-DC-WIRE-0001');
  return ids;
}

export const PERMANENTLY_REMOVED_ASSET_IDS = loadInitialRemovedAssetIds();

export function isAssetPermanentlyRemovedFromSystem(assetId: string): boolean {
  return (
    PERMANENTLY_REMOVED_ASSET_IDS.has(assetId) ||
    htmlEquipmentModuleRegistry.isAssetPermanentlyDeleted(assetId)
  );
}

function isValidTrashedItem(item: unknown): item is TrashedEquipmentItem {
  if (!item || typeof item !== 'object') return false;
  const rec = item as Record<string, unknown>;
  return (
    typeof rec.trashId === 'string' &&
    rec.trashId.trim() !== '' &&
    typeof rec.assetId === 'string' &&
    rec.assetId.trim() !== '' &&
    typeof rec.nameVi === 'string' &&
    (rec.deletedFrom === 'lab-scene' || rec.deletedFrom === 'catalog')
  );
}

function loadInitialTrashBinItems(): TrashedEquipmentItem[] {
  const byId = new Map<string, TrashedEquipmentItem>();
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(TRASH_BIN_STORAGE_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (
              isValidTrashedItem(item) &&
              !isAssetPermanentlyRemovedFromSystem(item.assetId)
            ) {
              byId.set(item.trashId, item);
            }
          }
          return Array.from(byId.values());
        }
      }
    } catch {
      // Ignore storage error
    }
  }
  const bundled = persistedTrashedEquipmentJson as unknown[];
  if (Array.isArray(bundled)) {
    for (const item of bundled) {
      if (
        isValidTrashedItem(item) &&
        !isAssetPermanentlyRemovedFromSystem(item.assetId)
      ) {
        byId.set(item.trashId, item);
      }
    }
  }
  return Array.from(byId.values());
}

let PERSISTED_TRASH_BIN_ITEMS: TrashedEquipmentItem[] = loadInitialTrashBinItems();
const CATALOG_TRASHED_ASSET_IDS = new Set<string>();
const LAB_SCENE_TRASHED_INSTANCE_IDS = new Set<string>();
const LAB_SCENE_TRASHED_ASSET_IDS = new Set<string>();

function rebuildTrashLookupSets(): void {
  CATALOG_TRASHED_ASSET_IDS.clear();
  LAB_SCENE_TRASHED_INSTANCE_IDS.clear();
  LAB_SCENE_TRASHED_ASSET_IDS.clear();
  for (const item of PERSISTED_TRASH_BIN_ITEMS) {
    if (item.deletedFrom === 'catalog') {
      CATALOG_TRASHED_ASSET_IDS.add(item.assetId);
    } else if (item.deletedFrom === 'lab-scene') {
      LAB_SCENE_TRASHED_ASSET_IDS.add(item.assetId);
      if (item.instanceId) {
        LAB_SCENE_TRASHED_INSTANCE_IDS.add(item.instanceId);
      }
    }
  }
}

rebuildTrashLookupSets();

export function getPersistedTrashBinItems(): TrashedEquipmentItem[] {
  return PERSISTED_TRASH_BIN_ITEMS.filter(
    (item) => !isAssetPermanentlyRemovedFromSystem(item.assetId),
  );
}

export function savePersistedTrashBinItems(
  items: TrashedEquipmentItem[],
  syncToServer = true,
): TrashedEquipmentItem[] {
  const dedup = new Map<string, TrashedEquipmentItem>();
  for (const item of items) {
    if (
      isValidTrashedItem(item) &&
      !isAssetPermanentlyRemovedFromSystem(item.assetId)
    ) {
      dedup.set(item.trashId, item);
    }
  }
  PERSISTED_TRASH_BIN_ITEMS = Array.from(dedup.values());
  rebuildTrashLookupSets();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        TRASH_BIN_STORAGE_KEY,
        JSON.stringify(PERSISTED_TRASH_BIN_ITEMS),
      );
    } catch {
      // Ignore storage error
    }
    if (syncToServer) {
      void fetch('/api/catalog/trash-bin', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trashedItems: PERSISTED_TRASH_BIN_ITEMS }),
      }).catch(() => {});
    }
  }
  return PERSISTED_TRASH_BIN_ITEMS;
}

export function isAssetInCatalogTrash(assetId: string): boolean {
  return CATALOG_TRASHED_ASSET_IDS.has(assetId);
}

export function isInitialInstanceSuppressedByTrash(
  instanceId: string,
  assetId: string,
): boolean {
  return (
    CATALOG_TRASHED_ASSET_IDS.has(assetId) ||
    LAB_SCENE_TRASHED_ASSET_IDS.has(assetId) ||
    LAB_SCENE_TRASHED_INSTANCE_IDS.has(instanceId)
  );
}

export function registerPermanentlyRemovedAssetIds(assetIds: string[]): void {
  let changed = false;
  for (const rawId of assetIds) {
    const id = typeof rawId === 'string' ? rawId.trim() : '';
    if (!id) continue;
    if (!PERMANENTLY_REMOVED_ASSET_IDS.has(id)) {
      PERMANENTLY_REMOVED_ASSET_IDS.add(id);
      changed = true;
    }
    const idx = MOCK_EQUIPMENT_ASSETS.findIndex((a) => a.assetId === id);
    if (idx !== -1) {
      MOCK_EQUIPMENT_ASSETS.splice(idx, 1);
      changed = true;
    }
  }
  htmlEquipmentModuleRegistry.markPermanentlyDeleted(assetIds);
  const filteredTrash = PERSISTED_TRASH_BIN_ITEMS.filter(
    (item) => !PERMANENTLY_REMOVED_ASSET_IDS.has(item.assetId),
  );
  if (filteredTrash.length !== PERSISTED_TRASH_BIN_ITEMS.length) {
    PERSISTED_TRASH_BIN_ITEMS = filteredTrash;
    rebuildTrashLookupSets();
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          TRASH_BIN_STORAGE_KEY,
          JSON.stringify(PERSISTED_TRASH_BIN_ITEMS),
        );
      } catch {
        // Ignore storage error
      }
    }
  }
  if (changed && typeof window !== 'undefined') {
    try {
      const allDeleted = Array.from(PERMANENTLY_REMOVED_ASSET_IDS);
      window.localStorage.setItem(
        'ol3d_deleted_catalog_assets_v1',
        JSON.stringify(allDeleted),
      );
      window.localStorage.setItem(
        'ol3d_permanently_deleted_equipment_v1',
        JSON.stringify(allDeleted),
      );
    } catch {
      // Ignore storage error
    }
  }
}

const CATEGORIES: CategoryMeta[] = [
  { id: 'all', label: 'Tất cả danh mục' },
  { id: 'optical-equipment', label: 'Quang học — Khúc xạ & Kính lúp (Chương II)' },
  { id: 'electrical-equipment', label: 'Điện & Cảm ứng điện từ (Chương IV)' },
  { id: 'chemical-apparatus', label: 'Hoá học — Chiết, Lọc & Pha chế (Chương VI–IX)' },
  { id: 'biology-microscopy', label: 'Sinh học — Kính hiển vi NST & DNA (Chương XI–XII)' },
  { id: 'mass-measurement', label: 'Đo khối lượng (Cân điện tử & Quả cân)' },
  { id: 'volume-measurement', label: 'Đo thể tích chất lỏng & Vật rắn' },
  { id: 'force-measurement', label: 'Đo lực & Trọng lượng' },
  { id: 'length-measurement', label: 'Đo kích thước hình học' },
  { id: 'laboratory-glassware', label: 'Dụng cụ thủy tinh thí nghiệm' },
  { id: 'thermal-equipment', label: 'Thiết bị nhiệt học' },
  { id: 'solid-specimens', label: 'Vật mẫu đặc' },
  { id: 'hollow-specimens', label: 'Vật rắn rỗng (Khoang)' },
  { id: 'support-hardware', label: 'Giá đỡ & Phụ kiện' },
];

class MockEquipmentRepositoryImpl implements EquipmentRepository {
  private getAllAssets(): AssetDefinition[] {
    const customAssets = htmlEquipmentModuleRegistry
      .listRegisteredAssets()
      .filter(
        (a) =>
          !isAssetPermanentlyRemovedFromSystem(a.assetId) &&
          !isAssetInCatalogTrash(a.assetId),
      );
    const customIds = new Set(customAssets.map((a) => a.assetId));
    const baseAssets = MOCK_EQUIPMENT_ASSETS.filter(
      (a) =>
        !customIds.has(a.assetId) &&
        !isAssetPermanentlyRemovedFromSystem(a.assetId) &&
        !isAssetInCatalogTrash(a.assetId),
    ).map((a) => htmlEquipmentModuleRegistry.getAssetOverride(a.assetId) ?? a);
    return [...customAssets, ...baseAssets];
  }

  deleteById(assetId: string): boolean {
    registerPermanentlyRemovedAssetIds([assetId]);
    void htmlEquipmentModuleRegistry.permanentlyDeleteEquipment(assetId);
    if (typeof window !== 'undefined') {
      void fetch('/api/catalog/deleted-assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetId,
          assetIds: Array.from(PERMANENTLY_REMOVED_ASSET_IDS),
        }),
      }).catch(() => {});
    }
    return true;
  }

  list(query?: EquipmentQuery): AssetDefinition[] {
    const allAssets = this.getAllAssets();
    if (!query) return [...allAssets];

    return allAssets.filter((asset) => {
      if (query.subject && query.subject !== 'all' && asset.subject !== query.subject) {
        return false;
      }
      if (
        query.category &&
        query.category !== 'all' &&
        asset.category !== query.category &&
        !asset.categoryIds.includes(query.category)
      ) {
        return false;
      }
      if (
        query.verificationStatus &&
        query.verificationStatus !== 'all' &&
        asset.validation.metrologyStatus !== query.verificationStatus &&
        asset.validation.geometryStatus !== query.verificationStatus
      ) {
        return false;
      }
      if (
        query.format &&
        query.format !== 'all' &&
        asset.geometry.modelFormat !== query.format
      ) {
        return false;
      }
      if (query.search && query.search.trim() !== '') {
        const q = query.search.trim().toLowerCase();
        const inNameVi = asset.name.vi.toLowerCase().includes(q);
        const inNameEn = asset.name.en.toLowerCase().includes(q);
        const inId = asset.assetId.toLowerCase().includes(q);
        const inTags = asset.tags.some((t) => t.toLowerCase().includes(q));
        const inTextbook =
          asset.textbookRef?.lesson.toLowerCase().includes(q) ||
          asset.textbookRef?.chapter.toLowerCase().includes(q) ||
          asset.textbookRef?.standardFunction.toLowerCase().includes(q);
        if (!inNameVi && !inNameEn && !inId && !inTags && !inTextbook) {
          return false;
        }
      }
      return true;
    });
  }

  getById(assetId: string, version?: string): AssetDefinition | null {
    if (
      isAssetPermanentlyRemovedFromSystem(assetId) ||
      isAssetInCatalogTrash(assetId)
    ) {
      return null;
    }
    const customMod = htmlEquipmentModuleRegistry.getModule(assetId);
    if (customMod?.asset) {
      if (!version || customMod.asset.assetVersion === version) {
        return customMod.asset;
      }
    }
    const override = htmlEquipmentModuleRegistry.getAssetOverride(assetId);
    if (override && (!version || override.assetVersion === version)) {
      return override;
    }
    let fallback: AssetDefinition | null = null;
    for (const a of MOCK_EQUIPMENT_ASSETS) {
      if (a.assetId === assetId) {
        const resolved = override ?? a;
        if (!version || resolved.assetVersion === version) return resolved;
        if (!fallback) fallback = resolved;
      }
    }
    return fallback ?? customMod?.asset ?? null;
  }

  listCategories(): CategoryMeta[] {
    return CATEGORIES;
  }
}

class MockKitRepositoryImpl implements KitRepository {
  list(): EquipmentKit[] {
    return MOCK_EQUIPMENT_KITS.map((k) => ({
      ...k,
      items: k.items.filter(
        (item) =>
          !isAssetPermanentlyRemovedFromSystem(item.assetId) &&
          !isAssetInCatalogTrash(item.assetId),
      ),
    })).filter((k) => k.items.length > 0);
  }
  getById(kitId: string): EquipmentKit | null {
    return this.list().find((k) => k.kitId === kitId) ?? null;
  }
}

class MockEnvironmentRepositoryImpl implements EnvironmentRepository {
  list(): LabEnvironment[] {
    return [...MOCK_LAB_ENVIRONMENTS];
  }
  getById(environmentId: string): LabEnvironment | null {
    return MOCK_LAB_ENVIRONMENTS.find((e) => e.environmentId === environmentId) ?? null;
  }
}

class MockExperimentRepositoryImpl implements ExperimentRepository {
  list(): ExperimentDefinition[] {
    return [...MOCK_EXPERIMENTS];
  }
  getById(experimentId: string): ExperimentDefinition | null {
    return MOCK_EXPERIMENTS.find((e) => e.experimentId === experimentId) ?? null;
  }
}

class MockSceneRepositoryImpl implements SceneRepository {
  getInitialScene(): LabScene {
    return this.cloneInitialScene();
  }
  cloneInitialScene(): LabScene {
    const cloned = JSON.parse(JSON.stringify(INITIAL_DEMO_SCENE)) as LabScene;
    cloned.instances = cloned.instances.filter(
      (inst) =>
        !isAssetPermanentlyRemovedFromSystem(inst.assetId) &&
        !isInitialInstanceSuppressedByTrash(inst.instanceId, inst.assetId),
    );
    return cloned;
  }
}

export const equipmentRepository: EquipmentRepository = new MockEquipmentRepositoryImpl();
export const kitRepository: KitRepository = new MockKitRepositoryImpl();
export const environmentRepository: EnvironmentRepository = new MockEnvironmentRepositoryImpl();
export const experimentRepository: ExperimentRepository = new MockExperimentRepositoryImpl();
export const sceneRepository: SceneRepository = new MockSceneRepositoryImpl();
