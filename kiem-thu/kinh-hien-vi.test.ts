/**
 * Test Kính hiển vi quang học (OL3D-EQP-MIC-0001) — KIEN-THUC-KINH-HIEN-VI.md.
 * Chạy bằng: npx tsx kiem-thu/kinh-hien-vi.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Gồm 4 tầng:
 *  A. Test thuần microscopeOptics.ts: 4 vật kính đúng thứ tự + nhỏ nhất mặc
 *     định, độ phóng đại tổng = thị kính 10x × vật kính, bước ốc to ≠ ốc nhỏ,
 *     lấy nét làm thay đổi độ nét, 100x không dầu mờ / có dầu nét, lau kính
 *     hết dầu, đèn bật/tắt + độ sáng + màn chắn, thư viện tiêu bản NST + hành,
 *     lam kính 25.4 × 76.2 mm, tụ quang NA 0.65, góc thị kính 45°.
 *  B. Test model thật (ProceduralLabModels): mâm 4 vật kính đúng màu vành,
 *     thị kính nghiêng 45°, đèn LED + tụ quang + màn chắn + cánh tay cong,
 *     2 núm lấy nét riêng, bàn kính + kẹp + lam kính chuẩn, xoay mâm / đèn /
 *     núm / nâng hạ bàn kính theo instanceState.
 *  C. Catalog + hồ sơ + BehaviorRegistry: số liệu thống nhất (chỉ
 *     110×245×145 mm / 1450 g, không còn 160×195×295 / 2,4 kg), khai
 *     capability opticalFocus khớp registry, không còn trường ĐCNN trống.
 *  D. Kiểm tra file: không còn chuỗi số liệu cũ trong hồ sơ kính hiển vi.
 *
 * Nguyên tắc môi trường tự do: các kiểm tra chỉ xác minh HIỆN TƯỢNG
 * (mờ khi thiếu dầu / tối khi tắt đèn / nhòe khi chưa nét), không có
 * bước hướng dẫn hay khóa bước nào trong code được test.
 */

import * as THREE from 'three';
import * as fs from 'node:fs';

// --- Shim DOM tối thiểu cho builder (texture canvas) — chỉ dùng trong test Node. ---
function installDomShim(): void {
  const ctxProxy = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === 'canvas') return undefined;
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

