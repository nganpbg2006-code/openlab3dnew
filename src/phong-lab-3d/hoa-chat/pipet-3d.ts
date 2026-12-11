/**
 * Pipette3D.ts — Ống hút nhỏ giọt thủy tinh đầu bóp cao su
 * (Glass Dropper Pipette, "ống nhỏ giọt").
 *
 * MỚI THÊM ngày 2026-12-02 theo yêu cầu của Tran: trong thư viện gốc
 * KHÔNG có pipette nào (chỉ có 1 pipette cục bộ trong thí nghiệm pH
 * bắp cải tím, không dùng chung cho lab chính). Model này dùng cho
 * thiết bị mới OL3D-EQP-PIP-0001 trong mockCatalog.ts.
 *
 * Cấu tạo (tỉ lệ theo mô hình thìa inox có sẵn — dài tổng ~15 cm):
 *  - Ống thủy tinh Borosilicate trong suốt, đầu dưới vuốt nhọn.
 *  - Đầu bóp cao su màu đỏ sẫm ở đầu trên (bóp vào để hút, nhả ra để nhỏ).
 *  - Cột dung dịch bên trong ống: chiều cao + màu theo chất lỏng đang
 *    chứa (HCl không màu, CuSO4 xanh lam, Br2 vàng cam).
 * Trạng thái đọc từ SceneInstance.instanceState: liquidSubstance,
 * liquidLevelMl (dung tích tối đa 5 ml).
 */
import * as THREE from 'three';
import type { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';

export const PIPETTE_MAX_ML = 5;

/** Màu cột dung dịch trong ống hút, theo chất lỏng đang chứa. */
export const PIPETTE_LIQUID_STYLE: Record<
  string,
  { color: number; opacity: number }
> = {
  hcl: { color: 0xe8f4fc, opacity: 0.4 },
  h2so4: { color: 0xe8f4fc, opacity: 0.4 },
  hno3: { color: 0xe8f4fc, opacity: 0.4 },
  cuso4: { color: 0x0369a1, opacity: 0.92 },
  br2: { color: 0xd97706, opacity: 0.92 },
  naoh: { color: 0xe8f4fc, opacity: 0.4 },
  agno3: { color: 0xf8fafc, opacity: 0.4 },
  fecl3: { color: 0x9a3412, opacity: 0.9 },
  'cu-no3-2': { color: 0x60a5fa, opacity: 0.85 },
  'fe-no3-2': { color: 0xa8d5ba, opacity: 0.56 },
  'fe-no3-3': { color: 0xc88a2b, opacity: 0.78 },
  cubr2: { color: 0x0d9488, opacity: 0.85 },
  febr2: { color: 0xa8d5ba, opacity: 0.56 },
  febr3: { color: 0xc88a2b, opacity: 0.78 },
  feso4: { color: 0xa8d5ba, opacity: 0.56 },
  fecl2: { color: 0xa8d5ba, opacity: 0.56 },
  'fe2-so4-3': { color: 0xc88a2b, opacity: 0.78 },
  hbr: { color: 0xe8f4fc, opacity: 0.4 },
  hbro: { color: 0xe8f4fc, opacity: 0.4 },
  nabro3: { color: 0xe8f4fc, opacity: 0.4 },
  nacl: { color: 0xe8f4fc, opacity: 0.4 },
  // Nước thường trong ống hút — xanh lơ đại dương 0x0284c7 theo skill nước
  water: { color: 0x0284c7, opacity: 0.55 },
};

const GLASS_MAT = (): THREE.MeshPhysicalMaterial =>
  new THREE.MeshPhysicalMaterial({
    color: 0xd6e9f8,
    transparent: true,
    opacity: 0.3,
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    envMapIntensity: 1.8,
    ior: 1.52,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

export function buildGlassDropperPipetteModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'glass-dropper-pipette';

  const glass = GLASS_MAT();

  // Thân ống thủy tinh (dài 0,11 m, Ø 12 mm) — nằm ngang khi đặt trên bàn,
  // trục dọc theo X giống thìa inox có sẵn để dễ nhìn trên bàn thí nghiệm.
  const tubeGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.11, 24);
  tubeGeo.rotateZ(Math.PI / 2);
  const tube = new THREE.Mesh(tubeGeo, glass);
  tube.position.set(0, 0.008, 0);
  tube.castShadow = true;
  tube.renderOrder = 10;
  root.add(tube);

  // Vành cổ thủy tinh nơi gắn đầu bóp.
  const collarGeo = new THREE.CylinderGeometry(0.0075, 0.0075, 0.008, 24);
  collarGeo.rotateZ(Math.PI / 2);
  const collar = new THREE.Mesh(
    collarGeo,
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.6 }),
  );
  collar.position.set(0.058, 0.008, 0);
  root.add(collar);

  // Đầu vuốt nhọn ở đầu nhỏ giọt (-X).
  const tipGeo = new THREE.CylinderGeometry(0.006, 0.0016, 0.022, 24);
  tipGeo.rotateZ(Math.PI / 2);
  const tip = new THREE.Mesh(tipGeo, glass);
  tip.position.set(-0.066, 0.008, 0);
  tip.castShadow = true;
  tip.renderOrder = 10;
  root.add(tip);

  // Vạch chia 1 ml trên thân ống (5 vạch mờ).
  const markMat = new THREE.MeshBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.55 });
  for (let i = 0; i < 5; i++) {
    const markGeo = new THREE.TorusGeometry(0.0061, 0.00045, 6, 24);
    const mark = new THREE.Mesh(markGeo, markMat);
    mark.position.set(-0.04 + i * 0.018, 0.008, 0);
    mark.rotation.y = Math.PI / 2;
    root.add(mark);
  }

  // Đầu bóp cao su đỏ sẫm (+X): hình bầu dục dẹt, có gân ngang.
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    roughness: 0.85,
    metalness: 0.0,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 24, 18), bulbMat);
  bulb.name = 'pipette_bulb';
  bulb.scale.set(1.5, 1.0, 1.0);
  bulb.position.set(0.075, 0.008, 0);
  bulb.castShadow = true;
  root.add(bulb);
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.8 });
  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.0112, 0.0009, 6, 24), ribMat);
    rib.position.set(0.068 + i * 0.007, 0.008, 0);
    rib.rotation.y = Math.PI / 2;
    rib.scale.set(1, 0.92, 1);
    root.add(rib);
  }

  // Cột dung dịch bên trong ống — chiều cao thay đổi theo liquidLevelMl.
  const liquidGroup = new THREE.Group();
  liquidGroup.name = 'pipette_liquid';
  const colGeo = new THREE.CylinderGeometry(0.0044, 0.0044, 1, 20);
  colGeo.rotateZ(Math.PI / 2);
  colGeo.translate(0.5, 0, 0); // gốc ở đầu -X, scale.x kéo dài về +X
  const colMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8f4fc,
    transparent: true,
    opacity: 0.4,
    roughness: 0.05,
    clearcoat: 0.9,
    depthWrite: false,
  });
  const column = new THREE.Mesh(colGeo, colMat);
  column.name = 'pipette_liquid_column';
  column.renderOrder = 5;
  liquidGroup.add(column);
  // Giọt dung dịch treo ở đầu nhọn khi vừa nhỏ xong (ẩn mặc định).
  const drop = new THREE.Mesh(
    new THREE.SphereGeometry(0.0032, 12, 10),
    colMat.clone(),
  );
  drop.name = 'pipette_drop';
  drop.scale.set(1, 1.35, 1);
  drop.position.set(-0.08, 0.006, 0);
  drop.visible = false;
  liquidGroup.add(drop);
  liquidGroup.position.set(-0.052, 0.008, 0);
  liquidGroup.visible = false;
  root.add(liquidGroup);

  return root;
}

