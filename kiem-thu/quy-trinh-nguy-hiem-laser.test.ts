/**
 * Test TÍCH HỢP đường chạy thật của cảnh báo vỡ kính laser.
 * Chạy bằng: npx tsx kiem-thu/quy-trinh-nguy-hiem-laser.test.ts
 * (Không chạy `npm run build`; file này cũng phải sạch khi `npm run lint`.)
 *
 * Đi qua ĐÚNG pipeline app chạy mỗi khung hình (không chỉ test hàm lẻ):
 *   buildLaserSourceModel / buildOpticElementModel (builder thật)
 *   → đặt vật bằng mét đúng như app đặt lên bàn (position.y = BENCH_SURFACE_Y)
 *   → syncLaserSourceFromInstanceState (bật 3 tia như người dùng bấm công tắc)
 *   → createLaserWorldRaysRoot + stepLaserOpticsWorld (đúng hàm frame loop gọi)
 *   → getLatestWorldSimulation().focusDanger
 *   → dangerStore poll 200 ms (đúng nguồn dữ liệu LaserDangerBanner đọc)
 *
 * Không chọn dụng cụ nào, không mở panel nào — đúng điều kiện Preview
 * khi người dùng chỉ đặt đèn + thấu kính lên bàn.
 */

import * as THREE from 'three';

// --- Shim DOM tối thiểu cho builder (texture canvas) — chỉ dùng trong test Node. ---
function installDomShim(): void {
  const ctxProxy = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === 'canvas') return undefined;
        // Mọi phương thức 2D đều là no-op; createLinearGradient /
        // createRadialGradient cũng trả về hàm có addColorStop là no-op.
        return (..._args: unknown[]) => ctxProxy;
      },
      set() {
        return true;
      },
    },
  );
  const fakeCanvas = () => {
    const canvas: Record<string, unknown> = {
      width: 256,
      height: 256,
      getContext: () => ctxProxy,
      toDataURL: () => '',
    };
    return canvas;
  };
  (globalThis as unknown as { document: unknown }).document = {
    createElement: (tag: string) => {
      if (tag === 'canvas') return fakeCanvas();
      return {};
    },
  };
}
installDomShim();