import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import {
  EQUIPMENT_FUNCTIONAL_AND_ENV_AUDITS,
  MULTI_SOURCE_EQUIPMENT_DOSSIERS,
} from '../src/du-lieu/ho-so-dung-cu-da-nguon';
import type { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';
import {
  MICROSCOPE_CONDENSER_NA,
  MICROSCOPE_COARSE_DEFAULT,
  MICROSCOPE_COARSE_STEP,
  MICROSCOPE_DIMS_MM,
  MICROSCOPE_EYEPIECE_MAG,
  MICROSCOPE_EYEPIECE_TILT_RAD,
  MICROSCOPE_FINE_DEFAULT,
  MICROSCOPE_FINE_STEP,
  MICROSCOPE_OBJECTIVE_RING_COLORS,
  MICROSCOPE_OBJECTIVES,
  MICROSCOPE_SHARP_BLUR_PX_MAX,
  MICROSCOPE_SLIDE_IMAGE_SCALE,
  MICROSCOPE_SLIDE_MM,
  MICROSCOPE_SLIDES,
  MICROSCOPE_SMALLEST_OBJECTIVE,
  eyepieceImageFilter,
  focusBlurPx,
  getMicroscopeSlide,
  objectiveTurretAngleRad,
  totalBlurPx,
  totalMagnification,
} from '../src/nghiep-vu/quang-hoc-kinh-hien-vi';
import { BEHAVIOR_DEFINITIONS } from '../src/phong-lab-3d/so-dang-ky-hanh-vi';
import { OpenLabAssetLoader } from '../src/phong-lab-3d/bo-nap-tai-san-3d';
import {
  applyInstanceStateToObject3D,
  buildProceduralEquipmentGroup,
} from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';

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

function fakeMicroscopeInstance(
  state: Record<string, unknown>,
): SceneInstance {
  return {
    instanceId: 'mic-test-1',
    instanceState: {
      magnification: 4,
      microscopeSlideId: 'nst',
      microscopeOilOnSlide: false,
      microscopeLensOily: false,
      microscopeLampOn: true,
      microscopeLampBrightness: 80,
      microscopeDiaphragm: 70,
      microscopeCoarseFocus: MICROSCOPE_COARSE_DEFAULT,
      microscopeFineFocus: MICROSCOPE_FINE_DEFAULT,
      ...state,
    },
  } as unknown as SceneInstance;
}

/** Lấy độ sáng (brightness) trong chuỗi filter CSS của khung ngắm. */
function filterBrightness(filter: string): number {
  const m = /brightness\(([0-9.]+)\)/.exec(filter);
  return m ? Number(m[1]) : Number.NaN;
}

// ---------------------------------------------------------------------------
// A. Logic quang học thuần
// ---------------------------------------------------------------------------
function testOptics(): void {
  console.log('== A. Quang học thuần (microscopeOptics.ts) ==');

  check(
    'A1a Có đúng 4 vật kính, đúng thứ tự 4x → 10x → 40x → 100x',
    MICROSCOPE_OBJECTIVES.length === 4 &&
      MICROSCOPE_OBJECTIVES[0] === 4 &&
      MICROSCOPE_OBJECTIVES[1] === 10 &&
      MICROSCOPE_OBJECTIVES[2] === 40 &&
      MICROSCOPE_OBJECTIVES[3] === 100,
    `got ${JSON.stringify(MICROSCOPE_OBJECTIVES)}`,
  );
  check(
    'A1b Vật kính nhỏ nhất mặc định là 4x (không phải 40x)',
    MICROSCOPE_SMALLEST_OBJECTIVE === 4,
  );

  check(
    'A2a Độ phóng đại tổng: 4x → 40x',
    totalMagnification(4) === 40,
  );
  check(
    'A2b Độ phóng đại tổng: 10x → 100x',
    totalMagnification(10) === 100,
  );
  check(
    'A2c Độ phóng đại tổng: 40x → 400x',
    totalMagnification(40) === 400,
  );
  check(
    'A2d Độ phóng đại tổng: 100x → 1000x (thị kính 10x × vật kính)',
    totalMagnification(100) === 1000 &&
      MICROSCOPE_EYEPIECE_MAG === 10,
  );

  check(
    'A3a Bước ốc to (5) khác bước ốc nhỏ (0,5) — ốc to nhảy nhiều hơn',
    MICROSCOPE_COARSE_STEP === 5 &&
      MICROSCOPE_FINE_STEP === 0.5 &&
      MICROSCOPE_COARSE_STEP > MICROSCOPE_FINE_STEP,
  );
  check(
    'A3b Ốc to mặc định 20 + ốc nhỏ 0: chưa nét (học sinh tự lấy nét)',
    focusBlurPx(MICROSCOPE_COARSE_DEFAULT, MICROSCOPE_FINE_DEFAULT) > 0.15,
    `blur=${focusBlurPx(MICROSCOPE_COARSE_DEFAULT, MICROSCOPE_FINE_DEFAULT)}`,
  );

  check(
    'A4a Lấy nét đúng điểm (ốc to 50 + ốc nhỏ 0) thì ảnh nét (nhòe = 0)',
    focusBlurPx(50, 0) === 0,
  );
  check(
    'A4b Lấy nét sai thì ảnh nhòe, càng xa điểm nét càng nhòe',
    focusBlurPx(20, 0) > focusBlurPx(40, 0) &&
      focusBlurPx(40, 0) > focusBlurPx(50, 0),
    `20→${focusBlurPx(20, 0)}, 40→${focusBlurPx(40, 0)}, 50→${focusBlurPx(50, 0)}`,
  );
  check(
    'A4c Ốc nhỏ chỉnh tinh: +0,5 giảm nhòe từng chút khi ốc to còn lệch',
    focusBlurPx(20, 0.5) < focusBlurPx(20, 0) &&
      focusBlurPx(20, 0.5) > focusBlurPx(20, 1),
  );
  // Đợt 3 (Preview vòng 2): cửa sổ nét cũ chỉ có đúng 3 tổ hợp chạm
  // tới được (45+5, 50+0, 55−5) và độ dốc nhòe quá nông (0,08 px) nên
  // học sinh xoay núm mà ảnh gần như không đổi, tưởng núm hỏng.
  // Cửa sổ mới |tổng − 50| ≤ 3 (ngưỡng 0,66 px) có 53 tổ hợp chạm được
  // (ốc to 40/45/50/55/60 kết hợp ốc nhỏ trong tầm); độ dốc 0,22 px
  // khiến mặc định nhòe rõ 6,6 px và càng vặn về gần điểm nét càng
  // thấy ảnh nét dần lên.
  const sharpCombos: Array<[number, number]> = [];
  for (const coarse of [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100]) {
    for (let fine = -10; fine <= 10; fine += 0.5) {
      if (focusBlurPx(coarse, fine) <= MICROSCOPE_SHARP_BLUR_PX_MAX) {
        sharpCombos.push([coarse, fine]);
      }
    }
  }
  check(
    'A4d Cửa sổ nét chạm tới được: 53 tổ hợp ốc cho ảnh rõ (không chỉ 3)',
    sharpCombos.length === 53,
    `got ${sharpCombos.length}`,
  );
  check(
    'A4e Mặc định (20, 0) nhòe rõ 6,6 px — xoay núm về gần điểm nét thì ảnh nét dần thấy rõ',
    focusBlurPx(20, 0) === 6.6 &&
      focusBlurPx(30, 0) === 4.4 &&
      focusBlurPx(45, 0) === 1.1 &&
      focusBlurPx(45, 2) === 0.66 &&
      focusBlurPx(45, 5) === 0,
    `20→${focusBlurPx(20, 0)}, 30→${focusBlurPx(30, 0)}, 45→${focusBlurPx(45, 0)}, 45+2→${focusBlurPx(45, 2)}, 45+5→${focusBlurPx(45, 5)}`,
  );
  const viewportSrc = fs.readFileSync(
    'src/phong-lab-3d/khung-nhin-phong-lab-3d.tsx',
    'utf8',
  );
  check(
    'A4f Nhãn "Ảnh rõ / Ảnh mờ" trong khung thị kính dùng chung ngưỡng MICROSCOPE_SHARP_BLUR_PX_MAX (không còn số 0,15 cứng)',
    viewportSrc.includes('MICROSCOPE_SHARP_BLUR_PX_MAX') &&
      !/blurPx <= 0\.15/.test(viewportSrc),
  );

  const sharp100 = totalBlurPx({
    coarse: 50,
    fine: 0,
    objectiveMag: 100,
    oilOnSlide: true,
    lensOily: false,
  });
  const blurry100NoOil = totalBlurPx({
    coarse: 50,
    fine: 0,
    objectiveMag: 100,
    oilOnSlide: false,
    lensOily: false,
  });
  check(
    'A5a Vật kính 100x không dầu soi thì ảnh mờ (nhòe 2,5 px)',
    blurry100NoOil === 2.5,
    `blur=${blurry100NoOil}`,
  );
  check(
    'A5b Vật kính 100x có dầu soi thì ảnh nét (nhòe = 0)',
    sharp100 === 0,
    `blur=${sharp100}`,
  );
  check(
    'A5c Vật kính 40x không cần dầu vẫn nét (dầu chỉ cần ở 100x)',
    totalBlurPx({
      coarse: 50,
      fine: 0,
      objectiveMag: 40,
      oilOnSlide: false,
      lensOily: false,
    }) === 0,
  );

  const smudged40 = totalBlurPx({
    coarse: 50,
    fine: 0,
    objectiveMag: 40,
    oilOnSlide: false,
    lensOily: true,
  });
  const wiped40 = totalBlurPx({
    coarse: 50,
    fine: 0,
    objectiveMag: 40,
    oilOnSlide: false,
    lensOily: false,
  });
  check(
    'A6a Kính còn dính dầu sau khi dùng 100x thì ảnh nhòe (1,2 px) ở vật kính khác',
    smudged40 === 1.2,
    `blur=${smudged40}`,
  );
  check(
    'A6b Lau kính bằng giấy lau kính: hết dính dầu, ảnh nét lại',
    wiped40 === 0,
    `blur=${wiped40}`,
  );

  const lampOff = eyepieceImageFilter({
    lampOn: false,
    lampBrightness: 80,
    diaphragm: 100,
    blurPx: 0,
  });
  const lampDim = eyepieceImageFilter({
    lampOn: true,
    lampBrightness: 0,
    diaphragm: 100,
    blurPx: 0,
  });
  const lampBright = eyepieceImageFilter({
    lampOn: true,
    lampBrightness: 100,
    diaphragm: 100,
    blurPx: 0,
  });
  check(
    'A7a Tắt đèn: trường nhìn tối hẳn (brightness 0,12)',
    filterBrightness(lampOff) === 0.12,
    lampOff,
  );
  check(
    'A7b Bật đèn: tăng độ sáng làm ảnh sáng hơn',
    filterBrightness(lampBright) > filterBrightness(lampDim),
    `0%→${filterBrightness(lampDim)}, 100%→${filterBrightness(lampBright)}`,
  );
  check(
    'A7c Màn chắn khép làm ảnh tối hơn (diaphragm 0 < 100)',
    filterBrightness(
      eyepieceImageFilter({
        lampOn: true,
        lampBrightness: 100,
        diaphragm: 0,
        blurPx: 0,
      }),
    ) < filterBrightness(lampBright),
  );
  check(
    'A7d Độ nhòe đưa vào filter CSS dạng blur(px)',
    eyepieceImageFilter({
      lampOn: true,
      lampBrightness: 80,
      diaphragm: 70,
      blurPx: 2.5,
    }).includes('blur(2.5px)'),
  );

  check(
    'A8a Thư viện tiêu bản có NST + biểu bì vảy hành',
    MICROSCOPE_SLIDES.length === 2 &&
      MICROSCOPE_SLIDES.some((s) => s.id === 'nst') &&
      MICROSCOPE_SLIDES.some((s) => s.id === 'onion'),
  );
  check(
    'A8b Hai tiêu bản dùng ảnh khác nhau',
    getMicroscopeSlide('nst').image !== getMicroscopeSlide('onion').image,
  );
  check(
    'A8c Ảnh mẫu phóng to dần theo vật kính (4x < 10x < 40x < 100x)',
    MICROSCOPE_SLIDE_IMAGE_SCALE[4] <
      MICROSCOPE_SLIDE_IMAGE_SCALE[10] &&
      MICROSCOPE_SLIDE_IMAGE_SCALE[10] <
        MICROSCOPE_SLIDE_IMAGE_SCALE[40] &&
      MICROSCOPE_SLIDE_IMAGE_SCALE[40] <
        MICROSCOPE_SLIDE_IMAGE_SCALE[100],
  );
  check(
    'A8d Tiêu bản lạ trả về NST mặc định (không vỡ khung ngắm)',
    getMicroscopeSlide('khong-co').id === 'nst',
  );

  check(
    'A9a Lam kính chuẩn 25,4 × 76,2 × 1,1 mm',
    MICROSCOPE_SLIDE_MM.width === 25.4 &&
      MICROSCOPE_SLIDE_MM.length === 76.2 &&
      MICROSCOPE_SLIDE_MM.thickness === 1.1,
  );
  check(
    'A9b Tụ quang NA 0,65',
    MICROSCOPE_CONDENSER_NA === 0.65,
  );
  check(
    'A9c Góc nghiêng ống thị kính 45° (π/4 rad)',
    approx(MICROSCOPE_EYEPIECE_TILT_RAD, Math.PI / 4),
    `rad=${MICROSCOPE_EYEPIECE_TILT_RAD}`,
  );
  check(
    'A9d Kích thước kính thống nhất: 110 × 245 × 145 mm, 1450 g',
    MICROSCOPE_DIMS_MM.width === 110 &&
      MICROSCOPE_DIMS_MM.height === 245 &&
      MICROSCOPE_DIMS_MM.depth === 145 &&
      MICROSCOPE_DIMS_MM.massG === 1450,
  );
  check(
    'A9e Góc mâm vật kính: 4 vị trí cách nhau 90° (4x = 0°, 100x = 270°)',
    approx(objectiveTurretAngleRad(4), 0) &&
      approx(objectiveTurretAngleRad(10), Math.PI / 2) &&
      approx(objectiveTurretAngleRad(40), Math.PI) &&
      approx(objectiveTurretAngleRad(100), (3 * Math.PI) / 2),
  );
}

// ---------------------------------------------------------------------------
// B. Model 3D thật
// ---------------------------------------------------------------------------
function testModel(): void {
  console.log('== B. Model 3D thật (ProceduralLabModels) ==');
  const asset = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.assetId === 'OL3D-EQP-MIC-0001',
  );
  if (!asset) {
    check('B0 Catalog có mục OL3D-EQP-MIC-0001', false);
    return;
  }
  const group = buildProceduralEquipmentGroup(asset, false);

  const turret = group.getObjectByName('plunger');
  const objectives =
    turret?.children.filter(
      (c) =>
        c instanceof THREE.Mesh &&
        c.geometry instanceof THREE.CylinderGeometry &&
        approx(c.geometry.parameters.radiusTop, 0.005),
    ) ?? [];
  check(
    'B1a Mâm xoay có đúng 4 vật kính',
    objectives.length === 4,
    `got ${objectives.length}`,
  );
  const ringColors = objectives.map(
    (o) =>
      ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).color
        .getHex(),
  );
  check(
    'B1b Vành vật kính đúng màu chuẩn (4x đỏ, 10x vàng, 40x xanh, 100x trắng)',
    MICROSCOPE_OBJECTIVES.every((mag) =>
      ringColors.includes(MICROSCOPE_OBJECTIVE_RING_COLORS[mag]),
    ),
    `colors=${ringColors.map((c) => c.toString(16)).join(',')}`,
  );

  const eyepiece = group.getObjectByName('eyepiece_tube');
  check(
    'B2a Thị kính nghiêng đúng 45° (rotation.x = π/4)',
    eyepiece !== undefined && approx(eyepiece.rotation.x, Math.PI / 4),
    `rotation.x=${eyepiece?.rotation.x}`,
  );
  check(
    'B2b Cánh tay cong chữ C có trong model',
    group.getObjectByName('c_arm') !== undefined,
  );

  check(
    'B3a Có đèn LED (microscope_lamp)',
    group.getObjectByName('microscope_lamp') !== undefined,
  );
  check(
    'B3b Có tụ quang (condenser) + màn chắn (diaphragm)',
    group.getObjectByName('condenser') !== undefined &&
      group.getObjectByName('diaphragm') !== undefined,
  );
  check(
    'B3c Có 2 núm lấy nét riêng: ốc to (coarse_knob) + ốc nhỏ (fine_knob)',
    group.getObjectByName('coarse_knob') !== undefined &&
      group.getObjectByName('fine_knob') !== undefined,
  );
  check(
    'B3d Ốc to lớn hơn ốc nhỏ (đường kính khác nhau)',
    (() => {
      const coarse = group.getObjectByName(
        'coarse_knob',
      ) as THREE.Mesh | undefined;
      const fine = group.getObjectByName(
        'fine_knob',
      ) as THREE.Mesh | undefined;
      if (!coarse || !fine) return false;
      const coarseR = (coarse.geometry as THREE.CylinderGeometry).parameters
        .radiusTop;
      const fineR = (fine.geometry as THREE.CylinderGeometry).parameters
        .radiusTop;
      return coarseR > fineR;
    })(),
  );

  const stage = group.getObjectByName('stage');
  check(
    'B4a Có bàn kính (stage) với 2 kẹp giữ tiêu bản',
    stage !== undefined &&
      group.getObjectByName('slide_clip_l') !== undefined &&
      group.getObjectByName('slide_clip_r') !== undefined,
  );
  check(
    'B4b Lam kính trên bàn đúng chuẩn 76,2 × 25,4 mm',
    (() => {
      if (!stage) return false;
      const slide = stage.children.find(
        (c) =>
          c instanceof THREE.Mesh &&
          c.geometry instanceof THREE.BoxGeometry &&
          approx(c.geometry.parameters.width, 0.0762) &&
          approx(c.geometry.parameters.depth, 0.0254),
      );
      return slide !== undefined;
    })(),
  );

  // Áp dụng instanceState: xoay mâm, đèn, núm, nâng/hạ bàn kính.
  const g4 = buildProceduralEquipmentGroup(asset, false);
  applyInstanceStateToObject3D(
    g4,
    fakeMicroscopeInstance({ magnification: 4 }),
    asset,
  );
  const turret4 = g4.getObjectByName('plunger');
  check(
    'B5a Mặc định 4x: mâm ở góc 0°',
    turret4 !== undefined && approx(turret4.rotation.y, 0),
    `rotation.y=${turret4?.rotation.y}`,
  );
  const g40 = buildProceduralEquipmentGroup(asset, false);
  applyInstanceStateToObject3D(
    g40,
    fakeMicroscopeInstance({ magnification: 40 }),
    asset,
  );
  const turret40 = g40.getObjectByName('plunger');
  check(
    'B5b Xoay sang 40x: mâm quay 180°',
    turret40 !== undefined && approx(turret40.rotation.y, Math.PI),
    `rotation.y=${turret40?.rotation.y}`,
  );

  const gLampOff = buildProceduralEquipmentGroup(asset, false);
  applyInstanceStateToObject3D(
    gLampOff,
    fakeMicroscopeInstance({ microscopeLampOn: false }),
    asset,
  );
  const lampOffMesh = gLampOff.getObjectByName(
    'microscope_lamp',
  ) as THREE.Mesh | undefined;
  const lampOffIntensity = (
    lampOffMesh?.material as THREE.MeshStandardMaterial | undefined
  )?.emissiveIntensity;
  const gLampOn = buildProceduralEquipmentGroup(asset, false);
  applyInstanceStateToObject3D(
    gLampOn,
    fakeMicroscopeInstance({
      microscopeLampOn: true,
      microscopeLampBrightness: 100,
    }),
    asset,
  );
  const lampOnMesh = gLampOn.getObjectByName(
    'microscope_lamp',
  ) as THREE.Mesh | undefined;
  const lampOnIntensity = (
    lampOnMesh?.material as THREE.MeshStandardMaterial | undefined
  )?.emissiveIntensity;
  check(
    'B6a Tắt đèn: đèn LED tắt (emissive ≈ 0,02)',
    lampOffIntensity !== undefined && approx(lampOffIntensity, 0.02),
    `intensity=${lampOffIntensity}`,
  );
  check(
    'B6b Bật đèn 100%: đèn LED sáng hơn hẳn đèn tắt',
    lampOnIntensity !== undefined &&
      lampOffIntensity !== undefined &&
      lampOnIntensity > lampOffIntensity * 10,
    `on=${lampOnIntensity}, off=${lampOffIntensity}`,
  );

  const gFocus = buildProceduralEquipmentGroup(asset, false);
  applyInstanceStateToObject3D(
    gFocus,
    fakeMicroscopeInstance({
      microscopeCoarseFocus: 50,
      microscopeFineFocus: 0,
    }),
    asset,
  );
  const stageSharp = gFocus.getObjectByName('stage');
  const gBlur = buildProceduralEquipmentGroup(asset, false);
  applyInstanceStateToObject3D(
    gBlur,
    fakeMicroscopeInstance({
      microscopeCoarseFocus: 20,
      microscopeFineFocus: 0,
    }),
    asset,
  );
  const stageBlur = gBlur.getObjectByName('stage');
  check(
    'B7a Bàn kính nâng/hạ theo lấy nét (điểm nét 50 cao hơn khi chưa nét 20)',
    stageSharp !== undefined &&
      stageBlur !== undefined &&
      stageSharp.position.y > stageBlur.position.y,
    `sharp=${stageSharp?.position.y}, blur=${stageBlur?.position.y}`,
  );
  const coarseKnob = gFocus.getObjectByName('coarse_knob');
  const fineKnob = gFocus.getObjectByName('fine_knob');
  check(
    'B7b Núm lấy nét xoay theo vị trí ốc to / ốc nhỏ',
    coarseKnob !== undefined &&
      fineKnob !== undefined &&
      approx(coarseKnob.rotation.x, Math.PI) && // 50/100 × 2π = π
      approx(fineKnob.rotation.x, 0), // 0/10 × 2π = 0
    `coarse=${coarseKnob?.rotation.x}, fine=${fineKnob?.rotation.x}`,
  );
}