/** Đồng bộ cột dung dịch trong pipette theo instanceState (gọi khi state đổi). */
export function applyPipetteState(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
): void {
  const liquidGroup = instanceRoot.getObjectByName('pipette_liquid');
  if (!liquidGroup) return;
  const ml = instance.instanceState.liquidLevelMl ?? 0;
  const sub = (instance.instanceState.liquidSubstance ?? 'water') as string;
  const hasLiquid = ml > 0.05;
  liquidGroup.visible = hasLiquid;
  if (!hasLiquid) return;
  const frac = THREE.MathUtils.clamp(ml / PIPETTE_MAX_ML, 0.04, 1);
  const column = liquidGroup.getObjectByName('pipette_liquid_column') as THREE.Mesh | undefined;
  if (column) {
    column.scale.set(0.1 * frac, 1, 1);
    // Ưu tiên màu theo chất tan chủ đạo trong pipette (tái sử dụng):
    // dung dịch FeCl₃ hút từ bình có liquidSubstance 'water' nhưng
    // mang Fe³⁺ — vẫn phải hiện màu nâu đỏ.
    const dissolved = instance.instanceState.pipetteDissolvedMmol ?? {};
    const fecl3Mmol = dissolved['fecl3'] ?? 0;
    const cuMmol = dissolved['cu-no3-2'] ?? 0;
    let style = PIPETTE_LIQUID_STYLE[sub] ?? PIPETTE_LIQUID_STYLE.water;
    if (fecl3Mmol > 0.02) style = PIPETTE_LIQUID_STYLE.fecl3;
    else if (cuMmol > 0.02 && (sub === 'water' || sub === 'cu-no3-2')) {
      style = PIPETTE_LIQUID_STYLE['cu-no3-2'];
    }
    const mat = column.material as THREE.MeshPhysicalMaterial;
    mat.color.setHex(style.color);
    mat.opacity = style.opacity;
  }
}
