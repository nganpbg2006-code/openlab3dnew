import * as THREE from 'three';
import { SceneMaterials } from './vat-lieu';

export interface EngineAssembly {
  rootGroup: THREE.Group;
  hitProxy: THREE.Mesh;
  /**
   * Advances pistons, connecting rods, crankshaft, spark plug electric flashes,
   * combustion chamber flames (color & intensity modulated by oxygenLevel),
   * and exhaust valves in authentic 1-3-4-2 four-stroke firing order.
   */
  update: (dt: number, isPlaying: boolean, rpm: number, oxygenLevel: number) => void;
  reset: () => void;
  dispose: () => void;
}

interface CylinderUnit {
  xPos: number;
  firingPhaseOffset: number; // radians in 0..4*PI (720-degree 4-stroke cycle)
  pistonGroup: THREE.Group;
  conRodMesh: THREE.Mesh;
  sparkMesh: THREE.Mesh;
  sparkMat: THREE.MeshBasicMaterial;
  flameMesh: THREE.Mesh;
  flameMat: THREE.MeshBasicMaterial;
  exhaustValve: THREE.Mesh;
}

/**
 * Builds a composite semi-cutaway 4-cylinder inline internal combustion engine ("Động cơ đốt trong 4 xi-lanh")
 * placed authentically inside the front engine bay (x = -1.78 .. -1.16, y = 0.40 .. 0.78, z = 0):
 * - Cast-aluminum cutaway engine block with 4 open front-side cylinder windows (+Z)
 * - Rotating crankshaft with crankpins & counterweights
 * - 4 reciprocating aluminum pistons + articulating connecting rods
 * - 4 white-ceramic spark plugs with electric-blue ignition arcs
 * - 4 glowing combustion flame domes (brighter/cleaner with high O2, deeper amber smoky flame when O2 is low)
 * - 4 reciprocating exhaust valves + 4-into-1 stainless exhaust manifold connecting directly into the exhaust pipe
 * - Intake air manifold & fuel rail on the -Z side
 */