// ---------------------------------------------------------------------------
// C. Catalog + hồ sơ + BehaviorRegistry
// ---------------------------------------------------------------------------
function testCatalog(): void {
  console.log('== C. Catalog + hồ sơ + BehaviorRegistry ==');
  const asset = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.assetId === 'OL3D-EQP-MIC-0001',
  );
  check('C1a Catalog có mục OL3D-EQP-MIC-0001', asset !== undefined);
  if (!asset) return;

  check(
    'C1b Tên catalog ghi đủ 4 vật kính (4x, 10x, 40x, 100x)',
    asset.name.vi.includes('4x') &&
      asset.name.vi.includes('10x') &&
      asset.name.vi.includes('40x') &&
      asset.name.vi.includes('100x'),
    asset.name.vi,
  );
  check(
    'C1c Kích thước catalog: 110 × 245 × 145 mm (không phải 160×195×295)',
    asset.geometry.boundingBoxM.width === 0.11 &&
      asset.geometry.boundingBoxM.height === 0.245 &&
      asset.geometry.boundingBoxM.depth === 0.145 &&
      asset.geometry.dimensions.widthOrDiameter.value === 110 &&
      asset.geometry.dimensions.height.value === 245 &&
      asset.geometry.dimensions.depth?.value === 145,
  );
  check(
    'C1d Khối lượng catalog: 1450 g (không phải 2,4 kg)',
    asset.scientificProperties.referenceMass?.value === 1450,
    `got ${asset.scientificProperties.referenceMass?.value}`,
  );
  check(
    'C1e Khoảng phóng đại tổng: 40x – 1000x',
    asset.measurementMetadata.rangeMin?.value === 40 &&
      asset.measurementMetadata.rangeMax?.value === 1000,
  );
  check(
    'C1f Mâm xoay 4 vật kính có trong namedNodes, thị kính nghiêng 45°',
    asset.geometry.namedNodes.some((n) =>
      n.description.includes('4 vật kính'),
    ) &&
      asset.geometry.namedNodes.some((n) =>
        n.description.includes('45°'),
      ),
  );
  check(
    'C1g Hướng dẫn dùng ghi vật kính nhỏ nhất 4x trước',
    asset.textbookRef?.usageGuidelines.includes('4x (nhỏ nhất)') ?? false,
  );

  const cap = asset.capabilities.find((c) => c.id === 'opticalFocus');
  check(
    'C2a Catalog khai opticalFocus = implemented',
    cap !== undefined && cap.state === 'implemented',
  );
  check(
    'C2b Kính gắn behavior bhv-optical-focal',
    asset.behaviorIds.includes('bhv-optical-focal'),
  );
  const bhv = BEHAVIOR_DEFINITIONS['bhv-optical-focal'];
  check(
    'C2c Registry: bhv-optical-focal = implemented (khớp khai capability)',
    bhv !== undefined &&
      bhv.implementationState === 'implemented' &&
      bhv.supportedCapabilities.includes('opticalFocus'),
  );

  const dossier = MULTI_SOURCE_EQUIPMENT_DOSSIERS['OL3D-EQP-MIC-0001'];
  check('C3a Có hồ sơ đa nguồn cho MIC-0001', dossier !== undefined);
  if (dossier) {
    const text = JSON.stringify(dossier);
    check(
      'C3b Hồ sơ: chỉ 110×245×145 mm, không còn 160×195×295',
      text.includes('110 × 245 × 145') && !text.includes('160 × 195 × 295'),
    );
    check(
      'C3c Hồ sơ: chỉ 1450 g, không còn 2,4 kg',
      text.includes('1450 g') && !text.includes('2,4 kg'),
    );
    check(
      'C3d Hồ sơ: lam kính 25.4 × 76.2 mm',
      text.includes('25.4 × 76.2'),
    );
    check(
      'C3e Hồ sơ: 4 vật kính, không còn "2 bước" mâu thuẫn',
      text.includes('4 Vật kính') && !text.includes('2 bước'),
    );
  }
  const audit =
    EQUIPMENT_FUNCTIONAL_AND_ENV_AUDITS['OL3D-EQP-MIC-0001'];
  check(
    'C3f Hồ sơ kiểm tra chức năng: 4 vật kính (không còn "3 vật kính")',
    audit !== undefined &&
      JSON.stringify(audit).includes('4 vật kính') &&
      !JSON.stringify(audit).includes('3 vật kính'),
  );

  // ĐCNN trống: thiết bị đo không có leastCount thì không được in "ĐCNN:" trống.
  // (Sửa ở EquipmentRealPhotoView: chỉ in ĐCNN khi có leastCount.)
  const photoViewSrc = fs.readFileSync(
    new URL(
      '../src/giao-dien/chung/khung-nhin-anh-that-thiet-bi.tsx',
      import.meta.url,
    ),
    'utf8',
  );
  check(
    'C4a Nhãn ĐCNN chỉ in khi có leastCount (không còn "ĐCNN:" trống)',
    photoViewSrc.includes('leastCount ? `, ĐCNN:') &&
      !photoViewSrc.includes("leastCount?.value ?? ''"),
  );
}

