import * as THREE from 'three';
import { CircuitTerminalId } from '../nghiep-vu/dong-co-giai-mach-dien';
import { SceneInstance } from '../nghiep-vu/kieu-du-lieu';
import { computeSimulatedInstrumentReading } from '../nghiep-vu/sai-so-do-luong';

// =============================================================================
// Bộ nhớ đệm CanvasTexture cấp module — tránh tạo lại canvas & rò rỉ GPU
// =============================================================================
const textureCache = new Map<string, THREE.CanvasTexture>();

function getCachedTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  anisotropy = 16,
): THREE.CanvasTexture {
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.userData.__sharedCache = true;
  textureCache.set(key, tex);
  return tex;
}

// =============================================================================
// 1. PIN ĐẠI CON Ó 1.5V (PINACO R20 / UM-1 / D-Size) — chuẩn ảnh pin_4835ef48
// =============================================================================
function createConOBatteryTexture(): THREE.CanvasTexture {
  return getCachedTexture('con-o-battery-wrap-v2', 1024, 512, (ctx, w, h) => {
    // Vỏ vàng óng đặc trưng PINACO CON Ó
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#d99a08');
    grad.addColorStop(0.25, '#f2b705');
    grad.addColorStop(0.5, '#fcd31a');
    grad.addColorStop(0.75, '#f2b705');
    grad.addColorStop(1, '#d99a08');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Viền đen + đỏ mảnh ở hai mép vỏ
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, w, 22);
    ctx.fillRect(0, h - 38, w, 38);

    // Khối chữ nhật đen dọc giữa thân (thông số R20 - UM1 - D Size - 1.5V)
    // Đặt quanh u = 0.5 (x ≈ 512) để hướng thẳng lên trên khi đặt nằm ngang
    const panelX = 435;
    const panelW = 154;
    ctx.fillStyle = '#141518';
    ctx.fillRect(panelX, 22, panelW, h - 60);

    // Chữ CON Ó lớn bên trái panel (xoay dọc theo thân pin)
    ctx.save();
    ctx.translate(345, 256);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#141518';
    ctx.font = '900 72px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CON O', 0, -6);

    // Chấm đỏ trên chữ Ó & huy hiệu cánh chim đỏ
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(82, -6, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#141518';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText('SINCE 1954', 0, 42);
    ctx.restore();

    // Thông số trắng trong bảng đen giữa
    ctx.save();
    ctx.translate(512, 240);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('R20 - UM1 - D Size - 1.5V', 0, -24);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('0% THUY NGAN & CADIMI', 0, 14);
    ctx.restore();

    // Phần chữ PINACO bên phải bảng đen
    ctx.save();
    ctx.translate(642, 240);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#141518';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('San pham cua PINACO', 0, -14);
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('SAN XUAT TAI VIET NAM', 0, 18);
    ctx.restore();

    // Dấu cực (+) tròn đen ở gần đầu trên (y nhỏ = -Z) và (-) gần đáy (+Z)
    ctx.fillStyle = '#141518';
    ctx.beginPath();
    ctx.arc(640, 74, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fcd31a';
    ctx.font = '900 30px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', 640, 75);

    ctx.fillStyle = '#141518';
    ctx.beginPath();
    ctx.arc(640, h - 82, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fcd31a';
    ctx.fillText('-', 640, h - 82);

    // Mặt sau pin cũng có nhãn phụ để xoay góc nào vẫn đẹp
    ctx.save();
    ctx.translate(150, 256);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#141518';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PINACO 1.5V R20', 0, 0);
    ctx.restore();
  });
}

export function buildSingleConOBatteryUnit(name = 'dc_con_o_battery'): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const r = 0.0155;
  const len = 0.056;
  const centerY = r + 0.0005; // 0.016m: đặt sát mặt bàn (không chìm xuống dưới)

  g.userData = {
    interactType: 'battery',
    batteryId: name,
    latchedSlot: null as 'SLOT_1' | 'SLOT_2' | null,
    reversed: false,
  };

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r, len, 32).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({
      map: createConOBatteryTexture(),
      roughness: 0.28,
      metalness: 0.22,
    }),
  );
  body.position.y = centerY;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.92,
  });
  const blackInsulatorMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.45,
    metalness: 0.12,
  });

  // Vòng đệm cách điện đen & viền thép dập mép đầu (+) ở -Z
  const topCrimpedRim = new THREE.Mesh(
    new THREE.TorusGeometry(r * 0.92, 0.0014, 10, 28),
    steelMat,
  );
  topCrimpedRim.position.set(0, centerY, -len / 2);
  g.add(topCrimpedRim);

  const topInsulatorDisk = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.9, r * 0.9, 0.0018, 24).rotateX(Math.PI / 2),
    blackInsulatorMat,
  );
  topInsulatorDisk.position.set(0, centerY, -len / 2 - 0.0008);
  g.add(topInsulatorDisk);

  // Núm cực dương (+) mạ kền sáng bóng ở -Z
  const posNub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0048, 0.0054, 0.0046, 20).rotateX(Math.PI / 2),
    steelMat,
  );
  posNub.position.set(0, centerY, -len / 2 - 0.0032);
  g.add(posNub);

  // Đáy cực âm (-) phẳng ở +Z
  const negCap = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.95, r * 0.95, 0.0022, 24).rotateX(Math.PI / 2),
    steelMat,
  );
  negCap.position.set(0, centerY, len / 2 + 0.001);
  g.add(negCap);

  // Hitbox mở rộng 0.012m quanh thân pin để Raycaster ưu tiên bắt chính xác kể cả khi nằm trong khay
  const hitProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(r + 0.012, r + 0.012, len + 0.024, 14).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  hitProxy.position.set(0, centerY, 0);
  hitProxy.name = 'battery_hit_proxy';
  hitProxy.userData = {
    batteryHitProxy: true,
    interactType: 'battery',
  };
  g.add(hitProxy);

  return g;
}

// =============================================================================
// 2. CỌC CẮM BẮP CHUỐI Ø4MM CHUNG
// =============================================================================
function createTerminalLabelSprite(text: string, colorHex: number): THREE.Sprite {
  const tex = getCachedTexture(`term-badge-${text}-${colorHex}`, 256, 72, (ctx) => {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 60, 14);
    ctx.fill();

    const hexStr = '#' + colorHex.toString(16).padStart(6, '0');
    ctx.strokeStyle = hexStr === '#1e242b' || hexStr === '#14161a' ? '#94a3b8' : hexStr;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 36);
  }, 4);

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.032, 0.009, 1);
  sprite.position.set(0, 0.023, 0);
  sprite.name = 'terminal_badge';
  return sprite;
}

export function createBananaTerminalSocket(
  terminalId: CircuitTerminalId,
  shortBadgeText: string,
  colorHex: number,
  x: number,
  y: number,
  z: number,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.name = `terminal_${terminalId}`;
  g.userData = {
    isTerminal: true,
    terminalId,
    shortBadgeText,
    baseColorHex: colorHex,
  };

  // Đệm lục giác/tròn mạ đồng hoặc thép dưới chân cọc
  const brassNut = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0066, 0.0066, 0.003, 18),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.88 }),
  );
  brassNut.position.y = 0.0015;
  brassNut.userData = g.userData;
  g.add(brassNut);

  const insMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.32,
    metalness: 0.08,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const insulator = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0056, 0.0062, 0.011, 24),
    insMat,
  );
  insulator.position.y = 0.007;
  insulator.name = 'terminal_insulator';
  insulator.castShadow = true;
  insulator.userData = g.userData;
  g.add(insulator);

  // Vòng kim loại bên trong lỗ cắm bắp chuối Ø4mm
  const bore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0029, 0.0029, 0.012, 16),
    new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.22, metalness: 0.92 }),
  );
  bore.position.y = 0.0072;
  bore.userData = g.userData;
  g.add(bore);

  const innerHole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0019, 0.0019, 0.0124, 14),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 }),
  );
  innerHole.position.y = 0.0073;
  innerHole.userData = g.userData;
  g.add(innerHole);

  // Vòng sáng phát quang nam châm (RingGeometry vàng nổi bật, mặc định ẩn)
  const snapRingGeo = new THREE.RingGeometry(0.0085, 0.0165, 32);
  snapRingGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(
    snapRingGeo,
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  ring.position.y = 0.0135;
  ring.visible = false;
  ring.name = 'terminal_highlight_ring';
  ring.userData = { ...g.userData, isSnapRing: true };
  g.add(ring);

  // Hitbox rộng hơn để dễ bắt trúng cọc
  const hitSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.014, 12, 12),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    }),
  );
  hitSphere.position.y = 0.0085;
  hitSphere.userData = g.userData;
  g.add(hitSphere);

  const badge = createTerminalLabelSprite(shortBadgeText, colorHex);
  g.add(badge);

  return g;
}

// =============================================================================
// 3. GIÁ ĐỠ 2 PIN ĐẠI (nhựa polycarbonate trong suốt, 2 khay ngang)
//    Chuẩn ảnh thực gi_-__-pin_ab16e752.jpg
// =============================================================================
function createCoiledSpringMesh(
  length: number,
  radius: number,
  coils: number,
  mat: THREE.Material,
): THREE.Mesh {
  const pts: THREE.Vector3[] = [];
  const segs = coils * 10;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const angle = t * coils * Math.PI * 2;
    const r = radius * (1 - 0.35 * t);
    pts.push(new THREE.Vector3(t * length, Math.cos(angle) * r, Math.sin(angle) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, segs, 0.0008, 6, false), mat);
}

