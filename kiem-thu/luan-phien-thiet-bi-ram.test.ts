/**
 * Kiểm thử hồi quy hệ thống luân phiên hiển thị thiết bị & giải phóng RAM/VRAM:
 * 1. SceneViewPerformanceEngine.evaluateLazyZones + unloadNonPinnedZones với ngân sách RAM
 * 2. AlternatingEquipmentStreamer (gỡ vật tĩnh ngoài tầm nhìn quá hạn/vượt trần, nạp lại khi xoay tới, bảo vệ vật ghim/vật có mô phỏng)
 * 3. OpenLabAssetLoader LRU prototype cache pruning & giải phóng backing Canvas
 */

import * as THREE from 'three';
import {
  SceneViewPerformanceEngine,
  type LazyStreamZone,
} from '../src/phong-lab-3d/toi-uu-tam-nhin-60fps';
import {
  AlternatingEquipmentStreamer,
  getEquipmentSwapBudget,
  getLazyZoneRamBudget,
  getPrototypeCacheBudget,
  isEquipmentSafelySwappable,
  type EquipmentSwapContext,
} from '../src/phong-lab-3d/luan-phien-thiet-bi-ram';
import { OpenLabAssetLoader } from '../src/phong-lab-3d/bo-nap-tai-san-3d';
import type { AssetDefinition, SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';

let passed = 0;
let failed = 0;

function check(label: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed += 1;
    console.log(`  [PASS] ${label}`);
  } else {
    failed += 1;
    console.error(`  [FAIL] ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

function makeCameraLookingAt(pos: [number, number, number], target: [number, number, number]): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(54, 16 / 9, 0.05, 40);
  cam.position.set(pos[0], pos[1], pos[2]);
  cam.lookAt(target[0], target[1], target[2]);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  return cam;
}

function makeMockAsset(assetId: string, archetype: string): AssetDefinition {
  return {
    assetId,
    assetVersion: '1.0.0',
    name: { vi: assetId, en: assetId },
    category: 'glassware',
    subject: 'chemistry',
    description: '',
    educationalUse: '',
    tags: [],
    geometry: {
      modelFormat: 'PROCEDURAL_PBR',
      proceduralArchetype: archetype as AssetDefinition['geometry']['proceduralArchetype'],
      boundingBoxM: { width: 0.12, height: 0.18, depth: 0.12 },
      anchor: 'base-center',
    },
    scientificProperties: {},
    validation: {
      geometryStatus: 'verified',
      physicsStatus: 'verified',
    },
  } as unknown as AssetDefinition;
}

function makeMockInstance(
  instanceId: string,
  assetId: string,
  x: number,
  z: number,
  overrides: Partial<SceneInstance['instanceState']> = {},
): SceneInstance {
  return {
    instanceId,
    assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    visible: true,
    locked: false,
    labelVisible: true,
    transform: {
      positionM: [x, 0, z],
      rotationRad: [0, 0, 0],
      displayScale: [1, 1, 1],
    },
    instanceState: {
      isPoweredOn: false,
      isHeating: false,
      isValveOpen: false,
      liquidLevelMl: 0,
      baseLiquidLevelMl: 0,
      measuredMassG: 0,
      springExtensionN: 0,
      jawOpeningMm: 0,
      multimeterMode: 'DCV',
      multimeterValue: 0,
      galvanometerDeflection: 0,
      incidentAngleDeg: 0,
      temperatureC: 25,
      magnification: 10,
      ...overrides,
    },
  };
}

// ---------------------------------------------------------------------------
// 1. Luân phiên vùng bảng/kệ tường theo tầm nhìn + ngân sách RAM
// ---------------------------------------------------------------------------
console.log('1. Luân phiên nạp/gỡ vùng bảng tường theo tầm nhìn & ngân sách RAM');
{
  const engine = new SceneViewPerformanceEngine();
  const loadedState = new Map<string, boolean>([
    ['zone-front', false],
    ['zone-right', false],
    ['zone-left', false],
  ]);
  const pinnedState = new Map<string, boolean>([
    ['zone-front', false],
    ['zone-right', false],
    ['zone-left', false],
  ]);
  let unloadCount = 0;

  const zones: LazyStreamZone[] = [
    {
      id: 'zone-front',
      worldPos: new THREE.Vector3(0, 1.5, -5),
      radiusM: 1.5,
      isLoaded: () => loadedState.get('zone-front') === true,
      keepLoaded: () => pinnedState.get('zone-front') === true,
      onLoad: () => loadedState.set('zone-front', true),
      onUnload: () => {
        loadedState.set('zone-front', false);
        unloadCount += 1;
      },
    },
    {
      id: 'zone-right',
      worldPos: new THREE.Vector3(6, 1.5, 0),
      radiusM: 1.5,
      isLoaded: () => loadedState.get('zone-right') === true,
      keepLoaded: () => pinnedState.get('zone-right') === true,
      onLoad: () => loadedState.set('zone-right', true),
      onUnload: () => {
        loadedState.set('zone-right', false);
        unloadCount += 1;
      },
    },
    {
      id: 'zone-left',
      worldPos: new THREE.Vector3(-6, 1.5, 0),
      radiusM: 1.5,
      isLoaded: () => loadedState.get('zone-left') === true,
      keepLoaded: () => pinnedState.get('zone-left') === true,
      onLoad: () => loadedState.set('zone-left', true),
      onUnload: () => {
        loadedState.set('zone-left', false);
        unloadCount += 1;
      },
    },
  ];

  const budget = getLazyZoneRamBudget('low', false);
  check('Ngân sách tier low giới hạn tối đa 1 vùng bảng cùng lúc', budget.maxLoadedZones === 1);

  const camFront = makeCameraLookingAt([0, 1.5, 2], [0, 1.5, -5]);
  engine.evaluateLazyZones(camFront, 1000, zones, 1, 0, budget);
  check('Nhìn phía trước nạp zone-front', loadedState.get('zone-front') === true);
  check('Chưa nạp zone-right ngoài tầm nhìn', loadedState.get('zone-right') === false);

  // Quay sang phải: vượt trần 1 vùng -> tự gỡ zone-front và nạp zone-right luân phiên
  const camRight = makeCameraLookingAt([0, 1.5, 2], [6, 1.5, 0]);
  engine.evaluateLazyZones(camRight, 2000, zones, 1, 0, budget);
  check('Quay sang phải nạp zone-right', loadedState.get('zone-right') === true);
  check('Quay sang phải tự động gỡ zone-front khỏi RAM', loadedState.get('zone-front') === false);
  check('Bộ đếm unload ghi nhận giải phóng vùng cũ', unloadCount === 1);

  // Ghim zone-right đang mở modal, sau đó quay sang trái -> không được gỡ zone-right
  pinnedState.set('zone-right', true);
  const camLeft = makeCameraLookingAt([0, 1.5, 2], [-6, 1.5, 0]);
  engine.evaluateLazyZones(camLeft, 8000, zones, 1, 0, budget);
  check('Vùng đang mở bảng điều khiển (keepLoaded=true) không bị gỡ', loadedState.get('zone-right') === true);
  check('Vẫn nạp được zone-left khi quay sang trái', loadedState.get('zone-left') === true);

  // Chế độ single-asset dỡ mọi vùng không ghim
  const unloadedForSingle = engine.unloadNonPinnedZones(zones);
  check('unloadNonPinnedZones gỡ zone-left nhưng giữ zone-right đang ghim',
    unloadedForSingle.includes('zone-left') && loadedState.get('zone-right') === true && loadedState.get('zone-left') === false);
}

// ---------------------------------------------------------------------------
// 2. Luân phiên thiết bị 3D trên bàn theo tầm nhìn & ngân sách RAM
// ---------------------------------------------------------------------------
console.log('2. Luân phiên thiết bị 3D trên bàn thí nghiệm (AlternatingEquipmentStreamer)');
{
  const streamer = new AlternatingEquipmentStreamer();
  const assetsMap = new Map<string, AssetDefinition>([
    ['beaker', makeMockAsset('beaker', 'beaker-250')],
    ['flask', makeMockAsset('flask', 'erlenmeyer-flask')],
    ['circuit', makeMockAsset('circuit', 'dc-light-bulb')],
  ]);

  const instFront = makeMockInstance('inst-front', 'beaker', 0, -2.5);
  const instBehind = makeMockInstance('inst-behind', 'flask', 0, 5.0);
  const instPinned = makeMockInstance('inst-pinned', 'beaker', 0, 5.2);
  const instHeating = makeMockInstance('inst-heating', 'beaker', 0, 5.4, { isHeating: true });
  const instStateful = makeMockInstance('inst-stateful', 'circuit', 0, 5.6);

  const ctx: EquipmentSwapContext = {
    pinnedInstanceIds: new Set(['inst-pinned']),
    hasCustomHtmlModule: () => false,
  };

  check('Thiết bị thủy tinh tĩnh có thể luân phiên', isEquipmentSafelySwappable(instBehind, assetsMap.get('flask'), ctx) === true);
  check('Thiết bị đang chọn/ghim không bị gỡ luân phiên', isEquipmentSafelySwappable(instPinned, assetsMap.get('beaker'), ctx) === false);
  check('Thiết bị đang đun nóng không bị gỡ luân phiên', isEquipmentSafelySwappable(instHeating, assetsMap.get('beaker'), ctx) === false);
  check('Thiết bị mạch điện có trạng thái vật lí không bị gỡ luân phiên', isEquipmentSafelySwappable(instStateful, assetsMap.get('circuit'), ctx) === false);

  const allInstances = [instFront, instBehind, instPinned, instHeating, instStateful];
  const mountedIds = new Set<string>(['inst-behind', 'inst-pinned', 'inst-heating', 'inst-stateful']);
  const pendingIds = new Set<string>();
  const tightBudget = {
    maxResidentEquipment: 4,
    evictOutOfViewAfterMs: 2000,
    maxLoadsPerTick: 2,
    maxUnloadsPerTick: 2,
  };

  const camFront = makeCameraLookingAt([0, 1.6, 1.5], [0, 0.9, -2.5]);
  // Lần đầu ghi nhận dấu thời gian lastSeen
  const plan1 = streamer.evaluate(camFront, 1000, 0.82, allInstances, assetsMap, mountedIds, pendingIds, ctx, tightBudget);
  check('Khi vượt trần RAM, gỡ vật tĩnh ngoài tầm nhìn (inst-behind) để nhường chỗ cho inst-front',
    plan1.toUnload.includes('inst-behind') &&
      !plan1.toUnload.includes('inst-pinned') &&
      !plan1.toUnload.includes('inst-heating') &&
      !plan1.toUnload.includes('inst-stateful') &&
      plan1.toMount.some((i) => i.instanceId === 'inst-front'));

  // Áp dụng kết quả gỡ/nạp
  mountedIds.delete('inst-behind');
  mountedIds.add('inst-front');

  // Quay camera ra sau nhìn inst-behind -> nạp lại inst-behind và chờ inst-front hết hạn
  const camBack = makeCameraLookingAt([0, 1.6, 1.5], [0, 0.9, 5.0]);
  const plan2 = streamer.evaluate(camBack, 5000, 0.82, allInstances, assetsMap, mountedIds, pendingIds, ctx, tightBudget);
  check('Quay camera lại phía sau sẽ nạp lại inst-behind và giải phóng inst-front',
    plan2.toMount.some((i) => i.instanceId === 'inst-behind') &&
      plan2.toUnload.includes('inst-front'));

  // Chế độ single-asset chỉ thu gom các thiết bị tĩnh rảnh
  mountedIds.add('inst-behind');
  const singleEvict = streamer.collectEvictableForSingleAsset(allInstances, assetsMap, mountedIds, ctx);
  check('collectEvictableForSingleAsset chỉ gom thiết bị tĩnh an toàn',
    singleEvict.includes('inst-front') &&
      singleEvict.includes('inst-behind') &&
      !singleEvict.includes('inst-pinned') &&
      !singleEvict.includes('inst-stateful'));
}

// ---------------------------------------------------------------------------
// 3. LRU prototype cache pruning & giải phóng Canvas backing RAM
// ---------------------------------------------------------------------------
console.log('3. Bộ đệm prototype LRU & giải phóng backing Canvas');
{
  const loader = new OpenLabAssetLoader();
  loader.setMemoryBudget(2);
  check('Ngân sách prototype software GL/low <= 4', getPrototypeCacheBudget('low', true) <= 4);
  check('Ngân sách thiết bị low <= 10', getEquipmentSwapBudget('low', false).maxResidentEquipment <= 10);

  // Chèn 5 prototype giả lập vào cache để kiểm tra cơ chế cắt tỉa LRU (1 đang dùng + tối đa 2 rảnh)
  const internalCache = (loader as unknown as {
    prototypeCache: Map<string, { root: THREE.Group; assetId: string; source: 'procedural' }>;
  }).prototypeCache;

  for (let i = 1; i <= 5; i++) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial()));
    internalCache.set(`asset-${i}@1.0.0`, {
      root: g,
      assetId: `asset-${i}`,
      source: 'procedural',
    });
  }

  const evicted = loader.pruneUnusedPrototypes(new Set(['asset-1@1.0.0']));
  check('pruneUnusedPrototypes giải phóng các prototype cũ nhất vượt ngưỡng ngân sách',
    evicted === 2 &&
      loader.getCachedPrototypeCount() === 3 &&
      internalCache.has('asset-1@1.0.0') &&
      internalCache.has('asset-4@1.0.0') &&
      internalCache.has('asset-5@1.0.0') &&
      !internalCache.has('asset-2@1.0.0') &&
      !internalCache.has('asset-3@1.0.0'));

  // Kiểm tra releaseCanvasBackings đặt width=0, height=0 cho canvas không chia sẻ
  const fakeCanvas = { width: 1024, height: 1024, getContext: () => null };
  const fakeSharedCanvas = { width: 512, height: 512, getContext: () => null };
  const tex1 = new THREE.Texture(fakeCanvas as unknown as HTMLImageElement);
  const tex2 = new THREE.Texture(fakeSharedCanvas as unknown as HTMLImageElement);
  (tex2.userData as Record<string, unknown>).__sharedCache = true;
  const gCanvas = new THREE.Group();
  gCanvas.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: tex1 }),
    ),
  );
  gCanvas.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: tex2 }),
    ),
  );
  OpenLabAssetLoader.releaseCanvasBackings(gCanvas);
  check('releaseCanvasBackings giải phóng ngay kích thước backing canvas cục bộ',
    fakeCanvas.width === 0 && fakeCanvas.height === 0);
  check('releaseCanvasBackings giữ nguyên canvas dùng chung (__sharedCache)',
    fakeSharedCanvas.width === 512 && fakeSharedCanvas.height === 512);
  OpenLabAssetLoader.disposeObject3D(gCanvas);
  loader.clearAllCache();
  check('clearAllCache dọn sạch bộ đệm prototype', loader.getCachedPrototypeCount() === 0);
}

console.log(`\nKết quả: ${passed} PASS / ${failed} FAIL`);
if (failed > 0) {
  process.exit(1);
}
