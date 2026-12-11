/**
 * Test làm lại hiệu ứng rót + sửa nguyên nhân CaCO₃+H₂SO₄ không hiện
 * (đợt 2026-12-04, việc 5 + việc 6).
 * Chạy bằng: npx tsx kiem-thu/rot-sua-loi.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Việc 5 — Nguyên nhân gốc: danh sách bình NHẬN của đường rót nghiêng
 * (tilt-pour) THIẾU 'beaker-bomex-100' (cốc BOMEX 100 mL trong ảnh của
 * Tran) nên acid rót nghiêng chảy xuống bàn, cốc không nhận được gì →
 * không có phản ứng, không có hiện tượng. Sửa: bổ sung đủ các bình nhận
 * (bomex / bình đun / chậu / đĩa Petri) cho cả 2 chiều rót nghiêng.
 * Việc 6 — Tia rót "như tách vậy": đường rót nghiêng chỉ đặt 1 đoạn thẳng
 * (đoạn dưới nằm trơ ở gốc tọa độ thành cây gậy đứng giữa bàn), chiều
 * dày/mỏng ngược (đầu to ở dưới), chất lỏng không màu có lõi trắng đục
 * 0,94 như que nhựa. Sửa: tia cong parabol 2 đoạn ở CẢ 2 đường rót, đặt
 * bằng quaternion (đầu dày ở miệng, mỏng dần khi rơi, đúng cả lệch trục
 * Z), chất lỏng không màu trong suốt hơn.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as THREE from 'three';
import { placePourStreamSegment } from '../src/phong-lab-3d/rot-dong';

let failures = 0;
let checks = 0;

function check(name: string, cond: boolean, detail?: string): void {
  checks += 1;
  if (cond) {
    console.log(`  ✓ ${name}`);
  } else {
    failures += 1;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function approx(a: number, b: number, eps = 1e-6): boolean {
  return Math.abs(a - b) <= eps;
}

function readSrc(rel: string): string {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf-8');
}

function makeSegment(): THREE.Mesh {
  // Hình trụ như tia rót thật: đầu mỏng +Y (0,0024) / đầu dày -Y (0,0038).
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0024, 0.0038, 0.14, 18),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc }),
  );
  mesh.position.set(0, 0, 0);
  return mesh;
}

// ---------------------------------------------------------------------------
// A. placePourStreamSegment: hướng rơi, chiều dày/mỏng, độ dài, lệch trục Z
// ---------------------------------------------------------------------------
function testPlaceSegment(): void {
  console.log('A. Đặt đoạn tia rót (pourStream):');
  {
    const mesh = makeSegment();
    const from = new THREE.Vector3(0.1, 0.25, 0.05);
    const to = new THREE.Vector3(0.1, 0.05, 0.05);
    placePourStreamSegment(mesh, from, to, 1);
    check(
      'A1. Đoạn tia nằm ở điểm giữa miệng → đích',
      approx(mesh.position.x, 0.1) && approx(mesh.position.y, 0.15) && approx(mesh.position.z, 0.05),
      `pos=(${mesh.position.x.toFixed(2)}, ${mesh.position.y.toFixed(2)}, ${mesh.position.z.toFixed(2)})`,
    );
    // +Y (đầu mỏng) phải hướng XUỐNG (về phía đích): tia mỏng dần khi rơi.
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(mesh.quaternion);
    check(
      'A2. Đầu mỏng (+Y) hướng xuống dưới (tia mỏng dần khi rơi, dày ở miệng)',
      up.y < -0.99,
      `upY=${up.y.toFixed(3)}`,
    );
    check(
      'A3. Tỉ lệ dọc = độ dài / 0,14 (0,20 m → ≈ 1,43)',
      approx(mesh.scale.y, 0.2 / 0.14, 0.01),
      `scaleY=${mesh.scale.y.toFixed(2)}`,
    );
    check('A4. Tỉ lệ ngang = radialScale', approx(mesh.scale.x, 1) && approx(mesh.scale.z, 1));
  }
  {
    // Lệch cả X và Z: tia phải nghiêng theo đúng hướng rơi 3D.
    const mesh = makeSegment();
    const from = new THREE.Vector3(0, 0.3, 0);
    const to = new THREE.Vector3(0.06, 0.1, -0.04);
    placePourStreamSegment(mesh, from, to, 0.85);
    const dir = new THREE.Vector3().subVectors(to, from).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(mesh.quaternion);
    check(
      'A5. Lệch cả X và Z: trục tia trùng hướng rơi 3D (không chỉ lệch X)',
      approx(up.x, dir.x, 0.001) && approx(up.y, dir.y, 0.001) && approx(up.z, dir.z, 0.001),
      `up=(${up.x.toFixed(2)}, ${up.y.toFixed(2)}, ${up.z.toFixed(2)}) dir=(${dir.x.toFixed(2)}, ${dir.y.toFixed(2)}, ${dir.z.toFixed(2)})`,
    );
    check(
      'A6. Đoạn dưới mỏng hơn đoạn trên (radialScale 0,85)',
      approx(mesh.scale.x, 0.85) && approx(mesh.scale.z, 0.85),
    );
  }
  {
    // Tia gần như thẳng đứng: không bị lật ngược.
    const mesh = makeSegment();
    placePourStreamSegment(
      mesh,
      new THREE.Vector3(0.2, 0.2, -0.1),
      new THREE.Vector3(0.2, 0.02, -0.1),
      1,
    );
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(mesh.quaternion);
    check('A7. Rót thẳng đứng: đầu mỏng hướng thẳng xuống', approx(up.y, -1, 0.001));
  }
}

// ---------------------------------------------------------------------------
// B. Đường rót nghiêng nhận đủ bình (nguyên nhân việc 5) + tia 2 đoạn (việc 6)
// ---------------------------------------------------------------------------
function testTiltPourReceives(): void {
  console.log('B. Rót nghiêng nhận đủ bình + tia cong 2 đoạn:');
  const src = readSrc('src/phong-lab-3d/khung-nhin-phong-lab-3d.tsx');
  const tiltBlock = src.slice(src.indexOf('Tìm dụng cụ hứng chất lỏng'));
  check(
    'B1. Rót nghiêng nhận được cốc BOMEX 100 mL (cốc trong ảnh của Tran)',
    tiltBlock.includes("otherArch === 'beaker-bomex-100'"),
  );
  check(
    'B2. Rót nghiêng nhận thêm bình đun / chậu thủy tinh / đĩa Petri',
    tiltBlock.includes("otherArch === 'thermal-heating-vessel'") &&
      tiltBlock.includes("otherArch === 'glass-basin'") &&
      tiltBlock.includes("otherArch === 'petri-dish'"),
  );
  const pourBlock = src.slice(src.indexOf('REAL-TIME TILT-BASED POURING'));
  check(
    'B3. Rót nghiêng đặt CẢ đoạn dưới của tia (không còn nằm trơ ở gốc tọa độ)',
    pourBlock.includes('placePourStreamSegment(outerLower, _pourMid, _pourTo') &&
      pourBlock.includes('placePourStreamSegment(coreLower, _pourMid, _pourTo'),
  );
  check(
    'B4. Rót nghiêng dùng tia cong parabol (điểm giữa võng t²·len·0,22)',
    pourBlock.includes('tiltCurvePoint') && pourBlock.includes('t * t * len * 0.22'),
  );
  check(
    'B5. Chất lỏng không màu (H₂SO₄/HCl/AgNO₃) trong suốt hơn (lõi 0,5, vỏ 0,32)',
    // Lõi 0.5 cho mọi chất trừ CuSO₄/Br₂ (lõi có màu mới giữ 0.94) —
    // đổi màu nước 2026-12-04: lõi tia nước cũng 0.5, không còn lõi
    // trắng đục 0.94 như que nhựa. Vỏ vẫn 0.32 cho chất lỏng không màu.
    pourBlock.includes("tiltSub === 'cuso4' || tiltSub === 'br2' ? 0.94 : 0.5") &&
      pourBlock.includes('isTiltColorless ? 0.32 : 0.78'),
  );
  check(
    'B6. Cốc BOMEX cũng rót ĐI được (làm nguồn rót nghiêng)',
    src.includes("arch === 'beaker-bomex-100'") &&
      pourBlock.includes("arch === 'beaker-bomex-100'"),
  );
}

async function main(): Promise<void> {
  testPlaceSegment();
  testTiltPourReceives();
  console.log(`\npourFixes: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
