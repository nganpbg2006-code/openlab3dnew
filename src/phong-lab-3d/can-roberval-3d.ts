import * as THREE from 'three';
import { SceneInstance } from '../nghiep-vu/kieu-du-lieu';
import {
  createRobervalBalance,
  RobervalModelHandles,
  SCALE_CONSTANTS,
} from './can-roberval/mo-hinh-roberval';
import {
  createChalkBoxTexture,
  createEraserSleeveTexture,
  createWeightCapTexture,
  createWoodGrainTexture,
} from './can-roberval/van';

/**
 * 1 unit in can.git = 10 cm = 0.10 m in OpenLab 3D metric world space (1:1 real lab scale).
 * - Roberval Pan diameter: 0.85 units = 8.5 cm = 0.085 m
 * - HADA Chalk Box: 0.50 × 0.20 × 0.80 units = 5 × 2 × 8 cm
 */
export const ROBERVAL_WORLD_SCALE = 0.1;

export type RobervalWeightId = 'w100' | 'w50' | 'w20a' | 'w20b' | 'w10' | 'w5';

export interface RobervalWeightDef {
  id: RobervalWeightId;
  massG: number;
  label: string;
  radius: number;
  height: number;
}

export const ROBERVAL_STANDARD_WEIGHTS: RobervalWeightDef[] = [
  { id: 'w100', massG: 100, label: '100g', radius: 0.142, height: 0.235 },
  { id: 'w50', massG: 50, label: '50g', radius: 0.118, height: 0.195 },
  { id: 'w20a', massG: 20, label: '20g', radius: 0.095, height: 0.155 },
  { id: 'w20b', massG: 20, label: '20g', radius: 0.095, height: 0.155 },
  { id: 'w10', massG: 10, label: '10g', radius: 0.078, height: 0.128 },
  { id: 'w5', massG: 5, label: '5g', radius: 0.064, height: 0.105 },
];

export const ROBERVAL_WEIGHT_BOX_SLOTS: Record<RobervalWeightId, [number, number]> = {
  w100: [-0.27, -0.13],
  w50: [0.02, -0.13],
  w20a: [0.27, -0.13],
  w20b: [-0.25, 0.14],
  w10: [0.01, 0.14],
  w5: [0.24, 0.14],
};

// Verified non-overlapping radial packing inside pan radius 0.32 (model units)
export const ROBERVAL_WEIGHT_PAN_SLOTS: Record<RobervalWeightId, [number, number]> = {
  w100: [-0.12, -0.07],
  w50: [0.125, -0.06],
  w20a: [-0.085, 0.155],
  w20b: [0.095, 0.155],
  w10: [0.015, -0.225],
  w5: [0.225, 0.075],
};

export interface RobervalBalanceRuntimeData {
  handles: RobervalModelHandles;
  theta: number;
  omega: number;
  riderGrams: number;
  lastRiderTick: number;
  leftPanMassG: number;
  rightPanWeightsG: number;
  rightTotalG: number;
  status: 'left-heavy' | 'right-heavy' | 'balanced' | 'overload';
  isSettled: boolean;
}

export interface WeightBoxItemState {
  def: RobervalWeightDef;
  group: THREE.Group;
  trayPosition: THREE.Vector3;
  panSlot: THREE.Vector3;
  placedOnBalanceId: string | null;
  placedPanSide: 'left' | 'right' | null;
  /** Quả cân đang nằm tự do trên mặt bàn (thả ra ngoài, không ở trong hộp, không ở trên đĩa cân). */
  placedOnBench: boolean;
  /** Vị trí trên mặt bàn (tọa độ thế giới) khi placedOnBench = true. */
  benchPosition: THREE.Vector3;
  highlightMeshes: THREE.Mesh[];
  isDragging: boolean;
  dragTargetWorld: THREE.Vector3;
}

export interface RobervalWeightBoxRuntimeData {
  boxGroup: THREE.Group;
  items: Record<RobervalWeightId, WeightBoxItemState>;
}

export interface RobervalLiveTelemetry {
  balanceInstanceId: string;
  leftMassG: number;
  rightWeightsG: number;
  riderGrams: number;
  rightTotalG: number;
  deltaG: number;
  status: 'left-heavy' | 'right-heavy' | 'balanced' | 'overload';
  isBalanced: boolean;
  angleDeg: number;
  placedWeightLabels: string[];
}

const robervalTelemetryMap = new Map<string, RobervalLiveTelemetry>();

export function getRobervalTelemetry(
  instanceId: string,
): RobervalLiveTelemetry | undefined {
  return robervalTelemetryMap.get(instanceId);
}

export function getAnyRobervalTelemetry(): RobervalLiveTelemetry | undefined {
  const first = robervalTelemetryMap.values().next();
  return first.done ? undefined : first.value;
}

export function generateRandomMysteryMassG(): number {
  // Multiple of 0.2 g in [12.0, 188.0] so it can always be balanced cleanly with 200g box + 0..5g rider
  const steps = Math.floor(Math.random() * ((188 - 12) / 0.2 + 1));
  return Math.round((12 + steps * 0.2) * 10) / 10;
}

