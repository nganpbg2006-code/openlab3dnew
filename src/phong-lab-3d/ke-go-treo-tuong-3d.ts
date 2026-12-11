import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * HỆ 2 KỆ GỖ TREO TƯỜNG DÀI (CÓ KE SẮT CHỮ L) — OPENLAB 3D
 *
 * Hệ tọa độ phòng thí nghiệm chuẩn (1 unit = 1 m):
 * - Mặt trong tường sau (room_wall_back): Z = -3.75 m
 * - Bảng xanh/đen (interactive_blackboard_group): X ∈ [-2.40, +2.40], Y ∈ [0.90, 3.10]
 *
 * Khoảng tường bên phải bảng xanh:
 * → Hai tầng kệ kéo dài X ∈ [2.58, 5.06] (dài 2.48 m):
 *   - Cách mép phải bảng xanh đúng 18 cm (trong dải 15–20 cm, không chạm khung bảng)
 * - Cạnh sau áp khít 100% mặt tường (Z = -3.75 m), chiều sâu 28 cm (Z ∈ [-3.75, -3.47]), dày 2.8 cm.
 * - Tầng 1 (dưới): mặt trên SHELF_1_TOP_Y = 1.82 m (ngang vùng giữa bảng xanh).
 * - Tầng 2 (trên): mặt trên SHELF_2_TOP_Y = 2.30 m (cách tầng dưới đúng 48 cm, đủ cao cho DNA/RNA, lọ hóa chất, kính lúp).
 */

export const WALL_SHELF_BACK_Z = -3.75;
export const WALL_SHELF_DEPTH_M = 0.28;
export const WALL_SHELF_FRONT_Z = Number(
  (WALL_SHELF_BACK_Z + WALL_SHELF_DEPTH_M).toFixed(3),
); // -3.47 m
export const WALL_SHELF_CENTER_Z = Number(
  (WALL_SHELF_BACK_Z + WALL_SHELF_DEPTH_M / 2).toFixed(3),
); // -3.61 m
export const WALL_SHELF_THICKNESS_M = 0.028; // 2.8 cm

export const WALL_SHELF_MIN_X = 2.58; // 2.40 + 0.18 m
export const WALL_SHELF_MAX_X = 5.06; // 5.25 - 0.19 m
export const WALL_SHELF_WIDTH_M = Number(
  (WALL_SHELF_MAX_X - WALL_SHELF_MIN_X).toFixed(3),
); // 2.48 m
export const WALL_SHELF_CENTER_X = Number(
  ((WALL_SHELF_MIN_X + WALL_SHELF_MAX_X) / 2).toFixed(3),
); // 3.82 m

export const SHELF_1_TOP_Y = 1.82; // Tầng dưới (ngang khoảng giữa bảng xanh 0.90..3.10 m)
export const SHELF_2_TOP_Y = 2.30; // Tầng trên (cách tầng dưới 0.48 m = 48 cm)

/** Khe hở chống Z-fighting chuẩn OpenLab: box.min.y === SHELF_TOP_Y + 0.002 */
export const WALL_SHELF_SURFACE_CLEARANCE_M = 0.002;

export interface WallShelfSurfaceSpec {
  surfaceId: 'wall-shelf-1' | 'wall-shelf-2';
  tier: 1 | 2;
  labelVi: string;
  topY: number;
  bottomY: number;
  bounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  };
}

export const WALL_SHELF_SURFACES: readonly [
  WallShelfSurfaceSpec,
  WallShelfSurfaceSpec,
] = [
  {
    surfaceId: 'wall-shelf-1',
    tier: 1,
    labelVi: 'Kệ Gỗ Treo Tường — Tầng 1 (dưới)',
    topY: SHELF_1_TOP_Y,
    bottomY: Number((SHELF_1_TOP_Y - WALL_SHELF_THICKNESS_M).toFixed(4)),
    bounds: {
      minX: WALL_SHELF_MIN_X,
      maxX: WALL_SHELF_MAX_X,
      minZ: WALL_SHELF_BACK_Z,
      maxZ: WALL_SHELF_FRONT_Z,
    },
  },
  {
    surfaceId: 'wall-shelf-2',
    tier: 2,
    labelVi: 'Kệ Gỗ Treo Tường — Tầng 2 (trên)',
    topY: SHELF_2_TOP_Y,
    bottomY: Number((SHELF_2_TOP_Y - WALL_SHELF_THICKNESS_M).toFixed(4)),
    bounds: {
      minX: WALL_SHELF_MIN_X,
      maxX: WALL_SHELF_MAX_X,
      minZ: WALL_SHELF_BACK_Z,
      maxZ: WALL_SHELF_FRONT_Z,
    },
  },
] as const;