export function buildDcBatteryHolderModel(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'dc_battery_holder';

  const clearAcrylicMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6edf5,
    transparent: true,
    opacity: 0.32,
    roughness: 0.06,
    metalness: 0.1,
    envMapIntensity: 0.8,
    transmission: 0,
    depthWrite: false,
  });
  const springSteelMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.22,
    metalness: 0.9,
  });

  // Khung polycarbonate chữ nhật có 2 ô cửa sổ đáy mở cho 2 viên pin nằm ngang:
  // Tổng chiều rộng 0.118m (x = -0.059..+0.059), chiều sâu 0.082m (z = -0.041..+0.041)
  // Vai trái & phải chứa 4 cọc cắm (x = ±0.046)
  for (const x of [-0.047, 0.047]) {
    const endShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.082), clearAcrylicMat);
    endShoulder.position.set(x, 0.013, 0);
    endShoulder.castShadow = true;
    endShoulder.receiveShadow = true;
    g.add(endShoulder);
  }

  // 3 thanh ngang trước, giữa và sau tạo khung 2 khay (SLOT_1 z=-0.021, SLOT_2 z=+0.021)
  for (const z of [-0.039, 0.0, 0.039]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.024, 0.0045), clearAcrylicMat);
    rail.position.set(0, 0.012, z);
    rail.castShadow = true;
    g.add(rail);
  }

  // Đệm mép đáy mỏng đỡ pin khỏi tụt xuống bàn
  for (const z of [-0.035, -0.006, 0.006, 0.035]) {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.0025, 0.003), clearAcrylicMat);
    lip.position.set(0, 0.0015, z);
    g.add(lip);
  }

  // Tem xanh QC nhỏ chính giữa cạnh trước (khớp ảnh thật gi_-__-pin)
  const qcTex = getCachedTexture('holder-qc-sticker', 128, 48, (ctx) => {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, 128, 48);
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.moveTo(14, 38);
    ctx.lineTo(54, 10);
    ctx.lineTo(114, 38);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('QC', 56, 33);
  }, 8);
  const qcSticker = new THREE.Mesh(
    new THREE.PlaneGeometry(0.018, 0.008),
    new THREE.MeshStandardMaterial({ map: qcTex, roughness: 0.4 }),
  );
  qcSticker.position.set(0, 0.012, 0.0416);
  g.add(qcSticker);

  // Lá tiếp xúc phẳng ở cực (+) & lò xo thép xoắn ở cực (-) cho 2 khay ngang
  // SLOT_1 (sau, z = -0.021): (+) trái (x = -0.034), (-) phải (x = +0.034)
  // SLOT_2 (trước, z = +0.021): (-) trái (x = -0.034), (+) phải (x = +0.034)
  const makeFlatTab = (x: number, z: number) => {
    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.017, 0.015), springSteelMat);
    tab.position.set(x, 0.017, z);
    g.add(tab);
  };
  makeFlatTab(-0.034, -0.021);
  makeFlatTab(0.034, 0.021);

  const spring1 = createCoiledSpringMesh(0.008, 0.0065, 5, springSteelMat);
  spring1.position.set(0.034, 0.017, -0.021);
  spring1.rotation.y = Math.PI;
  g.add(spring1);

  const spring2 = createCoiledSpringMesh(0.008, 0.0065, 5, springSteelMat);
  spring2.position.set(-0.034, 0.017, 0.021);
  g.add(spring2);

  // Hai khay pin nằm ngang dọc theo trục X + 2 neo vị trí (SLOT_1_ANCHOR / SLOT_2_ANCHOR) + khung phát sáng xanh
  const slotConfigs: Array<{ slotId: 'SLOT_1' | 'SLOT_2'; z: number; defaultRotY: number }> = [
    // Chiều mặc định: model gốc có (+) ở -Z.
    // Xoay +PI/2: -Z -> -X (trái = BAT1_POS)
    { slotId: 'SLOT_1', z: -0.021, defaultRotY: Math.PI / 2 },
    // Xoay -PI/2: -Z -> +X (phải = BAT2_POS)
    { slotId: 'SLOT_2', z: 0.021, defaultRotY: -Math.PI / 2 },
  ];

  slotConfigs.forEach(({ slotId, z, defaultRotY }) => {
    const slotAnchor = new THREE.Object3D();
    slotAnchor.name = `${slotId}_ANCHOR`;
    slotAnchor.position.set(0, 0.001, z);
    slotAnchor.rotation.y = defaultRotY;
    g.add(slotAnchor);

    // Khung phát sáng xanh hình chữ nhật (slotHighlightMesh) báo vùng bắt dính khay pin
    const highlightGroup = new THREE.Group();
    highlightGroup.name = slotId === 'SLOT_1' ? 'slot_1_highlight' : 'slot_2_highlight';
    highlightGroup.position.set(0, 0.017, z);
    highlightGroup.visible = false;
    const frameBoxGeo = new THREE.BoxGeometry(0.064, 0.032, 0.034);
    const frameEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(frameBoxGeo),
      new THREE.LineBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.95 }),
    );
    frameBoxGeo.dispose();
    const glowFill = new THREE.Mesh(
      new THREE.BoxGeometry(0.063, 0.030, 0.033),
      new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    );
    highlightGroup.add(glowFill);
    highlightGroup.add(frameEdges);
    g.add(highlightGroup);

    const slotHitPad = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.003, 0.032),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false }),
    );
    slotHitPad.position.set(0, 0.012, z);
    slotHitPad.name = slotId;
    slotHitPad.userData = { isBatterySlot: true, slotId };
    g.add(slotHitPad);

    const batMesh = buildSingleConOBatteryUnit(
      slotId === 'SLOT_1' ? 'battery_slot_1_mesh' : 'battery_slot_2_mesh',
    );
    batMesh.position.set(0, 0.001, z);
    batMesh.rotation.y = defaultRotY;
    batMesh.traverse((child) => {
      child.userData = {
        ...child.userData,
        isBatterySlot: true,
        slotId,
      };
    });
    g.add(batMesh);
  });

  // 4 Cọc cắm ở 4 góc vai khay khớp ảnh thật:
  // Trên-trái Đỏ (BAT1_POS), Trên-phải Đen (BAT1_NEG)
  // Dưới-trái Đen (BAT2_NEG), Dưới-phải Đỏ (BAT2_POS)
  g.add(createBananaTerminalSocket('BAT1_POS', 'BAT1+', 0xd92626, -0.046, 0.025, -0.022));
  g.add(createBananaTerminalSocket('BAT1_NEG', 'BAT1-', 0x1e242b, 0.046, 0.025, -0.022));
  g.add(createBananaTerminalSocket('BAT2_NEG', 'BAT2-', 0x1e242b, -0.046, 0.025, 0.022));
  g.add(createBananaTerminalSocket('BAT2_POS', 'BAT2+', 0xd92626, 0.046, 0.025, 0.022));

  return g;
}

// =============================================================================
// 4. CẦU DAO ĐƠN / CÔNG TẮC K — Đế nhựa vàng hổ phách, ngàm thép sáng, tay nắm đen
//    Chuẩn ảnh thực cong-tac_3d2f54f7.jpg
// =============================================================================
export function buildDcKnifeSwitchModel(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'dc_knife_switch';

  const topTex = getCachedTexture('knife-switch-amber-top-v2', 1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#d99824';
    ctx.fillRect(0, 0, w, h);

    // Chữ "CẦU DAO" bên trên vùng thanh dao
    ctx.fillStyle = '#18181b';
    ctx.font = '800 38px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CAU DAO', w / 2, 72);

    // Sơ đồ mạch khóa K ở phần trước mặt đế
    const cy = 376;
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(170, cy);
    ctx.lineTo(445, cy);
    ctx.moveTo(575, cy);
    ctx.lineTo(854, cy);
    // Cần khóa K mở
    ctx.moveTo(445, cy);
    ctx.lineTo(560, cy - 42);
    ctx.stroke();

    ctx.fillStyle = '#18181b';
    for (const px of [445, 575]) {
      ctx.beginPath();
      ctx.arc(px, cy, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = 'italic bold 42px Georgia, serif';
    ctx.fillText('K', 452, cy - 52);
  });

  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xd99824,
    roughness: 0.36,
    metalness: 0.05,
  });
  const amberTopMat = new THREE.MeshStandardMaterial({
    map: topTex,
    roughness: 0.36,
    metalness: 0.05,
  });
  const nickelMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    roughness: 0.2,
    metalness: 0.9,
  });

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.094, 0.013, 0.052),
    [amberMat, amberMat, amberTopMat, amberMat, amberMat, amberMat],
  );
  base.position.y = 0.0065;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Ngàm chữ U bên trái (bản lề ở x = -0.019, z = -0.005)
  const buildUClip = (cx: number) => {
    const uGroup = new THREE.Group();
    uGroup.position.set(cx, 0.013, -0.005);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(0.0085, 0.0025, 0.01), nickelMat);
    floor.position.y = 0.0012;
    uGroup.add(floor);
    for (const dz of [-0.0038, 0.0038]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.0085, 0.015, 0.002), nickelMat);
      ear.position.set(0, 0.0085, dz);
      ear.castShadow = true;
      ear.userData = { isKnifeSwitchToggle: true };
      uGroup.add(ear);
    }
    uGroup.userData = { isKnifeSwitchToggle: true };
    return uGroup;
  };

  g.add(buildUClip(-0.019));
  g.add(buildUClip(0.015));

  // Chốt bản lề thép
  const rivet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0016, 0.0016, 0.011, 12).rotateX(Math.PI / 2),
    nickelMat,
  );
  rivet.position.set(-0.019, 0.023, -0.005);
  g.add(rivet);

  // Lưỡi dao mạ niken xoay quanh bản lề trái (-0.019) vươn sang phải (+X)
  const bladePivot = new THREE.Group();
  bladePivot.position.set(-0.019, 0.023, -0.005);
  bladePivot.name = 'switch_blade_pivot';

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.0055, 0.0024), nickelMat);
  blade.position.set(0.02, 0, 0);
  blade.castShadow = true;
  blade.userData = { isKnifeSwitchToggle: true };
  bladePivot.add(blade);

  // Tay nắm nhựa đen thon dài hướng sang phải như ảnh thật
  const handlePts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.0044, 0.002),
    new THREE.Vector2(0.0046, 0.012),
    new THREE.Vector2(0.0038, 0.021),
    new THREE.Vector2(0.0018, 0.0235),
    new THREE.Vector2(0, 0.024),
  ];
  const handleMesh = new THREE.Mesh(
    new THREE.LatheGeometry(handlePts, 20).rotateZ(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.34, metalness: 0.08 }),
  );
  handleMesh.position.set(0.036, 0, 0);
  handleMesh.castShadow = true;
  handleMesh.userData = { isKnifeSwitchToggle: true };
  bladePivot.add(handleMesh);

  // Mặc định mở (nhấc lên phía trên +0.58 rad)
  bladePivot.rotation.z = 0.58;
  bladePivot.userData = { targetRotationZ: 0.58, isKnifeSwitchToggle: true };
  g.add(bladePivot);

  // 2 cọc SW_RED (Đỏ) & SW_GREEN (Xanh lá) phía trước đế
  g.add(createBananaTerminalSocket('SW_RED', 'SW_RED', 0xd92626, -0.036, 0.014, 0.012));
  g.add(createBananaTerminalSocket('SW_GREEN', 'SW_GRN', 0x16a34a, 0.036, 0.014, 0.012));

  return g;
}

// =============================================================================
// 5. BÓNG ĐÈN DÂY TÓC 126 TRÊN ĐẾ — Đế nhựa mờ 126, thanh đồng gập, đui xoáy E10
//    Chuẩn ảnh thực b_ng-__n_851280b1.jpg
// =============================================================================
export function buildDcLightBulb126Model(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'dc_light_bulb_126';

  const frontLabelTex = getCachedTexture('bulb-126-front', 512, 160, (ctx, w, h) => {
    ctx.fillStyle = '#e8edf2';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#334155';
    ctx.font = 'italic bold 82px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('126', w / 2, h / 2 + 4);
  });

  const topSignTex = getCachedTexture('bulb-126-top', 512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e8edf2';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('-', 82, 54);
    ctx.fillStyle = '#dc2626';
    ctx.fillText('+', w - 82, 54);
  });

  const frostedBodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8edf2,
    roughness: 0.42,
    metalness: 0.02,
    transparent: true,
    opacity: 0.9,
    transmission: 0,
  });
  const frontMat = new THREE.MeshStandardMaterial({ map: frontLabelTex, roughness: 0.42 });
  const topMat = new THREE.MeshStandardMaterial({ map: topSignTex, roughness: 0.42 });

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.092, 0.016, 0.044),
    [frostedBodyMat, frostedBodyMat, topMat, frostedBodyMat, frontMat, frostedBodyMat],
  );
  base.position.y = 0.008;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99c36,
    roughness: 0.28,
    metalness: 0.86,
  });

  // Thanh đồng chữ L gấp khúc nối nổi từ đui E10 ra cọc BULB_POS bên phải (giống ảnh thật!)
  const strapH = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.0022, 0.01), brassMat);
  strapH.position.set(0.018, 0.0172, 0);
  strapH.castShadow = true;
  g.add(strapH);

  const strapV = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.012, 0.012), brassMat);
  strapV.position.set(0.012, 0.023, 0);
  g.add(strapV);

  // Thanh đồng nối ngầm bên trái từ tâm đui ra cọc BULB_NEG
  const strapLeft = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.002, 0.008), brassMat);
  strapLeft.position.set(-0.018, 0.014, 0);
  g.add(strapLeft);

  // Đui đồng E10 (xoáy ren)
  const brassSocket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0092, 0.0092, 0.012, 24),
    brassMat,
  );
  brassSocket.position.y = 0.023;
  brassSocket.castShadow = true;
  g.add(brassSocket);

  // Vòng khía trên đui E10
  for (const ry of [0.02, 0.024, 0.028]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0093, 0.0007, 8, 24).rotateX(Math.PI / 2), brassMat);
    ring.position.y = ry;
    g.add(ring);
  }

  // Cổ thủy tinh xanh ngọc bên trong bầu bóng (chi tiết đặc trưng trong ảnh thật!)
  const innerStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0024, 0.0038, 0.012, 14),
    new THREE.MeshPhysicalMaterial({
      color: 0x14b8a6,
      transparent: true,
      opacity: 0.72,
      roughness: 0.12,
    }),
  );
  innerStem.position.y = 0.035;
  g.add(innerStem);

  // Bầu thủy tinh hình bóng tròn LatheGeometry
  const bulbPts = [
    new THREE.Vector2(0.0072, 0.0),
    new THREE.Vector2(0.0076, 0.004),
    new THREE.Vector2(0.0128, 0.011),
    new THREE.Vector2(0.0142, 0.017),
    new THREE.Vector2(0.0125, 0.0235),
    new THREE.Vector2(0.007, 0.028),
    new THREE.Vector2(0, 0.0292),
  ];
  const bulbGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.28,
    roughness: 0.06,
    metalness: 0.1,
    envMapIntensity: 0.8,
    transmission: 0,
    depthWrite: false,
    emissive: 0xffaa00,
    emissiveIntensity: 0,
  });
  const bulbGlass = new THREE.Mesh(new THREE.LatheGeometry(bulbPts, 28), bulbGlassMat);
  bulbGlass.position.y = 0.028;
  bulbGlass.name = 'bulb_glass_globe';
  g.add(bulbGlass);

  const filamentMat = new THREE.MeshStandardMaterial({
    color: 0x78350f,
    emissive: 0xffb703,
    emissiveIntensity: 0,
    roughness: 0.3,
  });
  const filament = new THREE.Mesh(
    new THREE.TorusGeometry(0.0042, 0.0008, 10, 20),
    filamentMat,
  );
  filament.position.y = 0.044;
  filament.name = 'bulb_filament';
  g.add(filament);

  const bulbLight = new THREE.PointLight(0xffdd77, 0, 0.35);
  bulbLight.position.set(0, 0.044, 0);
  bulbLight.name = 'bulb_point_light';
  g.add(bulbLight);

  g.add(createBananaTerminalSocket('BULB_NEG', 'BULB-', 0x1e242b, -0.036, 0.016, 0));
  g.add(createBananaTerminalSocket('BULB_POS', 'BULB+', 0xd92626, 0.036, 0.016, 0));

  return g;
}