// --- 1. Cân Roberval (200g) ---
export function buildRobervalBalanceModel(): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = 'roberval_balance_wrapper';

  const handles = createRobervalBalance(8);
  handles.root.scale.setScalar(ROBERVAL_WORLD_SCALE);

  // Tag interactive parts so raycasting hits rider & pans cleanly
  handles.root.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.userData.robervalSubPart = 'balance-body';
    }
  });
  handles.riderGroup.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.userData.robervalSubPart = 'rider';
    }
  });
  handles.riderHitMesh.userData.robervalSubPart = 'rider';
  handles.riderBeamMesh.userData.robervalSubPart = 'rider-beam';

  // Ensure drop rings are non-pickable visual guides
  handles.leftDropRing.raycast = () => {};
  handles.rightDropRing.raycast = () => {};
  handles.leftDropRing.userData.nonPickable = true;
  handles.rightDropRing.userData.nonPickable = true;

  handles.updateKinematics(0, 0);
  wrapper.add(handles.root);

  const rt: RobervalBalanceRuntimeData = {
    handles,
    theta: 0,
    omega: 0,
    riderGrams: 0,
    lastRiderTick: 0,
    leftPanMassG: 0,
    rightPanWeightsG: 0,
    rightTotalG: 0,
    status: 'balanced',
    isSettled: true,
  };
  wrapper.userData.robervalBalanceRuntime = rt;
  return wrapper;
}

