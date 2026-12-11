import * as THREE from 'three';
import { GasStreamFilter } from '../kieu-du-lieu/mo-phong';

export interface GasSimulationController {
  group: THREE.Group;
  arrowsGroup: THREE.Group;
  update: (
    dt: number,
    isPlaying: boolean,
    streamFilter: GasStreamFilter,
    showArrows: boolean,
    emphasizeProcess: boolean,
    engineRpm: number,
    oxygenLevel: number
  ) => void;
  reset: () => void;
  dispose: () => void;
}

interface MoleculeParticle {
  t: number;
  laneOffsetY: number;
  laneOffsetZ: number;
  phase: number;
  spinSpeed: number;
  exitSide: number; // +1 or -1 for dual sports tailpipes
  beforeGroup: THREE.Group;
  afterGroup: THREE.Group;
  container: THREE.Group;
}

const _pos = new THREE.Vector3();
const _tangent = new THREE.Vector3();

/**
 * Conceptual 3D Gas Flow & Transformation Simulation:
 * Originates right inside the front 4-cylinder engine exhaust manifold (-1.58, 0.56, 0.14),
 * flows into the central honeycomb catalytic converter (0, 0.38, 0), arches over the rear axle,
 * and exits through the dual rear chrome tailpipes (+2.72, 0.32, ±0.46).
 *
 * - Stream 1 (Upper): Carbon monoxide (CO) [amber-orange + dark gray] -> Carbon dioxide (CO₂) [sky-blue + dark gray]
 *   Density of CO particles responds directly to Oxygen Level (Thiếu O₂ = dense CO; Đủ O₂ = sparse CO) & Engine RPM.
 * - Stream 2 (Lower): Oxide của nitrogen [crimson-rose] -> Nitrogen (N₂) [emerald-green]
 * - Subtle post-catalyst H₂O vapor beads appear after the converter core to complement CO₂ & N₂.
 */