// =============================================================================
// 6. BIẾN TRỞ CON CHẠY 20Ω 2A — Đế nâu gụ in sơ đồ U_VAO / U_RA, 3 cọc trước,
//    2 nắp đỏ đầu thanh trượt, con chạy có tem "20Ω 2A"
//    Chuẩn ảnh thực bien-tro-con-chay_b2635e76.jpg
// =============================================================================
export function buildDcRheostat20Model(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'dc_rheostat_20';

  const baseTopTex = getCachedTexture('rheostat-mahogany-top-v2', 1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#6c1f1e';
    ctx.fillRect(0, 0, w, h);

    // Vân Bakelite nâu gụ rất mịn
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 2);
    }

    // Sơ đồ nguyên lý biến trở con chạy phía trước cuộn dây (nửa dưới mặt đế)
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const zy = 338;
    // Dây nối từ cọc trái (x=122) lên điện trở zigzag (340..684)
    ctx.beginPath();
    ctx.moveTo(122, 430);
    ctx.lineTo(122, zy);
    ctx.lineTo(350, zy);
    // Zigzag điện trở
    const zigPts = [375, 405, 435, 465, 495, 525, 555, 585, 615, 645];
    zigPts.forEach((px, i) => {
      ctx.lineTo(px, i % 2 === 0 ? zy - 16 : zy + 16);
    });
    ctx.lineTo(675, zy);
    ctx.lineTo(902, zy);
    ctx.lineTo(902, 430);
    ctx.stroke();

    // Đường con chạy từ cọc giữa (x=512) chỉ mũi tên vào giữa zigzag
    ctx.beginPath();
    ctx.moveTo(512, 430);
    ctx.lineTo(512, zy - 44);
    ctx.lineTo(548, zy - 44);
    ctx.lineTo(512, zy - 18);
    ctx.stroke();

    // Dòng chữ U_VAO (trái) và U_RA (phải)
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('U VAO', 320, 444);
    ctx.fillText('U RA', 705, 444);

    // Đường nét mảnh đo U_VAO & U_RA
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(175, 436);
    ctx.lineTo(255, 436);
    ctx.moveTo(385, 436);
    ctx.lineTo(465, 436);
    ctx.moveTo(560, 436);
    ctx.lineTo(645, 436);
    ctx.moveTo(765, 436);
    ctx.lineTo(855, 436);
    ctx.stroke();
  });

  const mahoganyMat = new THREE.MeshStandardMaterial({
    color: 0x6c1f1e,
    roughness: 0.34,
    metalness: 0.06,
  });
  const mahoganyTopMat = new THREE.MeshStandardMaterial({
    map: baseTopTex,
    roughness: 0.34,
    metalness: 0.06,
  });
  const blackAbsMat = new THREE.MeshStandardMaterial({
    color: 0x18191c,
    roughness: 0.4,
    metalness: 0.08,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    roughness: 0.2,
    metalness: 0.9,
  });
  const redCapMat = new THREE.MeshStandardMaterial({
    color: 0xc9252c,
    roughness: 0.34,
    metalness: 0.08,
  });

  // Đế Bakelite nâu gụ (0.168 x 0.012 x 0.064)
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.168, 0.012, 0.064),
    [mahoganyMat, mahoganyMat, mahoganyTopMat, mahoganyMat, mahoganyMat, mahoganyMat],
  );
  base.position.y = 0.006;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // 2 trụ đứng nhựa ABS đen hai đầu giữ ống sứ và thanh trượt (lùi nửa sau z = -0.010)
  for (const x of [-0.065, 0.065]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.056, 0.036), blackAbsMat);
    tower.position.set(x, 0.04, -0.01);
    tower.castShadow = true;
    g.add(tower);

    // Cổ chụp thép sáng giữ 2 đầu ống sứ
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0172, 0.0172, 0.005, 28).rotateZ(Math.PI / 2),
      steelMat,
    );
    collar.position.set(x > 0 ? 0.057 : -0.057, 0.032, -0.01);
    g.add(collar);
  }

  // Ống sứ đen/xám quấn dây hợp kim Constantan mịn
  const coilTex = getCachedTexture('rheostat-coil-wire', 512, 64, (ctx) => {
    for (let i = 0; i < 512; i += 3) {
      ctx.fillStyle = i % 6 === 0 ? '#272a30' : '#5b616b';
      ctx.fillRect(i, 0, 2, 64);
    }
  }, 8);
  const coilBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0155, 0.0155, 0.118, 32).rotateZ(Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: coilTex, roughness: 0.36, metalness: 0.65 }),
  );
  coilBody.position.set(0, 0.032, -0.01);
  coilBody.castShadow = true;
  coilBody.userData = { isRheostatTrack: true };
  g.add(coilBody);

  // Thanh dẫn vuông bằng thép phía trên
  const guideRod = new THREE.Mesh(new THREE.BoxGeometry(0.156, 0.006, 0.006), steelMat);
  guideRod.position.set(0, 0.058, -0.01);
  guideRod.userData = { isRheostatTrack: true };
  g.add(guideRod);

  // 2 núm vặn đỏ ở hai đầu thanh thép trượt (chi tiết rất nổi bật trong ảnh!)
  for (const x of [-0.079, 0.079]) {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0062, 0.0062, 0.009, 18).rotateZ(Math.PI / 2),
      redCapMat,
    );
    cap.position.set(x, 0.058, -0.01);
    cap.castShadow = true;
    g.add(cap);
  }

  // Nhãn trắng "20Ω 2A" trên con chạy
  const badgeTex = getCachedTexture('rheostat-wiper-20ohm', 256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 42px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('20Ω  2A', w / 2, h / 2);
  }, 8);

  // Con chạy trượt (node 'plunger') di chuyển x ∈ [-0.052, +0.052]
  const wiperGroup = new THREE.Group();
  wiperGroup.position.set(-0.01, 0.058, -0.01);
  wiperGroup.name = 'plunger';
  wiperGroup.userData = { isRheostatWiper: true };

  // Chổi quét kim loại tì xuống ống dây quấn
  const wiperFinger = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.015, 0.022), steelMat);
  wiperFinger.position.y = -0.008;
  wiperFinger.userData = { isRheostatWiper: true };
  wiperGroup.add(wiperFinger);

  // Thân nắm nhựa đen của con chạy
  const wiperKnob = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.02, 0.026), blackAbsMat);
  wiperKnob.position.y = 0.008;
  wiperKnob.castShadow = true;
  wiperKnob.userData = { isRheostatWiper: true };
  wiperGroup.add(wiperKnob);

  // Mặt tem trắng 20Ω 2A gắn phía trên/trước con chạy
  const ratingPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.022, 0.012),
    new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.3 }),
  );
  ratingPlate.position.set(0, 0.0185, 0.003);
  ratingPlate.rotation.x = -Math.PI / 2 + 0.35;
  ratingPlate.userData = { isRheostatWiper: true };
  wiperGroup.add(ratingPlate);

  g.add(wiperGroup);

  // 3 Cọc cắm thẳng hàng trên mép đế trước (z = +0.023):
  // Đỏ trái (RHEO_IN), Xanh giữa (RHEO_WIPER), Xanh phải (RHEO_COIL_END)
  g.add(createBananaTerminalSocket('RHEO_IN', 'RHEO_IN', 0xd92626, -0.064, 0.014, 0.023));
  g.add(createBananaTerminalSocket('RHEO_WIPER', 'WIPER', 0x1d4ed8, 0.0, 0.014, 0.023));
  g.add(createBananaTerminalSocket('RHEO_COIL_END', 'COIL_END', 0x1d4ed8, 0.064, 0.014, 0.023));

  return g;
}

// =============================================================================
// 7 & 8. AMPE KẾ & VÔN KẾ ĐỒNG HỒ KIM — Vỏ đen ABS nghiêng, dải Xanh lá / Xanh dương,
//        nắp acrylic có vít chỉnh 0 giữa viền sọc mờ, mặt số chuẩn ảnh thật
//        Chuẩn ảnh ampe-k__c6d39fed.jpg & von-ke2_4a3e65d2.jpg
// =============================================================================
function drawMeterDialCanvas(type: 'A' | 'V'): THREE.CanvasTexture {
  return getCachedTexture(`meter-dial-${type}-v2`, 1024, 680, (ctx, w, h) => {
    ctx.fillStyle = '#f5f6f3';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    const cx = w / 2;
    const cy = 580;
    const rOuter = 420;
    const rInner = 340;
    const zeroDeg = -130;
    const fullDeg = -50;
    const startAngle = (zeroDeg * Math.PI) / 180;
    const endAngle = (fullDeg * Math.PI) / 180;

    // Vạch đỏ nhỏ bên trái vạch 0 báo ngược cực
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, (-142 * Math.PI) / 180, startAngle);
    ctx.stroke();

    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, startAngle, endAngle);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, rInner, startAngle, endAngle);
    ctx.stroke();

    const totalTicks = 30;
    for (let i = 0; i <= totalTicks; i++) {
      const t = i / totalTicks;
      const ang = startAngle + t * (endAngle - startAngle);
      const isMajor = i % 5 === 0;
      const tickLen = isMajor ? 34 : 18;

      const x1 = cx + Math.cos(ang) * rOuter;
      const y1 = cy + Math.sin(ang) * rOuter;
      const x2 = cx + Math.cos(ang) * (rOuter + tickLen);
      const y2 = cy + Math.sin(ang) * (rOuter + tickLen);

      ctx.strokeStyle = i >= 26 ? '#dc2626' : '#111827';
      ctx.lineWidth = isMajor ? 5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      const x3 = cx + Math.cos(ang) * rInner;
      const y3 = cy + Math.sin(ang) * rInner;
      const x4 = cx + Math.cos(ang) * (rInner - (isMajor ? 28 : 14));
      const y4 = cy + Math.sin(ang) * (rInner - (isMajor ? 28 : 14));
      ctx.beginPath();
      ctx.moveTo(x3, y3);
      ctx.lineTo(x4, y4);
      ctx.stroke();

      if (isMajor) {
        const idx = i / 5;
        const topLabels =
          type === 'A'
            ? ['0', '0.5', '1', '1.5', '2', '2.5', '3']
            : ['0', '2', '4', '6', '8', '10', '12'];
        const botLabels =
          type === 'A'
            ? ['0', '0.1', '0.2', '0.3', '0.4', '0.5', '0.6']
            : ['0', '1', '2', '3', '4', '5', '6'];

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 38px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(topLabels[idx], cx + Math.cos(ang) * (rOuter + 66), cy + Math.sin(ang) * (rOuter + 66));

        ctx.font = 'bold 31px monospace';
        ctx.fillStyle = '#334155';
        ctx.fillText(botLabels[idx], cx + Math.cos(ang) * (rInner - 56), cy + Math.sin(ang) * (rInner - 56));
      }
    }

    // Chữ A / V lớn và ký hiệu DC
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 104px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(type, cx, 396);

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - 58, 444);
    ctx.lineTo(cx + 58, 444);
    ctx.stroke();

    // Ký hiệu cấp chính xác bên phải & logo tam giác bên trái như ảnh thật
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(type === 'A' ? 'C / 2.5' : 'D2 ☆ 2.5', w - 135, 455);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(118, 390);
    ctx.lineTo(154, 446);
    ctx.lineTo(82, 446);
    ctx.closePath();
    ctx.stroke();
  });
}

function drawMeterStripTexture(type: 'A' | 'V'): THREE.CanvasTexture {
  const bg = type === 'A' ? '#157f3d' : '#1d4ed8';
  const labels = type === 'A' ? ['-', '0.6A', '3A'] : ['-', '6V', '12V'];
  return getCachedTexture(`meter-strip-${type}-v2`, 512, 160, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, w - 12, h - 12);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const xs = [92, 256, 420];
    labels.forEach((lbl, idx) => {
      ctx.fillText(lbl, xs[idx], 128);
    });
  }, 8);
}