// --- 2. Hộp quả nặng (exact verbatim wooden hinged box + 6 machined steel weights) ---
export function buildRobervalWeightBoxModel(): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = 'roberval_weight_box_wrapper';

  const boxGroup = new THREE.Group();
  boxGroup.name = 'RobervalWeightBox';
  boxGroup.scale.setScalar(ROBERVAL_WORLD_SCALE);

  const steelWeightMat = new THREE.MeshStandardMaterial({
    color: 0xbcc7d4,
    roughness: 0.2,
    metalness: 0.92,
  });

  const woodTex = createWoodGrainTexture(8, '#5c3618', '#381e0b');
  const boxWoodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.5,
    metalness: 0.05,
  });

  const foamMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.92,
    metalness: 0.02,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc28e2b,
    roughness: 0.25,
    metalness: 0.88,
  });

  const boxW = 0.96;
  const boxD = 0.68;
  const boxH = 0.13;

  const boxBase = new THREE.Mesh(new THREE.BoxGeometry(boxW, 0.04, boxD), boxWoodMat);
  boxBase.position.set(0, 0.02, 0);
  boxBase.castShadow = true;
  boxBase.receiveShadow = true;
  boxBase.userData.robervalSubPart = 'weight-box-body';
  boxGroup.add(boxBase);

  const liner = new THREE.Mesh(
    new THREE.BoxGeometry(boxW - 0.06, 0.055, boxD - 0.06),
    foamMat,
  );
  liner.position.set(0, 0.055, 0);
  liner.receiveShadow = true;
  liner.userData.robervalSubPart = 'weight-box-body';
  boxGroup.add(liner);

  const wallT = 0.032;
  const frontBackGeo = new THREE.BoxGeometry(boxW, boxH, wallT);
  const leftRightGeo = new THREE.BoxGeometry(wallT, boxH, boxD - wallT * 2);

  const frontWall = new THREE.Mesh(frontBackGeo, boxWoodMat);
  frontWall.position.set(0, boxH / 2, boxD / 2 - wallT / 2);
  frontWall.castShadow = true;
  frontWall.userData.robervalSubPart = 'weight-box-body';
  boxGroup.add(frontWall);

  const backWall = new THREE.Mesh(frontBackGeo, boxWoodMat);
  backWall.position.set(0, boxH / 2, -boxD / 2 + wallT / 2);
  backWall.castShadow = true;
  backWall.userData.robervalSubPart = 'weight-box-body';
  boxGroup.add(backWall);

  const leftWall = new THREE.Mesh(leftRightGeo, boxWoodMat);
  leftWall.position.set(-boxW / 2 + wallT / 2, boxH / 2, 0);
  leftWall.castShadow = true;
  leftWall.userData.robervalSubPart = 'weight-box-body';
  boxGroup.add(leftWall);

  const rightWall = new THREE.Mesh(leftRightGeo, boxWoodMat);
  rightWall.position.set(boxW / 2 - wallT / 2, boxH / 2, 0);
  rightWall.castShadow = true;
  rightWall.userData.robervalSubPart = 'weight-box-body';
  boxGroup.add(rightWall);

  const claspMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.042, 0.016), brassMat);
  claspMesh.position.set(0, boxH * 0.65, boxD / 2 + 0.006);
  claspMesh.userData.robervalSubPart = 'weight-box-body';
  boxGroup.add(claspMesh);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, boxH, -boxD / 2 + 0.01);
  lidPivot.rotation.x = -Math.PI * 0.6;
  boxGroup.add(lidPivot);

  const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(boxW, 0.028, boxD), boxWoodMat);
  lidMesh.position.set(0, 0.014, boxD / 2 - 0.01);
  lidMesh.castShadow = true;
  lidMesh.userData.robervalSubPart = 'weight-box-body';
  lidPivot.add(lidMesh);

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.7,
    metalness: 0.3,
  });

  const items = {} as Record<RobervalWeightId, WeightBoxItemState>;

  for (const wDef of ROBERVAL_STANDARD_WEIGHTS) {
    const [sx, sz] = ROBERVAL_WEIGHT_BOX_SLOTS[wDef.id];
    const [px, pz] = ROBERVAL_WEIGHT_PAN_SLOTS[wDef.id];

    const ringGeo = new THREE.RingGeometry(wDef.radius * 0.92, wDef.radius * 1.1, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.set(sx, 0.084, sz);
    ringMesh.userData.robervalSubPart = 'weight-box-body';
    boxGroup.add(ringMesh);

    // Individual machined steel weight
    const g = new THREE.Group();
    g.name = `roberval_weight_${wDef.id}`;
    const r = wDef.radius * 0.9;
    const bodyH = wDef.height * 0.72;
    const totalH = wDef.height;

    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.0001, 0),
      new THREE.Vector2(r * 0.94, 0),
      new THREE.Vector2(r, 0.008),
      new THREE.Vector2(r, bodyH - 0.008),
      new THREE.Vector2(r * 0.92, bodyH),
      new THREE.Vector2(r * 0.34, bodyH + 0.006),
      new THREE.Vector2(r * 0.3, bodyH + (totalH - bodyH) * 0.42),
      new THREE.Vector2(r * 0.5, bodyH + (totalH - bodyH) * 0.65),
      new THREE.Vector2(r * 0.52, bodyH + (totalH - bodyH) * 0.85),
      new THREE.Vector2(r * 0.36, totalH),
      new THREE.Vector2(0.0001, totalH + 0.004),
    ];

    const latheGeo = new THREE.LatheGeometry(pts, 36);
    latheGeo.computeVertexNormals();
    const mat = steelWeightMat.clone();
    const bodyMesh = new THREE.Mesh(latheGeo, mat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    bodyMesh.userData = {
      robervalSubPart: 'weight-item',
      robervalWeightId: wDef.id,
      robervalWeightMassG: wDef.massG,
    };
    g.add(bodyMesh);

    const capTex = createWeightCapTexture(wDef.label, 8);
    const capMat = new THREE.MeshStandardMaterial({
      map: capTex,
      roughness: 0.25,
      metalness: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const capGeo = new THREE.CircleGeometry(r * 0.88, 32);
    capGeo.rotateX(-Math.PI / 2);
    const capMesh = new THREE.Mesh(capGeo, capMat);
    capMesh.position.set(0, bodyH + 0.001, 0);
    capMesh.userData = {
      robervalSubPart: 'weight-item',
      robervalWeightId: wDef.id,
      robervalWeightMassG: wDef.massG,
    };
    g.add(capMesh);

    const hitGeo = new THREE.CylinderGeometry(r * 1.18, r * 1.18, totalH * 1.15, 16);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.set(0, totalH * 0.52, 0);
    hitMesh.userData = {
      robervalSubPart: 'weight-item',
      robervalWeightId: wDef.id,
      robervalWeightMassG: wDef.massG,
      // Cờ hit-proxy cho bộ lọc isPreciselyPickableHit (LabViewport3D):
      // hit-mesh vô hình này là vùng bấm thiết kế của quả cân (rộng hơn
      // thân thép 18%) — nếu không có cờ, bộ lọc loại nó vì vật liệu
      // visible:false và học sinh chỉ bấm được đúng thân thép nhỏ xíu,
      // bấm lệch là kéo cả hộp thay vì lấy quả cân ra (Tran báo 15:23
      // ngày 2026-12-04). Cùng mẫu với dynamometerHitProxy /
      // laserOpticsHitProxy / supportToolHitProxy đã có sẵn.
      robervalWeightHitProxy: true,
    };
    g.add(hitMesh);

    const trayPosition = new THREE.Vector3(sx, 0.084, sz);
    g.position.copy(trayPosition);
    boxGroup.add(g);

    items[wDef.id] = {
      def: wDef,
      group: g,
      trayPosition,
      panSlot: new THREE.Vector3(px, 0, pz),
      placedOnBalanceId: null,
      placedPanSide: null,
      placedOnBench: false,
      benchPosition: new THREE.Vector3(),
      highlightMeshes: [bodyMesh],
      isDragging: false,
      dragTargetWorld: new THREE.Vector3(),
    };
  }

  wrapper.add(boxGroup);
  const rt: RobervalWeightBoxRuntimeData = {
    boxGroup,
    items,
  };
  wrapper.userData.robervalWeightBoxRuntime = rt;
  return wrapper;
}

// --- 3. Cục tẩy (18.4g) — verbatim from propsAndWeights.ts ---
export function buildRobervalEraserModel(): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = 'roberval_eraser_wrapper';

  const g = new THREE.Group();
  g.scale.setScalar(ROBERVAL_WORLD_SCALE);

  const rubberCoreMat = new THREE.MeshStandardMaterial({
    color: 0xe6cb95,
    roughness: 0.85,
    metalness: 0.0,
  });
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.13), rubberCoreMat);
  core.position.set(0, 0.04, 0);
  core.castShadow = true;
  core.receiveShadow = true;
  g.add(core);

  const sleeveTex = createEraserSleeveTexture(8);
  const sleeveMat = new THREE.MeshStandardMaterial({
    map: sleeveTex,
    roughness: 0.55,
    metalness: 0.04,
  });
  const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.086, 0.136), sleeveMat);
  sleeve.position.set(0.015, 0.041, 0);
  sleeve.castShadow = true;
  g.add(sleeve);

  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.16, 0.22),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hit.position.set(0, 0.07, 0);
  g.add(hit);

  wrapper.add(g);
  return wrapper;
}

