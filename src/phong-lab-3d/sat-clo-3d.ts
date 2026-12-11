/**
 * FeCl3D.ts — Mô hình 3D thí nghiệm Dây sắt cháy trong khí Clo
 * (2Fe + 3Cl₂ → 2FeCl₃) của OpenLab 3D (Three.js, PBR).
 *
 * Bám sát video YouTube (Quyến Vũ Văn, 2015) + SGK Hóa học 9, Bài 19:
 *  - Dây sắt cuộn lò xo: dây sắt mỏng Ø ~1 mm, dài ~15 cm, cuộn thành
 *    lò xo dài ~3 cm; đầu dây gắn mẩu than nhỏ (~0,2 g) làm mồi lửa.
 *  - Lớp cát lót đáy bình khí clo (~0,5 cm) — hứng hạt nóng rơi xuống
 *    để bình không bị nứt (theo SGK); là một phần của bình clo.
 *  - Bình tia (wash bottle): bình nhựa trắng, vòi đỏ-hồng, phun nước;
 *    dùng lại cho mọi thao tác rửa/hòa tan/xịt nước.
 *  - Hiệu ứng phản ứng trong bình: khói cam-nâu đỏ, tia sáng (dây sắt
 *    nóng chảy bắn hạt sáng), tinh thể FeCl₃ màu cam-nâu đỏ bám thành
 *    bình, dung dịch đỏ nâu sau khi phun nước.
 *
 * Mỗi món mới làm đúng nguyên lý hoạt động thật để dùng lại cho thí
 * nghiệm khác (dây sắt cuộn lò xo dùng cho mọi thí nghiệm đốt kim loại
 * dạng dây trong bình khí; bình tia dùng cho mọi thao tác phun nước).
 * Tái dùng tối đa code Na + Cl₂: bình khí clo, đèn cồn, kẹp gắp kim
 * loại dài — KHÔNG làm lại.
 */

import * as THREE from 'three';
import type { SceneInstance } from '../nghiep-vu/kieu-du-lieu';

/* ------------------------------------------------------------------ */
/* Vật liệu dùng chung                                                 */
/* ------------------------------------------------------------------ */

const ironMat = new THREE.MeshStandardMaterial({
  color: 0x8a8f96,
  metalness: 0.85,
  roughness: 0.35,
  envMapIntensity: 1.2,
});

const ironHotMat = new THREE.MeshStandardMaterial({
  color: 0x8a8f96,
  metalness: 0.85,
  roughness: 0.35,
  envMapIntensity: 1.2,
  emissive: 0x000000,
  emissiveIntensity: 1,
});

const charcoalMat = new THREE.MeshStandardMaterial({
  color: 0x1a1a1a,
  roughness: 1.0,
  metalness: 0.0,
});

const sandMat = new THREE.MeshStandardMaterial({
  color: 0xd9c08a,
  roughness: 1.0,
  metalness: 0.0,
});

const steelMat = new THREE.MeshStandardMaterial({
  color: 0xb8c2cc,
  metalness: 0.9,
  roughness: 0.28,
  envMapIntensity: 1.4,
});

function tagRuntime(group: THREE.Group, kind: string): void {
  group.userData.__feClRuntime = { kind };
}

/** Đường xoắn ốc (lò xo) dọc trục X: bán kính r, dài len, số vòng turns. */
function helixCurve(
  radius: number,
  length: number,
  turns: number,
  x0: number,
): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [];
  const n = Math.max(24, turns * 16);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * turns * Math.PI * 2;
    pts.push(
      new THREE.Vector3(
        x0 + t * length,
        Math.cos(a) * radius,
        Math.sin(a) * radius,
      ),
    );
  }
  return new THREE.CatmullRomCurve3(pts);
}

/* ------------------------------------------------------------------ */
/* 1. Dây sắt cuộn lò xo — dây Ø ~1 mm, lò xo dài ~3 cm + đuôi thẳng */
/* ------------------------------------------------------------------ */