export function buildDcAnalogMeterModel(type: 'A' | 'V'): THREE.Group {
  const g = new THREE.Group();
  g.name = type === 'A' ? 'dc_ammeter' : 'dc_voltmeter';

  const blackAbsMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    roughness: 0.44,
    metalness: 0.08,
  });

  // Đế trước nằm thấp chứa dải xanh lá/xanh dương và 3 cọc cắm
  const frontDeck = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.02, 0.048), blackAbsMat);
  frontDeck.position.set(0, 0.01, 0.039);
  frontDeck.castShadow = true;
  frontDeck.receiveShadow = true;
  g.add(frontDeck);

  // Dải màu in nhãn -, 0.6A, 3A (hoặc -, 6V, 12V)
  const colorStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.106, 0.0024, 0.034),
    new THREE.MeshStandardMaterial({ map: drawMeterStripTexture(type), roughness: 0.32 }),
  );
  colorStrip.position.set(0, 0.0205, 0.045);
  g.add(colorStrip);

  // Thân đồng hồ mặt nghiêng kiểu nêm (ExtrudeGeometry mặt cắt bên)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-0.044, 0.0);
  bodyShape.lineTo(0.022, 0.0);
  bodyShape.lineTo(0.022, 0.02);
  bodyShape.lineTo(-0.004, 0.098);
  bodyShape.lineTo(-0.044, 0.088);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.114,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  // Căn giữa theo trục X (-0.057..+0.057): shape nằm trong XY -> xoay Y +90° để X là Z
  bodyGeo.translate(0, 0, -0.057);
  bodyGeo.rotateY(-Math.PI / 2);

  const rearHousing = new THREE.Mesh(bodyGeo, blackAbsMat);
  rearHousing.castShadow = true;
  rearHousing.receiveShadow = true;
  g.add(rearHousing);

  // Góc nghiêng mặt đồng hồ khớp sườn dốc: từ (z=+0.022, y=0.02) lên (z=-0.004, y=0.098)
  const dialTilt = -Math.atan2(0.026, 0.078); // ≈ -0.321 rad

  // Mặt chia độ trắng kem
  const dialFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.098, 0.068),
    new THREE.MeshBasicMaterial({ map: drawMeterDialCanvas(type) }),
  );
  dialFace.position.set(0, 0.061, 0.011);
  dialFace.rotation.x = dialTilt;
  g.add(dialFace);

  // Kim chỉ thị (node 'plunger') xoay quanh trụ dưới mặt số
  const needleGroup = new THREE.Group();
  needleGroup.position.set(0, 0.036, 0.021);
  needleGroup.rotation.x = dialTilt;

  const needlePivot = new THREE.Group();
  needlePivot.name = 'plunger';
  needlePivot.rotation.z = 0.7;

  const needlePointer = new THREE.Mesh(
    new THREE.ConeGeometry(0.0014, 0.046, 8),
    new THREE.MeshBasicMaterial({ color: 0xdc2626 }),
  );
  needlePointer.position.set(0, 0.023, 0.0015);
  needlePivot.add(needlePointer);

  const pivotCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0036, 0.0036, 0.002, 16).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 }),
  );
  pivotCap.position.set(0, 0, 0.002);
  needlePivot.add(pivotCap);

  needleGroup.add(needlePivot);
  g.add(needleGroup);

  // Nắp chụp Acrylic trong suốt & dải sọc mờ phía dưới + vít chỉnh 0 ở tâm
  const glassCover = new THREE.Mesh(
    new THREE.PlaneGeometry(0.105, 0.075),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.16,
      roughness: 0.06,
      clearcoat: 0.8,
    }),
  );
  glassCover.position.set(0, 0.061, 0.0155);
  glassCover.rotation.x = dialTilt;
  g.add(glassCover);

  // Vít chỉnh kim về 0 màu đen nằm dưới tâm mặt kính
  const zeroScrew = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0038, 0.0038, 0.003, 18).rotateX(Math.PI / 2),
    blackAbsMat,
  );
  zeroScrew.position.set(0, 0.033, 0.025);
  zeroScrew.rotation.x = dialTilt;
  g.add(zeroScrew);

  // 3 cọc cắm trên dải màu khớp CIRUIT_TERMINAL_DEFINITIONS (y = 0.022, z = 0.048)
  if (type === 'A') {
    g.add(createBananaTerminalSocket('AM_NEG', 'AM -', 0x1e242b, -0.034, 0.022, 0.048));
    g.add(createBananaTerminalSocket('AM_06A', '0.6A', 0xd92626, 0.0, 0.022, 0.048));
    g.add(createBananaTerminalSocket('AM_3A', '3A', 0xd92626, 0.034, 0.022, 0.048));
  } else {
    g.add(createBananaTerminalSocket('VM_NEG', 'VM -', 0x1e242b, -0.034, 0.022, 0.048));
    g.add(createBananaTerminalSocket('VM_6V', '6V', 0xd92626, 0.0, 0.022, 0.048));
    g.add(createBananaTerminalSocket('VM_12V', '12V', 0xd92626, 0.034, 0.022, 0.048));
  }

  // Màn hình LCD số 360° (scale_display ở mép trên mặt trước & scale_display_rear ở mặt sau)
  const initialVal = type === 'A' ? '0.000' : '0.00';
  const initialUnit = type === 'A' ? 'A' : 'V';
  const initialTitle = type === 'A' ? 'AMPE KẾ DC' : 'VÔN KẾ DC';
  const accentHex = type === 'A' ? '#34d399' : '#38bdf8';
  const initialLcdTex = createDcDigitalLcdTexture(
    initialTitle,
    initialVal,
    initialUnit,
    'SẴN SÀNG',
    accentHex,
  );

  const lcdBezelMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.38,
    metalness: 0.25,
  });

  // Visor trên đỉnh thân đồng hồ (không che khuất kim plunger hay mặt chia độ)
  const topVisor = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.024, 0.012), lcdBezelMat);
  topVisor.position.set(0, 0.108, -0.014);
  topVisor.rotation.x = -0.18;
  topVisor.castShadow = true;
  g.add(topVisor);

  const frontLcd = new THREE.Mesh(
    new THREE.PlaneGeometry(0.064, 0.018),
    new THREE.MeshBasicMaterial({ map: initialLcdTex }),
  );
  frontLcd.name = 'scale_display';
  frontLcd.userData = { lastText: `${initialTitle}:${initialVal}:${initialUnit}:SẴN SÀNG` };
  frontLcd.position.set(0, 0.108, -0.0076);
  frontLcd.rotation.x = -0.18;
  g.add(frontLcd);

  const rearLcd = new THREE.Mesh(
    new THREE.PlaneGeometry(0.072, 0.026),
    new THREE.MeshBasicMaterial({ map: initialLcdTex }),
  );
  rearLcd.name = 'scale_display_rear';
  rearLcd.position.set(0, 0.056, -0.0468);
  rearLcd.rotation.y = Math.PI;
  g.add(rearLcd);

  return g;
}

// =============================================================================
// 8b. MÀN HÌNH LCD SỐ ĐỘNG CHỐNG RÒ RỈ GPU & NGUỒN ĐIỆN MỘT CHIỀU DC (0 - 12V)
// =============================================================================
export function createDcDigitalLcdTexture(
  title: string,
  valueText: string,
  unitText: string,
  statusText: string,
  accentHex = '#38bdf8',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  bgGrad.addColorStop(0, '#07131e');
  bgGrad.addColorStop(1, '#0b1e2d');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);

  // Header
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(title, 20, 16);

  // Status badge
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(statusText, canvas.width - 20, 16);

  // Main numeric readout
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 84px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(valueText, canvas.width - 96, canvas.height - 20);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 42px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(unitText, canvas.width - 84, canvas.height - 26);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function updateDcDigitalLcdMeshes(
  instanceRoot: THREE.Object3D,
  cacheKey: string,
  title: string,
  valueText: string,
  unitText: string,
  statusText: string,
  accentHex: string,
): void {
  const lcdNode = instanceRoot.getObjectByName('scale_display') as THREE.Mesh | undefined;
  if (!lcdNode || !(lcdNode.material instanceof THREE.MeshBasicMaterial)) return;
  if (lcdNode.userData.lastText === cacheKey) return;

  lcdNode.userData.lastText = cacheKey;
  const newTex = createDcDigitalLcdTexture(title, valueText, unitText, statusText, accentHex);
  instanceRoot.traverse((child) => {
    if (
      child instanceof THREE.Mesh &&
      child.name.startsWith('scale_display') &&
      child.material instanceof THREE.MeshBasicMaterial
    ) {
      if (child.material.map && child.material.map !== newTex) {
        child.material.map.dispose();
      }
      child.material.map = newTex;
      child.material.needsUpdate = true;
    }
  });
}

function drawPowerSupplyFrontPanelCanvas(): THREE.CanvasTexture {
  return getCachedTexture('dc-psu-front-panel-v1', 1024, 680, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#e2e8f0');
    grad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Thanh tiêu đề xanh đậm
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(24, 24, w - 48, 72);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 32px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NGUỒN ĐIỆN MỘT CHIỀU DC (0 – 12 V)', w / 2, 60);

    // Vòng chia vạch núm xoay bên trái (0..12V)
    const dialCx = 278;
    const dialCy = 408;
    const dialR = 112;
    const startAng = Math.PI * 0.78;
    const endAng = Math.PI * 2.22;
    const marks = [0, 2, 4, 6, 8, 10, 12];
    marks.forEach((v, idx) => {
      const t = idx / (marks.length - 1);
      const ang = startAng + t * (endAng - startAng);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(dialCx + Math.cos(ang) * (dialR - 10), dialCy + Math.sin(ang) * (dialR - 10));
      ctx.lineTo(dialCx + Math.cos(ang) * (dialR + 12), dialCy + Math.sin(ang) * (dialR + 12));
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 26px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `${v}V`,
        dialCx + Math.cos(ang) * (dialR + 36),
        dialCy + Math.sin(ang) * (dialR + 36),
      );
    });

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('ĐIỀU CHỈNH U', dialCx, 588);

    // Nhãn công tắc Khóa K bên phải
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('KHÓA K', 762, 505);
    ctx.fillStyle = '#0f766e';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('I = ON / O = OFF', 762, 540);
  }, 8);
}