// --- 4. Hộp phấn HADA Trắng 10 Viên (42.6g) — verbatim from propsAndWeights.ts ---
export function buildRobervalChalkBoxModel(): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = 'roberval_chalk_box_wrapper';

  const g = new THREE.Group();
  g.scale.setScalar(ROBERVAL_WORLD_SCALE);

  const boxW = 0.5;
  const boxH = 0.2;
  const boxL = 0.8;

  const yellowCardMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.62,
    metalness: 0.04,
  });
  const silverCardMat = new THREE.MeshStandardMaterial({
    color: 0xb0becf,
    roughness: 0.55,
    metalness: 0.08,
  });
  const innerDarkMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.9,
    metalness: 0.0,
  });

  const bottomMesh = new THREE.Mesh(
    new THREE.BoxGeometry(boxW, 0.02, boxL),
    silverCardMat,
  );
  bottomMesh.position.set(0, 0.01, 0);
  bottomMesh.castShadow = true;
  bottomMesh.receiveShadow = true;
  g.add(bottomMesh);

  const cavityMesh = new THREE.Mesh(
    new THREE.BoxGeometry(boxW - 0.03, 0.1, boxL - 0.03),
    innerDarkMat,
  );
  cavityMesh.position.set(0, 0.06, 0);
  g.add(cavityMesh);

  const sideWallGeo = new THREE.BoxGeometry(0.014, boxH - 0.004, boxL);
  for (const sx of [-boxW / 2 + 0.007, boxW / 2 - 0.007]) {
    const side = new THREE.Mesh(sideWallGeo, yellowCardMat);
    side.position.set(sx, boxH / 2, 0);
    side.castShadow = true;
    g.add(side);
  }

  const endWallGeo = new THREE.BoxGeometry(boxW - 0.028, boxH - 0.004, 0.014);
  for (const sz of [-boxL / 2 + 0.007, boxL / 2 - 0.007]) {
    const end = new THREE.Mesh(endWallGeo, silverCardMat);
    end.position.set(0, boxH / 2, sz);
    end.castShadow = true;
    g.add(end);
  }

  const chalkMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.92,
    metalness: 0.0,
  });
  const chalkStickGeo = new THREE.CylinderGeometry(0.044, 0.044, boxL - 0.08, 16);
  chalkStickGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const cx = -0.18 + i * 0.09;
    const stick = new THREE.Mesh(chalkStickGeo, chalkMat);
    stick.position.set(cx, 0.142, 0);
    stick.castShadow = true;
    stick.receiveShadow = true;
    g.add(stick);
  }

  const topShape = new THREE.Shape();
  topShape.moveTo(-boxW / 2, -boxL / 2);
  topShape.lineTo(boxW / 2, -boxL / 2);
  topShape.lineTo(boxW / 2, boxL / 2);
  topShape.lineTo(-boxW / 2, boxL / 2);
  topShape.closePath();

  const hx = 0.09;
  const hy = -0.165;
  const hw = 0.105;
  const hh = 0.045;
  const rHole = hh;
  const winHole = new THREE.Path();
  winHole.absarc(hx - (hw - rHole), hy, rHole, Math.PI / 2, (Math.PI * 3) / 2, false);
  winHole.lineTo(hx + (hw - rHole), hy - rHole);
  winHole.absarc(hx + (hw - rHole), hy, rHole, -Math.PI / 2, Math.PI / 2, false);
  winHole.lineTo(hx - (hw - rHole), hy + rHole);
  topShape.holes.push(winHole);

  const topFaceGeo = new THREE.ExtrudeGeometry(topShape, {
    depth: 0.008,
    bevelEnabled: false,
    curveSegments: 20,
  });
  const posAttr = topFaceGeo.attributes.position;
  const uvArr = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    uvArr[i * 2] = (vx + boxW / 2) / boxW;
    uvArr[i * 2 + 1] = (vy + boxL / 2) / boxL;
  }
  topFaceGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  topFaceGeo.rotateX(-Math.PI / 2);

  const chalkTex = createChalkBoxTexture(8);
  const topFaceMat = new THREE.MeshStandardMaterial({
    map: chalkTex,
    roughness: 0.56,
    metalness: 0.04,
  });
  const topFaceMesh = new THREE.Mesh(topFaceGeo, topFaceMat);
  topFaceMesh.position.set(0, boxH - 0.008, 0);
  topFaceMesh.castShadow = true;
  topFaceMesh.receiveShadow = true;
  g.add(topFaceMesh);

  wrapper.add(g);
  return wrapper;
}