export function buildIronWireCoilModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'iron-wire-coil';
  tagRuntime(root, 'iron-wire-coil');

  // Lò xo: 6 vòng, bán kính 6 mm, dài 3 cm (trục X, từ x = 0 đến 0,03), nâng +0.0065 m chạm mặt bàn y = 0.
  const coilCurve = helixCurve(0.006, 0.03, 6, 0);
  const coilGeo = new THREE.TubeGeometry(coilCurve, 120, 0.0005, 8, false);
  const coil = new THREE.Mesh(coilGeo, ironMat);
  coil.name = 'wire_coil';
  coil.position.y = 0.0065;
  root.add(coil);

  // Đuôi thẳng dài ~12 cm để kẹp gắp giữ (trục X, từ x = 0,03 đến 0,15).
  const tailGeo = new THREE.CylinderGeometry(0.0005, 0.0005, 0.12, 8);
  const tail = new THREE.Mesh(tailGeo, ironMat);
  tail.name = 'wire_tail';
  tail.rotation.z = Math.PI / 2;
  tail.position.set(0.09, 0.0065, 0);
  root.add(tail);

  // Mẩu than nhỏ (~0,2 g) gắn ở đầu dây (đầu lò xo, x = -0,004):
  // khối than đen không đều, cháy trước tạo nhiệt cho sắt cháy (SGK).
  const charcoalGeo = new THREE.DodecahedronGeometry(0.004, 0);
  const charcoal = new THREE.Mesh(charcoalGeo, charcoalMat);
  charcoal.name = 'wire_charcoal';
  charcoal.position.set(-0.004, 0.0075, 0);
  charcoal.scale.set(1.2, 0.9, 1);
  charcoal.rotation.set(0.4, 0.9, 0.2);
  root.add(charcoal);

  // Đầu dây nóng đỏ: vật liệu phát sáng cam-đỏ (bật khi đã đun nóng).
  const hotGeo = new THREE.TubeGeometry(helixCurve(0.006, 0.012, 2.5, 0), 48, 0.0006, 8, false);
  const hot = new THREE.Mesh(hotGeo, ironHotMat);
  hot.name = 'wire_hot_glow';
  hot.position.y = 0.0065;
  hot.visible = false;
  root.add(hot);

  return root;
}

/**
 * Đồng bộ dây sắt trên bàn với trạng thái thí nghiệm: khi đã đưa dây
 * vào bình thì ẩn cuộn dây + mẩu than trên bàn (dây đang ở trong bình);
 * khi đã đun nóng thì đầu dây phát sáng cam-đỏ.
 */
export function applyFeClWireState(obj: THREE.Object3D, inst: SceneInstance): void {
  const st = inst.instanceState;
  const inFlask = Boolean(st.feClWireInFlask);
  const heated = Boolean(st.feClWireHeated);
  const charcoalAttached = Boolean(st.feClCharcoalAttached);
  for (const name of ['wire_coil', 'wire_tail']) {
    const m = obj.getObjectByName(name);
    if (m) m.visible = !inFlask;
  }
  const charcoal = obj.getObjectByName('wire_charcoal');
  if (charcoal) charcoal.visible = charcoalAttached && !inFlask;
  const hot = obj.getObjectByName('wire_hot_glow') as THREE.Mesh | undefined;
  if (hot) {
    hot.visible = heated && !inFlask;
    const mat = hot.material as THREE.MeshStandardMaterial;
    mat.emissive.setHex(heated ? 0xff4400 : 0x000000);
    mat.emissiveIntensity = heated ? 1.8 : 0;
  }
}

/* ------------------------------------------------------------------ */
/* 2. Bình tia (wash bottle) — bình nhựa trắng, vòi đỏ-hồng, phun nước */
/* ------------------------------------------------------------------ */