export interface WallShelfSnapResult {
  surfaceId: 'wall-shelf-1' | 'wall-shelf-2';
  tier: 1 | 2;
  labelVi: string;
  topY: number;
  /** Tọa độ chuẩn OpenLab instance [worldX, localY = worldY - benchSurfaceY, worldZ] */
  pos: [number, number, number];
  /** Vị trí vòng tròn bắt dính (localY trên mặt kệ) */
  snapRingPos: [number, number, number];
  /** Khoảng cách từ gốc tia tới điểm chạm kệ (m) */
  rayDistance: number;
}

// Pre-allocated scratch helpers (zero GC in render/pointer loops)
const _wallShelfSnapBox1 = new THREE.Box3(
  new THREE.Vector3(
    WALL_SHELF_MIN_X - 0.05,
    SHELF_1_TOP_Y - WALL_SHELF_THICKNESS_M - 0.05,
    WALL_SHELF_BACK_Z - 0.02,
  ),
  new THREE.Vector3(
    WALL_SHELF_MAX_X + 0.05,
    SHELF_1_TOP_Y + 0.22,
    WALL_SHELF_FRONT_Z + 0.14,
  ),
);
const _wallShelfSnapBox2 = new THREE.Box3(
  new THREE.Vector3(
    WALL_SHELF_MIN_X - 0.05,
    SHELF_2_TOP_Y - WALL_SHELF_THICKNESS_M - 0.05,
    WALL_SHELF_BACK_Z - 0.02,
  ),
  new THREE.Vector3(
    WALL_SHELF_MAX_X + 0.05,
    SHELF_2_TOP_Y + 0.28,
    WALL_SHELF_FRONT_Z + 0.14,
  ),
);
const _wallShelfHitPt1 = new THREE.Vector3();
const _wallShelfHitPt2 = new THREE.Vector3();
const _wallShelfPlaneHit = new THREE.Vector3();
const _wallShelfPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _objMeasureBox = new THREE.Box3();
const _objMeasureSize = new THREE.Vector3();

/**
 * Tạo vân gỗ tự nhiên ấm áp bằng HTML5 Canvas 2D (không cần file ảnh ngoài),
 * đồng bộ tông nâu gỗ ấm của kệ/tủ phụ trong phòng thí nghiệm OpenLab 3D.
 */