export function buildDcPowerSupplyModel(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'dc_power_supply';

  // Vỏ máy thép sơn tĩnh điện & nhựa ABS bo cạnh bằng ExtrudeGeometry (bevelEnabled: true)
  // Chân đế cao su cao 0.005m nằm sát y = 0..0.005 (anchor: base-center)
  const chassisMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    roughness: 0.34,
    metalness: 0.22,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x090d14,
    roughness: 0.85,
    metalness: 0.05,
  });

  // 4 chân đế cao su tại y = 0 (chiều cao 0.005m -> yMin = 0)
  for (const fx of [-0.064, 0.064]) {
    for (const fz of [-0.044, 0.044]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.01, 0.005, 16), rubberMat);
      foot.position.set(fx, 0.0025, fz);
      foot.castShadow = true;
      foot.receiveShadow = true;
      g.add(foot);
    }
  }

  // Thân máy bo góc mặt cắt XY (x: -0.077..+0.077, y: 0.008..0.115 + bevel 0.003 -> y: 0.005..0.118)
  const wHalf = 0.077;
  const yBot = 0.008;
  const yTop = 0.115;
  const rCorner = 0.006;
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-wHalf + rCorner, yBot);
  bodyShape.lineTo(wHalf - rCorner, yBot);
  bodyShape.quadraticCurveTo(wHalf, yBot, wHalf, yBot + rCorner);
  bodyShape.lineTo(wHalf, yTop - rCorner);
  bodyShape.quadraticCurveTo(wHalf, yTop, wHalf - rCorner, yTop);
  bodyShape.lineTo(-wHalf + rCorner, yTop);
  bodyShape.quadraticCurveTo(-wHalf, yTop, -wHalf, yTop - rCorner);
  bodyShape.lineTo(-wHalf, yBot + rCorner);
  bodyShape.quadraticCurveTo(-wHalf, yBot, -wHalf + rCorner, yBot);

  const chassisGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.106,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 3,
  });
  chassisGeo.translate(0, 0, -0.053);

  const chassisMesh = new THREE.Mesh(chassisGeo, chassisMat);
  chassisMesh.name = 'body';
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  g.add(chassisMesh);

  // Mặt trước hướng +Z phủ decal nhôm xước
  const frontFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.146, 0.098),
    new THREE.MeshPhysicalMaterial({
      map: drawPowerSupplyFrontPanelCanvas(),
      roughness: 0.36,
      metalness: 0.16,
      clearcoat: 0.3,
    }),
  );
  frontFace.position.set(0, 0.064, 0.0562);
  g.add(frontFace);

  // Màn hình LCD 360° (mặt trước + mặt sau)
  const initialLcdTex = createDcDigitalLcdTexture(
    'NGUỒN DC 0-12V',
    '6.0',
    'V',
    'K: ĐÓNG',
    '#38bdf8',
  );
  const frontLcd = new THREE.Mesh(
    new THREE.PlaneGeometry(0.088, 0.028),
    new THREE.MeshBasicMaterial({ map: initialLcdTex }),
  );
  frontLcd.name = 'scale_display';
  frontLcd.userData = { lastText: 'NGUỒN DC 0-12V:6.0:V:K: ĐÓNG' };
  frontLcd.position.set(0, 0.088, 0.0568);
  g.add(frontLcd);

  const rearLcd = new THREE.Mesh(
    new THREE.PlaneGeometry(0.096, 0.034),
    new THREE.MeshBasicMaterial({ map: initialLcdTex }),
  );
  rearLcd.name = 'scale_display_rear';
  rearLcd.position.set(0, 0.068, -0.0566);
  rearLcd.rotation.y = Math.PI;
  g.add(rearLcd);

  // Núm xoay điều chỉnh hiệu điện thế U (node 'handle') ở nửa trái mặt trước
  const dialGroup = new THREE.Group();
  dialGroup.name = 'handle';
  dialGroup.position.set(-0.032, 0.052, 0.057);

  const knobMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.32,
    metalness: 0.45,
    clearcoat: 0.4,
  });
  const knobCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.015, 0.014, 28).rotateX(Math.PI / 2),
    knobMat,
  );
  knobCap.position.z = 0.007;
  knobCap.castShadow = true;
  dialGroup.add(knobCap);

  const knobPointer = new THREE.Mesh(
    new THREE.BoxGeometry(0.0028, 0.011, 0.003),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
  );
  knobPointer.position.set(0, 0.006, 0.0142);
  dialGroup.add(knobPointer);

  // Mặc định tại 6.0V (góc 0 rad)
  g.add(dialGroup);

  // Công tắc bập bênh Khóa K (psu_switch_rocker) + đèn báo nguồn LED
  const switchFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.028, 0.006),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }),
  );
  switchFrame.position.set(0.038, 0.055, 0.057);
  g.add(switchFrame);

  const rocker = new THREE.Mesh(
    new THREE.BoxGeometry(0.015, 0.022, 0.01),
    new THREE.MeshPhysicalMaterial({
      color: 0x16a34a,
      emissive: 0x15803d,
      emissiveIntensity: 0.35,
      roughness: 0.28,
      clearcoat: 0.5,
    }),
  );
  rocker.name = 'psu_switch_rocker';
  rocker.position.set(0.038, 0.055, 0.061);
  rocker.rotation.x = -0.18;
  rocker.userData = { isPsuSwitchToggle: true };
  g.add(rocker);

  // Hitbox vô hình giúp click vào công tắc Khóa K mượt mà
  const switchHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.034, 0.038, 0.022),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  switchHit.position.set(0.038, 0.055, 0.062);
  switchHit.userData = { isPsuSwitchToggle: true };
  g.add(switchHit);

  const powerLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.0042, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.1,
      roughness: 0.2,
    }),
  );
  powerLed.name = 'psu_power_led';
  powerLed.position.set(0.038, 0.075, 0.0575);
  g.add(powerLed);

  // Bệ đỡ cọc cắm phía dưới mặt trước & 2 cọc PSU_POS (-0.044) / PSU_NEG (+0.044)
  const frontApron = new THREE.Mesh(
    new THREE.BoxGeometry(0.148, 0.022, 0.032),
    chassisMat,
  );
  frontApron.position.set(0, 0.011, 0.049);
  frontApron.castShadow = true;
  frontApron.receiveShadow = true;
  g.add(frontApron);

  g.add(createBananaTerminalSocket('PSU_POS', 'PSU +', 0xd92626, -0.044, 0.022, 0.049));
  g.add(createBananaTerminalSocket('PSU_NEG', 'PSU -', 0x1e242b, 0.044, 0.022, 0.049));

  return g;
}

function drawGalvanometerDialCanvas(): THREE.CanvasTexture {
  return getCachedTexture('meter-dial-galvanometer-v1', 1024, 680, (ctx, w, h) => {
    ctx.fillStyle = '#f5f6f3';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    const cx = w / 2;
    const cy = 605;
    const rOuter = 430;
    const rInner = 370;
    // Khớp chuẩn với góc xoay kim `needle.rotation.z = -defl * 0.65` (defl ∈ [-1, +1])
    const startAngle = -Math.PI / 2 - 0.65;
    const endAngle = -Math.PI / 2 + 0.65;

    // Cung chia độ bên trái (âm) màu đỏ cảnh báo & bên phải (dương) màu xanh/đen
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, startAngle, -Math.PI / 2);
    ctx.stroke();

    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, -Math.PI / 2, endAngle);
    ctx.stroke();

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, rInner, startAngle, endAngle);
    ctx.stroke();

    // 20 khoảng chia (-50 .. 0 .. +50 µA, ĐCNN = 5 µA)
    const totalTicks = 20;
    for (let i = 0; i <= totalTicks; i++) {
      const t = i / totalTicks;
      const ang = startAngle + t * (endAngle - startAngle);
      const isZero = i === totalTicks / 2;
      const isMajor = i % 2 === 0;
      const tickLen = isZero ? 40 : isMajor ? 32 : 17;

      const x1 = cx + Math.cos(ang) * rOuter;
      const y1 = cy + Math.sin(ang) * rOuter;
      const x2 = cx + Math.cos(ang) * (rOuter + tickLen);
      const y2 = cy + Math.sin(ang) * (rOuter + tickLen);

      ctx.strokeStyle = i < totalTicks / 2 ? '#dc2626' : isZero ? '#0f172a' : '#15803d';
      ctx.lineWidth = isZero ? 6 : isMajor ? 4.5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      const x3 = cx + Math.cos(ang) * rInner;
      const y3 = cy + Math.sin(ang) * rInner;
      const x4 = cx + Math.cos(ang) * (rInner - (isMajor ? 22 : 12));
      const y4 = cy + Math.sin(ang) * (rInner - (isMajor ? 22 : 12));
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = isMajor ? 3.5 : 2;
      ctx.beginPath();
      ctx.moveTo(x3, y3);
      ctx.lineTo(x4, y4);
      ctx.stroke();

      if (isMajor) {
        const val = -50 + i * 5;
        const label = val > 0 ? `+${val}` : `${val}`;
        ctx.fillStyle = val < 0 ? '#dc2626' : val > 0 ? '#15803d' : '#0f172a';
        ctx.font = isZero ? '900 34px monospace' : 'bold 25px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const labelRadius = isZero ? rOuter + 66 : rOuter + 60;
        ctx.fillText(
          label,
          cx + Math.cos(ang) * labelRadius,
          cy + Math.sin(ang) * labelRadius,
        );
      }
    }

    // Ký hiệu G lớn ở tâm, gạch ngang DC & đơn vị µA
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 100px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('G', cx, 410);

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - 58, 434);
    ctx.lineTo(cx + 58, 434);
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 30px monospace';
    ctx.fillText('μA', cx, 474);

    // Ký hiệu cấp chính xác bên phải & tam giác bên trái đồng bộ với Ampe kế / Vôn kế
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('C / 2.5', w - 135, 455);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(118, 390);
    ctx.lineTo(154, 446);
    ctx.lineTo(82, 446);
    ctx.closePath();
    ctx.stroke();
  });
}

function drawGalvanometerStripTexture(): THREE.CanvasTexture {
  return getCachedTexture('meter-strip-galvanometer-v1', 512, 160, (ctx, w, h) => {
    ctx.fillStyle = '#b45309';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, w - 12, h - 12);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const xs = [92, 256, 420];
    ['-', 'G0', 'G1'].forEach((lbl, idx) => {
      ctx.fillText(lbl, xs[idx], 128);
    });
  }, 8);
}

function createDecorativeBindingPost(
  colorHex: number,
  x: number,
  y: number,
  z: number,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const brassNut = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0066, 0.0066, 0.003, 18),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.88 }),
  );
  brassNut.position.y = 0.0015;
  g.add(brassNut);

  const insulator = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0056, 0.0062, 0.011, 24),
    new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.32,
      metalness: 0.08,
    }),
  );
  insulator.position.y = 0.007;
  insulator.castShadow = true;
  g.add(insulator);

  const bore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0029, 0.0029, 0.012, 16),
    new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.22, metalness: 0.92 }),
  );
  bore.position.y = 0.0072;
  g.add(bore);

  const innerHole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0019, 0.0019, 0.0124, 14),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 }),
  );
  innerHole.position.y = 0.0073;
  g.add(innerHole);

  return g;
}

export function buildGalvanometerMeterModel(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'galvanometer_meter';

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'body';

  const blackAbsMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    roughness: 0.44,
    metalness: 0.08,
  });

  // Đế trước nằm thấp giống Ampe kế, chứa dải nhãn & 3 cọc cắm (-, G0, G1)
  const frontDeck = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.02, 0.048), blackAbsMat);
  frontDeck.position.set(0, 0.01, 0.039);
  frontDeck.castShadow = true;
  frontDeck.receiveShadow = true;
  bodyGroup.add(frontDeck);

  const colorStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.106, 0.0024, 0.034),
    new THREE.MeshStandardMaterial({ map: drawGalvanometerStripTexture(), roughness: 0.32 }),
  );
  colorStrip.position.set(0, 0.0205, 0.045);
  bodyGroup.add(colorStrip);

  // Thân đồng hồ mặt nghiêng kiểu nêm đồng nhất cấu trúc với Ampe kế
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-0.044, 0.0);
  bodyShape.lineTo(0.022, 0.0);
  bodyShape.lineTo(0.022, 0.02);
  bodyShape.lineTo(-0.004, 0.098);
  bodyShape.lineTo(-0.044, 0.088);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.114,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  bodyGeo.translate(0, 0, -0.057);
  bodyGeo.rotateY(-Math.PI / 2);

  const rearHousing = new THREE.Mesh(bodyGeo, blackAbsMat);
  rearHousing.castShadow = true;
  rearHousing.receiveShadow = true;
  bodyGroup.add(rearHousing);

  const dialTilt = -Math.atan2(0.026, 0.078);

  // Mặt chia độ trắng kem vạch 0 ở giữa (-50 .. 0 .. +50 µA)
  const dialFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.098, 0.068),
    new THREE.MeshBasicMaterial({ map: drawGalvanometerDialCanvas() }),
  );
  dialFace.name = 'scale_marks';
  dialFace.position.set(0, 0.061, 0.011);
  dialFace.rotation.x = dialTilt;
  g.add(dialFace);

  // Kim chỉ thị (node 'plunger') mặc định nằm đứng tại vạch 0
  const needleGroup = new THREE.Group();
  needleGroup.position.set(0, 0.036, 0.021);
  needleGroup.rotation.x = dialTilt;

  const needlePivot = new THREE.Group();
  needlePivot.name = 'plunger';
  needlePivot.rotation.z = 0;

  const needlePointer = new THREE.Mesh(
    new THREE.ConeGeometry(0.0014, 0.046, 8),
    new THREE.MeshBasicMaterial({ color: 0xdc2626 }),
  );
  needlePointer.position.set(0, 0.023, 0.0015);
  needlePivot.add(needlePointer);

  const pivotCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0036, 0.0036, 0.002, 16).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 }),
  );
  pivotCap.position.set(0, 0, 0.002);
  needlePivot.add(pivotCap);

  needleGroup.add(needlePivot);
  g.add(needleGroup);

  // Mặt kính Acrylic trong suốt & vít chỉnh 0 giống hệt Ampe kế
  const glassCover = new THREE.Mesh(
    new THREE.PlaneGeometry(0.105, 0.075),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.16,
      roughness: 0.06,
      clearcoat: 0.8,
      depthWrite: false,
    }),
  );
  glassCover.position.set(0, 0.061, 0.0155);
  glassCover.rotation.x = dialTilt;
  bodyGroup.add(glassCover);

  const zeroScrew = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0038, 0.0038, 0.003, 18).rotateX(Math.PI / 2),
    blackAbsMat,
  );
  zeroScrew.position.set(0, 0.033, 0.025);
  zeroScrew.rotation.x = dialTilt;
  bodyGroup.add(zeroScrew);

  // 3 cọc cắm mặt trước: Đen (-), Đỏ (G0), Đỏ (G1)
  bodyGroup.add(createDecorativeBindingPost(0x1e242b, -0.034, 0.022, 0.048));
  bodyGroup.add(createDecorativeBindingPost(0xd92626, 0.0, 0.022, 0.048));
  bodyGroup.add(createDecorativeBindingPost(0xd92626, 0.034, 0.022, 0.048));

  g.add(bodyGroup);
  return g;
}