export function buildWashBottleModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'wash-bottle';
  tagRuntime(root, 'wash-bottle');

  const plasticMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.75,
    roughness: 0.35,
    clearcoat: 0.4,
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.55,
    roughness: 0.1,
  });

  // Thân bình nhựa trắng mờ: Ø 7 cm, cao 11 cm.
  const bodyGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.11, 28, 1, true);
  const body = new THREE.Mesh(bodyGeo, plasticMat);
  body.name = 'wash_body';
  body.position.y = 0.055;
  body.renderOrder = 4;
  root.add(body);
  const bottomGeo = new THREE.CircleGeometry(0.035, 28);
  const bottom = new THREE.Mesh(bottomGeo, plasticMat);
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.y = 0.001;
  root.add(bottom);
  // Vai bình thuôn về cổ.
  const shoulderGeo = new THREE.CylinderGeometry(0.012, 0.035, 0.02, 28);
  const shoulder = new THREE.Mesh(shoulderGeo, plasticMat);
  shoulder.name = 'wash_shoulder';
  shoulder.position.y = 0.12;
  root.add(shoulder);

  // Nước cất trong bình (mực nước tỉ lệ với lượng còn lại).
  const waterGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.1, 28);
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.name = 'wash_water';
  water.position.y = 0.055;
  root.add(water);

  // Nắp vặn trắng + vòi phun cong, đầu vòi đỏ-hồng.
  const capGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.018, 20);
  const cap = new THREE.Mesh(
    capGeo,
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 }),
  );
  cap.name = 'wash_cap';
  cap.position.y = 0.138;
  root.add(cap);
  // Vòi phun: ống cong từ nắp lên rồi gập ngang.
  const nozzleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.147, 0),
    new THREE.Vector3(0, 0.165, 0),
    new THREE.Vector3(0.012, 0.172, 0),
    new THREE.Vector3(0.03, 0.17, 0),
  ]);
  const nozzleGeo = new THREE.TubeGeometry(nozzleCurve, 24, 0.004, 10, false);
  const nozzle = new THREE.Mesh(
    nozzleGeo,
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 }),
  );
  nozzle.name = 'wash_nozzle';
  root.add(nozzle);
  // Đầu vòi đỏ-hồng (như trong video).
  const tipGeo = new THREE.CylinderGeometry(0.0045, 0.0035, 0.014, 12);
  const tip = new THREE.Mesh(
    tipGeo,
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.45 }),
  );
  tip.name = 'wash_nozzle_tip';
  tip.rotation.z = Math.PI / 2 - 0.12;
  tip.position.set(0.036, 0.169, 0);
  root.add(tip);

  // Nhãn "NƯỚC CẤT — H₂O".
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 256;
  labelCanvas.height = 128;
  const ctx = labelCanvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(0, 0, 256, 30);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NƯỚC CẤT', 128, 21);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 40px Arial, sans-serif';
    ctx.fillText('H₂O', 128, 72);
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillStyle = '#334155';
    ctx.fillText('Bình tia — phun nước', 128, 104);
  }
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.045, 0.023),
    new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.5 }),
  );
  label.name = 'wash_label';
  label.position.set(0, 0.06, 0.0355);
  root.add(label);

  return root;
}

/** Đồng bộ mực nước trong bình tia với lượng nước còn lại. */
export function applyFeClWashBottleState(obj: THREE.Object3D, inst: SceneInstance): void {
  const remaining = (inst.instanceState.feClWaterRemainingMl ?? 250) as number;
  const water = obj.getObjectByName('wash_water') as THREE.Mesh | undefined;
  if (!water) return;
  const frac = THREE.MathUtils.clamp(remaining / 250, 0, 1);
  water.scale.y = Math.max(0.02, frac);
  water.position.y = 0.005 + (0.1 * Math.max(0.02, frac)) / 2;
  water.visible = frac > 0.02;
}

/* ------------------------------------------------------------------ */
/* 3. Hình ảnh trong bình clo — lớp cát, dây sắt trong bình, khói,    */
/*    tia sáng, tinh thể FeCl₃, dung dịch đỏ nâu sau khi phun nước    */
/*    (nhóm này được gắn vào mô hình bình clo trong NaCl3D.ts)        */
/* ------------------------------------------------------------------ */