// ---------------------------------------------------------------------------
// D. Quét file: không còn số liệu cũ
// ---------------------------------------------------------------------------
function testStaleNumbers(): void {
  console.log('== D. Quét file: không còn số liệu cũ ==');
  const dossierSrc = fs.readFileSync(
    new URL(
      '../src/du-lieu/ho-so-dung-cu-da-nguon.ts',
      import.meta.url,
    ),
    'utf8',
  );
  check(
    'D1a Hồ sơ: không còn chuỗi "160 × 195 × 295"',
    !dossierSrc.includes('160 × 195 × 295'),
  );
  check(
    'D1b Hồ sơ: không còn chuỗi "2,4 kg"',
    !dossierSrc.includes('2,4 kg'),
  );
  const catalogSrc = fs.readFileSync(
    new URL('../src/du-lieu/danh-muc-dung-cu.ts', import.meta.url),
    'utf8',
  );
  const micStart = catalogSrc.indexOf("'OL3D-EQP-MIC-0001'");
  const micEnd = catalogSrc.indexOf("'OL3D-EQP-", micStart + 20);
  const micEntry =
    micStart >= 0
      ? catalogSrc.slice(micStart, micEnd > 0 ? micEnd : undefined)
      : '';
  check(
    'D2a Entry MIC-0001 trong catalog: không còn số liệu cũ',
    micEntry.length > 0 &&
      !micEntry.includes('160 × 195 × 295') &&
      !micEntry.includes('2,4 kg'),
  );
}