// =============================================================================
// 9. CẦU CHÌ 1A BẢO VỆ MẠCH (giữ chuẩn kiểm thử O1–O2b)
// =============================================================================
export function buildDcFuse1AModel(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'dc_fuse_1a';

  const baseWidthM = 0.084;
  const baseHeightM = 0.008;
  const baseDepthM = 0.044;
  const assemblyRearZ = -0.008;

  const texW = 1024;
  const texH = 512;
  const virtualH = texW * (baseDepthM / baseWidthM);
  const scaleY = texH / virtualH;

  const drawFrontSilkscreen = (
    ctx: CanvasRenderingContext2D,
    bgColor: string,
    fgColor: string,
    symbolColor: string,
  ): void => {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, texW, texH);

    ctx.save();
    ctx.scale(1, scaleY);

    const symCx = texW / 2;
    const symCy = 342;
    const boxW = 78;
    const boxH = 28;
    ctx.strokeStyle = symbolColor;
    ctx.fillStyle = symbolColor;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(symCx - 80, symCy);
    ctx.lineTo(symCx + 80, symCy);
    ctx.stroke();

    ctx.strokeRect(symCx - boxW / 2, symCy - boxH / 2, boxW, boxH);

    for (const endX of [symCx - 80, symCx + 80]) {
      ctx.beginPath();
      ctx.arc(endX, symCy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = fgColor;
    ctx.font =
      '700 66px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CẦU CHÌ 1A', texW / 2, 446);

    ctx.restore();
  };

  const topTex = getCachedTexture('fuse-1a-top', texW, texH, (ctx) => {
    drawFrontSilkscreen(ctx, '#1e293b', '#ffffff', '#e2e8f0');
  });
  const emissiveTex = getCachedTexture('fuse-1a-emissive', texW, texH, (ctx) => {
    drawFrontSilkscreen(ctx, '#000000', '#ffffff', '#e2e8f0');
  });

  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42 });
  const topMat = new THREE.MeshStandardMaterial({
    map: topTex,
    emissive: 0xffffff,
    emissiveMap: emissiveTex,
    emissiveIntensity: 0.28,
    roughness: 0.42,
  });

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(baseWidthM, baseHeightM, baseDepthM),
    [darkMat, darkMat, topMat, darkMat, darkMat, darkMat],
  );
  base.position.y = baseHeightM / 2;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.25, metalness: 0.88 });
  for (const x of [-0.026, 0.026]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.006, 20), brassMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.set(x, 0.016, assemblyRearZ);
    cap.castShadow = false;
    g.add(cap);
  }

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.28,
    roughness: 0.06,
    metalness: 0.1,
    envMapIntensity: 0.8,
    transmission: 0,
    depthWrite: false,
  });
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.052, 20), glassMat);
  glass.rotation.z = Math.PI / 2;
  glass.position.set(0, 0.016, assemblyRearZ);
  glass.name = 'fuse_glass';
  g.add(glass);

  const fuseWire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0012, 0.0012, 0.046, 10),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.9 }),
  );
  fuseWire.rotation.z = Math.PI / 2;
  fuseWire.position.set(0, 0.016, assemblyRearZ);
  fuseWire.name = 'fuse_element';
  g.add(fuseWire);

  g.add(createBananaTerminalSocket('FUSE_IN', 'FUSE IN', 0x1e242b, -0.032, 0.014, assemblyRearZ));
  g.add(createBananaTerminalSocket('FUSE_OUT', 'FUSE OUT', 0xd92626, 0.032, 0.014, assemblyRearZ));

  return g;
}

// =============================================================================
// 10. ĐIỆN TRỞ CỐ ĐỊNH 4 VẠCH MÀU — Thân gốm "xương chó" màu kem, 4 vòng màu
//     chuẩn EIA, 2 chân đồng mạ thiếc uốn cong cắm vào 2 cọc RES_A / RES_B
//     Chuẩn ảnh thực image_d467ee6f.png (Cam-Đen-Nâu-Nhũ vàng = 300Ω)
// =============================================================================
const EIA_DIGIT_COLORS: Record<number, string> = {
  0: '#111827', // Đen
  1: '#7c2d12', // Nâu
  2: '#dc2626', // Đỏ
  3: '#f97316', // Cam
  4: '#eab308', // Vàng
  5: '#16a34a', // Lục
  6: '#2563eb', // Lam
  7: '#7e22ce', // Tím
  8: '#64748b', // Xám
  9: '#f8fafc', // Trắng
};

export function getResistorColorBands(ohm: number): [string, string, string, string] {
  const rounded = Math.max(1, Math.round(ohm));
  if (rounded < 10) {
    // Ví dụ 5Ω: Lục - Đen - Nhũ vàng (×0.1) - Nhũ vàng (±5%)
    return [EIA_DIGIT_COLORS[rounded] || '#16a34a', EIA_DIGIT_COLORS[0], '#d4af37', '#d4af37'];
  }
  const s = String(rounded);
  const d1 = Number(s[0]);
  const d2 = Number(s[1]);
  const multPow = Math.max(0, s.length - 2);
  return [
    EIA_DIGIT_COLORS[d1] || '#7c2d12',
    EIA_DIGIT_COLORS[d2] || '#111827',
    EIA_DIGIT_COLORS[multPow] || '#111827',
    '#d4af37', // ±5% Nhũ vàng
  ];
}

function getResistorBodyTexture(ohm: number): THREE.CanvasTexture {
  const normalized = Math.max(1, Math.round(ohm));
  return getCachedTexture(`resistor-ceramic-${normalized}`, 256, 512, (ctx, w, h) => {
    // Nền gốm oxit kim loại màu kem ấm (chuẩn ảnh image_d467ee6f.png)
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#dac39a');
    grad.addColorStop(0.2, '#e6d3b1');
    grad.addColorStop(0.5, '#ede0c6');
    grad.addColorStop(0.8, '#e6d3b1');
    grad.addColorStop(1, '#d3ba8f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 4 vạch màu quấn quanh thân trụ theo trục Y (sau khi rotateZ(-PI/2): Y dọc thân X)
    const [b1, b2, b3, b4] = getResistorColorBands(normalized);
    const bandDefs: Array<{ y: number; bh: number; color: string; metallic?: boolean }> = [
      { y: 112, bh: 44, color: b1 },
      { y: 190, bh: 40, color: b2 },
      { y: 266, bh: 40, color: b3 },
      { y: 382, bh: 38, color: b4, metallic: true },
    ];
    for (const band of bandDefs) {
      if (band.metallic) {
        const gGold = ctx.createLinearGradient(0, 0, w, 0);
        gGold.addColorStop(0, '#9a7b2c');
        gGold.addColorStop(0.35, '#f2d36b');
        gGold.addColorStop(0.65, '#c89e32');
        gGold.addColorStop(1, '#9a7b2c');
        ctx.fillStyle = gGold;
      } else {
        ctx.fillStyle = band.color;
      }
      ctx.fillRect(0, band.y, w, band.bh);
    }
  }, 8);
}

export function buildDcResistorModel(defaultOhm = 10): THREE.Group {
  const g = new THREE.Group();
  g.name = 'dc_resistor';

  // Đế gá mica/polycarbonate trong mờ tối giản giúp điện trở đứng vững và lộ rõ 2 cọc cắm
  const saddleMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6edf5,
    transparent: true,
    opacity: 0.65,
    roughness: 0.25,
    clearcoat: 0.5,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.008, 0.034), saddleMat);
  base.position.y = 0.004;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Thân gốm "xương chó" (phình ở hai đầu, eo thon giữa) bằng LatheGeometry
  const rPts: THREE.Vector2[] = [];
  const halfLen = 0.022;
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 -> 1
    const y = (t - 0.5) * halfLen * 2;
    const u = Math.abs(t - 0.5) * 2; // 0 ở giữa, 1 ở hai đầu
    let rad = 0.0062;
    if (u > 0.86) {
      // Đuôi bo tròn thu vào chân thiếc
      const tail = (u - 0.86) / 0.14;
      rad = 0.0076 * Math.sqrt(Math.max(0.02, 1 - tail * tail * 0.92));
    } else {
      // Hai vai phình nhẹ ở u ≈ 0.65..0.86
      const bulge = Math.exp(-Math.pow((u - 0.72) / 0.22, 2)) * 0.0018;
      rad = 0.006 + bulge;
    }
    rPts.push(new THREE.Vector2(rad, y));
  }

  const ceramicGeo = new THREE.LatheGeometry(rPts, 32).rotateZ(-Math.PI / 2);
  const ceramicMat = new THREE.MeshStandardMaterial({
    map: getResistorBodyTexture(defaultOhm),
    roughness: 0.42,
    metalness: 0.04,
    emissive: 0xff4500,
    emissiveIntensity: 0,
  });
  const ceramicBody = new THREE.Mesh(ceramicGeo, ceramicMat);
  ceramicBody.position.set(0, 0.022, 0);
  ceramicBody.castShadow = true;
  ceramicBody.name = 'resistor_body';
  ceramicBody.userData = { lastResistanceOhm: defaultOhm };
  g.add(ceramicBody);

  // 2 chân đồng mạ thiếc uốn từ hai đầu thân gốm cắm xuống 2 cọc RES_A & RES_B
  const tinLeadMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    roughness: 0.18,
    metalness: 0.94,
  });
  for (const sign of [-1, 1]) {
    const leadCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sign * 0.021, 0.022, 0),
      new THREE.Vector3(sign * 0.032, 0.022, 0),
      new THREE.Vector3(sign * 0.037, 0.019, 0),
      new THREE.Vector3(sign * 0.038, 0.009, 0),
    ]);
    const leadMesh = new THREE.Mesh(new THREE.TubeGeometry(leadCurve, 16, 0.0014, 10, false), tinLeadMat);
    leadMesh.castShadow = false;
    g.add(leadMesh);
  }

  // 2 cọc cắm RES_A (trái) & RES_B (phải)
  g.add(createBananaTerminalSocket('RES_A', 'RES A', 0xd92626, -0.038, 0.008, 0));
  g.add(createBananaTerminalSocket('RES_B', 'RES B', 0x1e242b, 0.038, 0.008, 0));

  return g;
}

// =============================================================================
// 11. DÂY ĐIỆN BẮP CHUỐI ĐỎ & XANH — Đầu phích đúc vai vuông có 2 vít kẹp đen,
//     chấu cắm xẻ rãnh sáng bóng, dây mềm võng tự nhiên (giữ chuẩn O6–O10)
//     Chuẩn ảnh day-dien-mau-do_5df4515d.jpg & day-dien-mau-xanh_7d3ad33f.jpg
// =============================================================================
export interface BananaWireBuildOptions {
  looseStart?: boolean;
  looseEnd?: boolean;
  draggingStart?: boolean;
  draggingEnd?: boolean;
  bodyDragging?: boolean;
  snapPreviewStart?: boolean;
  snapPreviewEnd?: boolean;
  stackIndexStart?: number;
  stackIndexEnd?: number;
  benchSurfaceY?: number;
  bowSign?: number;
  selected?: boolean;
  currentA?: number;
}

export function buildDcWireBananaModel(colorHex = 0xdc2626): THREE.Group {
  const g = new THREE.Group();
  g.name = 'dc_wire_banana';
  const wire = build3DBananaWireBetweenPoints(
    'catalog',
    new THREE.Vector3(-0.08, 0.03, 0),
    new THREE.Vector3(0.08, 0.03, 0),
    colorHex,
    0.055,
    { looseStart: true, looseEnd: true },
  );
  g.add(wire);
  return g;
}