export function buildFeClFlaskVisuals(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'fecl_visuals';

  // Lớp cát lót đáy bình (~0,5 cm) — hứng hạt nóng rơi xuống để bình
  // không bị nứt (theo SGK); vật liệu trơ, không tham gia phản ứng.
  const sandGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.005, 28);
  const sand = new THREE.Mesh(sandGeo, sandMat);
  sand.name = 'fecl_sand';
  sand.position.y = 0.0075;
  sand.visible = false;
  root.add(sand);

  // Dây sắt cuộn lò xo trong bình (hiện khi đã đưa dây vào): lò xo
  // nhỏ + đuôi thẳng + mẩu than ở đầu.
  const wireGroup = new THREE.Group();
  wireGroup.name = 'fecl_wire_inside';
  wireGroup.visible = false;
  const coilGeo = new THREE.TubeGeometry(helixCurve(0.005, 0.024, 5, -0.012), 96, 0.0005, 8, false);
  const coil = new THREE.Mesh(coilGeo, ironMat);
  coil.name = 'fecl_wire_coil';
  wireGroup.add(coil);
  const tailGeo = new THREE.CylinderGeometry(0.0005, 0.0005, 0.05, 8);
  const tail = new THREE.Mesh(tailGeo, ironMat);
  tail.name = 'fecl_wire_tail';
  tail.position.set(0.037, 0.02, 0);
  tail.rotation.z = 0.9;
  wireGroup.add(tail);
  const charcoal = new THREE.Mesh(new THREE.DodecahedronGeometry(0.0035, 0), charcoalMat);
  charcoal.name = 'fecl_wire_charcoal';
  charcoal.position.set(-0.014, 0.001, 0);
  wireGroup.add(charcoal);
  // Đầu dây phát sáng cam-đỏ khi đang cháy.
  const glowGeo = new THREE.TubeGeometry(helixCurve(0.005, 0.01, 2, -0.012), 32, 0.0007, 8, false);
  const glow = new THREE.Mesh(glowGeo, ironHotMat);
  glow.name = 'fecl_wire_glow';
  wireGroup.add(glow);
  wireGroup.position.set(0, 0.045, 0);
  wireGroup.rotation.z = 0.35;
  root.add(wireGroup);

  // Khói cam-nâu đỏ (6 cụm cầu, bay lên trong bình).
  const smokeGroup = new THREE.Group();
  smokeGroup.name = 'fecl_smoke';
  smokeGroup.visible = false;
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xb45309,
    transparent: true,
    opacity: 0.4,
  });
  for (let i = 0; i < 6; i++) {
    const r = 0.007 + (i % 3) * 0.003;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), smokeMat);
    puff.name = `fecl_smoke_puff_${i}`;
    puff.position.set(0, 0.06 + i * 0.012, 0);
    smokeGroup.add(puff);
  }
  root.add(smokeGroup);

  // Tia sáng / hạt sáng bắn ra khi dây sắt nóng chảy (8 điểm sáng).
  const sparksGroup = new THREE.Group();
  sparksGroup.name = 'fecl_sparks';
  sparksGroup.visible = false;
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  const sparkLight = new THREE.PointLight(0xffb020, 0, 0.4, 2);
  sparkLight.name = 'fecl_spark_light';
  sparksGroup.add(sparkLight);
  let seed = 987654;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 8; i++) {
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.0018, 6, 5), sparkMat);
    spark.name = `fecl_spark_${i}`;
    const a = rand() * Math.PI * 2;
    const r = 0.012 + rand() * 0.02;
    spark.position.set(Math.cos(a) * r, 0.03 + rand() * 0.05, Math.sin(a) * r);
    sparksGroup.add(spark);
  }
  root.add(sparksGroup);

  // Tinh thể FeCl₃ màu cam-nâu đỏ bám thành bình (30 hạt + 6 hạt đáy).
  const crystalGroup = new THREE.Group();
  crystalGroup.name = 'fecl_crystals';
  crystalGroup.visible = false;
  const crystalGeo = new THREE.TetrahedronGeometry(0.0032);
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x9a3412,
    roughness: 0.4,
    metalness: 0.0,
  });
  let seed2 = 13579;
  const rand2 = () => {
    seed2 = (seed2 * 1103515245 + 12345) % 2147483648;
    return seed2 / 2147483648;
  };
  const coneRadiusAt = (y: number): number => {
    const t = THREE.MathUtils.clamp((y - 0.005) / 0.095, 0, 1);
    return 0.042 - t * 0.025;
  };
  for (let i = 0; i < 30; i++) {
    const y = 0.014 + rand2() * 0.07;
    const angle = rand2() * Math.PI * 2;
    const r = coneRadiusAt(y) - 0.002;
    const c = new THREE.Mesh(crystalGeo, crystalMat);
    c.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    c.rotation.set(rand2() * 3, rand2() * 3, rand2() * 3);
    crystalGroup.add(c);
  }
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const c = new THREE.Mesh(crystalGeo, crystalMat);
    c.position.set(Math.cos(angle) * 0.018, 0.009, Math.sin(angle) * 0.018);
    crystalGroup.add(c);
  }
  root.add(crystalGroup);

  // Dung dịch FeCl₃ màu đỏ nâu ở đáy bình sau khi phun nước hòa tan.
  const solutionGeo = new THREE.CylinderGeometry(0.039, 0.039, 0.012, 28);
  const solution = new THREE.Mesh(
    solutionGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0x7c2d12,
      transparent: true,
      opacity: 0.85,
      roughness: 0.15,
      clearcoat: 0.5,
    }),
  );
  solution.name = 'fecl_solution';
  solution.position.y = 0.011;
  solution.visible = false;
  root.add(solution);

  return root;
}

