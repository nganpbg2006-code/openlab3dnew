/**
 * Kiểm thử Mạng lưới Nơ-ron Nhân quả Trọng tâm (nhấp đúp thiết bị -> duyệt chuỗi liên kết -> 3D beams).
 * Chạy bằng: npx tsx kiem-thu/mang-nhan-qua-trong-tam.test.ts
 */

import * as THREE from 'three';
import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import {
  buildCausalEgoGraph,
  computeFocalRadialLayout,
  pushCausalTrail,
  resolveFocalEdgeFlow,
  resolveNeuralNode,
} from '../src/nghiep-vu/do-thi-nhan-qua-no-ron';
import {
  NEURAL_DEVICE_NODES,
  NEURAL_SYNAPSE_EDGES,
} from '../src/nghiep-vu/mang-no-ron';
import {
  neuralConnectionEngine,
  PHYSICAL_LAW_MAPPINGS,
} from '../src/nghiep-vu/dong-co-ket-noi-no-ron';
import {
  rebuildSpatialCausalBeams3D,
  stepSpatialCausalPhotons,
} from '../src/phong-lab-3d/tia-no-ron-khong-gian';
import type {
  AssetDefinition,
  ProceduralArchetype,
  SceneInstance,
} from '../src/nghiep-vu/kieu-du-lieu';

let checks = 0;
let failures = 0;