// --- 5. Khối gỗ (65.0g) — verbatim from propsAndWeights.ts ---
export function buildRobervalWoodBlockModel(): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = 'roberval_wood_block_wrapper';

  const g = new THREE.Group();
  g.scale.setScalar(ROBERVAL_WORLD_SCALE);

  const blockTex = createWoodGrainTexture(8, '#8f5426', '#572f10');
  const blockMat = new THREE.MeshStandardMaterial({
    map: blockTex,
    roughness: 0.65,
    metalness: 0.02,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc28e2b,
    roughness: 0.25,
    metalness: 0.88,
  });

  const shape = new THREE.Shape();
  const w = 0.21;
  const h = 0.15;
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(w / 2, h);
  shape.lineTo(-w / 2, h);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  geo.translate(0, 0.012, -0.09);
  const block = new THREE.Mesh(geo, blockMat);
  block.castShadow = true;
  block.receiveShadow = true;
  g.add(block);

  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0055, 10, 20), brassMat);
  hook.position.set(0, h + 0.036, 0);
  g.add(hook);

  wrapper.add(g);
  return wrapper;
}

// --- 6. Vật bí ẩn (? g) — verbatim from propsAndWeights.ts ---
export function buildRobervalMysteryWeightModel(): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = 'roberval_mystery_weight_wrapper';

  const g = new THREE.Group();
  g.scale.setScalar(ROBERVAL_WORLD_SCALE);

  const r = 0.115;
  const bodyH = 0.17;
  const totalH = 0.235;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0001, 0),
    new THREE.Vector2(r * 0.94, 0),
    new THREE.Vector2(r, 0.01),
    new THREE.Vector2(r, bodyH - 0.01),
    new THREE.Vector2(r * 0.9, bodyH),
    new THREE.Vector2(r * 0.35, bodyH + 0.008),
    new THREE.Vector2(r * 0.32, bodyH + 0.032),
    new THREE.Vector2(r * 0.52, bodyH + 0.048),
    new THREE.Vector2(r * 0.52, totalH - 0.008),
    new THREE.Vector2(r * 0.3, totalH),
    new THREE.Vector2(0.0001, totalH + 0.004),
  ];

  const mysteryMat = new THREE.MeshStandardMaterial({
    color: 0x2c1f16,
    roughness: 0.3,
    metalness: 0.84,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc28e2b,
    roughness: 0.25,
    metalness: 0.88,
  });

  const latheGeo = new THREE.LatheGeometry(pts, 36);
  latheGeo.computeVertexNormals();
  const body = new THREE.Mesh(latheGeo, mysteryMat);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 1.015, r * 1.015, 0.025, 32),
    brassMat,
  );
  band.position.set(0, bodyH * 0.5, 0);
  g.add(band);

  const qTex = createWeightCapTexture('?', 8, true);
  const qCap = new THREE.Mesh(
    new THREE.CircleGeometry(r * 0.86, 32).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      map: qTex,
      roughness: 0.3,
      metalness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  qCap.position.set(0, bodyH + 0.002, 0);
  g.add(qCap);

  wrapper.add(g);
  return wrapper;
}

export function getRobervalBalanceRuntime(
  instanceRoot: THREE.Object3D,
): RobervalBalanceRuntimeData | null {
  let found: RobervalBalanceRuntimeData | null = null;
  instanceRoot.traverse((child) => {
    if (!found && child.userData?.robervalBalanceRuntime) {
      found = child.userData.robervalBalanceRuntime as RobervalBalanceRuntimeData;
    }
  });
  return found;
}

export function getRobervalWeightBoxRuntime(
  instanceRoot: THREE.Object3D,
): RobervalWeightBoxRuntimeData | null {
  let found: RobervalWeightBoxRuntimeData | null = null;
  instanceRoot.traverse((child) => {
    if (!found && child.userData?.robervalWeightBoxRuntime) {
      found = child.userData.robervalWeightBoxRuntime as RobervalWeightBoxRuntimeData;
    }
  });
  return found;
}

export function applyRobervalState(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
): void {
  const balRt = getRobervalBalanceRuntime(instanceRoot);
  if (balRt) {
    if (typeof instance.instanceState.robervalRiderGrams === 'number') {
      balRt.riderGrams = THREE.MathUtils.clamp(
        Math.round(instance.instanceState.robervalRiderGrams * 5) / 5,
        0,
        5,
      );
    }
  }
}