/**
 * Hoạt hình bình clo theo trạng thái thí nghiệm Fe + Cl₂ (đọc
 * instanceState của bình clo): lớp cát, dây sắt trong bình, khói
 * cam-nâu đỏ, tia sáng, tinh thể FeCl₃, dung dịch đỏ nâu, khí clo
 * nhạt dần. Trả về true khi còn hiệu ứng đang chạy.
 */
export function stepFeClFlaskAnimation(
  obj: THREE.Group,
  inst: SceneInstance,
  _dt: number,
  nowSec: number,
): boolean {
  const st = inst.instanceState;
  const running = Boolean(st.feClReactionRunning);
  const progress = Math.max(0, Math.min(1, st.feClReactionProgress ?? 0));
  const inserted = Boolean(st.feClInserted);
  const done = Boolean(st.feClReactionDone);
  const dissolved = Boolean(st.feClDissolved);
  const sandLayer = Boolean(st.feClSandLayer);
  const feClActive = inserted || running || done || sandLayer;

  const sand = obj.getObjectByName('fecl_sand');
  if (sand) sand.visible = sandLayer;

  const wireGroup = obj.getObjectByName('fecl_wire_inside');
  if (wireGroup) {
    wireGroup.visible = inserted;
    const glow = wireGroup.getObjectByName('fecl_wire_glow') as THREE.Mesh | undefined;
    if (glow) {
      const mat = glow.material as THREE.MeshStandardMaterial;
      const on = running && progress < 0.7;
      glow.visible = on;
      mat.emissive.setHex(on ? 0xff4400 : 0x000000);
      mat.emissiveIntensity = on ? 2.0 : 0;
    }
    // Dây cháy dở sau phản ứng: thu ngắn lại theo lượng Fe còn dư
    // (dây chuẩn ~1 g, cháy hết ~0,38 g → còn ~0,62 g).
    const coil = wireGroup.getObjectByName('fecl_wire_coil');
    if (coil) {
      const k = done ? 0.62 : 1;
      coil.scale.setScalar(k);
    }
  }

  const smoke = obj.getObjectByName('fecl_smoke');
  if (smoke) {
    smoke.visible = running && progress > 0.1;
    if (smoke.visible) {
      smoke.children.forEach((puff, i) => {
        const frac = (nowSec * 0.12 + i * 0.17) % 1;
        puff.position.y = 0.05 + frac * 0.075;
        const wob = Math.sin(nowSec * 2 + i * 1.7) * 0.008;
        puff.position.x = wob;
        puff.position.z = Math.cos(nowSec * 1.6 + i) * 0.006;
        puff.scale.setScalar(0.7 + frac * 0.8);
      });
    }
  }

  const sparks = obj.getObjectByName('fecl_sparks');
  if (sparks) {
    sparks.visible = running && progress < 0.5;
    if (sparks.visible) {
      sparks.children.forEach((child, i) => {
        if (child.name.startsWith('fecl_spark_')) {
          const flicker = 0.4 + 0.6 * Math.abs(Math.sin(nowSec * 25 + i * 2.4));
          child.scale.setScalar(flicker);
        }
      });
      const light = sparks.getObjectByName('fecl_spark_light') as THREE.PointLight | undefined;
      if (light) light.intensity = 0.8 + 0.5 * Math.sin(nowSec * 20);
    }
  }

  const crystals = obj.getObjectByName('fecl_crystals');
  if (crystals) {
    const show = progress > 0.55 || done;
    crystals.visible = show;
    if (show) {
      const k = done ? 1 : THREE.MathUtils.clamp((progress - 0.55) / 0.45, 0, 1);
      crystals.scale.setScalar(Math.max(0.05, k));
    }
  }

  const solution = obj.getObjectByName('fecl_solution');
  if (solution) {
    if (dissolved) {
      if (!solution.visible) {
        solution.visible = true;
        solution.scale.setScalar(0.05);
      }
      solution.scale.setScalar(THREE.MathUtils.lerp(solution.scale.x, 1, 0.08));
    } else {
      solution.visible = false;
    }
  }

  // Khí clo nhạt dần khi phản ứng (chỉ khi thí nghiệm Fe đang chạy/xong).
  const gas = obj.getObjectByName('cl2_gas') as THREE.Mesh | undefined;
  if (gas && feClActive) {
    const mat = gas.material as THREE.MeshPhysicalMaterial;
    mat.opacity = 0.5 - 0.2 * progress;
  }

  return running;
}