/**
 * E. Lỗi Preview 05/12/2026 — kính hiển vi không dựng được / thiếu nút:
 *    (1) xương lỗi clone làm đứt vòng đồng bộ nên kính đặt sau xương
 *    không bao giờ được dựng (thấy "tấm trắng phẳng" là nắp ổ điện sàn,
 *    không phải kính); loader phải dựng được kính độc lập.
 *    (2) Thanh điều khiển trên bàn chỉ có 3 nút cứng 10×/40×/100×, nút
 *    40× lúc nào cũng sáng; mặc định sinh ra là 40× thay vì 4×.
 *    (3) Chữ "3 vật kính" mâu thuẫn với tên nhóm "4x, 10x, 40x, 100x".
 *    (4) Thị kính chỉ mở bằng cách bấm vào mô hình 3D (mô hình chưa
 *    dựng thì không mở được) — cần có nút trên thanh điều khiển.
 */
async function testPreviewFixes(): Promise<void> {
  console.log('E. Lỗi Preview 05/12 — kính dựng được + đủ 4 vật kính + mặc định 4×');
  const loader = new OpenLabAssetLoader();
  const micAsset = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.assetId === 'OL3D-EQP-MIC-0001',
  );
  check('E1a Có mục kính OL3D-EQP-MIC-0001', micAsset !== undefined);
  if (micAsset) {
    const loaded1 = await loader.loadInstanceMesh(micAsset);
    let meshes = 0;
    const names = new Set<string>();
    loaded1.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes += 1;
      if (o.name) names.add(o.name);
    });
    const box = new THREE.Box3().setFromObject(loaded1.root);
    const size = new THREE.Vector3();
    box.getSize(size);
    check(
      'E1b Loader dựng được kính: 22 mesh, cao 0,245 m, đứng trên bàn (y ≥ 0)',
      meshes === 22 &&
        Math.abs(size.y - 0.245) < 0.005 &&
        box.min.y >= -0.001,
      `meshes=${meshes} height=${size.y.toFixed(3)} minY=${box.min.y.toFixed(3)}`,
    );
    check(
      'E1c Đủ nút đặt tên: vật kính, thị kính, 2 núm lấy nét, đèn, bàn kính',
      ['plunger', 'eyepiece_tube', 'coarse_knob', 'fine_knob',
        'microscope_lamp', 'stage', 'c_arm'].every((n) => names.has(n)),
      `names=${[...names].sort().join(',')}`,
    );
    const loaded2 = await loader.loadInstanceMesh(micAsset);
    check(
      'E1d Lần load thứ hai vẫn dựng được (không phụ thuộc thứ tự/xương)',
      loaded2.root !== loaded1.root,
    );
  }

  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  const conditionalDefaults = (
    appSrc.match(/optical-microscope' \? 4 : 40/g) ?? []
  ).length;
  check(
    'E2a Mặc định sinh kính là 4× (nhỏ nhất), dụng cụ khác vẫn 40× — đủ 2 chỗ spawn',
    conditionalDefaults === 2,
    `got ${conditionalDefaults}`,
  );
  check(
    'E2b Không còn chỗ spawn nào đặt cứng magnification: 40 cho mọi món',
    !/magnification: 40,/.test(appSrc),
  );

  const viewportSrc = fs.readFileSync(
    'src/phong-lab-3d/khung-nhin-phong-lab-3d.tsx',
    'utf8',
  );
  check(
    'E3a Thanh điều khiển trên bàn có nút 4× (không chỉ 10×/40×/100×)',
    viewportSrc.includes("'microscope-4x'"),
  );
  check(
    'E3b Thanh điều khiển có nút mở thị kính (không chỉ bấm vào mô hình 3D)',
    viewportSrc.includes('Nhìn qua thị kính') &&
      viewportSrc.includes('enterMicroscopeEyepieceView('),
  );
  check(
    'E3c Nút vật kính sáng theo đúng vật kính đang dùng (so với instanceState)',
    viewportSrc.includes(
      '(activeInstance.instanceState.magnification ?? 4) ===',
    ),
  );
  check(
    'E3d Trục quang thị kính dùng đúng góc nghiêng 45° (không còn hằng 0.55 cũ)',
    viewportSrc.includes('MICROSCOPE_EYEPIECE_TILT_RAD') &&
      !viewportSrc.includes('Math.cos(0.55)'),
  );

  const no3Objectives = (file: string): boolean =>
    !fs.readFileSync(file, 'utf8').includes('3 vật kính');
  check(
    'E4a Không còn chữ "3 vật kính" trong mạng nơ-ron',
    no3Objectives('src/nghiep-vu/mang-no-ron.ts'),
  );
  check(
    'E4b Không còn chữ "3 vật kính" trong chú thích ảnh thiết bị',
    no3Objectives('src/phong-lab-3d/bo-dieu-khien-xem-truoc-anh-dung-cu.ts'),
  );
  const topologySrc = fs.readFileSync(
    'src/nghiep-vu/mang-no-ron.ts',
    'utf8',
  );
  check(
    'E4e Node mạng nơ-ron ghi đúng 4 vật kính + dải phóng đại 40×..1000×',
    topologySrc.includes('4 vật kính DIN') &&
      topologySrc.includes('Mâm 4 vật kính 4x, 10x, 40x, 100x') &&
      topologySrc.includes('40x..1000x'),
  );
}

async function main(): Promise<void> {
  testOptics();
  testModel();
  testCatalog();
  testStaleNumbers();
  await testPreviewFixes();
  console.log(`\nmicroscope: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