function positionPlugAndComputeTail(
  plug: THREE.Group,
  pt: THREE.Vector3,
  otherPt: THREE.Vector3,
  loose: boolean,
  dragging: boolean,
  bodyDragging: boolean,
  snapPreview: boolean,
  stackIndex: number,
  benchY: number,
): THREE.Vector3 {
  if (snapPreview) {
    plug.rotation.order = 'XYZ';
    plug.rotation.set(0, 0, 0);
    plug.position.set(pt.x, pt.y + 0.018, pt.z);
  } else if (loose && !dragging) {
    const dir = new THREE.Vector3(pt.x - otherPt.x, 0, pt.z - otherPt.z);
    if (dir.lengthSq() < 1e-8) dir.set(1, 0, 0);
    dir.normalize();
    plug.position.set(pt.x, benchY + (bodyDragging ? 0.018 : 0.006), pt.z);
    plug.rotation.order = 'YXZ';
    plug.rotation.y = Math.atan2(dir.x, dir.z);
    plug.rotation.x = -Math.PI / 2;
    plug.rotation.z = 0;
  } else if (dragging) {
    const dir = new THREE.Vector3(otherPt.x - pt.x, 0, otherPt.z - pt.z);
    if (dir.lengthSq() < 1e-8) dir.set(0, 0, 1);
    dir.normalize();
    plug.position.copy(pt);
    plug.rotation.order = 'YXZ';
    plug.rotation.y = Math.atan2(dir.x, dir.z);
    plug.rotation.x = 0.22;
    plug.rotation.z = 0;
  } else {
    plug.rotation.order = 'XYZ';
    plug.rotation.set(0, 0, 0);
    const clampedStack = Math.max(0, Math.min(3, stackIndex));
    plug.position.set(pt.x, pt.y + 0.012 + clampedStack * 0.008, pt.z);
  }
  plug.updateMatrixWorld(true);
  return new THREE.Vector3(0, 0.032, 0).applyMatrix4(plug.matrixWorld);
}

function buildBananaCableCurve(
  sTailRaw: THREE.Vector3,
  eTailRaw: THREE.Vector3,
  bothLoose: boolean,
  bodyDragging: boolean,
  benchY: number,
  bowSign: number,
): THREE.CatmullRomCurve3 {
  const sTail = sTailRaw.clone();
  const eTail = eTailRaw.clone();
  let dist = sTail.distanceTo(eTail);
  if (dist < 0.006) {
    eTail.x += 0.006;
    dist = sTail.distanceTo(eTail);
  }
  if (bothLoose) {
    const chord = new THREE.Vector3(eTail.x - sTail.x, 0, eTail.z - sTail.z);
    const flatLen = chord.length();
    const perp =
      flatLen > 1e-5
        ? new THREE.Vector3(-chord.z / flatLen, 0, chord.x / flatLen)
        : new THREE.Vector3(0, 0, 1);
    const bow = Math.max(0.022, Math.min(0.075, flatLen * 0.34)) * (bowSign >= 0 ? 1 : -1);
    const baseY = benchY + (bodyDragging ? 0.018 : 0.0055);
    const mid = sTail.clone().lerp(eTail, 0.5).addScaledVector(perp, bow);
    mid.y = baseY + Math.min(0.005, flatLen * 0.015);
    const ctrl1 = sTail.clone().lerp(eTail, 0.25).addScaledVector(perp, bow * 0.72);
    ctrl1.y = baseY + 0.001;
    const ctrl2 = sTail.clone().lerp(eTail, 0.75).addScaledVector(perp, bow * 0.72);
    ctrl2.y = baseY + 0.001;
    return new THREE.CatmullRomCurve3([sTail, ctrl1, mid, ctrl2, eTail]);
  }

  const minFloorY = benchY + 0.0055;
  const chord = new THREE.Vector3(eTail.x - sTail.x, 0, eTail.z - sTail.z);
  const flatLen = chord.length();
  const perp =
    flatLen > 1e-5
      ? new THREE.Vector3(-chord.z / flatLen, 0, chord.x / flatLen)
      : new THREE.Vector3(0, 0, 1);
  const sideBow = Math.min(0.032, flatLen * 0.08) * (bowSign >= 0 ? 1 : -1);
  const droop = Math.min(0.048, dist * 0.24);
  const mid = sTail.clone().lerp(eTail, 0.5).addScaledVector(perp, sideBow);
  mid.y = Math.max(minFloorY, Math.min(sTail.y, eTail.y) - droop);
  const ctrl1 = sTail.clone().lerp(mid, 0.45);
  ctrl1.y = Math.max(minFloorY, ctrl1.y - 0.008);
  const ctrl2 = eTail.clone().lerp(mid, 0.45);
  ctrl2.y = Math.max(minFloorY, ctrl2.y - 0.008);
  return new THREE.CatmullRomCurve3([sTail, ctrl1, mid, ctrl2, eTail]);
}

export function update3DBananaWireGroupInPlace(
  wireGroup: THREE.Group,
  pStart: THREE.Vector3,
  pEnd: THREE.Vector3,
  colorHex: number,
  opts?: BananaWireBuildOptions,
): boolean {
  const plugFrom = wireGroup.getObjectByName('plug_from') as THREE.Group | undefined;
  const plugTo = wireGroup.getObjectByName('plug_to') as THREE.Group | undefined;
  const cableMesh = wireGroup.getObjectByName('wire_cable_mesh') as THREE.Mesh | undefined;
  const cableHitMesh = wireGroup.getObjectByName('wire_cable_hit_proxy') as THREE.Mesh | undefined;
  if (!plugFrom || !plugTo || !cableMesh) return false;

  const benchY = opts?.benchSurfaceY ?? 0;
  const looseStart = Boolean(opts?.looseStart);
  const looseEnd = Boolean(opts?.looseEnd);
  const draggingStart = Boolean(opts?.draggingStart);
  const draggingEnd = Boolean(opts?.draggingEnd);
  const bodyDragging = Boolean(opts?.bodyDragging);
  const snapPreviewStart = Boolean(opts?.snapPreviewStart);
  const snapPreviewEnd = Boolean(opts?.snapPreviewEnd);

  const sTail = positionPlugAndComputeTail(
    plugFrom,
    pStart,
    pEnd,
    looseStart,
    draggingStart,
    bodyDragging,
    snapPreviewStart,
    opts?.stackIndexStart ?? 0,
    benchY,
  );
  const eTail = positionPlugAndComputeTail(
    plugTo,
    pEnd,
    pStart,
    looseEnd,
    draggingEnd,
    bodyDragging,
    snapPreviewEnd,
    opts?.stackIndexEnd ?? 0,
    benchY,
  );

  const curve = buildBananaCableCurve(
    sTail,
    eTail,
    looseStart && looseEnd && !draggingStart && !draggingEnd && !snapPreviewStart && !snapPreviewEnd,
    bodyDragging,
    benchY,
    opts?.bowSign ?? 1,
  );
  const nextGeo = new THREE.TubeGeometry(curve, 40, 0.0022, 10, false);
  cableMesh.geometry.dispose();
  cableMesh.geometry = nextGeo;

  if (cableHitMesh) {
    const nextHitGeo = new THREE.TubeGeometry(curve, 16, 0.011, 6, false);
    cableHitMesh.geometry.dispose();
    cableHitMesh.geometry = nextHitGeo;
  }

  const heatRatio = Math.max(0, Math.min(1, ((opts?.currentA ?? 0) - 0.5) / 3.5));
  if (cableMesh.material instanceof THREE.MeshStandardMaterial) {
    cableMesh.material.color.setHex(colorHex);
    cableMesh.material.emissive.setHex(opts?.selected ? 0xfacc15 : 0xff4500);
    cableMesh.material.emissiveIntensity = opts?.selected ? 0.5 : heatRatio * 0.9;
  }
  const updatePlugMat = (plug: THREE.Group) => {
    const body = plug.getObjectByName('plug_handle') as THREE.Mesh | undefined;
    if (body && body.material instanceof THREE.MeshStandardMaterial) {
      body.material.color.setHex(colorHex);
      body.material.emissive.setHex(opts?.selected ? 0xfacc15 : 0x000000);
      body.material.emissiveIntensity = opts?.selected ? 0.5 : 0;
    }
  };
  updatePlugMat(plugFrom);
  updatePlugMat(plugTo);
  return true;
}

export function build3DBananaWireBetweenPoints(
  wireId: string,
  pStart: THREE.Vector3,
  pEnd: THREE.Vector3,
  colorHex: number,
  arcLift = 0.055,
  opts?: BananaWireBuildOptions,
): THREE.Group {
  const g = new THREE.Group();
  g.name = `banana_wire_${wireId}`;
  g.userData = {
    isCircuitWire: true,
    wireId,
  };
  void arcLift;

  const heatRatio = Math.max(
    0,
    Math.min(1, ((opts?.currentA ?? 0) - 0.5) / 3.5),
  );
  const cableMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.34,
    metalness: 0.08,
    emissive: opts?.selected ? 0xfacc15 : 0xff4500,
    emissiveIntensity: opts?.selected ? 0.5 : heatRatio * 0.9,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.3,
    metalness: 0.1,
    emissive: opts?.selected ? 0xfacc15 : 0x000000,
    emissiveIntensity: opts?.selected ? 0.5 : 0,
  });
  const pinMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.92,
  });
  const screwMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.45,
    metalness: 0.55,
  });

  const benchY = opts?.benchSurfaceY ?? 0;
  const looseStart = Boolean(opts?.looseStart);
  const looseEnd = Boolean(opts?.looseEnd);
  const draggingStart = Boolean(opts?.draggingStart);
  const draggingEnd = Boolean(opts?.draggingEnd);
  const bodyDragging = Boolean(opts?.bodyDragging);
  const snapPreviewStart = Boolean(opts?.snapPreviewStart);
  const snapPreviewEnd = Boolean(opts?.snapPreviewEnd);

  const buildPlug = (
    pt: THREE.Vector3,
    otherPt: THREE.Vector3,
    end: 'from' | 'to',
    loose: boolean,
    dragging: boolean,
    snapPreview: boolean,
    stackIndex: number,
  ): THREE.Vector3 => {
    const plug = new THREE.Group();
    plug.name = end === 'from' ? 'plug_from' : 'plug_to';
    const plugUserData = {
      isCircuitPlug: true,
      wireId,
      end,
      plugRole: end === 'from' ? 'plugA' : 'plugB',
    };
    plug.userData = plugUserData;

    // Chốt kim loại bắp chuối Ø4mm dài 0.014m sáng bóng (metalness: 0.92, roughness: 0.14)
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.0018, 0.014, 14), pinMat);
    pin.position.y = -0.001;
    pin.userData = plugUserData;
    plug.add(pin);

    const pinBulge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0025, 0.002, 0.006, 12),
      pinMat,
    );
    pinBulge.position.y = -0.002;
    pinBulge.userData = plugUserData;
    plug.add(pinBulge);

    // Vỏ tay cầm hình trụ nhựa Đỏ/Đen/Xanh dài 0.026m, bán kính 0.0055m
    const bootBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0055, 0.0055, 0.026, 20),
      bootMat,
    );
    bootBody.name = 'plug_handle';
    bootBody.position.y = 0.019;
    bootBody.castShadow = true;
    bootBody.userData = plugUserData;
    plug.add(bootBody);

    // Cổ thuôn nối dây cáp
    const strainNeck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0028, 0.0042, 0.004, 14),
      bootMat,
    );
    strainNeck.position.y = 0.0325;
    strainNeck.userData = plugUserData;
    plug.add(strainNeck);

    // Chi tiết lỗ bắt vít bên hông tay cầm
    const screw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0014, 0.0014, 0.0114, 10).rotateX(Math.PI / 2),
      screwMat,
    );
    screw.position.set(0, 0.0185, 0);
    screw.userData = plugUserData;
    plug.add(screw);

    // Khối cầu Hitbox tàng hình (bán kính 0.028m) bọc quanh đầu cắm để luôn dễ bắt khi kéo/rút
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 12, 12),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    hit.position.y = 0.015;
    hit.userData = plugUserData;
    plug.add(hit);

    g.add(plug);
    return positionPlugAndComputeTail(
      plug,
      pt,
      otherPt,
      loose,
      dragging,
      bodyDragging,
      snapPreview,
      stackIndex,
      benchY,
    );
  };

  const sTop = buildPlug(
    pStart,
    pEnd,
    'from',
    looseStart,
    draggingStart,
    snapPreviewStart,
    opts?.stackIndexStart ?? 0,
  );
  const eTop = buildPlug(
    pEnd,
    pStart,
    'to',
    looseEnd,
    draggingEnd,
    snapPreviewEnd,
    opts?.stackIndexEnd ?? 0,
  );

  const curve = buildBananaCableCurve(
    sTop,
    eTop,
    looseStart && looseEnd && !draggingStart && !draggingEnd && !snapPreviewStart && !snapPreviewEnd,
    bodyDragging,
    benchY,
    opts?.bowSign ?? 1,
  );
  const cableGeo = new THREE.TubeGeometry(curve, 40, 0.0022, 10, false);
  const cableMesh = new THREE.Mesh(cableGeo, cableMat);
  cableMesh.name = 'wire_cable_mesh';
  cableMesh.castShadow = false;
  cableMesh.userData = { isCircuitWire: true, isCircuitWireBody: true, wireId };
  g.add(cableMesh);

  // Vỏ Hitbox tàng hình rộng hơn cho thân dây để dễ bấm chọn và kéo cả sợi dây
  const cableHitGeo = new THREE.TubeGeometry(curve, 16, 0.011, 6, false);
  const cableHitMesh = new THREE.Mesh(
    cableHitGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  cableHitMesh.name = 'wire_cable_hit_proxy';
  cableHitMesh.userData = { isCircuitWire: true, isCircuitWireBody: true, wireId, isHitProxy: true };
  g.add(cableHitMesh);

  return g;
}