import { BENCH_SURFACE_Y } from '../src/phong-lab-3d/dong-co-moi-truong-phong-lab';
import {
  buildLaserSourceModel,
  buildOpticElementModel,
  createLaserWorldRaysRoot,
  getLatestWorldSimulation,
  LASER_OPTICS_WORLD_SCALE,
  stepLaserOpticsWorld,
  syncLaserSourceFromInstanceState,
} from '../src/phong-lab-3d/quang-hoc-laser-3d';
import { computeLensFocalLength } from '../src/phong-lab-3d/laser/truy-vet-tia';
import {
  getLaserDangerSnapshot,
  subscribeLaserDanger,
} from '../src/phong-lab-3d/laser/kho-nguy-hiem';
import type { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';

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

function fakeInstance(id: string): SceneInstance {
  return { instanceId: id } as SceneInstance;
}

/** Dựng bàn quang học thu nhỏ: đèn laser + 1 thấu kính hội tụ, đúng như app đặt. */
function buildBench(lensXM: number, beams: [boolean, boolean, boolean]) {
  const root = createLaserWorldRaysRoot();
  const laser = buildLaserSourceModel(false);
  laser.position.set(0, BENCH_SURFACE_Y, 0);
  laser.rotation.y = 0;
  const lens = buildOpticElementModel('converging');
  lens.position.set(lensXM, BENCH_SURFACE_Y, 0);
  lens.rotation.y = 0;
  syncLaserSourceFromInstanceState(laser, {
    laserBeams: beams,
  } as SceneInstance['instanceState']);
  const laserEntries = [{ instance: fakeInstance('laser-1'), object: laser as THREE.Object3D }];
  const opticEntries = [{ instance: fakeInstance('lens-1'), object: lens as THREE.Object3D }];
  return { root, laser, lens, laserEntries, opticEntries };
}

function stepAll(bench: ReturnType<typeof buildBench>) {
  stepLaserOpticsWorld(
    bench.root,
    bench.laserEntries,
    bench.opticEntries,
    0.016,
  );
  return getLatestWorldSimulation().focusDanger ?? null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main(): Promise<void> {
  console.log('== laserDangerPipeline: đi qua stepLaserOpticsWorld thật ==');

  // A. Thấu kính dí sát đèn (mặt kính cách đầu vòi ~0,5 cm): PHẢI cảnh báo.
  {
    const bench = buildBench(0.065, [true, true, true]);
    const danger = stepAll(bench);
    check(
      'A. Thấu kính sát đèn (mặt kính ~0,5 cm từ đầu vòi) → cảnh báo near-laser',
      danger !== null && danger.kind === 'near-laser',
      danger ? `kind=${danger.kind} d=${danger.distanceCm.toFixed(2)}cm` : 'focusDanger=null',
    );
    if (danger) {
      console.log(
        `     distanceCm=${danger.distanceCm.toFixed(2)} I=${danger.intensityMwPerCm2.toFixed(0)} mW/cm²`,
      );
    }
  }

  // B. Thấu kính ở đúng khoảng cách tách va chạm tối thiểu (~12,8 cm tâm–tâm):
  // mặt kính cách đầu vòi ~6,8 cm → NGOÀI ngưỡng 4 cm → không cảnh báo.
  // (Kiểm chứng giả thuyết: nếu app không cho đặt gần hơn thì cảnh báo
  // không bao giờ tới được.)
  {
    const bench = buildBench(0.128, [true, true, true]);
    const danger = stepAll(bench);
    check(
      'B. Thấu kính ở 12,8 cm (giới hạn tách va chạm) → KHÔNG cảnh báo (ngoài 4 cm)',
      danger === null,
      danger ? `kind=${danger.kind} d=${danger.distanceCm.toFixed(2)}cm` : '',
    );
  }

  // C. Thấu kính xa đèn (20 cm): không cảnh báo.
  {
    const bench = buildBench(0.2, [true, true, true]);
    const danger = stepAll(bench);
    check('C. Thấu kính xa đèn (20 cm) → không cảnh báo', danger === null);
  }

  // D. Thấu kính sát đèn nhưng đèn TẮT hết: không cảnh báo.
  {
    const bench = buildBench(0.065, [false, false, false]);
    const danger = stepAll(bench);
    check('D. Thấu kính sát đèn nhưng đèn tắt → không cảnh báo', danger === null);
  }

  // E. Trường hợp tiêu điểm: thấu kính thứ hai đặt đúng tại F' của thấu kính
  // nguồn (f ≈ 11,9 cm sau thấu kính nguồn) → cảnh báo focus.
  {
    const root = createLaserWorldRaysRoot();
    const laser = buildLaserSourceModel(false);
    laser.position.set(0, BENCH_SURFACE_Y, 0);
    laser.rotation.y = 0;
    const lens1 = buildOpticElementModel('converging');
    lens1.position.set(0.15, BENCH_SURFACE_Y, 0);
    lens1.rotation.y = 0;
    const lens2 = buildOpticElementModel('converging');
    // F' = thấu kính nguồn + tiêu cự thật (đơn vị raytracer → mét).
    // ior mặc định của thấu kính hội tụ là 1,5 (LaserOptics3D.ts:251).
    const fUnits = computeLensFocalLength('converging', 1.5);
    const fMeters = fUnits * LASER_OPTICS_WORLD_SCALE;
    console.log(`     (tiêu cự hội tụ f = ${fUnits.toFixed(2)} đơn vị ≈ ${(fMeters * 100).toFixed(1)} cm)`);
    lens2.position.set(0.15 + fMeters, BENCH_SURFACE_Y, 0);
    lens2.rotation.y = 0;
    syncLaserSourceFromInstanceState(laser, {
      laserBeams: [true, true, true],
    } as SceneInstance['instanceState']);
    stepLaserOpticsWorld(
      root,
      [{ instance: fakeInstance('laser-1'), object: laser as THREE.Object3D }],
      [
        { instance: fakeInstance('lens-1'), object: lens1 as THREE.Object3D },
        { instance: fakeInstance('lens-2'), object: lens2 as THREE.Object3D },
      ],
      0.016,
    );
    const danger = getLatestWorldSimulation().focusDanger ?? null;
    check(
      'E. Thấu kính thứ hai tại tiêu điểm F\' → cảnh báo focus',
      danger !== null && danger.kind === 'focus',
      danger ? `kind=${danger.kind} d=${danger.distanceCm.toFixed(2)}cm` : 'focusDanger=null',
    );
  }

  // F. dangerStore poll: đăng ký theo dõi (như LaserDangerBanner mount),
  // đặt lại bàn nguy hiểm rồi chờ >200 ms → snapshot phải có danger.
  {
    const bench = buildBench(0.065, [true, true, true]);
    stepAll(bench);
    let snapshot = getLaserDangerSnapshot();
    const unsubscribe = subscribeLaserDanger(() => {
      snapshot = getLaserDangerSnapshot();
    });
    await sleep(450);
    check(
      'F. dangerStore poll 200 ms → snapshot có danger sau khi đăng ký',
      snapshot.danger !== null && snapshot.danger.kind === 'near-laser',
      snapshot.danger ? `kind=${snapshot.danger.kind}` : 'danger=null',
    );
    unsubscribe();
  }

  // G. Đợt sửa 3.6, LỖI 4 — CHỈ 1/3 tia ON, thấu kính dí sát đèn: PHẢI cảnh
  // báo. Mô hình case B tính cường độ THEO TỪNG TIA (5 mW / (π × 0,12²) ≈
  // 110 mW/cm² > ngưỡng 100), không phụ thuộc số tia đang bật — nên 1 tia
  // cũng đủ ngưỡng khi thấu kính < 4 cm từ đầu vòi ĐANG BẬT. Nếu case này
  // trượt thì mô hình hoặc pipeline đã đứt, không phải "1 tia không đủ".
  {
    const bench = buildBench(0.065, [true, false, false]);
    const danger = stepAll(bench);
    check(
      'G. Chỉ 1/3 tia ON, thấu kính sát đèn → PHẢI cảnh báo near-laser (I ≈ 110 mW/cm²)',
      danger !== null &&
        danger.kind === 'near-laser' &&
        danger.intensityMwPerCm2 > 100,
      danger
        ? `kind=${danger.kind} I=${danger.intensityMwPerCm2.toFixed(0)} mW/cm²`
        : 'focusDanger=null',
    );
  }

  // H. Đợt sửa 3.6, LỖI 4 — CHỈ 1/3 tia ON, thấu kính thứ hai tại tiêu
  // điểm F' của thấu kính nguồn: PHẢI cảnh báo focus. Công suất tại tiêu
  // điểm tỉ lệ với số tia TRÚNG thấu kính nguồn (1 tia → 5 mW), nhưng tại
  // đúng tiêu điểm chùm hội tụ về waist 0,02 cm nên cường độ vẫn vượt xa
  // ngưỡng; bán kính nguy hiểm thu lại còn ~1,11 cm (3 tia: ~1,9 cm).
  {
    const root = createLaserWorldRaysRoot();
    const laser = buildLaserSourceModel(false);
    laser.position.set(0, BENCH_SURFACE_Y, 0);
    laser.rotation.y = 0;
    const lens1 = buildOpticElementModel('converging');
    lens1.position.set(0.15, BENCH_SURFACE_Y, 0);
    lens1.rotation.y = 0;
    const lens2 = buildOpticElementModel('converging');
    const fUnits = computeLensFocalLength('converging', 1.5);
    const fMeters = fUnits * LASER_OPTICS_WORLD_SCALE;
    lens2.position.set(0.15 + fMeters, BENCH_SURFACE_Y, 0);
    lens2.rotation.y = 0;
    syncLaserSourceFromInstanceState(laser, {
      laserBeams: [true, false, false],
    } as SceneInstance['instanceState']);
    stepLaserOpticsWorld(
      root,
      [{ instance: fakeInstance('laser-1'), object: laser as THREE.Object3D }],
      [
        { instance: fakeInstance('lens-1'), object: lens1 as THREE.Object3D },
        { instance: fakeInstance('lens-2'), object: lens2 as THREE.Object3D },
      ],
      0.016,
    );
    const danger = getLatestWorldSimulation().focusDanger ?? null;
    check(
      "H. Chỉ 1/3 tia ON, thấu kính thứ hai tại tiêu điểm F' → PHẢI cảnh báo focus",
      danger !== null && danger.kind === 'focus',
      danger ? `kind=${danger.kind} d=${danger.distanceCm.toFixed(2)}cm` : 'focusDanger=null',
    );
  }

  console.log(`\n${checks - failures}/${checks} đạt.`);
  if (failures > 0) {
    console.log('KẾT LUẬN: pipeline thật CÓ mắt xích đứt — xem các ✗ ở trên.');
    process.exit(1);
  } else {
    console.log('KẾT LUẬN: pipeline thật chạy đúng tới dangerStore.');
    process.exit(0);
  }
}

main().catch((err) => {
  console.error('Test lỗi:', err);
  process.exit(1);
});