function createWarmWoodPlankTextures(): {
  map: THREE.CanvasTexture | null;
  roughnessMap: THREE.CanvasTexture | null;
} {
  if (typeof document === 'undefined') {
    return { map: null, roughnessMap: null };
  }

  const width = 1024;
  const height = 256;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rctx = roughCanvas.getContext('2d');

  if (ctx && rctx) {
    // Nền nâu gỗ ấm tự nhiên (tương đồng tông gỗ tủ phụ #683c1e nhưng sáng ấm tự nhiên hơn)
    const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
    baseGrad.addColorStop(0, '#82502c');
    baseGrad.addColorStop(0.35, '#764625');
    baseGrad.addColorStop(0.7, '#6d3f20');
    baseGrad.addColorStop(1, '#7c4b28');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

    rctx.fillStyle = '#808080';
    rctx.fillRect(0, 0, width, height);

    // Các dải thớ gỗ chạy dọc theo chiều dài ván (trục X)
    for (let i = 0; i < 95; i++) {
      const yBase = (i / 95) * height;
      const amp = 1.6 + (i % 5) * 0.9;
      const freq = 0.0045 + (i % 7) * 0.0011;
      const phase = i * 1.37;
      const isDarkStreak = i % 3 === 0;
      const isWarmHighlight = i % 7 === 2;

      ctx.beginPath();
      rctx.beginPath();
      for (let x = 0; x <= width; x += 24) {
        const dy =
          Math.sin(x * freq + phase) * amp +
          Math.cos(x * freq * 0.45 - phase * 0.6) * (amp * 0.55);
        if (x === 0) {
          ctx.moveTo(x, yBase + dy);
          rctx.moveTo(x, yBase + dy);
        } else {
          ctx.lineTo(x, yBase + dy);
          rctx.lineTo(x, yBase + dy);
        }
      }

      if (isDarkStreak) {
        ctx.strokeStyle = 'rgba(46, 23, 10, 0.28)';
        ctx.lineWidth = 1.2 + (i % 3) * 0.7;
        rctx.strokeStyle = 'rgba(165, 165, 165, 0.32)';
        rctx.lineWidth = 1.5;
      } else if (isWarmHighlight) {
        ctx.strokeStyle = 'rgba(184, 125, 74, 0.22)';
        ctx.lineWidth = 1.6;
        rctx.strokeStyle = 'rgba(95, 95, 95, 0.25)';
        rctx.lineWidth = 1.6;
      } else {
        ctx.strokeStyle = 'rgba(68, 36, 17, 0.16)';
        ctx.lineWidth = 1.0;
        rctx.strokeStyle = 'rgba(130, 130, 130, 0.2)';
        rctx.lineWidth = 1.0;
      }
      ctx.stroke();
      rctx.stroke();
    }

    // Mắt gỗ tự nhiên nhẹ ở 3 vị trí hài hòa trên chiều dài ván
    const knots = [
      { x: 220, y: 86, rx: 34, ry: 9 },
      { x: 640, y: 172, rx: 42, ry: 10 },
      { x: 870, y: 68, rx: 28, ry: 8 },
    ];
    for (const knot of knots) {
      for (let ring = 4; ring >= 1; ring--) {
        ctx.beginPath();
        ctx.ellipse(
          knot.x,
          knot.y,
          knot.rx * (ring / 4),
          knot.ry * (ring / 4),
          0.04,
          0,
          Math.PI * 2,
        );
        ctx.strokeStyle = `rgba(42, 20, 8, ${0.14 + (5 - ring) * 0.04})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }

    // Hạt mịn bề mặt gỗ tự nhiên
    for (let k = 0; k < 420; k++) {
      const px = (k * 97 + 17) % width;
      const py = (k * 53 + 29) % height;
      ctx.fillStyle =
        k % 2 === 0 ? 'rgba(30, 15, 6, 0.08)' : 'rgba(210, 154, 102, 0.06)';
      ctx.fillRect(px, py, 6 + (k % 8), 1);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.6, 1);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1.6, 1);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = 8;

  return { map, roughnessMap };
}

/**
 * Tạo hình học ke sắt chữ L bo góc trong bằng ExtrudeGeometry (trong mặt phẳng YZ,
 * sau đó xoay/đặt sao cho lưng áp khít tường Z = -3.75 và mặt trên áp khít đáy ván gỗ).
 *
 * Hệ trục cục bộ của Shape 2D (u, v) -> ánh xạ (z = u, y = v) sau khi rotateY(-PI/2):
 * - u = 0 là mặt tường sau (Z = -3.75), +u hướng ra trước (+Z)
 * - v = 0 là mặt dưới ván gỗ (Y = shelfBottomY), -v hướng xuống dưới (-Y)
 */
function createLBracketGeometry(): THREE.ExtrudeGeometry {
  const armDepth = 0.235; // Tay ngang dài 23.5 cm đỡ dưới mặt kệ 28 cm
  const armDrop = 0.175; // Tay đứng dài 17.5 cm áp tường
  const t = 0.0065; // Độ dày thép 6.5 mm
  const innerR = 0.022; // Bo góc trong chữ L mượt mà như ảnh mẫu
  const outerTipR = 0.003; // Bo nhẹ đầu mút 2 cánh
  const widthX = 0.036; // Bản rộng thép 3.6 cm

  // Shape trong mặt phẳng XY cục bộ: x_2d = +Z (nhô ra trước), y_2d = +Y (lên trên)
  const s = new THREE.Shape();
  // Góc ngoài trên-sau (tiếp giáp tường & đáy ván gỗ): (0, 0)
  s.moveTo(0, 0);
  // Chạy dọc mặt trên cánh ngang ra mũi trước (áp khít đáy ván gỗ)
  s.lineTo(armDepth - outerTipR, 0);
  s.quadraticCurveTo(armDepth, 0, armDepth, -outerTipR);
  s.lineTo(armDepth, -t + outerTipR);
  s.quadraticCurveTo(armDepth, -t, armDepth - outerTipR, -t);
  // Chạy ngược về phía góc trong chữ L (bo cung tròn r = innerR)
  s.lineTo(t + innerR, -t);
  s.quadraticCurveTo(t, -t, t, -(t + innerR));
  // Chạy xuống dọc mặt trước cánh đứng
  s.lineTo(t, -armDrop + outerTipR);
  s.quadraticCurveTo(t, -armDrop, t - outerTipR, -armDrop);
  s.lineTo(outerTipR, -armDrop);
  s.quadraticCurveTo(0, -armDrop, 0, -armDrop + outerTipR);
  // Chạy ngược lên dọc lưng áp tường về (0, 0)
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: widthX,
    bevelEnabled: true,
    bevelThickness: 0.0008,
    bevelSize: 0.0007,
    bevelSegments: 2,
    curveSegments: 14,
  });

  // Căn tâm theo chiều rộng bản thép (trục Z cục bộ của ExtrudeGeometry -> sau khi xoay sẽ là trục X)
  geo.translate(0, 0, -widthX / 2);
  // Xoay -90° quanh trục Y: local +X -> world +Z, local +Z -> world -X, local +Y -> world +Y
  // Kết quả: lưng ke nằm đúng tại z = 0 (áp khít tường), mặt trên cánh ngang nằm đúng tại y = 0 (áp khít đáy ván gỗ)
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Dựng mô hình 3D Hệ 2 Kệ Gỗ Treo Tường Dài (có 3 ke sắt chữ L mỗi tầng).
 * - Cạnh sau ván gỗ & lưng ke sắt áp khít 100% vào mặt trong tường sau (Z = -3.75 m).
 * - Không chạm/đè khung bảng xanh (cách 18 cm).
 * - Tối ưu dùng chung Geometry + Material cho 2 ván gỗ, 6 ke sắt và 24 chi tiết lỗ vít/đầu vít → mượt 60 FPS.
 */
export function buildWallMountedShelves3D(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'interactive_wall_shelves_group';
  root.userData = { isWallShelvesGroup: true };

  const { map: woodMap, roughnessMap: woodRoughMap } =
    createWarmWoodPlankTextures();

  const plankMat = new THREE.MeshStandardMaterial({
    color: woodMap ? 0xffffff : 0x764625,
    map: woodMap ?? undefined,
    roughnessMap: woodRoughMap ?? undefined,
    roughness: 0.5,
    metalness: 0.04,
    envMapIntensity: 0.55,
  });

  // Ke đỡ sắt chữ L màu đen nhám đúng thông số (#1F2937, metalness: 0.7, roughness: 0.4)
  const bracketMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    metalness: 0.7,
    roughness: 0.4,
    envMapIntensity: 0.9,
  });

  const screwRingMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f17,
    metalness: 0.45,
    roughness: 0.65,
  });

  const screwHeadMat = new THREE.MeshStandardMaterial({
    color: 0x374151,
    metalness: 0.82,
    roughness: 0.32,
  });

  const wallSeamShadowMat = new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Dùng chung Geometry cho cả 2 tầng kệ & 6 ke đỡ
  const plankGeo = new RoundedBoxGeometry(
    WALL_SHELF_WIDTH_M,
    WALL_SHELF_THICKNESS_M,
    WALL_SHELF_DEPTH_M,
    2,
    0.0028,
  );
  const bracketGeo = createLBracketGeometry();
  const holeCollarGeo = new THREE.CylinderGeometry(0.0046, 0.0046, 0.0014, 12);
  const screwHeadGeo = new THREE.CylinderGeometry(0.0033, 0.0038, 0.0022, 12);
  const screwSlotGeo = new THREE.BoxGeometry(0.0042, 0.0007, 0.0009);
  const seamStripGeo = new THREE.PlaneGeometry(WALL_SHELF_WIDTH_M, 0.018);

  // 3 vị trí ke sắt chữ L cân đối trên mỗi tấm gỗ dài 2.48 m (trái, giữa, phải)
  const bracketLocalXs = [-0.96, 0.0, 0.96];
  const bracketWallArmT = 0.0065;
  const wallScrewDropYs = [-0.055, -0.138];
  const shelfScrewForwardZs = [0.075, 0.185];

  WALL_SHELF_SURFACES.forEach((spec) => {
    const tierGroup = new THREE.Group();
    tierGroup.name = `wall_shelf_tier_${spec.tier}`;
    tierGroup.userData = {
      isWallShelfTier: true,
      wallShelfTier: spec.tier,
      wallShelfId: spec.surfaceId,
      wallShelfTopY: spec.topY,
    };

    // 1. Tấm ván gỗ tự nhiên dài (áp khít tường Z = -3.75 m, mặt trên đúng spec.topY)
    const plankMesh = new THREE.Mesh(plankGeo, plankMat);
    plankMesh.name = `wall_shelf_plank_${spec.tier}`;
    plankMesh.position.set(
      WALL_SHELF_CENTER_X,
      spec.topY - WALL_SHELF_THICKNESS_M / 2,
      WALL_SHELF_CENTER_Z,
    );
    plankMesh.castShadow = true;
    plankMesh.receiveShadow = true;
    plankMesh.userData = {
      isWallShelfSurface: true,
      wallShelfTier: spec.tier,
      wallShelfId: spec.surfaceId,
      wallShelfTopY: spec.topY,
    };
    tierGroup.add(plankMesh);

    // Dải bóng tiếp xúc mềm ngay dưới mép sau ván gỗ tiếp giáp tường
    const seamStrip = new THREE.Mesh(seamStripGeo, wallSeamShadowMat);
    seamStrip.position.set(
      WALL_SHELF_CENTER_X,
      spec.bottomY - 0.009,
      WALL_SHELF_BACK_Z + 0.0012,
    );
    seamStrip.raycast = () => {};
    tierGroup.add(seamStrip);

    // 2. Bộ 3 ke đỡ sắt chữ L màu đen nhám kèm lỗ vít & đầu vít nhỏ
    bracketLocalXs.forEach((dx, bIdx) => {
      const bx = WALL_SHELF_CENTER_X + dx;
      const bracketGroup = new THREE.Group();
      bracketGroup.name = `wall_shelf_${spec.tier}_bracket_${bIdx + 1}`;
      bracketGroup.position.set(bx, spec.bottomY, WALL_SHELF_BACK_Z);

      const bracketMesh = new THREE.Mesh(bracketGeo, bracketMat);
      bracketMesh.castShadow = true;
      bracketMesh.receiveShadow = true;
      bracketMesh.userData = {
        isWallShelfSurface: true,
        wallShelfTier: spec.tier,
        wallShelfId: spec.surfaceId,
        wallShelfTopY: spec.topY,
      };
      bracketGroup.add(bracketMesh);

      // 2 lỗ vít + đầu vít trên cánh đứng áp tường
      wallScrewDropYs.forEach((sy) => {
        const collar = new THREE.Mesh(holeCollarGeo, screwRingMat);
        collar.rotation.x = Math.PI / 2;
        collar.position.set(0, sy, bracketWallArmT + 0.0005);
        bracketGroup.add(collar);

        const head = new THREE.Mesh(screwHeadGeo, screwHeadMat);
        head.rotation.x = Math.PI / 2;
        head.position.set(0, sy, bracketWallArmT + 0.0014);
        bracketGroup.add(head);

        const slot = new THREE.Mesh(screwSlotGeo, screwRingMat);
        slot.position.set(0, sy, bracketWallArmT + 0.0026);
        bracketGroup.add(slot);
      });

      // 2 lỗ vít + đầu vít bắt mặt dưới tấm gỗ trên cánh ngang
      shelfScrewForwardZs.forEach((sz) => {
        const collar = new THREE.Mesh(holeCollarGeo, screwRingMat);
        collar.position.set(0, -bracketWallArmT - 0.0005, sz);
        bracketGroup.add(collar);

        const head = new THREE.Mesh(screwHeadGeo, screwHeadMat);
        head.position.set(0, -bracketWallArmT - 0.0014, sz);
        bracketGroup.add(head);
      });

      tierGroup.add(bracketGroup);
    });

    root.add(tierGroup);
  });

  return root;
}

/**
 * Tính toán độ lệch đáy thực tế của đối tượng 3D bằng Box3().setFromObject()
 * để đảm bảo khi đặt lên kệ gỗ: box.min.y === shelfTopY + 0.002 (chạm khít tuyệt đối,
 * không lơ lửng và không xuyên qua ván gỗ).
 */
export function computeObjectMetricsForWallShelf(
  obj: THREE.Object3D | null | undefined,
  fallbackHalfW = 0.05,
  fallbackHalfD = 0.05,
): { bottomOffsetFromOrigin: number; halfW: number; halfD: number } {
  if (!obj) {
    return {
      bottomOffsetFromOrigin: 0,
      halfW: fallbackHalfW,
      halfD: fallbackHalfD,
    };
  }
  obj.updateMatrixWorld(true);
  _objMeasureBox.setFromObject(obj);
  if (_objMeasureBox.isEmpty()) {
    return {
      bottomOffsetFromOrigin: 0,
      halfW: fallbackHalfW,
      halfD: fallbackHalfD,
    };
  }
  _objMeasureBox.getSize(_objMeasureSize);
  const bottomOffsetFromOrigin = _objMeasureBox.min.y - obj.position.y;
  const halfW = Math.max(0.02, _objMeasureSize.x * 0.5);
  const halfD = Math.max(0.02, _objMeasureSize.z * 0.5);
  return { bottomOffsetFromOrigin, halfW, halfD };
}

/**
 * Tính giá trị localY (tọa độ tương đối so với BENCH_SURFACE_Y) để đáy đối tượng
 * đặt khít chuẩn lên mặt kệ tại `box.min.y === shelfTopY + 0.002`.
 */
export function computeWallShelfGroundedLocalY(
  shelfTopY: number,
  obj: THREE.Object3D | null | undefined,
  benchSurfaceY: number,
): number {
  const { bottomOffsetFromOrigin } = computeObjectMetricsForWallShelf(obj);
  const targetWorldY =
    shelfTopY + WALL_SHELF_SURFACE_CLEARANCE_M - bottomOffsetFromOrigin;
  return Number((targetWorldY - benchSurfaceY).toFixed(4));
}

/**
 * Kẹp tọa độ X, Z của đối tượng nằm gọn trên mặt kệ gỗ, không chạm/xuyên tường sau
 * (Z = -3.75 m) và không trồi quá hai đầu kệ.
 */
export function clampPositionOnWallShelf(
  x: number,
  z: number,
  halfW = 0.05,
  halfD = 0.05,
): { x: number; z: number } {
  const marginX = Math.min(Math.max(halfW, 0.03), 0.25);
  const clampedX = Number(
    THREE.MathUtils.clamp(
      x,
      WALL_SHELF_MIN_X + marginX,
      WALL_SHELF_MAX_X - marginX,
    ).toFixed(3),
  );

  // Giữ cạnh sau đối tượng cách tường sau tối thiểu 1.2 cm để không bao giờ xuyên tường
  const minZSafe = WALL_SHELF_BACK_Z + Math.min(halfD + 0.012, WALL_SHELF_DEPTH_M * 0.55);
  const maxZSafe = WALL_SHELF_FRONT_Z - Math.min(halfD * 0.65, WALL_SHELF_DEPTH_M * 0.35);
  const clampedZ = Number(
    (minZSafe <= maxZSafe
      ? THREE.MathUtils.clamp(z, minZSafe, maxZSafe)
      : WALL_SHELF_BACK_Z + Math.min(halfD + 0.012, WALL_SHELF_DEPTH_M - 0.03)
    ).toFixed(3),
  );

  return { x: clampedX, z: clampedZ };
}

/**
 * Kiểm tra xem tọa độ thế giới (worldX, worldY, worldZ) có đang nằm trên một trong
 * 2 tầng kệ gỗ treo tường hay không, trả về tầng khớp (hoặc null).
 */
export function matchWallShelfAtWorldPosition(
  worldX: number,
  worldY: number,
  worldZ: number,
): WallShelfSurfaceSpec | null {
  if (
    worldX < WALL_SHELF_MIN_X - 0.12 ||
    worldX > WALL_SHELF_MAX_X + 0.12 ||
    worldZ < WALL_SHELF_BACK_Z - 0.08 ||
    worldZ > WALL_SHELF_FRONT_Z + 0.18
  ) {
    return null;
  }
  let best: WallShelfSurfaceSpec | null = null;
  let bestDy = Infinity;
  for (const spec of WALL_SHELF_SURFACES) {
    const dy = Math.abs(worldY - spec.topY);
    if (dy < 0.24 && dy < bestDy) {
      bestDy = dy;
      best = spec;
    }
  }
  return best;
}

/**
 * Kiểm tra tia chuột (Raycaster) có đang đưa vật lại gần 1 trong 2 tầng kệ gỗ treo tường không.
 * - O(1) thuần toán học (không duyệt scene graph) → giữ mượt 60 FPS tuyệt đối.
 * - Tự động căn đáy vật chạm khít mặt kệ bằng Box3().setFromObject() (box.min.y === SHELF_TOP_Y + 0.002).
 */
export function raycastWallShelfSnap(
  ray: THREE.Ray,
  benchSurfaceY: number,
  obj?: THREE.Object3D | null,
  fallbackHalfW = 0.05,
  fallbackHalfD = 0.05,
): WallShelfSnapResult | null {
  const hit1 = ray.intersectBox(_wallShelfSnapBox1, _wallShelfHitPt1);
  const hit2 = ray.intersectBox(_wallShelfSnapBox2, _wallShelfHitPt2);
  if (!hit1 && !hit2) return null;

  let chosenIdx: 0 | 1;
  let chosenHit: THREE.Vector3;
  let chosenDist: number;

  if (hit1 && hit2) {
    const d1 = ray.origin.distanceTo(hit1);
    const d2 = ray.origin.distanceTo(hit2);
    if (d1 <= d2) {
      chosenIdx = 0;
      chosenHit = hit1;
      chosenDist = d1;
    } else {
      chosenIdx = 1;
      chosenHit = hit2;
      chosenDist = d2;
    }
  } else if (hit1) {
    chosenIdx = 0;
    chosenHit = hit1;
    chosenDist = ray.origin.distanceTo(hit1);
  } else {
    chosenIdx = 1;
    chosenHit = hit2!;
    chosenDist = ray.origin.distanceTo(hit2!);
  }

  const spec = WALL_SHELF_SURFACES[chosenIdx];

  // Ưu tiên giao điểm với mặt phẳng mặt kệ Y = spec.topY để vị trí X, Z tự nhiên theo con trỏ
  _wallShelfPlane.constant = -spec.topY;
  const planeHit = ray.intersectPlane(_wallShelfPlane, _wallShelfPlaneHit);
  const usePlane =
    planeHit !== null &&
    planeHit.x >= WALL_SHELF_MIN_X - 0.15 &&
    planeHit.x <= WALL_SHELF_MAX_X + 0.15 &&
    planeHit.z >= WALL_SHELF_BACK_Z - 0.12 &&
    planeHit.z <= WALL_SHELF_FRONT_Z + 0.25;

  const rawX = usePlane ? planeHit!.x : chosenHit.x;
  const rawZ = usePlane ? planeHit!.z : chosenHit.z;

  const { bottomOffsetFromOrigin, halfW, halfD } =
    computeObjectMetricsForWallShelf(obj, fallbackHalfW, fallbackHalfD);
  const { x: clampedX, z: clampedZ } = clampPositionOnWallShelf(
    rawX,
    rawZ,
    halfW,
    halfD,
  );

  const targetWorldY =
    spec.topY + WALL_SHELF_SURFACE_CLEARANCE_M - bottomOffsetFromOrigin;
  const localY = Number((targetWorldY - benchSurfaceY).toFixed(4));
  const ringLocalY = Number(
    (spec.topY + WALL_SHELF_SURFACE_CLEARANCE_M + 0.002 - benchSurfaceY).toFixed(4),
  );

  return {
    surfaceId: spec.surfaceId,
    tier: spec.tier,
    labelVi: spec.labelVi,
    topY: spec.topY,
    pos: [clampedX, localY, clampedZ],
    snapRingPos: [clampedX, ringLocalY, clampedZ],
    rayDistance: chosenDist,
  };
}