/**
 * Returns world-space center of left or right pan top surface for magnetic docking & tracking.
 */
export function getRobervalPanSurfaceWorldPos(
  balanceRoot: THREE.Object3D,
  side: 'left' | 'right',
  out: THREE.Vector3,
): boolean {
  const rt = getRobervalBalanceRuntime(balanceRoot);
  if (!rt) return false;
  balanceRoot.updateMatrixWorld(true);
  const anchor =
    side === 'left'
      ? rt.handles.leftPanSurfaceAnchor
      : rt.handles.rightPanSurfaceAnchor;
  anchor.getWorldPosition(out);
  return true;
}

export function setRobervalDropHighlights(
  balanceRoot: THREE.Object3D,
  leftActive: boolean,
  rightActive: boolean,
): void {
  const rt = getRobervalBalanceRuntime(balanceRoot);
  if (!rt) return;
  const leftMat = rt.handles.leftDropRing.material as THREE.MeshBasicMaterial;
  const rightMat = rt.handles.rightDropRing.material as THREE.MeshBasicMaterial;
  leftMat.opacity = leftActive ? 0.85 : 0;
  rightMat.opacity = rightActive ? 0.85 : 0;
}

/**
 * Compute snapped rider grams (0..5 g, step 0.2 g) from a world-space point along the rider beam.
 */
export function computeRiderGramsFromWorldPoint(
  balanceRoot: THREE.Object3D,
  worldPoint: THREE.Vector3,
): number {
  const rt = getRobervalBalanceRuntime(balanceRoot);
  if (!rt) return 0;
  rt.handles.beamGroup.updateMatrixWorld(true);
  const localPt = rt.handles.beamGroup.worldToLocal(worldPoint.clone());
  const span = rt.handles.riderXEnd - rt.handles.riderXStart;
  if (Math.abs(span) < 1e-5) return 0;
  const t = THREE.MathUtils.clamp((localPt.x - rt.handles.riderXStart) / span, 0, 1);
  return Math.round(t * 25) * 0.2;
}

/**
 * Move an individual weight from a WeightBox onto a Roberval pan (or back into its wooden box).
 */
export function setWeightBoxItemPlacement(
  scene: THREE.Scene,
  weightBoxRoot: THREE.Object3D,
  weightId: RobervalWeightId,
  targetBalanceId: string | null,
  targetBalanceRoot: THREE.Object3D | null,
  panSide: 'left' | 'right' | null,
): boolean {
  const boxRt = getRobervalWeightBoxRuntime(weightBoxRoot);
  if (!boxRt) return false;
  const item = boxRt.items[weightId];
  if (!item) return false;

  item.isDragging = false;
  if (targetBalanceId && targetBalanceRoot && panSide) {
    const balRt = getRobervalBalanceRuntime(targetBalanceRoot);
    if (balRt) {
      const targetAnchor =
        panSide === 'left'
          ? balRt.handles.leftPanSurfaceAnchor
          : balRt.handles.rightPanSurfaceAnchor;
      item.placedOnBalanceId = targetBalanceId;
      item.placedPanSide = panSide;
      item.placedOnBench = false;
      targetAnchor.attach(item.group);
      return true;
    }
  }

  // Return to wooden box socket
  item.placedOnBalanceId = null;
  item.placedPanSide = null;
  item.placedOnBench = false;
  boxRt.boxGroup.attach(item.group);
  // Ensure scene reference stays valid even if unused
  void scene;
  return false;
}

/**
 * Bán kính (m, trên mặt bàn) quanh tâm Hộp quả nặng: thả quả cân đang kéo
 * vào trong vòng này thì cất về hộp, thả xa hơn thì quả cân nằm lại trên
 * mặt bàn (không tự nhảy về hộp nữa). Hộp rộng 0,096 m nên 0,18 m vừa đủ
 * bao quanh hộp + một vành đệm nhỏ.
 */
export const ROBERVAL_WEIGHT_BOX_RETURN_RADIUS_M = 0.18;

/**
 * Đặt 1 quả cân nằm tự do trên mặt bàn (thả ra ngoài, không lên đĩa cân,
 * không về hộp). Quả cân vẫn thuộc về hộp sở hữu nó (kéo lại được, nhấp
 * nhanh để đặt lên đĩa phải) nhưng không tính khối lượng vào cân.
 */
export function setWeightBoxItemOnBench(
  scene: THREE.Scene,
  weightBoxRoot: THREE.Object3D,
  weightId: RobervalWeightId,
  benchWorldPos: THREE.Vector3,
): boolean {
  const boxRt = getRobervalWeightBoxRuntime(weightBoxRoot);
  if (!boxRt) return false;
  const item = boxRt.items[weightId];
  if (!item) return false;

  item.isDragging = false;
  item.placedOnBalanceId = null;
  item.placedPanSide = null;
  item.placedOnBench = true;
  item.benchPosition.copy(benchWorldPos);
  scene.attach(item.group);
  item.group.position.copy(benchWorldPos);
  item.group.rotation.set(0, 0, 0);
  return true;
}