// =============================================================================
// 12. ĐỒNG BỘ TRẠNG THÁI ĐỘNG LÊN MÔ HÌNH 3D
// =============================================================================
export function applyDcCircuitInstanceStateToObject3D(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
  arch: string,
): void {
  if (arch === 'dc-battery-holder') {
    const slot1Mesh = instanceRoot.getObjectByName('battery_slot_1_mesh');
    const slot2Mesh = instanceRoot.getObjectByName('battery_slot_2_mesh');
    const hasStandalone1 = Boolean(instanceRoot.userData?.slot1HasStandaloneBattery);
    const hasStandalone2 = Boolean(instanceRoot.userData?.slot2HasStandaloneBattery);
    if (slot1Mesh) {
      slot1Mesh.visible = !hasStandalone1 && instance.instanceState.slot1Inserted !== false;
      // Mặc định (+PI/2): (+) ở -X (BAT1_POS), đảo cực (-PI/2): (+) ở +X
      slot1Mesh.rotation.y = instance.instanceState.slot1Reversed ? -Math.PI / 2 : Math.PI / 2;
    }
    if (slot2Mesh) {
      slot2Mesh.visible = !hasStandalone2 && instance.instanceState.slot2Inserted !== false;
      // Mặc định (-PI/2): (+) ở +X (BAT2_POS), đảo cực (+PI/2): (+) ở -X
      slot2Mesh.rotation.y = instance.instanceState.slot2Reversed ? Math.PI / 2 : -Math.PI / 2;
    }
  } else if (arch === 'dc-knife-switch') {
    const bladePivot = instanceRoot.getObjectByName('switch_blade_pivot');
    if (bladePivot) {
      const isClosed = Boolean(instance.instanceState.switchClosed);
      const targetAngle = isClosed ? 0.0 : 0.58;
      bladePivot.userData.targetRotationZ = targetAngle;
      // Nếu không có vòng lặp animation (vd unit test), đặt ngay hoặc lerp nhanh
      bladePivot.rotation.z = targetAngle;
    }
  } else if (arch === 'dc-rheostat-20') {
    const wiper = instanceRoot.getObjectByName('plunger');
    if (wiper) {
      const ratio = THREE.MathUtils.clamp(
        typeof instance.instanceState.sliderRatio === 'number'
          ? instance.instanceState.sliderRatio
          : 0.4,
        0,
        1,
      );
      wiper.position.x = -0.052 + ratio * 0.104;
    }
  } else if (arch === 'dc-light-bulb-126') {
    const burned = Boolean(instance.instanceState.bulbBurned);
    const iAbs = Math.abs(instance.instanceState.bulbCurrentA ?? 0);
    const warmup =
      typeof instance.instanceState.bulbGlowW === 'number'
        ? THREE.MathUtils.clamp(instance.instanceState.bulbGlowW, 0, 1)
        : 1;

    let filamentIntensity = 0;
    let filamentEmissiveHex = 0x000000;
    let glassIntensity = 0;
    let glassEmissiveHex = 0x000000;
    let lightIntensity = 0;

    if (!burned && iAbs >= 0.05) {
      if (iAbs < 0.14) {
        // 0.05A <= I < 0.14A: Sáng mờ (ánh cam ấm)
        const t = (iAbs - 0.05) / (0.14 - 0.05);
        filamentEmissiveHex = 0xff8a1c;
        glassEmissiveHex = 0xff7b1a;
        filamentIntensity = (1.0 + t * 1.1) * warmup;
        glassIntensity = (0.3 + t * 0.35) * warmup;
        lightIntensity = (0.65 + t * 0.85) * warmup;
      } else if (iAbs <= 0.45) {
        // 0.14A <= I <= 0.45A: Sáng rõ / định mức (vàng rực; 1 đèn trên 3V đạt ~0.33A)
        const t = (iAbs - 0.14) / (0.45 - 0.14);
        filamentEmissiveHex = 0xffdd55;
        glassEmissiveHex = 0xffc83d;
        filamentIntensity = (2.2 + t * 1.6) * warmup;
        glassIntensity = (0.7 + t * 0.5) * warmup;
        lightIntensity = (1.55 + t * 1.65) * warmup;
      } else {
        // I > 0.45A: Sáng chói / quá áp
        const t = Math.min(1, (iAbs - 0.45) / 0.25);
        filamentEmissiveHex = 0xfff3b0;
        glassEmissiveHex = 0xffe066;
        filamentIntensity = (3.8 + t * 0.7) * warmup;
        glassIntensity = (1.2 + t * 0.45) * warmup;
        lightIntensity = (3.2 + t * 1.4) * warmup;
      }
    }

    const filament = instanceRoot.getObjectByName('bulb_filament') as THREE.Mesh | undefined;
    if (filament && filament.material instanceof THREE.MeshStandardMaterial) {
      filament.material.emissiveIntensity = filamentIntensity;
      filament.material.emissive.setHex(filamentEmissiveHex);
      if (burned) filament.material.color.setHex(0x111827);
      else if (filamentIntensity > 0) filament.material.color.setHex(filamentEmissiveHex);
      else filament.material.color.setHex(0x78350f);
    }

    const glassGlobe = instanceRoot.getObjectByName('bulb_glass_globe') as THREE.Mesh | undefined;
    if (glassGlobe && glassGlobe.material instanceof THREE.MeshPhysicalMaterial) {
      glassGlobe.material.emissiveIntensity = glassIntensity;
      glassGlobe.material.emissive.setHex(glassEmissiveHex);
    }

    const pointLight = instanceRoot.getObjectByName('bulb_point_light') as
      | THREE.PointLight
      | undefined;
    if (pointLight) {
      pointLight.color.setHex(0xffdd77);
      pointLight.distance = 0.35;
      pointLight.intensity = lightIntensity;
    }
  } else if (arch === 'dc-fuse-1a') {
    const fuseElement = instanceRoot.getObjectByName('fuse_element');
    if (fuseElement) {
      fuseElement.visible = !instance.instanceState.fuseBlown;
    }
  } else if (arch === 'dc-resistor') {
    const resMesh = instanceRoot.getObjectByName('resistor_body') as THREE.Mesh | undefined;
    if (resMesh && resMesh.material instanceof THREE.MeshStandardMaterial) {
      const rOhm =
        typeof instance.instanceState.resistanceOhm === 'number' &&
        instance.instanceState.resistanceOhm > 0
          ? instance.instanceState.resistanceOhm
          : 10;
      if (resMesh.userData.lastResistanceOhm !== rOhm) {
        resMesh.userData.lastResistanceOhm = rOhm;
        resMesh.material.map = getResistorBodyTexture(rOhm);
        resMesh.material.needsUpdate = true;
      }
      const pW = instance.instanceState.resistorPowerW ?? 0;
      resMesh.material.emissiveIntensity = THREE.MathUtils.clamp((pW - 0.8) / 2.5, 0, 0.75);
    }
  } else if (arch === 'dc-power-supply') {
    const uVal = THREE.MathUtils.clamp(
      typeof instance.instanceState.supplyVoltageV === 'number'
        ? instance.instanceState.supplyVoltageV
        : 6.0,
      0,
      12,
    );
    const isClosed =
      instance.instanceState.switchClosed !== false &&
      instance.instanceState.isPoweredOn !== false;
    const dial = instanceRoot.getObjectByName('handle');
    if (dial) {
      // 0V -> +2.15 rad, 6V -> 0 rad, 12V -> -2.15 rad
      dial.rotation.z = ((6 - uVal) / 6) * 2.15;
    }
    const rocker = instanceRoot.getObjectByName('psu_switch_rocker') as
      | THREE.Mesh
      | undefined;
    if (rocker && rocker.material instanceof THREE.MeshPhysicalMaterial) {
      rocker.rotation.x = isClosed ? -0.18 : 0.2;
      rocker.material.color.setHex(isClosed ? 0x16a34a : 0xdc2626);
      rocker.material.emissive.setHex(isClosed ? 0x15803d : 0x7f1d1d);
    }
    const led = instanceRoot.getObjectByName('psu_power_led') as
      | THREE.Mesh
      | undefined;
    if (led && led.material instanceof THREE.MeshStandardMaterial) {
      const active = isClosed && uVal > 0.01;
      led.material.color.setHex(active ? 0x22c55e : 0xf59e0b);
      led.material.emissive.setHex(active ? 0x22c55e : 0xb45309);
      led.material.emissiveIntensity = active ? 1.2 : 0.35;
    }
    const vText = uVal.toFixed(1);
    const statusText = isClosed ? 'K: ĐÓNG' : 'K: MỞ';
    const accent = isClosed ? '#38bdf8' : '#f59e0b';
    updateDcDigitalLcdMeshes(
      instanceRoot,
      `NGUỒN DC 0-12V:${vText}:V:${statusText}`,
      'NGUỒN DC 0-12V',
      vText,
      'V',
      statusText,
      accent,
    );
  } else if (arch === 'dc-ammeter') {
    const rawI = instance.instanceState.ammeterReadingA ?? 0;
    const maxA = instance.instanceState.ammeterRangeMaxA ?? 0.6;
    const simI = computeSimulatedInstrumentReading(
      'dc-ammeter',
      rawI,
      instance.instanceId,
      {
        rangeKey: maxA > 1 ? '3A' : '0.6A',
        minClamp: 0,
        maxClamp: maxA,
      },
    );
    const iReading = simI.displayedValue;
    const needle = instanceRoot.getObjectByName('plunger');
    if (needle) {
      const baseAngle =
        typeof instance.instanceState.ammeterNeedleAngleDisplayRad === 'number'
          ? instance.instanceState.ammeterNeedleAngleDisplayRad
          : typeof instance.instanceState.ammeterNeedleAngleRad === 'number'
            ? instance.instanceState.ammeterNeedleAngleRad
            : 0.7;
      const needleOffset = simI.isSimulated ? -(simI.appliedDeviation / Math.max(0.1, maxA)) * 1.4 : 0;
      needle.rotation.z = THREE.MathUtils.clamp(baseAngle + needleOffset, -0.75, 0.75);
    }
    const iAbs = Math.abs(iReading);
    const iText = iAbs < 1.0 ? iReading.toFixed(3) : iReading.toFixed(2);
    const rangeTxt = `THANG ${maxA}A`;
    updateDcDigitalLcdMeshes(
      instanceRoot,
      `AMPE KẾ DC:${iText}:A:${rangeTxt}`,
      'AMPE KẾ DC',
      iText,
      'A',
      rangeTxt,
      iAbs > 0.001 ? '#34d399' : '#64748b',
    );
  } else if (arch === 'dc-voltmeter') {
    const rawV = instance.instanceState.voltmeterReadingV ?? 0;
    const maxV = instance.instanceState.voltmeterRangeMaxV ?? 6;
    const simV = computeSimulatedInstrumentReading(
      'dc-voltmeter',
      rawV,
      instance.instanceId,
      {
        rangeKey: maxV > 7 ? '12V' : '6V',
        minClamp: 0,
        maxClamp: maxV,
      },
    );
    const vReading = simV.displayedValue;
    const needle = instanceRoot.getObjectByName('plunger');
    if (needle) {
      const baseAngle =
        typeof instance.instanceState.voltmeterNeedleAngleDisplayRad === 'number'
          ? instance.instanceState.voltmeterNeedleAngleDisplayRad
          : typeof instance.instanceState.voltmeterNeedleAngleRad === 'number'
            ? instance.instanceState.voltmeterNeedleAngleRad
            : 0.7;
      const needleOffset = simV.isSimulated ? -(simV.appliedDeviation / Math.max(1, maxV)) * 1.4 : 0;
      needle.rotation.z = THREE.MathUtils.clamp(baseAngle + needleOffset, -0.75, 0.75);
    }
    const vText = vReading.toFixed(2);
    const rangeTxt = `THANG ${maxV}V`;
    updateDcDigitalLcdMeshes(
      instanceRoot,
      `VÔN KẾ DC:${vText}:V:${rangeTxt}`,
      'VÔN KẾ DC',
      vText,
      'V',
      rangeTxt,
      Math.abs(vReading) > 0.01 ? '#38bdf8' : '#64748b',
    );
  }
}