export function createGasSimulation(): GasSimulationController {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const group = new THREE.Group();
  group.name = 'GasTransformationSimulation';

  const exhaustY = 0.38;

  const atomLargeGeo = trackGeo(new THREE.SphereGeometry(0.039, 16, 14));
  const atomSmallGeo = trackGeo(new THREE.SphereGeometry(0.033, 16, 14));
  const atomTinyGeo = trackGeo(new THREE.SphereGeometry(0.022, 12, 10));
  const bondGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.072, 10));
  bondGeo.rotateZ(Math.PI / 2);

  // Stream 1: CO (Graphite C + Warm Amber O) -> CO2 (Graphite C + Two Sky-Blue O linear)
  const matCarbon = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x0f172a,
      roughness: 0.35,
      metalness: 0.25,
      transparent: true,
      opacity: 1,
    })
  );
  const matCOOxygen = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.1,
      transparent: true,
      opacity: 1,
    })
  );
  const matCO2Oxygen = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.72,
      roughness: 0.22,
      metalness: 0.1,
      transparent: true,
      opacity: 1,
    })
  );
  const matBondCO = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfcd34d,
      roughness: 0.4,
      transparent: true,
      opacity: 0.92,
    })
  );
  const matBondCO2 = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      roughness: 0.4,
      transparent: true,
      opacity: 0.92,
    })
  );

  // Stream 2: Oxide of Nitrogen (Coral-Crimson N + Rose-Red O) -> Nitrogen N2 (Twin Emerald-Mint N)
  const matNOxNitrogen = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xbe123c,
      emissiveIntensity: 0.7,
      roughness: 0.25,
      metalness: 0.1,
      transparent: true,
      opacity: 1,
    })
  );
  const matNOxOxygen = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0x9f1239,
      emissiveIntensity: 0.6,
      roughness: 0.3,
      metalness: 0.1,
      transparent: true,
      opacity: 1,
    })
  );
  const matN2Atom = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x047857,
      emissiveIntensity: 0.75,
      roughness: 0.22,
      metalness: 0.1,
      transparent: true,
      opacity: 1,
    })
  );
  const matBondNOx = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfda4af,
      roughness: 0.4,
      transparent: true,
      opacity: 0.9,
    })
  );
  const matBondN2 = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa7f3d0,
      roughness: 0.35,
      transparent: true,
      opacity: 0.95,
    })
  );

  // Subtle clean H2O water vapor molecule exiting after converter
  const matH2O = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa5f3fc,
      emissive: 0x0891b2,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      transparent: true,
      opacity: 0.78,
    })
  );

  function buildCOMolecule(): THREE.Group {
    const g = new THREE.Group();
    const c = new THREE.Mesh(atomLargeGeo, matCarbon);
    c.position.x = -0.035;
    const o = new THREE.Mesh(atomSmallGeo, matCOOxygen);
    o.position.x = 0.036;
    const b = new THREE.Mesh(bondGeo, matBondCO);
    g.add(c, o, b);
    return g;
  }

  function buildCO2Molecule(): THREE.Group {
    const g = new THREE.Group();
    const c = new THREE.Mesh(atomLargeGeo, matCarbon);
    const o1 = new THREE.Mesh(atomSmallGeo, matCO2Oxygen);
    o1.position.x = -0.07;
    const o2 = new THREE.Mesh(atomSmallGeo, matCO2Oxygen);
    o2.position.x = 0.07;
    const b1 = new THREE.Mesh(bondGeo, matBondCO2);
    b1.position.x = -0.035;
    const b2 = new THREE.Mesh(bondGeo, matBondCO2);
    b2.position.x = 0.035;
    g.add(c, o1, o2, b1, b2);
    return g;
  }

  function buildNOxMolecule(): THREE.Group {
    const g = new THREE.Group();
    const n = new THREE.Mesh(atomLargeGeo, matNOxNitrogen);
    const o1 = new THREE.Mesh(atomSmallGeo, matNOxOxygen);
    o1.position.set(-0.056, 0.033, 0);
    const o2 = new THREE.Mesh(atomSmallGeo, matNOxOxygen);
    o2.position.set(0.056, 0.033, 0);
    const b1 = new THREE.Mesh(bondGeo, matBondNOx);
    b1.scale.x = 0.8;
    b1.position.set(-0.028, 0.016, 0);
    b1.rotation.z = -0.52;
    const b2 = new THREE.Mesh(bondGeo, matBondNOx);
    b2.scale.x = 0.8;
    b2.position.set(0.028, 0.016, 0);
    b2.rotation.z = 0.52;
    g.add(n, o1, o2, b1, b2);
    return g;
  }

  function buildN2Molecule(): THREE.Group {
    const g = new THREE.Group();
    const n1 = new THREE.Mesh(atomSmallGeo, matN2Atom);
    n1.position.x = -0.036;
    const n2 = new THREE.Mesh(atomSmallGeo, matN2Atom);
    n2.position.x = 0.036;
    const b1 = new THREE.Mesh(bondGeo, matBondN2);
    b1.position.y = 0.01;
    b1.scale.y = 0.55;
    const b2 = new THREE.Mesh(bondGeo, matBondN2);
    b2.position.y = -0.01;
    b2.scale.y = 0.55;
    g.add(n1, n2, b1, b2);
    return g;
  }

  function buildH2OMolecule(): THREE.Group {
    const g = new THREE.Group();
    const o = new THREE.Mesh(atomTinyGeo, matH2O);
    const h1 = new THREE.Mesh(atomTinyGeo, matBondCO2);
    h1.scale.setScalar(0.65);
    h1.position.set(-0.026, 0.018, 0);
    const h2 = new THREE.Mesh(atomTinyGeo, matBondCO2);
    h2.scale.setScalar(0.65);
    h2.position.set(0.026, 0.018, 0);
    g.add(o, h1, h2);
    return g;
  }

  // Smooth trajectory starting directly from the front 4-cylinder engine exhaust manifold
  // -> central catalytic converter (0, 0.38, 0) -> arching over rear axle -> dual rear tailpipes
  const flowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.58, 0.58, 0.14), // Freshly formed CO exiting engine exhaust valves
    new THREE.Vector3(-1.26, 0.48, 0.14), // Running down 4-into-1 exhaust manifold
    new THREE.Vector3(-0.98, exhaustY, 0.0), // Entering upstream exhaust collector
    new THREE.Vector3(-0.68, exhaustY, 0.0),
    new THREE.Vector3(0.0, exhaustY, 0.0), // Honeycomb catalytic converter core
    new THREE.Vector3(0.75, exhaustY, 0.0),
    new THREE.Vector3(1.36, exhaustY + 0.11, 0.0), // Arching over rear drive axle
    new THREE.Vector3(1.88, 0.29, 0.0), // Compact central GT3 muffler
    new THREE.Vector3(2.24, 0.27, 0.0),
    new THREE.Vector3(2.74, 0.27, 0.0),
  ]);

  // Subtle translucent pathway ribbon guides inside/around converter for Stream 1 & Stream 2
  const coRibbonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.38, 0.5, 0.13),
    new THREE.Vector3(-0.82, exhaustY + 0.095, 0.09),
    new THREE.Vector3(0, exhaustY + 0.105, 0.11),
    new THREE.Vector3(0.82, exhaustY + 0.095, 0.09),
    new THREE.Vector3(1.52, exhaustY + 0.09, 0.05),
  ]);
  const noxRibbonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.38, 0.46, 0.1),
    new THREE.Vector3(-0.82, exhaustY - 0.095, -0.04),
    new THREE.Vector3(0, exhaustY - 0.105, -0.03),
    new THREE.Vector3(0.82, exhaustY - 0.095, -0.03),
    new THREE.Vector3(1.52, exhaustY + 0.02, -0.04),
  ]);

  const coGuideMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    })
  );
  const noxGuideMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    })
  );

  const coGuideMesh = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(coRibbonCurve, 44, 0.011, 8, false)),
    coGuideMat
  );
  const noxGuideMesh = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(noxRibbonCurve, 44, 0.011, 8, false)),
    noxGuideMat
  );
  group.add(coGuideMesh, noxGuideMesh);

  // Larger CO pool (18) so Oxygen Level slider produces an unmistakable visual difference in CO density!
  const CO_POOL_SIZE = 18;
  const NOX_POOL_SIZE = 12;
  const H2O_POOL_SIZE = 6;

  const coParticles: MoleculeParticle[] = [];
  const noxParticles: MoleculeParticle[] = [];
  const h2oParticles: { t: number; phase: number; exitSide: number; mesh: THREE.Group }[] = [];

  for (let i = 0; i < CO_POOL_SIZE; i++) {
    const coContainer = new THREE.Group();
    const beforeCO = buildCOMolecule();
    const afterCO2 = buildCO2Molecule();
    coContainer.add(beforeCO, afterCO2);
    group.add(coContainer);

    coParticles.push({
      t: i / CO_POOL_SIZE,
      laneOffsetY: 0.085 + ((i % 3) - 1) * 0.026,
      laneOffsetZ: 0.075 + ((i % 2) * 0.045 - 0.015),
      phase: i * 1.15,
      spinSpeed: 0.9 + (i % 3) * 0.25,
      exitSide: i % 2 === 0 ? 1 : -1,
      beforeGroup: beforeCO,
      afterGroup: afterCO2,
      container: coContainer,
    });
  }

  for (let i = 0; i < NOX_POOL_SIZE; i++) {
    const noxContainer = new THREE.Group();
    const beforeNOx = buildNOxMolecule();
    const afterN2 = buildN2Molecule();
    noxContainer.add(beforeNOx, afterN2);
    group.add(noxContainer);

    noxParticles.push({
      t: (i + 0.5) / NOX_POOL_SIZE,
      laneOffsetY: -0.09 + ((i % 3) - 1) * 0.024,
      laneOffsetZ: -0.04 + ((i % 2) * 0.05 - 0.015),
      phase: i * 1.37 + 0.6,
      spinSpeed: 0.85 + (i % 3) * 0.28,
      exitSide: i % 2 === 0 ? -1 : 1,
      beforeGroup: beforeNOx,
      afterGroup: afterN2,
      container: noxContainer,
    });
  }

  for (let i = 0; i < H2O_POOL_SIZE; i++) {
    const h2oMesh = buildH2OMolecule();
    group.add(h2oMesh);
    h2oParticles.push({
      t: 0.45 + (i / H2O_POOL_SIZE) * 0.55,
      phase: i * 1.9,
      exitSide: i % 2 === 0 ? 1 : -1,
      mesh: h2oMesh,
    });
  }

  // Catalyst shimmer sparks inside converter core (Pt, Pd, Rh active sites)
  const sparkGeo = trackGeo(new THREE.OctahedronGeometry(0.018, 0));
  const sparkMatCO = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const sparkMatNOx = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x6ee7b7,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );

  interface SparkItem {
    mesh: THREE.Mesh;
    phase: number;
    baseY: number;
    baseZ: number;
    baseX: number;
    isCO: boolean;
  }
  const sparks: SparkItem[] = [];
  for (let i = 0; i < 16; i++) {
    const isCO = i % 2 === 0;
    const mesh = new THREE.Mesh(sparkGeo, isCO ? sparkMatCO : sparkMatNOx);
    group.add(mesh);
    sparks.push({
      mesh,
      phase: (i / 16) * Math.PI * 2,
      baseX: -0.28 + ((i * 0.17) % 0.56),
      baseY: exhaustY + (isCO ? 0.08 : -0.08) + Math.sin(i * 2.1) * 0.03,
      baseZ: (isCO ? 0.08 : -0.03) + Math.cos(i * 1.7) * 0.04,
      isCO,
    });
  }

  // =========================================================================
  // 3D DIRECTIONAL FLOW ARROWS (Engine -> Catalyst -> Dual Rear Tailpipes)
  // =========================================================================
  const arrowsGroup = new THREE.Group();
  arrowsGroup.name = 'ExhaustFlowArrows';

  const arrowShaftGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.19, 12));
  arrowShaftGeo.rotateZ(-Math.PI / 2);
  const arrowHeadGeo = trackGeo(new THREE.ConeGeometry(0.045, 0.11, 14));
  arrowHeadGeo.rotateZ(-Math.PI / 2);

  const arrowInMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.55,
      roughness: 0.3,
      transparent: true,
      opacity: 0.94,
    })
  );
  const arrowOutMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x0f766e,
      emissiveIntensity: 0.6,
      roughness: 0.3,
      transparent: true,
      opacity: 0.94,
    })
  );

  interface FlowArrowItem {
    mesh: THREE.Group;
    baseT: number;
    yOffset: number;
    zOffset: number;
  }
  const flowArrows: FlowArrowItem[] = [];
  const arrowSlots = [
    { t: 0.09, yOff: 0.14, zOff: 0.08, isOut: false },
    { t: 0.25, yOff: 0.17, zOff: 0, isOut: false },
    { t: 0.7, yOff: 0.18, zOff: 0, isOut: true },
    { t: 0.9, yOff: 0.06, zOff: 0.69, isOut: true },
    { t: 0.9, yOff: 0.06, zOff: -0.69, isOut: true },
  ];

  arrowSlots.forEach((slot) => {
    const aGroup = new THREE.Group();
    const mat = slot.isOut ? arrowOutMat : arrowInMat;
    const shaft = new THREE.Mesh(arrowShaftGeo, mat);
    shaft.position.x = -0.062;
    const head = new THREE.Mesh(arrowHeadGeo, mat);
    head.position.x = 0.088;
    aGroup.add(shaft, head);
    arrowsGroup.add(aGroup);

    flowArrows.push({
      mesh: aGroup,
      baseT: slot.t,
      yOffset: slot.yOff,
      zOffset: slot.zOff,
    });
  });

  let simTime = 0;
  // rpm chuẩn hóa được làm mượt: damp về giá trị mục tiêu để tốc độ dòng khí
  // (và số hạt CO/NOx đang chạy) không nhảy đột ngột khi kéo thanh RPM.
  let smoothRpmNorm = 0;

  function updateParticlePool(
    pool: MoleculeParticle[],
    dt: number,
    isPlaying: boolean,
    speed: number,
    scaleMultiplier: number,
    activeCount: number
  ): void {
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (isPlaying) {
        p.t = (p.t + dt * speed) % 1.0;
      }

      // Evenly distribute active subset across the pool indices so spacing stays uniform
      const isVisible =
        activeCount >= pool.length
          ? true
          : Math.floor((i * activeCount) / pool.length) !==
            Math.floor(((i - 1) * activeCount) / pool.length);

      p.container.visible = isVisible;
      if (!isVisible) continue;

      flowCurve.getPointAt(p.t, _pos);
      const nearConverter = 1 - THREE.MathUtils.clamp(Math.abs(_pos.x) / 1.45, 0, 1);
      const radialSpread = 0.16 + nearConverter * 0.94;

      const tailSplit = THREE.MathUtils.smoothstep(_pos.x, 1.86, 2.24);
      const splitZ = tailSplit * p.exitSide * 0.69;

      const wobbleY = Math.sin(simTime * 2.1 + p.phase) * 0.013 * nearConverter;
      const wobbleZ = Math.cos(simTime * 1.8 + p.phase) * 0.013 * nearConverter;

      p.container.position.set(
        _pos.x,
        _pos.y + p.laneOffsetY * radialSpread + wobbleY,
        _pos.z + p.laneOffsetZ * radialSpread * (1 - tailSplit * 0.7) + splitZ + wobbleZ
      );

      p.container.rotation.set(
        simTime * 0.55 * p.spinSpeed + p.phase,
        simTime * 0.75 * p.spinSpeed,
        0
      );

      const transformAlpha = THREE.MathUtils.smoothstep(_pos.x, -0.26, 0.26);
      const beforeScale = (1 - transformAlpha) * scaleMultiplier;
      const afterScale = transformAlpha * scaleMultiplier;

      p.beforeGroup.visible = beforeScale > 0.03;
      p.beforeGroup.scale.setScalar(Math.max(0.001, beforeScale));

      p.afterGroup.visible = afterScale > 0.03;
      p.afterGroup.scale.setScalar(Math.max(0.001, afterScale));
    }
  }

  function update(
    dt: number,
    isPlaying: boolean,
    streamFilter: GasStreamFilter,
    showArrows: boolean,
    emphasizeProcess: boolean,
    engineRpm: number,
    oxygenLevel: number
  ): void {
    const rpmNorm = THREE.MathUtils.clamp((engineRpm - 1000) / 3500, 0, 1);
    const oxyNorm = THREE.MathUtils.clamp(oxygenLevel / 100, 0, 1);
    smoothRpmNorm = THREE.MathUtils.damp(
      smoothRpmNorm,
      rpmNorm,
      3.0,
      Math.max(dt, 0)
    );

    if (isPlaying) {
      simTime += dt * (0.85 + smoothRpmNorm * 1.15);
    }

    // Flow speed scales smoothly with Engine RPM
    const flowSpeed = 0.095 + smoothRpmNorm * 0.145;

    // CO density responds vividly to BOTH Oxygen Level (low O2 -> lots of CO; high O2 -> minimal CO) AND RPM!
    const lowOxygenFactor = 1.0 - oxyNorm; // 1 = Thiếu O2, 0 = Đủ O2
    const activeCO = Math.round(
      THREE.MathUtils.clamp(4 + lowOxygenFactor * 12 + smoothRpmNorm * 3, 4, CO_POOL_SIZE)
    );
    const activeNOx = Math.round(
      THREE.MathUtils.clamp(7 + smoothRpmNorm * 5, 6, NOX_POOL_SIZE)
    );

    const coActive = streamFilter === 'all' || streamFilter === 'co';
    const noxActive = streamFilter === 'all' || streamFilter === 'nox';

    const coOpacity = coActive ? 1.0 : 0.14;
    const noxOpacity = noxActive ? 1.0 : 0.14;

    matCarbon.opacity = Math.max(coOpacity, 0.22);
    matCOOxygen.opacity = coOpacity;
    matCO2Oxygen.opacity = coOpacity;
    matBondCO.opacity = coOpacity * 0.92;
    matBondCO2.opacity = coOpacity * 0.92;

    matNOxNitrogen.opacity = noxOpacity;
    matNOxOxygen.opacity = noxOpacity;
    matN2Atom.opacity = noxOpacity;
    matBondNOx.opacity = noxOpacity * 0.9;
    matBondN2.opacity = noxOpacity * 0.95;

    const baseScale = emphasizeProcess ? 1.16 : 0.96;
    const coScale = baseScale * (streamFilter === 'co' ? 1.14 : coActive ? 1.0 : 0.72);
    const noxScale = baseScale * (streamFilter === 'nox' ? 1.14 : noxActive ? 1.0 : 0.72);

    updateParticlePool(coParticles, dt, isPlaying, flowSpeed, coScale, activeCO);
    updateParticlePool(noxParticles, dt, isPlaying, flowSpeed, noxScale, activeNOx);

    // Subtle post-catalyst H2O beads exiting after converter core (t in 0.48..1.0)
    for (let i = 0; i < h2oParticles.length; i++) {
      const h = h2oParticles[i];
      if (isPlaying) {
        h.t += dt * flowSpeed * 0.95;
        if (h.t >= 1.0) h.t = 0.48;
      }
      const showH2O = streamFilter === 'all';
      h.mesh.visible = showH2O;
      if (!showH2O) continue;

      flowCurve.getPointAt(h.t, _pos);
      const tailSplit = THREE.MathUtils.smoothstep(_pos.x, 1.82, 2.22);
      const appear = THREE.MathUtils.smoothstep(h.t, 0.48, 0.56);
      h.mesh.position.set(
        _pos.x,
        _pos.y + Math.sin(simTime * 2.2 + h.phase) * 0.045,
        _pos.z + tailSplit * h.exitSide * 0.088 + Math.cos(simTime * 1.9 + h.phase) * 0.025
      );
      h.mesh.rotation.set(simTime + h.phase, simTime * 0.7, 0);
      h.mesh.scale.setScalar(appear * (emphasizeProcess ? 0.95 : 0.78));
    }

    const guideBoost = emphasizeProcess ? 0.28 : 0.08;
    coGuideMat.opacity = coActive ? guideBoost : 0.02;
    noxGuideMat.opacity = noxActive ? guideBoost : 0.02;

    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      const active = sp.isCO ? coActive : noxActive;
      sp.mesh.visible = active;
      if (!active) continue;
      const pulse = 0.5 + 0.5 * Math.sin(simTime * 3.8 + sp.phase);
      sp.mesh.position.set(
        sp.baseX + Math.sin(simTime * 1.4 + sp.phase) * 0.05,
        sp.baseY + Math.cos(simTime * 1.9 + sp.phase) * 0.025,
        sp.baseZ
      );
      sp.mesh.rotation.y = simTime * 2.2 + sp.phase;
      sp.mesh.scale.setScalar((0.45 + pulse * 0.75) * (emphasizeProcess ? 1.2 : 0.8));
    }

    arrowsGroup.visible = showArrows;
    if (showArrows) {
      const slide = (simTime * 0.055) % 0.065;
      for (let i = 0; i < flowArrows.length; i++) {
        const a = flowArrows[i];
        const t = THREE.MathUtils.clamp(a.baseT + slide, 0.02, 0.97);
        flowCurve.getPointAt(t, _pos);
        flowCurve.getTangentAt(t, _tangent);
        a.mesh.position.set(_pos.x, _pos.y + a.yOffset, _pos.z + a.zOffset);
        a.mesh.rotation.y = Math.atan2(-_tangent.z, _tangent.x);
      }
    }
  }

  function reset(): void {
    simTime = 0;
    for (let i = 0; i < CO_POOL_SIZE; i++) {
      coParticles[i].t = i / CO_POOL_SIZE;
    }
    for (let i = 0; i < NOX_POOL_SIZE; i++) {
      noxParticles[i].t = (i + 0.5) / NOX_POOL_SIZE;
    }
    for (let i = 0; i < H2O_POOL_SIZE; i++) {
      h2oParticles[i].t = 0.48 + (i / H2O_POOL_SIZE) * 0.52;
    }
  }

  return {
    group,
    arrowsGroup,
    update,
    reset,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