// Pre-allocated math helpers (zero GC in 60FPS render loop)
const _panWorldPos = new THREE.Vector3();
const _targetLocalPos = new THREE.Vector3();

export interface RobervalDockedObjectEntry {
  instanceId: string;
  archetype: string;
  group: THREE.Object3D;
  massG: number;
  attachedToBalanceId: string;
  panSide: 'left' | 'right';
  localOffsetXZ: [number, number];
  isBeingDragged: boolean;
  /** Nếu true, vẫn cộng khối lượng vào đĩa cân nhưng không ghi đè group.position (dùng cho quả nặng móc tự quản lý pivot). */
  skipPositionSync?: boolean;
}

/**
 * Per-frame 60FPS coupled Roberval simulation:
 * 1. Sums mass on Left Pan & Right Pan from docked bench objects + individual standard weights
 * 2. Integrates exact 2nd-order damped harmonic oscillator from can.git
 * 3. Updates parallelogram beam kinematics & rider position
 * 4. Keeps all docked bench objects riding smoothly on top of the moving pans
 * 5. Smoothly animates standard weights flying between box sockets & pan slots
 */
export function stepRobervalWorld(
  balances: Array<{
    instanceId: string;
    group: THREE.Object3D;
  }>,
  weightBoxes: Array<{
    instanceId: string;
    group: THREE.Object3D;
  }>,
  dockedObjects: RobervalDockedObjectEntry[],
  dt: number,
): void {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.04);

  // Clean up weights whose target balance was removed from the bench
  const balanceIdSet = new Set(balances.map((b) => b.instanceId));
  for (const wb of weightBoxes) {
    const wbRt = getRobervalWeightBoxRuntime(wb.group);
    if (!wbRt) continue;
    for (const item of Object.values(wbRt.items)) {
      if (item.placedOnBalanceId && !balanceIdSet.has(item.placedOnBalanceId)) {
        item.placedOnBalanceId = null;
        item.placedPanSide = null;
        wbRt.boxGroup.attach(item.group);
      }
    }
  }

  // Step each Roberval Balance
  for (const bal of balances) {
    const rt = getRobervalBalanceRuntime(bal.group);
    if (!rt) continue;

    let mLeft = 0;
    let mRightWeights = 0;
    const placedWeightLabels: string[] = [];

    // 1a. Sum docked independent bench objects (specimens, calibration weights, etc.)
    for (const doc of dockedObjects) {
      if (doc.attachedToBalanceId !== bal.instanceId || doc.isBeingDragged) continue;
      if (doc.panSide === 'left') {
        mLeft += doc.massG;
      } else {
        mRightWeights += doc.massG;
      }
    }

    // 1b. Sum individual weights from any Hộp quả nặng placed on this balance
    for (const wb of weightBoxes) {
      const wbRt = getRobervalWeightBoxRuntime(wb.group);
      if (!wbRt) continue;
      for (const item of Object.values(wbRt.items)) {
        if (item.isDragging || item.placedOnBalanceId !== bal.instanceId) continue;
        if (item.placedPanSide === 'left') {
          mLeft += item.def.massG;
        } else if (item.placedPanSide === 'right') {
          mRightWeights += item.def.massG;
          placedWeightLabels.push(item.def.label);
        }
      }
    }

    const mRightTotal = mRightWeights + rt.riderGrams;
    const isOverload = mLeft > 200.01 || mRightTotal > 200.01;
    const deltaM = mLeft - mRightTotal; // positive = left pan sinks (counter-clockwise +theta)

    let targetAngle = SCALE_CONSTANTS.MAX_TILT_RAD * Math.tanh(deltaM / 2.8);
    if (isOverload) {
      targetAngle =
        mLeft >= mRightTotal
          ? SCALE_CONSTANTS.MAX_TILT_RAD
          : -SCALE_CONSTANTS.MAX_TILT_RAD;
    }

    // Exact 2nd-order damped harmonic oscillator from can.git/RobervalScene.tsx
    const totalInertiaMass = mLeft + mRightTotal;
    const omegaN = 10.5 / Math.sqrt(1 + 0.0035 * totalInertiaMass);
    const zeta = 0.28;

    const accel =
      omegaN * omegaN * (targetAngle - rt.theta) - 2 * zeta * omegaN * rt.omega;
    rt.omega += accel * safeDt;
    rt.theta += rt.omega * safeDt;

    // Mechanical stop bumpers with soft rebound
    if (rt.theta > SCALE_CONSTANTS.MAX_TILT_RAD) {
      rt.theta = SCALE_CONSTANTS.MAX_TILT_RAD;
      if (rt.omega > 0) rt.omega *= -0.18;
    } else if (rt.theta < -SCALE_CONSTANTS.MAX_TILT_RAD) {
      rt.theta = -SCALE_CONSTANTS.MAX_TILT_RAD;
      if (rt.omega < 0) rt.omega *= -0.18;
    }

    rt.isSettled =
      Math.abs(targetAngle - rt.theta) < 0.0004 && Math.abs(rt.omega) < 0.001;
    if (rt.isSettled) {
      rt.theta = targetAngle;
      rt.omega = 0;
    }

    rt.handles.updateKinematics(rt.theta, rt.riderGrams);

    const status: RobervalBalanceRuntimeData['status'] = isOverload
      ? 'overload'
      : Math.abs(deltaM) <= 0.12
        ? 'balanced'
        : deltaM > 0
          ? 'left-heavy'
          : 'right-heavy';

    rt.leftPanMassG = mLeft;
    rt.rightPanWeightsG = mRightWeights;
    rt.rightTotalG = mRightTotal;
    rt.status = status;

    robervalTelemetryMap.set(bal.instanceId, {
      balanceInstanceId: bal.instanceId,
      leftMassG: Math.round(mLeft * 10) / 10,
      rightWeightsG: Math.round(mRightWeights * 10) / 10,
      riderGrams: Math.round(rt.riderGrams * 10) / 10,
      rightTotalG: Math.round(mRightTotal * 10) / 10,
      deltaG: Math.round(deltaM * 10) / 10,
      status,
      isBalanced: status === 'balanced' && Math.abs(rt.theta) < 0.014,
      angleDeg: Number(((rt.theta * 180) / Math.PI).toFixed(1)),
      placedWeightLabels,
    });

    // Sync world Y/X/Z of all docked independent bench objects riding on left/right pans
    bal.group.updateMatrixWorld(true);
    for (const doc of dockedObjects) {
      if (
        doc.attachedToBalanceId !== bal.instanceId ||
        doc.isBeingDragged ||
        doc.skipPositionSync
      ) {
        continue;
      }
      const anchor =
        doc.panSide === 'left'
          ? rt.handles.leftPanSurfaceAnchor
          : rt.handles.rightPanSurfaceAnchor;
      anchor.getWorldPosition(_panWorldPos);
      // HADA chalk box is slightly wider than pan lip; elevate by 4.5 mm to clear lip like can.git
      const extraY = doc.archetype === 'roberval-chalk-box' ? 0.0045 : 0;
      doc.group.position.set(
        _panWorldPos.x + doc.localOffsetXZ[0],
        _panWorldPos.y + extraY,
        _panWorldPos.z + doc.localOffsetXZ[1],
      );
    }
  }

  // Smoothly animate individual weights inside weight boxes / on pans / while being dragged
  const dampLambda = 14;
  for (const wb of weightBoxes) {
    const wbRt = getRobervalWeightBoxRuntime(wb.group);
    if (!wbRt) continue;
    for (const item of Object.values(wbRt.items)) {
      if (item.isDragging) {
        item.group.position.x = THREE.MathUtils.damp(
          item.group.position.x,
          item.dragTargetWorld.x,
          24,
          safeDt,
        );
        item.group.position.y = THREE.MathUtils.damp(
          item.group.position.y,
          item.dragTargetWorld.y,
          24,
          safeDt,
        );
        item.group.position.z = THREE.MathUtils.damp(
          item.group.position.z,
          item.dragTargetWorld.z,
          24,
          safeDt,
        );
        item.group.rotation.set(0, 0, 0);
        continue;
      }

      if (item.placedOnBalanceId && item.placedPanSide) {
        _targetLocalPos.copy(item.panSlot);
      } else if (item.placedOnBench) {
        // Nằm tự do trên mặt bàn: nhóm đã gắn vào scene nên tọa độ cục
        // bộ chính là tọa độ thế giới đã lưu.
        _targetLocalPos.copy(item.benchPosition);
      } else {
        _targetLocalPos.copy(item.trayPosition);
      }

      const dx = _targetLocalPos.x - item.group.position.x;
      const dy = _targetLocalPos.y - item.group.position.y;
      const dz = _targetLocalPos.z - item.group.position.z;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (distSq > 0.00001) {
        const horizDist = Math.hypot(dx, dz);
        const arcLift = Math.min(0.65, horizDist * 0.45);
        item.group.position.x = THREE.MathUtils.damp(
          item.group.position.x,
          _targetLocalPos.x,
          dampLambda,
          safeDt,
        );
        item.group.position.z = THREE.MathUtils.damp(
          item.group.position.z,
          _targetLocalPos.z,
          dampLambda,
          safeDt,
        );
        item.group.position.y = THREE.MathUtils.damp(
          item.group.position.y,
          _targetLocalPos.y + arcLift,
          dampLambda,
          safeDt,
        );
        item.group.rotation.x = THREE.MathUtils.damp(item.group.rotation.x, 0, dampLambda, safeDt);
        item.group.rotation.y = THREE.MathUtils.damp(item.group.rotation.y, 0, dampLambda, safeDt);
        item.group.rotation.z = THREE.MathUtils.damp(item.group.rotation.z, 0, dampLambda, safeDt);
      } else if (distSq > 0) {
        item.group.position.copy(_targetLocalPos);
        item.group.rotation.set(0, 0, 0);
      }
    }
  }
}