export function createEngineAssembly(materials: SceneMaterials): EngineAssembly {
  const geometries: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    extraMaterials.push(m);
    return m;
  };

  const rootGroup = new THREE.Group();
  rootGroup.name = 'Inline4CutawayEngine';
  // Seated cleanly inside the Porsche 911 GT3 front bay with full hood clearance
  rootGroup.position.set(-1.38, 0.37, 0.0);

  // Dedicated Engine PBR materials
  const engineBlockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.72,
      roughness: 0.42,
    })
  );
  const valveCoverMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      metalness: 0.45,
      roughness: 0.28,
      clearcoat: 0.6,
    })
  );
  const cylinderWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.85,
      roughness: 0.25,
      side: THREE.DoubleSide,
    })
  );
  const pistonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.9,
      roughness: 0.2,
    })
  );
  const crankMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.88,
      roughness: 0.3,
    })
  );
  const sparkCeramicMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      metalness: 0.05,
      roughness: 0.25,
    })
  );
  const fuelRailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.75,
      roughness: 0.3,
    })
  );
  const engineCutEdgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.5,
      roughness: 0.35,
      emissive: 0x451a03,
      emissiveIntensity: 0.3,
    })
  );

  // =========================================================================
  // 1. SEMI-CUTAWAY ENGINE BLOCK, OIL PAN & CYLINDER HEAD
  // =========================================================================
  // Rear/back wall of engine block (-Z side solid, +Z front-side cut open so students see all 4 pistons!)
  const backWallGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.26, 0.07));
  const backWall = new THREE.Mesh(backWallGeo, engineBlockMat);
  backWall.position.set(0, 0.11, -0.09);
  backWall.castShadow = true;
  rootGroup.add(backWall);

  // End plates of engine block (-X front pulley side and +X flywheel/transmission side)
  const endPlateGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.28, 0.24));
  [-0.33, 0.33].forEach((xPos) => {
    const plate = new THREE.Mesh(endPlateGeo, engineBlockMat);
    plate.position.set(xPos, 0.11, -0.01);
    rootGroup.add(plate);
  });

  // Lower crankcase oil pan
  const oilPanGeo = trackGeo(new THREE.BoxGeometry(0.66, 0.06, 0.22));
  const oilPan = new THREE.Mesh(oilPanGeo, valveCoverMat);
  oilPan.position.set(0, -0.075, -0.01);
  rootGroup.add(oilPan);

  // Top cylinder head & ribbed dark metallic valve cover (cut back slightly on +Z to expose spark tips & valves)
  const cylHeadGeo = trackGeo(new THREE.BoxGeometry(0.7, 0.055, 0.22));
  const cylHead = new THREE.Mesh(cylHeadGeo, engineBlockMat);
  cylHead.position.set(0, 0.26, -0.02);
  rootGroup.add(cylHead);

  const valveCoverGeo = trackGeo(new THREE.BoxGeometry(0.66, 0.045, 0.14));
  const valveCover = new THREE.Mesh(valveCoverGeo, valveCoverMat);
  valveCover.position.set(0, 0.31, -0.055);
  rootGroup.add(valveCover);

  // Cutaway highlight trim bars on front-facing engine cutaway frame
  const cutBarGeo = trackGeo(new THREE.BoxGeometry(0.64, 0.014, 0.014));
  const topCutBar = new THREE.Mesh(cutBarGeo, engineCutEdgeMat);
  topCutBar.position.set(0, 0.245, 0.085);
  const botCutBar = new THREE.Mesh(cutBarGeo, engineCutEdgeMat);
  botCutBar.position.set(0, -0.035, 0.085);
  rootGroup.add(topCutBar, botCutBar);

  // Front Accessory Timing Pulleys (-X end of engine)
  const mainPulleyGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 20));
  mainPulleyGeo.rotateZ(Math.PI / 2);
  const mainPulley = new THREE.Mesh(mainPulleyGeo, crankMat);
  mainPulley.position.set(-0.37, 0.0, 0);
  rootGroup.add(mainPulley);

  // =========================================================================
  // 2. ROTATING CRANKSHAFT WITH COUNTERWEIGHTS
  // =========================================================================
  const crankGroup = new THREE.Group();
  crankGroup.position.set(0, 0.0, 0);
  rootGroup.add(crankGroup);

  const crankShaftGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.74, 16));
  crankShaftGeo.rotateZ(Math.PI / 2);
  const crankShaft = new THREE.Mesh(crankShaftGeo, crankMat);
  crankGroup.add(crankShaft);

  const crankWebGeo = trackGeo(new THREE.BoxGeometry(0.02, 0.09, 0.055));
  const cylXs = [-0.225, -0.075, 0.075, 0.225];
  // Authentic flat-plane I4 crank throws: Cyl 1 & 4 at 0 deg, Cyl 2 & 3 at 180 deg (1-3-4-2 firing order)
  const firingOffsets = [0, Math.PI * 3, Math.PI, Math.PI * 2];

  cylXs.forEach((cx, idx) => {
    const dir = idx === 0 || idx === 3 ? 1 : -1;
    const web = new THREE.Mesh(crankWebGeo, crankMat);
    web.position.set(cx, dir * 0.024, 0);
    crankGroup.add(web);
  });

  // =========================================================================
  // 3. FOUR CUTAWAY CYLINDERS, PISTONS, CON-RODS, SPARK PLUGS & FLAMES
  // =========================================================================
  const sleeveGeo = trackGeo(
    new THREE.CylinderGeometry(0.056, 0.056, 0.19, 20, 1, true, Math.PI * 0.35, Math.PI * 1.3)
  );
  const pistonHeadGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.052, 20));
  const pistonRingGeo = trackGeo(new THREE.TorusGeometry(0.049, 0.004, 8, 20));
  pistonRingGeo.rotateX(Math.PI / 2);
  const conRodGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.115, 0.016));
  const sparkBodyGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.065, 10));
  const sparkArcGeo = trackGeo(new THREE.OctahedronGeometry(0.022, 0));
  const flameGeo = trackGeo(new THREE.SphereGeometry(0.046, 14, 12));
  const valveStemGeo = trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.045, 8));
  const valveHeadGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.012, 0.009, 12));

  const cylinders: CylinderUnit[] = [];

  cylXs.forEach((cx, idx) => {
    // Open-front cutaway cylinder sleeve so pistons & flames shine cleanly toward the viewer (+Z)
    const sleeve = new THREE.Mesh(sleeveGeo, cylinderWallMat);
    sleeve.position.set(cx, 0.135, 0);
    sleeve.rotation.y = Math.PI * 0.5;
    rootGroup.add(sleeve);

    // Piston with twin compression rings
    const pistonGroup = new THREE.Group();
    const pHead = new THREE.Mesh(pistonHeadGeo, pistonMat);
    const ring1 = new THREE.Mesh(pistonRingGeo, crankMat);
    ring1.position.y = 0.015;
    const ring2 = new THREE.Mesh(pistonRingGeo, crankMat);
    ring2.position.y = 0.004;
    pistonGroup.add(pHead, ring1, ring2);
    pistonGroup.position.set(cx, 0.13, 0);
    rootGroup.add(pistonGroup);

    // Connecting rod
    const conRodMesh = new THREE.Mesh(conRodGeo, crankMat);
    conRodMesh.position.set(cx, 0.06, 0);
    rootGroup.add(conRodMesh);

    // Spark plug insulator protruding neatly at cylinder top
    const sparkPlug = new THREE.Mesh(sparkBodyGeo, sparkCeramicMat);
    sparkPlug.position.set(cx, 0.285, 0.0);
    rootGroup.add(sparkPlug);

    // Electric spark arc flash right below spark plug tip
    const sparkMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const sparkMesh = new THREE.Mesh(sparkArcGeo, sparkMat);
    sparkMesh.position.set(cx, 0.225, 0.01);
    rootGroup.add(sparkMesh);

    // Combustion flame dome inside upper cylinder chamber
    const flameMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff8c1a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const flameMesh = new THREE.Mesh(flameGeo, flameMat);
    flameMesh.position.set(cx, 0.205, 0.008);
    flameMesh.scale.set(1.0, 0.72, 1.0);
    rootGroup.add(flameMesh);

    // Exhaust valve on +Z side opening during exhaust stroke
    const exhaustValve = new THREE.Mesh(valveStemGeo, materials.chromeTip);
    const vHead = new THREE.Mesh(valveHeadGeo, materials.chromeTip);
    vHead.position.y = -0.022;
    exhaustValve.add(vHead);
    exhaustValve.position.set(cx, 0.242, 0.032);
    exhaustValve.rotation.x = 0.22;
    rootGroup.add(exhaustValve);

    cylinders.push({
      xPos: cx,
      firingPhaseOffset: firingOffsets[idx],
      pistonGroup,
      conRodMesh,
      sparkMesh,
      sparkMat,
      flameMesh,
      flameMat,
      exhaustValve,
    });
  });

  // =========================================================================
  // 4. 4-INTO-1 EXHAUST MANIFOLD (Cổ ống góp xả -> nối thẳng bầu lọc xúc tác)
  //    & INTAKE FUEL RAIL (-Z side)
  // =========================================================================
  cylXs.forEach((cx) => {
    const runnerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx, 0.21, 0.06),
      new THREE.Vector3(cx + 0.04, 0.16, 0.175),
      new THREE.Vector3(0.18, 0.06, 0.14),
      new THREE.Vector3(0.4, 0.01, 0.0), // Meets upstream exhaust pipe at world (-0.98, 0.38, 0)
    ]);
    const runnerGeo = trackGeo(new THREE.TubeGeometry(runnerCurve, 18, 0.024, 10, false));
    const runnerMesh = new THREE.Mesh(runnerGeo, materials.exhaustPipeSteel);
    runnerMesh.castShadow = true;
    rootGroup.add(runnerMesh);
  });

  // Intake manifold plenum + amber fuel rail on the -Z side (receiving fuel line from rear tank)
  const intakeBoxGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.08, 0.09));
  const intakeBox = new THREE.Mesh(intakeBoxGeo, valveCoverMat);
  intakeBox.position.set(0, 0.22, -0.17);
  rootGroup.add(intakeBox);

  const fuelRailGeo = trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.58, 12));
  fuelRailGeo.rotateZ(Math.PI / 2);
  const fuelRail = new THREE.Mesh(fuelRailGeo, fuelRailMat);
  fuelRail.position.set(0, 0.265, -0.125);
  rootGroup.add(fuelRail);

  // Interactive click proxy (Layer 1)
  const hitProxyGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.55, 0.6));
  const hitProxyMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
  const hitProxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
  hitProxy.name = 'EngineHitProxy';
  hitProxy.position.set(0, 0.14, 0);
  hitProxy.layers.set(1);
  rootGroup.add(hitProxy);

  let crankAngle = 0;
  // Tốc độ quay trục khuỷu được làm mượt: damp về tốc độ mục tiêu theo rpm để
  // pit-tông / tia lửa / ngọn lửa không giật khi kéo RPM hay bấm Phát/Tạm dừng
  // (dừng thì quay chậm dần rồi mới đứng hẳn). Thứ tự đánh lửa 1-3-4-2 và mọi
  // pha chu trình giữ nguyên, chỉ tốc độ góc được làm mượt.
  let currentCrankSpeed = 0;
  const crankRadius = 0.042;
  const pistonBaseY = 0.15;
  const _flameRich = new THREE.Color(0xff5e00); // Deep smoky orange-amber (Thiếu O2 - Nhiều CO)
  const _flameLean = new THREE.Color(0x60a5fa); // Crisp clean blue-gold (Đủ O2 - Ít CO)
  const _flameMid = new THREE.Color(0xfbbf24);

  function update(dt: number, isPlaying: boolean, rpm: number, oxygenLevel: number): void {
    // Visual angular speed scaled cleanly so students can follow every piston stroke & spark flash clearly
    const targetCrankSpeed = isPlaying ? 3.2 + ((rpm - 1000) / 3500) * 11.5 : 0;
    currentCrankSpeed = THREE.MathUtils.damp(
      currentCrankSpeed,
      targetCrankSpeed,
      3.0,
      Math.max(dt, 0)
    );
    crankAngle = (crankAngle + Math.max(dt, 0) * currentCrankSpeed) % (Math.PI * 4);

    crankGroup.rotation.x = crankAngle;
    mainPulley.rotation.x = crankAngle;

    const oxyNorm = THREE.MathUtils.clamp(oxygenLevel / 100, 0, 1);

    for (let i = 0; i < cylinders.length; i++) {
      const cyl = cylinders[i];
      // Cycle phase in [0, 4*PI):
      // 0..PI = Power stroke (Ignition spark near 0, combustion flame 0..0.75*PI)
      // PI..2*PI = Exhaust stroke (Exhaust valve opens, pushing CO out!)
      // 2*PI..3*PI = Intake stroke
      // 3*PI..4*PI = Compression stroke
      const phase = (crankAngle + cyl.firingPhaseOffset) % (Math.PI * 4);

      const pistonOffset = Math.cos(phase) * crankRadius;
      const pistonY = pistonBaseY + pistonOffset;
      cyl.pistonGroup.position.y = pistonY;

      // Articulating connecting rod linking crankpin to piston pin
      const crankPinZ = Math.sin(phase) * crankRadius;
      const crankPinY = Math.cos(phase) * crankRadius;
      const midY = (pistonY - 0.02 + crankPinY) * 0.5;
      const midZ = crankPinZ * 0.5;
      cyl.conRodMesh.position.set(cyl.xPos, midY, midZ);
      cyl.conRodMesh.rotation.x = Math.atan2(crankPinZ, pistonY - 0.02 - crankPinY);

      // 1. Spark plug electric flash right around Top Dead Center of Power stroke (phase near 0 or 4*PI)
      const sparkWindow =
        phase < 0.36 ? 1 - phase / 0.36 : phase > Math.PI * 4 - 0.16 ? 1 : 0;
      cyl.sparkMesh.visible = sparkWindow > 0.05;
      cyl.sparkMat.opacity = sparkWindow * 0.95;
      cyl.sparkMesh.scale.setScalar(0.65 + sparkWindow * 0.9);

      // 2. Combustion Flame inside chamber during Power stroke (0.05 .. 2.3 rad)
      let flameIntensity = 0;
      if (phase > 0.04 && phase < 2.35) {
        const normP = (phase - 0.04) / 2.31;
        flameIntensity = Math.sin(normP * Math.PI);
      }
      cyl.flameMesh.visible = flameIntensity > 0.04;
      cyl.flameMat.opacity = flameIntensity * 0.88;
      // Modulate flame color based on O2 level: smoky deep amber when lacking O2, cleaner bright blue-white/gold when O2 is rich
      if (oxyNorm < 0.5) {
        cyl.flameMat.color.copy(_flameRich).lerp(_flameMid, oxyNorm * 2);
      } else {
        cyl.flameMat.color.copy(_flameMid).lerp(_flameLean, (oxyNorm - 0.5) * 2);
      }
      cyl.flameMesh.position.y = pistonY + 0.052;
      cyl.flameMesh.scale.set(
        0.85 + flameIntensity * 0.35,
        0.45 + flameIntensity * 0.85,
        0.85 + flameIntensity * 0.35
      );

      // 3. Exhaust valve pushes downward during Exhaust stroke (PI .. 2*PI)
      let valveLift = 0;
      if (phase > Math.PI && phase < Math.PI * 2) {
        valveLift = Math.sin(phase - Math.PI) * 0.022;
      }
      cyl.exhaustValve.position.y = 0.242 - valveLift;
    }
  }

  function reset(): void {
    crankAngle = 0;
    currentCrankSpeed = 0;
    update(0, false, 1600, 30);
  }

  // Initialize starting pose cleanly
  update(0, false, 1600, 30);

  return {
    rootGroup,
    hitProxy,
    update,
    reset,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      extraMaterials.forEach((m) => m.dispose());
    },
  };
}