function check(name: string, cond: boolean, detail?: string): void {
  checks += 1;
  if (cond) {
    console.log(`  ✓ ${name}`);
  } else {
    failures += 1;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function makeInstance(instanceId: string, assetId: string, visible = true): SceneInstance {
  return {
    instanceId,
    assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    visible,
    locked: false,
    labelVisible: true,
    transform: {
      positionM: [0, 0, 0],
      rotationRad: [0, 0, 0],
      displayScale: [1, 1, 1],
    },
    instanceState: {},
  };
}

function makeSyntheticAsset(): AssetDefinition {
  return {
    ...MOCK_EQUIPMENT_ASSETS[0],
    assetId: 'OL3D-EQP-CUSTOM-9999',
    slug: 'thiet-bi-thu-nghiem-moi',
    name: {
      vi: 'Thiết bị thử nghiệm mới',
      en: 'Custom Test Equipment',
    },
    category: 'mass-measurement',
    subject: 'physics',
    geometry: {
      ...MOCK_EQUIPMENT_ASSETS[0].geometry,
      proceduralArchetype: 'custom-unmapped-archetype' as ProceduralArchetype,
    },
  };
}

console.log('=== 1. Tra cứu O(1) thiết bị trọng tâm & dự phòng an toàn ===');
{
  const firstNode = NEURAL_DEVICE_NODES[0];
  const bySlug = resolveNeuralNode(firstNode.id);
  const byAsset = resolveNeuralNode(firstNode.assetId);
  check('Tra cứu theo slug trả về đúng node', bySlug?.id === firstNode.id);
  check('Tra cứu theo assetId trả về đúng node', byAsset?.id === firstNode.id);

  const syntheticAsset = makeSyntheticAsset();
  const fallbackNode = resolveNeuralNode(syntheticAsset.assetId, syntheticAsset);
  check(
    'Thiết bị ngoài danh sách vẫn sinh node dự phòng đúng tên & assetId',
    Boolean(
      fallbackNode &&
        fallbackNode.assetId === 'OL3D-EQP-CUSTOM-9999' &&
        fallbackNode.nameVi === 'Thiết bị thử nghiệm mới',
    ),
  );
}

console.log('=== 2. Đồ thị Ego-Graph nhân quả & trạng thái trên bàn 3D ===');
{
  const sampleEdge = NEURAL_SYNAPSE_EDGES[0];
  const srcNode = resolveNeuralNode(sampleEdge.source);
  const tgtNode = resolveNeuralNode(sampleEdge.target);
  check('Tìm thấy cả node nguồn và node đích từ cạnh mẫu', Boolean(srcNode && tgtNode));

  if (srcNode && tgtNode) {
    const sceneInstances: SceneInstance[] = [
      makeInstance('inst-src', srcNode.assetId, true),
      makeInstance('inst-tgt', tgtNode.assetId, true),
    ];
    const assetsMap = new Map<string, AssetDefinition>(
      MOCK_EQUIPMENT_ASSETS.map((a) => [a.assetId, a]),
    );

    const egoSrc = buildCausalEgoGraph(srcNode.assetId, sceneInstances, assetsMap);
    check('Thiết bị trọng tâm nhận diện đúng đang ở trên bàn', egoSrc?.isFocalOnBench === true);
    check('Gán đúng focalBenchInstanceId', egoSrc?.focalBenchInstanceId === 'inst-src');
    check('Có ít nhất 1 liên kết nhân quả', Boolean(egoSrc && egoSrc.allLinks.length >= 1));

    const linkToTgt = egoSrc?.allLinks.find((l) => l.neighbor.id === tgtNode.id);
    check('Tìm thấy liên kết tới thiết bị đích', Boolean(linkToTgt));
    check('Đánh dấu chính xác thiết bị đích đang có trên bàn', linkToTgt?.isOnBench === true);
    check(
      'Ưu tiên sắp xếp thiết bị đang trên bàn lên đầu danh sách',
      egoSrc?.allLinks[0]?.isOnBench === true,
    );

    // Duyệt tiếp sang thiết bị đích -> trọng tâm chuyển sang thiết bị đích & vẫn mở rộng được liên kết
    const egoTgt = buildCausalEgoGraph(tgtNode.id, sceneInstances, assetsMap);
    check(
      'Duyệt tiếp sang thiết bị kế tiếp chuyển đúng trọng tâm',
      egoTgt?.focalNode.id === tgtNode.id,
    );
    check(
      'Thiết bị kế tiếp vẫn hiển thị liên kết nhân quả đầy đủ',
      Boolean(egoTgt && egoTgt.allLinks.length >= 1),
    );
    check(
      'Liên kết ngược về thiết bị nguồn có mặt trong đồ thị của thiết bị đích',
      Boolean(egoTgt?.allLinks.some((l) => l.neighbor.id === srcNode.id)),
    );

    // Thiết bị dự phòng chưa trong mảng gốc vẫn tạo liên kết gợi ý theo nhóm/môn học (không bao giờ trống)
    const customAsset = makeSyntheticAsset();
    const egoFallback = buildCausalEgoGraph(
      customAsset.assetId,
      [makeInstance('inst-custom', customAsset.assetId, true)],
      assetsMap,
      customAsset,
    );
    check(
      'Thiết bị dự phòng vẫn sinh liên kết nhân quả cùng nhóm (không bao giờ rỗng)',
      Boolean(egoFallback && egoFallback.allLinks.length >= 1),
    );
  }
}

console.log('=== 3. Chuỗi khám phá liên tục (Breadcrumb Trail) ===');
{
  let trail: string[] = [];
  trail = pushCausalTrail(trail, 'node-a');
  trail = pushCausalTrail(trail, 'node-b');
  trail = pushCausalTrail(trail, 'node-c');
  check('Ghi nhận chuỗi 3 bước duyệt liên tiếp', trail.join('>') === 'node-a>node-b>node-c');

  const sameTrail = pushCausalTrail(trail, 'node-c');
  check('Không nhân đôi khi nhấp lại nút hiện tại', sameTrail.length === 3);

  const rewound = pushCausalTrail(trail, 'node-a');
  check('Quay lại nút trước cắt gọn chuỗi breadcrumb', rewound.join('>') === 'node-a');
}

console.log('=== 4. Bố cục Trọng tâm (Focal Radial Layout) ===');
{
  const sampleEdge = NEURAL_SYNAPSE_EDGES.find((e) => e.source !== e.target)!;
  const allIds = NEURAL_DEVICE_NODES.map((n) => n.id);
  const layout = computeFocalRadialLayout(sampleEdge.source, allIds, 1280, 760);

  const focalPos = layout.get(sampleEdge.source);
  check(
    'Thiết bị trọng tâm đặt tại tâm (0, 0) ở vòng 0',
    Boolean(focalPos && focalPos.tx === 0 && focalPos.ty === 0 && focalPos.ring === 0),
  );

  const targetPos = layout.get(sampleEdge.target);
  check(
    'Thiết bị liên kết trực tiếp nằm trên vòng 1 (liên kết trực tiếp)',
    Boolean(targetPos && targetPos.ring === 1),
  );
  check(
    'Mọi nút đều có tọa độ hữu hạn (không NaN/Infinity)',
    Array.from(layout.values()).every((p) => Number.isFinite(p.tx) && Number.isFinite(p.ty)),
  );
}

console.log('=== 5. Tia liên kết 3D không gian & bước chuyển động hạt photon (Zero-GC) ===');
{
  const sampleEdge = NEURAL_SYNAPSE_EDGES[0];
  const srcNode = resolveNeuralNode(sampleEdge.source);
  const tgtNode = resolveNeuralNode(sampleEdge.target);

  if (srcNode && tgtNode) {
    const sceneInstances: SceneInstance[] = [
      makeInstance('inst-a', srcNode.assetId, true),
      makeInstance('inst-b', tgtNode.assetId, true),
    ];
    const ego = buildCausalEgoGraph(srcNode.assetId, sceneInstances);
    check('Ego graph cho 3D beams khởi tạo thành công', Boolean(ego));

    if (ego) {
      const grpA = new THREE.Group();
      grpA.position.set(-0.3, 0.82, 0);
      grpA.userData.bboxHeight = 0.16;

      const grpB = new THREE.Group();
      grpB.position.set(0.35, 0.82, 0.12);
      grpB.userData.bboxHeight = 0.18;

      const instanceObjects = new Map<string, THREE.Group>([
        ['inst-a', grpA],
        ['inst-b', grpB],
      ]);

      const beamGroup = new THREE.Group();
      const beamCount = rebuildSpatialCausalBeams3D({
        targetGroup: beamGroup,
        egoGraph: ego,
        instanceObjects,
        benchSurfaceY: 0.82,
      });

      check(
        'Dựng đúng tia 3D nối thiết bị trọng tâm với thiết bị liên kết trên bàn',
        beamCount >= 1,
      );
      check(
        'Có vòng hào quang chân thiết bị trọng tâm',
        beamGroup.children.some((c) => c.name === 'neural_focal_halo'),
      );
      check(
        'Có vòng halo định vị dưới chân thiết bị đích tương thích',
        beamGroup.children.some((c) => c.name === 'neural_target_halo'),
      );
      check(
        'Có lõi sáng trung tâm tăng độ rõ cho tia liên kết 3D',
        beamGroup.children.some((c) => c.name === 'neural_synapse_core'),
      );

      const photons = beamGroup.children.filter((c) => c.name === 'neural_photon_particle');
      const firstPhoton = photons[0];
      check('Có chuỗi 4 hạt photon chạy dọc tia liên kết 3D', photons.length >= 4);

      if (firstPhoton) {
        const beforeX = firstPhoton.position.x;
        const beforeY = firstPhoton.position.y;
        const beforeZ = firstPhoton.position.z;
        stepSpatialCausalPhotons(beamGroup, 0.032);
        const moved =
          Math.hypot(
            firstPhoton.position.x - beforeX,
            firstPhoton.position.y - beforeY,
            firstPhoton.position.z - beforeZ,
          ) > 1e-5;
        check('stepSpatialCausalPhotons dịch chuyển hạt photon mượt theo đường cong', moved);
      }

      const emptyEgo = buildCausalEgoGraph(srcNode.assetId, []);
      if (emptyEgo) {
        const rebuiltCount = rebuildSpatialCausalBeams3D({
          targetGroup: beamGroup,
          egoGraph: emptyEgo,
          instanceObjects,
          benchSurfaceY: 0.82,
        });
        check(
          'Dọn sạch toàn bộ tia 3D cũ khi thiết bị không còn trên bàn',
          rebuiltCount === 0 && beamGroup.children.length === 0,
        );
      }
    }
  }
}

console.log('=== 6. Bus giao tiếp nơ-ron (Intercom Signals), Suy luận định luật & Phản xạ an toàn ===');
{
  const lawEntries = Object.values(PHYSICAL_LAW_MAPPINGS);
  check(
    'PHYSICAL_LAW_MAPPINGS phủ đủ 16 loại khớp nối có định luật & công thức',
    lawEntries.length === 16 &&
      lawEntries.every((m) => Boolean(m.lawName && m.formula && m.defaultSafety)),
  );

  const assetsMap = new Map<string, AssetDefinition>(
    MOCK_EQUIPMENT_ASSETS.map((a) => [a.assetId, a]),
  );

  const balanceInst: SceneInstance = {
    ...makeInstance('bus-bal', 'OL3D-EQP-BAL-0001', true),
    instanceState: { measuredMassG: 270 },
  };
  const cylInst: SceneInstance = {
    ...makeInstance('bus-cyl', 'OL3D-EQP-CYL-0001', true),
    instanceState: { liquidLevelMl: 150, baseLiquidLevelMl: 50 },
  };
  const dynInst: SceneInstance = {
    ...makeInstance('bus-dyn', 'OL3D-EQP-DYN-0001', true),
    instanceState: { measuredForceN: 1.65 } as SceneInstance['instanceState'],
  };
  const psuInst: SceneInstance = {
    ...makeInstance('bus-psu', 'OL3D-EQP-PSU-0001', true),
    instanceState: { isPoweredOn: true, supplyVoltageV: 6 } as SceneInstance['instanceState'],
  };

  let busNotifyCount = 0;
  const unsub = neuralConnectionEngine.subscribeToBus(() => {
    busNotifyCount += 1;
  });

  const { signals, inferences } = neuralConnectionEngine.syncSceneSignals(
    [balanceInst, cylInst, dynInst, psuInst],
    assetsMap,
  );
  check('Phát đủ 4 tín hiệu thực tế (m, ΔV, F, U) từ thiết bị trên bàn', signals.length === 4);
  check(
    'Tự suy luận đúng Khối lượng riêng D = 2.70 g/cm³ (Nhôm)',
    inferences.some(
      (i) => i.id === 'causal-density-eureka' && i.computedValueText.includes('2.70 g/cm³') && i.computedValueText.includes('Nhôm'),
    ),
  );
  check(
    'Tự suy luận đúng Lực đẩy Ác-si-mét từ Cân ↔ Lực kế',
    inferences.some((i) => i.id === 'causal-archimedes-eureka'),
  );
  check(
    'Tự suy luận đúng Định luật Ôm khi hộp nguồn cấp 6.0 V',
    inferences.some((i) => i.id === 'causal-ohm-circuit' && i.computedValueText.includes('6.0 V')),
  );

  const countBeforeDup = busNotifyCount;
  neuralConnectionEngine.syncSceneSignals([balanceInst, cylInst, dynInst, psuInst], assetsMap);
  check(
    'Cơ chế fingerprint tránh kích hoạt re-render khi số đo chưa thay đổi',
    busNotifyCount === countBeforeDup,
  );
  unsub();

  const fireHazard = neuralConnectionEngine.evaluateSafetyReflex(
    makeInstance('alc', 'OL3D-EQP-ALC-0001'),
    makeInstance('mic', 'OL3D-EQP-MIC-0001'),
    0.42,
  );
  check(
    'Cảnh báo nguy hiểm khi đèn cồn đặt gần kính hiển vi dưới 50 cm',
    fireHazard.isHazard && fireHazard.severity === 'critical',
  );

  const cableHazard = neuralConnectionEngine.evaluateSafetyReflex(
    makeInstance('psu', 'OL3D-EQP-PSU-0001'),
    makeInstance('olp', 'OL3D-EQP-OLP-0001'),
    0.85,
  );
  check(
    'Cảnh báo căng dây nguồn khi khoảng cách vượt quá 70 cm',
    cableHazard.isHazard && cableHazard.severity === 'medium',
  );

  // Dọn bus về trạng thái trống sau test
  neuralConnectionEngine.syncSceneSignals([], assetsMap);
}

console.log('=== 7. Quy luật dòng hạt: Đo được (Tím · Chạy ra) vs Phụ thuộc (Xanh · Chạy vào) ===');
{
  const balWeightEdge = NEURAL_SYNAPSE_EDGES.find(
    (e) => e.source === 'pascal-weight-100g' && e.target === 'electronic-balance',
  )!;
  const balFlow = resolveFocalEdgeFlow(balWeightEdge, 'electronic-balance');
  check(
    'Cân điện tử đo quả nặng -> Tím (#a855f7) và chạy RA (cân -> quả nặng)',
    balFlow.role === 'measure_out' &&
      balFlow.colorHex === '#a855f7' &&
      balFlow.flowFromId === 'electronic-balance' &&
      balFlow.flowToId === 'pascal-weight-100g',
  );
  const weightFlow = resolveFocalEdgeFlow(balWeightEdge, 'pascal-weight-100g');
  check(
    'Quả nặng phụ thuộc cân điện tử -> Xanh (#0ea5e9) và chạy VÀO (cân -> quả nặng)',
    weightFlow.role === 'depend_in' &&
      weightFlow.colorHex === '#0ea5e9' &&
      weightFlow.flowFromId === 'electronic-balance' &&
      weightFlow.flowToId === 'pascal-weight-100g',
  );

  const dynStandEdge = NEURAL_SYNAPSE_EDGES.find(
    (e) => e.source === 'spring-dynamometer-stb-2-5n' && e.target === 'spring-dynamometer-stb-stand',
  )!;
  const dynOnStand = resolveFocalEdgeFlow(dynStandEdge, 'spring-dynamometer-stb-2-5n');
  check(
    'Lực kế phụ thuộc giá đỡ -> Xanh (#0ea5e9) và chạy VÀO từ giá đỡ vào lực kế',
    dynOnStand.role === 'depend_in' &&
      dynOnStand.colorHex === '#0ea5e9' &&
      dynOnStand.flowFromId === 'spring-dynamometer-stb-stand' &&
      dynOnStand.flowToId === 'spring-dynamometer-stb-2-5n',
  );

  const dynWeightEdge = NEURAL_SYNAPSE_EDGES.find(
    (e) => e.source === 'calibration-weight' && e.target === 'spring-dynamometer-stb-2-5n',
  )!;
  const dynMeasuresWeight = resolveFocalEdgeFlow(dynWeightEdge, 'spring-dynamometer-stb-2-5n');
  check(
    'Lực kế đo quả cân chuẩn -> Tím (#a855f7) và chạy RA từ lực kế ra quả cân',
    dynMeasuresWeight.role === 'measure_out' &&
      dynMeasuresWeight.colorHex === '#a855f7' &&
      dynMeasuresWeight.flowFromId === 'spring-dynamometer-stb-2-5n' &&
      dynMeasuresWeight.flowToId === 'calibration-weight',
  );

  const gcyWaterEdge = NEURAL_SYNAPSE_EDGES.find(
    (e) => e.source === 'water-dispenser' && e.target === 'graduated-cylinder',
  )!;
  const gcyNeedsWater = resolveFocalEdgeFlow(gcyWaterEdge, 'graduated-cylinder');
  check(
    'Ống đong phụ thuộc bình cấp nước -> Xanh (#0ea5e9) chạy VÀO từ bình cấp nước',
    gcyNeedsWater.role === 'depend_in' &&
      gcyNeedsWater.colorHex === '#0ea5e9' &&
      gcyNeedsWater.flowFromId === 'water-dispenser' &&
      gcyNeedsWater.flowToId === 'graduated-cylinder',
  );

  const gcySolidEdge = NEURAL_SYNAPSE_EDGES.find(
    (e) => e.source === 'solid-cylinder' && e.target === 'graduated-cylinder',
  )!;
  const gcyMeasuresSolid = resolveFocalEdgeFlow(gcySolidEdge, 'graduated-cylinder');
  check(
    'Ống đong đo thể tích khối nhôm -> Tím (#a855f7) chạy RA từ ống đong ra khối nhôm',
    gcyMeasuresSolid.role === 'measure_out' &&
      gcyMeasuresSolid.colorHex === '#a855f7' &&
      gcyMeasuresSolid.flowFromId === 'graduated-cylinder' &&
      gcyMeasuresSolid.flowToId === 'solid-cylinder',
  );

  const thmBeakerEdge = NEURAL_SYNAPSE_EDGES.find(
    (e) => e.source === 'thermometer' && e.target === 'beaker-250',
  )!;
  const thmMeasures = resolveFocalEdgeFlow(thmBeakerEdge, 'thermometer');
  const bkrDepends = resolveFocalEdgeFlow(thmBeakerEdge, 'beaker-250');
  check(
    'Nhiệt kế đo cốc thủy tinh (Tím chạy RA) ↔ Cốc phụ thuộc nhiệt kế (Xanh chạy VÀO)',
    thmMeasures.role === 'measure_out' &&
      thmMeasures.colorHex === '#a855f7' &&
      bkrDepends.role === 'depend_in' &&
      bkrDepends.colorHex === '#0ea5e9' &&
      bkrDepends.flowFromId === 'thermometer' &&
      bkrDepends.flowToId === 'beaker-250',
  );
}

console.log(`\nKết quả: ${checks - failures}/${checks} kiểm tra đạt.`);
if (failures > 0) {
  process.exit(1);
}
