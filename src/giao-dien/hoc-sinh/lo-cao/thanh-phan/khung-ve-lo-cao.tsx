import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AnchorScreenPos, FurnaceState } from '../kieu-du-lieu/lo';

interface BlastFurnaceCanvasProps {
  state: FurnaceState;
  onUpdateState: (updater: (prev: FurnaceState) => FurnaceState) => void;
  onUpdateAnchors: (anchors: Record<string, AnchorScreenPos>) => void;
  onWarningChange: (warning: string | null) => void;
}

// Pre-allocated math helpers at module scope (Zero GC in render loop)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _projVec = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();

// Inner radius helper along furnace height y in [0.2, 4.5]
function getFurnaceInnerRadius(y: number): number {
  if (y < 1.05) return 0.78; // Hearth (Nồi lò)
  if (y < 1.65) {
    // Bosh (Hông lò): 0.78 -> 1.12
    const t = (y - 1.05) / 0.6;
    return 0.78 + t * (1.12 - 0.78);
  }
  if (y < 1.95) return 1.12; // Belly (Bụng lò)
  if (y < 3.95) {
    // Shaft (Thân lò): 1.12 -> 0.62
    const t = (y - 1.95) / 2.0;
    return 1.12 - t * (1.12 - 0.62);
  }
  return 0.62; // Throat (Cổ lò)
}

function createFirebrickTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7C3AED'; // overwritten below
  ctx.fillStyle = '#6E3219';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 16;
  const cols = 8;
  const brickH = 512 / rows;
  const brickW = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (brickW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * brickW + offset;
      const y = r * brickH;
      const shade = 0.88 + ((r * 7 + c * 13) % 10) * 0.025;
      const red = Math.min(255, Math.floor(156 * shade));
      const green = Math.min(255, Math.floor(75 * shade));
      const blue = Math.min(255, Math.floor(40 * shade));
      ctx.fillStyle = `rgb(${red}, ${green}, ${blue})`;
      ctx.fillRect(x + 2, y + 2, brickW - 4, brickH - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 6);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createArrowMesh(colorHex: number, length = 0.42): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.35,
    roughness: 0.3,
    metalness: 0.2,
  });
  const shaftLen = length * 0.62;
  const headLen = length * 0.38;

  const shaftGeo = new THREE.CylinderGeometry(0.032, 0.032, shaftLen, 12);
  shaftGeo.translate(0, shaftLen * 0.5, 0);
  const shaft = new THREE.Mesh(shaftGeo, mat);

  const headGeo = new THREE.ConeGeometry(0.085, headLen, 16);
  headGeo.translate(0, shaftLen + headLen * 0.5, 0);
  const head = new THREE.Mesh(headGeo, mat);

  group.add(shaft, head);
  return group;
}

export const BlastFurnaceCanvas: React.FC<BlastFurnaceCanvasProps> = ({
  state,
  onUpdateState,
  onUpdateAnchors,
  onWarningChange,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<FurnaceState>(state);
  stateRef.current = state;

  const onUpdateStateRef = useRef(onUpdateState);
  onUpdateStateRef.current = onUpdateState;

  const onUpdateAnchorsRef = useRef(onUpdateAnchors);
  onUpdateAnchorsRef.current = onUpdateAnchors;

  const onWarningChangeRef = useRef(onWarningChange);
  onWarningChangeRef.current = onWarningChange;

  const cameraMoveActiveRef = useRef<boolean>(false);
  const lastPresetRef = useRef<string>(state.cameraPreset);

  useEffect(() => {
    if (lastPresetRef.current !== state.cameraPreset) {
      lastPresetRef.current = state.cameraPreset;
      cameraMoveActiveRef.current = true;
    }
  }, [state.cameraPreset]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Detect software WebGL from GPU renderer string
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b111e);
    scene.fog = new THREE.FogExp2(0x0b111e, 0.035);

    // Studio environment reflection
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    camera.position.set(0.0, 2.55, 7.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0.0, 2.35, 0.0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.2;
    controls.maxDistance = 14.0;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minPolarAngle = 0.15;
    controls.update();

    const onControlsStart = () => {
      cameraMoveActiveRef.current = false;
    };
    controls.addEventListener('start', onControlsStart);

    // 3-Point Studio Lighting + Warm/Cool Contrast + Hearth Interior Light
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff3e0, 1.65);
    keyLight.position.set(5.5, 8.5, 6.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    const d = 4.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.75);
    rimLight.position.set(-6.0, 5.0, -5.0);
    scene.add(rimLight);

    const hearthLight = new THREE.PointLight(0xff5500, 1.5, 5.5, 1.5);
    hearthLight.position.set(0, 1.15, 0.25);
    scene.add(hearthLight);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const brickTex = createFirebrickTexture(maxAnisotropy);

    // =========================================================================
    // SCENE HIERARCHY: BlastFurnaceAssembly
    // =========================================================================
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // 1. Foundations & Ground
    const groundGroup = new THREE.Group();
    rootGroup.add(groundGroup);

    const floorGeo = new THREE.CylinderGeometry(7.5, 7.5, 0.08, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.85,
      metalness: 0.15,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.04;
    floorMesh.receiveShadow = true;
    groundGroup.add(floorMesh);

    // Contact shadow disc
    const contactCanvas = document.createElement('canvas');
    contactCanvas.width = 256;
    contactCanvas.height = 256;
    const cCtx = contactCanvas.getContext('2d')!;
    const grad = cCtx.createRadialGradient(128, 128, 20, 128, 128, 128);
    grad.addColorStop(0, 'rgba(0,0,0,0.65)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, 256, 256);
    const contactTex = new THREE.CanvasTexture(contactCanvas);
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(6.5, 6.5),
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      })
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.01;
    groundGroup.add(contactPlane);

    // Concrete foundation pedestal under hearth
    const pedestalGeo = new THREE.CylinderGeometry(1.38, 1.48, 0.22, 48);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.75,
      metalness: 0.2,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = 0.11;
    pedestal.receiveShadow = true;
    pedestal.castShadow = true;
    groundGroup.add(pedestal);

    // 4 Support steel columns around furnace
    const colMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.4,
      metalness: 0.75,
    });
    const colAngles = [Math.PI * 0.22, Math.PI * 0.78, Math.PI * 1.22, Math.PI * 1.78];
    colAngles.forEach((ang) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 1.75, 16), colMat);
      col.position.set(Math.cos(ang) * 1.26, 0.88, Math.sin(ang) * 1.26);
      col.castShadow = true;
      groundGroup.add(col);
    });

    // 2. Blast Furnace Shell & Refractory Cutaway (180° back half)
    const furnaceGroup = new THREE.Group();
    rootGroup.add(furnaceGroup);

    // Outer Steel Shell Lathe points (back 180°: phiStart = Math.PI, phiLength = Math.PI)
    const outerPoints = [
      new THREE.Vector2(0.0, 0.08),
      new THREE.Vector2(1.06, 0.08),
      new THREE.Vector2(1.06, 1.05),
      new THREE.Vector2(1.38, 1.65),
      new THREE.Vector2(1.38, 1.95),
      new THREE.Vector2(0.84, 3.95),
      new THREE.Vector2(0.84, 4.45),
      new THREE.Vector2(1.04, 4.72),
    ];
    const outerLatheGeo = new THREE.LatheGeometry(outerPoints, 48, Math.PI, Math.PI);
    const outerShellMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.38,
      metalness: 0.78,
      side: THREE.DoubleSide,
    });
    const outerShellMesh = new THREE.Mesh(outerLatheGeo, outerShellMat);
    outerShellMesh.castShadow = true;
    outerShellMesh.receiveShadow = true;
    furnaceGroup.add(outerShellMesh);

    // Steel stiffening bands on back shell
    const bandHeights = [0.55, 1.05, 1.65, 1.95, 2.65, 3.35, 3.95, 4.42];
    const bandRadii = [1.07, 1.07, 1.39, 1.39, 1.2, 1.01, 0.85, 0.85];
    bandHeights.forEach((bh, idx) => {
      const torusGeo = new THREE.TorusGeometry(bandRadii[idx], 0.032, 12, 40, Math.PI);
      const torus = new THREE.Mesh(torusGeo, colMat);
      torus.rotation.x = Math.PI / 2;
      torus.rotation.z = Math.PI; // orient to back (-Z)
      torus.position.y = bh;
      furnaceGroup.add(torus);
    });

    // Inner Refractory Lining Lathe (back 180°)
    const innerPoints = [
      new THREE.Vector2(0.0, 0.22),
      new THREE.Vector2(0.78, 0.22),
      new THREE.Vector2(0.78, 1.05),
      new THREE.Vector2(1.12, 1.65),
      new THREE.Vector2(1.12, 1.95),
      new THREE.Vector2(0.62, 3.95),
      new THREE.Vector2(0.62, 4.45),
      new THREE.Vector2(0.84, 4.72),
    ];
    const innerLatheGeo = new THREE.LatheGeometry(innerPoints, 48, Math.PI, Math.PI);
    const refractoryMat = new THREE.MeshStandardMaterial({
      map: brickTex,
      roughness: 0.82,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const innerLiningMesh = new THREE.Mesh(innerLatheGeo, refractoryMat);
    innerLiningMesh.receiveShadow = true;
    furnaceGroup.add(innerLiningMesh);

    // Cutaway Front Cross-Section Brick Wall Faces (Z = 0 plane)
    // Build left and right cross-section wall shapes with subtle bevel
    const createWallHalf = (isRight: boolean) => {
      const s = isRight ? 1 : -1;
      const shape = new THREE.Shape();
      shape.moveTo(0, 0.08);
      shape.lineTo(s * 1.06, 0.08);
      shape.lineTo(s * 1.06, 1.05);
      shape.lineTo(s * 1.38, 1.65);
      shape.lineTo(s * 1.38, 1.95);
      shape.lineTo(s * 0.84, 3.95);
      shape.lineTo(s * 0.84, 4.45);
      shape.lineTo(s * 1.04, 4.72);
      shape.lineTo(s * 0.84, 4.72);
      shape.lineTo(s * 0.62, 4.45);
      shape.lineTo(s * 0.62, 3.95);
      shape.lineTo(s * 1.12, 1.95);
      shape.lineTo(s * 1.12, 1.65);
      shape.lineTo(s * 0.78, 1.05);
      shape.lineTo(s * 0.78, 0.22);
      shape.lineTo(0, 0.22);
      shape.closePath();

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.06,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.01,
        bevelSegments: 2,
      });
      geo.translate(0, 0, -0.06);
      return new THREE.Mesh(geo, [
        new THREE.MeshStandardMaterial({
          color: 0xa44a28,
          roughness: 0.65,
          metalness: 0.1,
        }),
        outerShellMat,
      ]);
    };

    const leftWallSection = createWallHalf(false);
    const rightWallSection = createWallHalf(true);
    furnaceGroup.add(leftWallSection, rightWallSection);

    // 3. Top Hopper & Charging Bell (`BF-02`: Bộ phận nạp liệu đỉnh lò)
    const bellGroup = new THREE.Group();
    furnaceGroup.add(bellGroup);

    // Conical bell suspended in throat
    const bellConeGeo = new THREE.ConeGeometry(0.46, 0.36, 32);
    const bellMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.35,
      metalness: 0.8,
    });
    const bellCone = new THREE.Mesh(bellConeGeo, bellMat);
    bellCone.position.set(0, 4.35, 0);
    bellGroup.add(bellCone);

    const bellRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.75, 12),
      bellMat
    );
    bellRod.position.set(0, 4.72, 0);
    bellGroup.add(bellRod);

    // Downward textbook arrow at top (`Quặng sắt, Than cốc, Đá vôi`)
    const topArrow = createArrowMesh(0x38bdf8, 0.46);
    topArrow.rotation.z = Math.PI; // point straight down
    topArrow.position.set(0, 5.38, 0.08);
    furnaceGroup.add(topArrow);

    // Clickable proxy for Top Charging Bell
    const topBellProxy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.65, 0.85, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    topBellProxy.position.set(0, 4.55, 0);
    topBellProxy.userData = { interactType: 'charging_bell' };
    furnaceGroup.add(topBellProxy);

    // 4. Top Gas Outlet Pipe (`BF-04`: Ống thoát khí lò cao - bên phải phía trên)
    const gasPipeGroup = new THREE.Group();
    gasPipeGroup.position.set(0.68, 3.72, 0);
    gasPipeGroup.rotation.z = -Math.PI * 0.33; // angled upward-right matching Hình 13.6
    furnaceGroup.add(gasPipeGroup);

    const gasPipeOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.19, 0.95, 24, 1, false, Math.PI, Math.PI),
      outerShellMat
    );
    gasPipeOuter.position.y = 0.45;
    gasPipeGroup.add(gasPipeOuter);

    const gasPipeInner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.95, 24, 1, false, Math.PI, Math.PI),
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.7,
        side: THREE.DoubleSide,
      })
    );
    gasPipeInner.position.y = 0.45;
    gasPipeGroup.add(gasPipeInner);

    const gasExitArrow = createArrowMesh(0x94a3b8, 0.44);
    gasExitArrow.position.set(0, 0.96, 0.06);
    gasPipeGroup.add(gasExitArrow);

    // 5. Two Hot Blast Pipes (`BF-05`: 2 ống Không khí nóng đối xứng trái - phải)
    const createHotBlastPipe = (isRight: boolean) => {
      const s = isRight ? 1 : -1;
      const pipeGroup = new THREE.Group();
      pipeGroup.position.set(s * 0.92, 1.18, 0);
      // Angled upward-outward so flow enters downward-inward matching Hình 13.6
      pipeGroup.rotation.z = s * (-Math.PI * 0.36);

      const pipeShell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.14, 0.95, 24, 1, false, Math.PI, Math.PI),
        outerShellMat
      );
      pipeShell.position.y = 0.42;
      pipeGroup.add(pipeShell);

      const pipeCoreMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 0.6,
        roughness: 0.4,
        side: THREE.DoubleSide,
      });
      const pipeCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.09, 0.95, 24, 1, false, Math.PI, Math.PI),
        pipeCoreMat
      );
      pipeCore.position.y = 0.42;
      pipeGroup.add(pipeCore);

      // Inward arrow (pointing down along local -Y into the furnace)
      const blastArrow = createArrowMesh(0xf97316, 0.42);
      blastArrow.rotation.z = Math.PI;
      blastArrow.position.set(0, 1.05, 0.06);
      pipeGroup.add(blastArrow);

      // Clickable proxy
      const proxy = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 1.1, 12),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      proxy.position.y = 0.48;
      proxy.userData = { interactType: 'hot_blast' };
      pipeGroup.add(proxy);

      furnaceGroup.add(pipeGroup);
      return { pipeGroup, pipeCoreMat, proxy };
    };

    const leftBlastPipe = createHotBlastPipe(false);
    const rightBlastPipe = createHotBlastPipe(true);

    // 6. Slag Tap Hole & Spout (`BF-06`: Cửa tháo xỉ - bên trái, cao hơn cửa tháo gang)
    const slagTapY = 0.72;
    const slagSpoutGroup = new THREE.Group();
    slagSpoutGroup.position.set(-0.78, slagTapY, 0);
    furnaceGroup.add(slagSpoutGroup);

    const slagRunner = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.08, 0.24),
      refractoryMat
    );
    slagRunner.position.set(-0.32, -0.04, 0);
    slagRunner.rotation.z = 0.08;
    slagSpoutGroup.add(slagRunner);

    // Gate valve indicator on Slag tap
    const slagGateMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.5,
    });
    const slagGateMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.22, 0.26),
      slagGateMat
    );
    slagGateMesh.position.set(-0.14, 0.08, 0);
    slagSpoutGroup.add(slagGateMesh);

    const slagArrow = createArrowMesh(0xfbbf24, 0.42);
    slagArrow.rotation.z = Math.PI / 2; // point left
    slagArrow.position.set(-0.52, 0.16, 0.08);
    slagSpoutGroup.add(slagArrow);

    const slagTapProxy = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.48, 0.5),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    slagTapProxy.position.set(-0.35, 0.05, 0);
    slagTapProxy.userData = { interactType: 'slag_tap' };
    slagSpoutGroup.add(slagTapProxy);

    // Slag Ladle Pot on the left floor
    const ladleMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.45,
      metalness: 0.7,
    });
    const slagPotGroup = new THREE.Group();
    slagPotGroup.position.set(-1.72, 0.04, 0);
    rootGroup.add(slagPotGroup);
    const slagPotBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.26, 0.52, 24),
      ladleMat
    );
    slagPotBody.position.y = 0.26;
    slagPotBody.castShadow = true;
    slagPotGroup.add(slagPotBody);

    const slagPotLiquidMat = new THREE.MeshStandardMaterial({
      color: 0xffb300,
      emissive: 0xff8f00,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    const slagPotLiquid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.31, 0.31, 0.04, 24),
      slagPotLiquidMat
    );
    slagPotLiquid.position.y = 0.49;
    slagPotGroup.add(slagPotLiquid);

    // 7. Iron Tap Hole & Spout (`BF-07`: Cửa tháo gang - bên phải, sát đáy lò)
    const ironTapY = 0.32;
    const ironSpoutGroup = new THREE.Group();
    ironSpoutGroup.position.set(0.78, ironTapY, 0);
    furnaceGroup.add(ironSpoutGroup);

    const ironRunner = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.08, 0.24),
      refractoryMat
    );
    ironRunner.position.set(0.34, -0.04, 0);
    ironRunner.rotation.z = -0.06;
    ironSpoutGroup.add(ironRunner);

    const ironGateMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.5,
    });
    const ironGateMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.22, 0.26),
      ironGateMat
    );
    ironGateMesh.position.set(0.14, 0.08, 0);
    ironSpoutGroup.add(ironGateMesh);

    const ironArrow = createArrowMesh(0xff5722, 0.42);
    ironArrow.rotation.z = -Math.PI / 2; // point right
    ironArrow.position.set(0.55, 0.14, 0.08);
    ironSpoutGroup.add(ironArrow);

    const ironTapProxy = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.48, 0.5),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    ironTapProxy.position.set(0.35, 0.05, 0);
    ironTapProxy.userData = { interactType: 'iron_tap' };
    ironSpoutGroup.add(ironTapProxy);

    // Pig Iron Ladle on the right floor
    const ironPotGroup = new THREE.Group();
    ironPotGroup.position.set(1.76, 0.02, 0);
    rootGroup.add(ironPotGroup);
    const ironPotBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.30, 0.42, 24),
      ladleMat
    );
    ironPotBody.position.y = 0.21;
    ironPotBody.castShadow = true;
    ironPotGroup.add(ironPotBody);

    const ironPotLiquidMat = new THREE.MeshStandardMaterial({
      color: 0xff3d00,
      emissive: 0xff2200,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });
    const ironPotLiquid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.33, 0.04, 24),
      ironPotLiquidMat
    );
    ironPotLiquid.position.y = 0.39;
    ironPotGroup.add(ironPotLiquid);

    // 8. Molten Pools inside Hearth (`MoltenIronPool` at bottom, `MoltenSlagPool` floating above)
    const moltenIronMat = new THREE.MeshStandardMaterial({
      color: 0xff3d00,
      emissive: 0xff1e00,
      emissiveIntensity: 1.35,
      roughness: 0.22,
      metalness: 0.3,
    });
    // Half-cylinder + front flat face for cutaway look
    const moltenCylGeo = new THREE.CylinderGeometry(0.765, 0.765, 1.0, 36, 1, false, Math.PI, Math.PI);
    moltenCylGeo.translate(0, 0.5, 0);
    const moltenFrontGeo = new THREE.PlaneGeometry(1.53, 1.0);
    moltenFrontGeo.translate(0, 0.5, 0);

    const moltenIronGroup = new THREE.Group();
    moltenIronGroup.position.y = 0.22;
    moltenIronGroup.add(
      new THREE.Mesh(moltenCylGeo, moltenIronMat),
      new THREE.Mesh(moltenFrontGeo, moltenIronMat)
    );
    furnaceGroup.add(moltenIronGroup);

    const moltenSlagMat = new THREE.MeshStandardMaterial({
      color: 0xffb300,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.95,
      roughness: 0.35,
      metalness: 0.15,
    });
    const moltenSlagGroup = new THREE.Group();
    moltenSlagGroup.position.y = 0.55;
    moltenSlagGroup.add(
      new THREE.Mesh(moltenCylGeo, moltenSlagMat),
      new THREE.Mesh(moltenFrontGeo, moltenSlagMat)
    );
    furnaceGroup.add(moltenSlagGroup);

    // Pouring streams for Slag (left) and Iron (right)
    const slagStreamGroup = new THREE.Group();
    furnaceGroup.add(slagStreamGroup);
    const slagRunnerStream = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.05, 0.14),
      moltenSlagMat
    );
    slagRunnerStream.position.set(-1.12, slagTapY - 0.01, 0);
    slagRunnerStream.rotation.z = 0.08;
    const slagFallStream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.06, 0.35, 16),
      moltenSlagMat
    );
    slagFallStream.position.set(-1.52, slagTapY - 0.18, 0);
    slagFallStream.rotation.z = -0.22;
    slagStreamGroup.add(slagRunnerStream, slagFallStream);

    const ironStreamGroup = new THREE.Group();
    furnaceGroup.add(ironStreamGroup);
    const ironRunnerStream = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.05, 0.14),
      moltenIronMat
    );
    ironRunnerStream.position.set(1.14, ironTapY - 0.01, 0);
    ironRunnerStream.rotation.z = -0.06;
    const ironFallStream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.065, 0.22, 16),
      moltenIronMat
    );
    ironFallStream.position.set(1.56, ironTapY - 0.1, 0);
    ironFallStream.rotation.z = 0.25;
    ironStreamGroup.add(ironRunnerStream, ironFallStream);

    // 9. Temperature Zones Overlay (Toggled by showTemperatureZones)
    const tempZonesGroup = new THREE.Group();
    furnaceGroup.add(tempZonesGroup);

    const createZoneBand = (yBottom: number, yTop: number, rBottom: number, rTop: number, hex: number) => {
      const pts = [
        new THREE.Vector2(0, yBottom),
        new THREE.Vector2(rBottom * 0.96, yBottom),
        new THREE.Vector2(rTop * 0.96, yTop),
        new THREE.Vector2(0, yTop),
      ];
      const geo = new THREE.LatheGeometry(pts, 32, Math.PI, Math.PI);
      const mat = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      return new THREE.Mesh(geo, mat);
    };
    // Zone 1: Top (200 - 400°C)
    tempZonesGroup.add(createZoneBand(3.15, 4.35, 0.82, 0.62, 0x38bdf8));
    // Zone 2: Middle shaft (700 - 1200°C)
    tempZonesGroup.add(createZoneBand(1.85, 3.15, 1.12, 0.82, 0xf59e0b));
    // Zone 3: Bosh & Hearth (1500 - 1800°C)
    tempZonesGroup.add(createZoneBand(0.85, 1.85, 0.78, 1.12, 0xef4444));

    // 10. Instanced Particle Systems
    // A. Solid Charge Particles (Quặng sắt, Than cốc, Đá vôi)
    const CHARGE_COUNT = 210;
    const chargeGeo = new THREE.DodecahedronGeometry(0.068, 0);
    const chargeMat = new THREE.MeshStandardMaterial({
      roughness: 0.75,
      metalness: 0.15,
    });
    const chargeInstanced = new THREE.InstancedMesh(chargeGeo, chargeMat, CHARGE_COUNT);
    chargeInstanced.frustumCulled = false;
    furnaceGroup.add(chargeInstanced);

    interface ChargeParticle {
      y: number;
      radialFrac: number;
      angle: number;
      speed: number;
      scale: number;
      type: 0 | 1 | 2; // 0: Iron Ore, 1: Coke, 2: Limestone
      rotSpeed: number;
    }
    const chargeData: ChargeParticle[] = [];
    for (let i = 0; i < CHARGE_COUNT; i++) {
      chargeData.push({
        y: 0.95 + (i / CHARGE_COUNT) * 3.85,
        radialFrac: 0.12 + Math.random() * 0.78,
        angle: Math.PI + 0.12 + Math.random() * (Math.PI - 0.24), // inside back 180° cutaway
        speed: 0.32 + Math.random() * 0.14,
        scale: 0.75 + Math.random() * 0.45,
        type: (i % 3) as 0 | 1 | 2,
        rotSpeed: (Math.random() - 0.5) * 1.5,
      });
    }

    // B. Hot Blast Counter-Current Air Particles (Không khí nóng)
    const BLAST_COUNT = 96;
    const blastGeo = new THREE.SphereGeometry(0.042, 8, 8);
    const blastMat = new THREE.MeshBasicMaterial({
      color: 0xff9800,
      transparent: true,
      opacity: 0.85,
    });
    const blastInstanced = new THREE.InstancedMesh(blastGeo, blastMat, BLAST_COUNT);
    blastInstanced.frustumCulled = false;
    furnaceGroup.add(blastInstanced);

    const blastData = Array.from({ length: BLAST_COUNT }, (_, i) => ({
      progress: (i / BLAST_COUNT),
      side: i % 2 === 0 ? -1 : 1,
      swirlOffset: Math.random() * Math.PI * 2,
      speed: 0.55 + Math.random() * 0.25,
    }));

    // C. Top Gas Outlet Particles (Khí lò cao)
    const GAS_COUNT = 48;
    const gasGeo = new THREE.SphereGeometry(0.055, 8, 8);
    const gasMat = new THREE.MeshBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.55,
    });
    const gasInstanced = new THREE.InstancedMesh(gasGeo, gasMat, GAS_COUNT);
    gasInstanced.frustumCulled = false;
    furnaceGroup.add(gasInstanced);

    const gasData = Array.from({ length: GAS_COUNT }, (_, i) => ({
      progress: i / GAS_COUNT,
      jitterX: (Math.random() - 0.5) * 0.08,
      jitterZ: (Math.random() - 0.5) * 0.08,
      speed: 0.6 + Math.random() * 0.25,
    }));

    // =========================================================================
    // RAYCASTING FOR DIRECT 3D CLICK INTERACTION
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const clickables = [
      topBellProxy,
      leftBlastPipe.proxy,
      rightBlastPipe.proxy,
      slagTapProxy,
      ironTapProxy,
    ];

    let pointerDownPos = { x: 0, y: 0 };
    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return; // was dragging camera

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickables, false);
      if (hits.length > 0) {
        const hitType = hits[0].object.userData.interactType;
        onUpdateStateRef.current((prev) => {
          if (hitType === 'charging_bell') {
            return { ...prev, isCharging: !prev.isCharging };
          }
          if (hitType === 'hot_blast') {
            return { ...prev, hotBlastActive: !prev.hotBlastActive };
          }
          if (hitType === 'slag_tap') {
            return { ...prev, slagTapOpen: !prev.slagTapOpen };
          }
          if (hitType === 'iron_tap') {
            return { ...prev, ironTapOpen: !prev.ironTapOpen };
          }
          return prev;
        });
      }
    };

    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickables, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    // Pre-compile shaders on hardware GPUs
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 3D Anchor definitions matching Hình 13.6
    const anchorWorldPoints: Record<string, THREE.Vector3> = {
      raw_materials: new THREE.Vector3(0.0, 5.15, 0.1),
      top_gas: new THREE.Vector3(1.58, 4.32, 0.0),
      hot_blast_left: new THREE.Vector3(-1.82, 1.65, 0.0),
      hot_blast_right: new THREE.Vector3(1.82, 1.65, 0.0),
      slag_tap: new THREE.Vector3(-1.55, 0.86, 0.1),
      iron_tap: new THREE.Vector3(1.55, 0.42, 0.1),
      zone_top: new THREE.Vector3(0.0, 3.75, 0.25),
      zone_mid: new THREE.Vector3(0.0, 2.45, 0.25),
      zone_low: new THREE.Vector3(0.0, 1.32, 0.25),
    };

    // =========================================================================
    // SIMULATION & RENDER LOOP (with Software WebGL Pacing Guard)
    // =========================================================================
    let frameId = 0;
    let isDisposed = false;
    let lastTime = performance.now();
    let elapsedTotal = 0;
    let lastAnchorBroadcast = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed) return;
        const syncState = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (syncState === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (isDisposed) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;
      elapsedTotal += dt;

      const s = stateRef.current;

      // 1. Camera Preset Smooth Damping
      if (cameraMoveActiveRef.current) {
        if (s.cameraPreset === 'front') {
          _camTargetPos.set(0.0, 2.55, 7.6);
          _camLookTarget.set(0.0, 2.35, 0.0);
        } else if (s.cameraPreset === 'top') {
          _camTargetPos.set(0.0, 4.85, 4.2);
          _camLookTarget.set(0.0, 4.15, 0.0);
        } else if (s.cameraPreset === 'hearth') {
          _camTargetPos.set(0.0, 1.15, 4.3);
          _camLookTarget.set(0.0, 0.72, 0.0);
        } else {
          _camTargetPos.set(3.2, 3.2, 6.6);
          _camLookTarget.set(0.0, 2.3, 0.0);
        }

        camera.position.lerp(_camTargetPos, 1 - Math.exp(-5 * dt));
        controls.target.lerp(_camLookTarget, 1 - Math.exp(-5 * dt));
        if (
          camera.position.distanceTo(_camTargetPos) < 0.03 &&
          controls.target.distanceTo(_camLookTarget) < 0.03
        ) {
          cameraMoveActiveRef.current = false;
        }
      }
      controls.update();

      // 2. Furnace Physics & Smelting State Update (Section 10 Spec)
      const blastMult = s.hotBlastIntensity === 'boost' ? 1.35 : 1.0;
      const canSmelt = s.isCharging && s.hotBlastActive && s.hasIronOre && s.hasCoke;

      let nextIron = s.ironLevel;
      let nextSlag = s.slagLevel;
      let nextTemp = s.hearthTemp;
      let nextSlagTap = s.slagTapOpen;
      let nextIronTap = s.ironTapOpen;

      const targetTemp =
        s.hotBlastActive && s.hasCoke
          ? s.hotBlastIntensity === 'boost'
            ? 1800
            : 1650
          : s.hotBlastActive
          ? 750
          : 25;
      nextTemp = THREE.MathUtils.damp(nextTemp, targetTemp, 1.5, dt);

      if (canSmelt) {
        nextIron = Math.min(1.0, nextIron + 0.08 * blastMult * dt);
        if (s.hasLimestone) {
          nextSlag = Math.min(1.0, nextSlag + 0.06 * blastMult * dt);
        }
      }

      // Auto-cycle periodic tapping when autoCycleActive is enabled
      if (s.autoCycleActive) {
        if (nextSlag >= 0.78) nextSlagTap = true;
        else if (nextSlag <= 0.12) nextSlagTap = false;

        if (nextIron >= 0.82) nextIronTap = true;
        else if (nextIron <= 0.12) nextIronTap = false;
      }

      if (nextSlagTap && nextSlag > 0.02) {
        nextSlag = Math.max(0, nextSlag - 0.15 * dt);
      }
      if (nextIronTap && nextIron > 0.02) {
        nextIron = Math.max(0, nextIron - 0.15 * dt);
      }

      // Diagnostic warnings per Section 10
      let warningMsg: string | null = null;
      if (nextIronTap && nextIron <= 0.02 && nextSlag > 0.1) {
        warningMsg =
          'Gang lỏng ở đáy đã hết, cần đóng cửa tháo gang để tránh lẫn xỉ!';
      } else if (s.isCharging && s.hotBlastActive && !s.hasLimestone && s.hasIronOre && s.hasCoke) {
        warningMsg =
          'Thiếu Đá vôi (CaCO₃): Tạp chất đất đá (SiO₂) không tạo thành xỉ lỏng dễ chảy, gây nguy cơ tắc nghẽn nồi lò!';
      } else if (s.isCharging && s.hotBlastActive && !s.hasCoke) {
        warningMsg =
          'Thiếu Than cốc (C): Không đủ nhiệt độ (~1800°C) và thiếu khí CO để khử quặng sắt thành gang!';
      } else if (s.isCharging && s.hotBlastActive && !s.hasIronOre) {
        warningMsg =
          'Thiếu Quặng sắt: Không có nguồn nguyên tố sắt (Fe) để tạo thành gang lỏng!';
      } else if (s.isCharging && !s.hotBlastActive) {
        warningMsg =
          'Chưa thổi Không khí nóng: Than cốc chưa cháy tỏa nhiệt, phản ứng luyện gang chưa diễn ra.';
      }
      onWarningChangeRef.current(warningMsg);

      if (
        Math.abs(nextIron - s.ironLevel) > 0.0005 ||
        Math.abs(nextSlag - s.slagLevel) > 0.0005 ||
        Math.abs(nextTemp - s.hearthTemp) > 0.5 ||
        nextSlagTap !== s.slagTapOpen ||
        nextIronTap !== s.ironTapOpen
      ) {
        onUpdateStateRef.current((prev) => ({
          ...prev,
          ironLevel: nextIron,
          slagLevel: nextSlag,
          hearthTemp: nextTemp,
          slagTapOpen: nextSlagTap,
          ironTapOpen: nextIronTap,
        }));
      }

      // 3. Update 3D Meshes & Animations
      // Top charging bell oscillation
      bellCone.position.y = s.isCharging
        ? 4.28 + Math.sin(elapsedTotal * 5.0) * 0.06
        : 4.36;

      // Temperature zones visibility
      tempZonesGroup.visible = s.showTemperatureZones;

      // Hearth glow & tuyere brightness
      const heatRatio = THREE.MathUtils.clamp((nextTemp - 25) / 1775, 0, 1);
      hearthLight.intensity = 0.5 + heatRatio * 2.8;
      leftBlastPipe.pipeCoreMat.emissiveIntensity = s.hotBlastActive ? 1.1 : 0.15;
      rightBlastPipe.pipeCoreMat.emissiveIntensity = s.hotBlastActive ? 1.1 : 0.15;

      // Molten Iron Pool (bottom of hearth y = 0.22)
      const ironH = Math.max(0.015, nextIron * 0.38);
      moltenIronGroup.scale.set(1, ironH, 1);
      moltenIronGroup.visible = nextIron > 0.005;

      // Molten Slag Pool (floats directly on top of Molten Iron Pool!)
      const slagH = Math.max(0.015, nextSlag * 0.32);
      moltenSlagGroup.position.y = 0.22 + (nextIron > 0.005 ? ironH : 0);
      moltenSlagGroup.scale.set(1, slagH, 1);
      moltenSlagGroup.visible = nextSlag > 0.005;

      // Tap gates & active pouring streams
      slagGateMesh.position.y = nextSlagTap ? 0.24 : 0.06;
      slagGateMat.color.setHex(nextSlagTap ? 0x10b981 : 0xf59e0b);
      const isSlagPouring = nextSlagTap && nextSlag > 0.02;
      slagStreamGroup.visible = isSlagPouring;
      slagPotLiquid.visible = isSlagPouring || nextSlag > 0.1;

      ironGateMesh.position.y = nextIronTap ? 0.24 : 0.06;
      ironGateMat.color.setHex(nextIronTap ? 0x10b981 : 0xef4444);
      const isIronPouring = nextIronTap && nextIron > 0.02;
      ironStreamGroup.visible = isIronPouring;
      ironPotLiquid.visible = isIronPouring || nextIron > 0.1;

      // Update Solid Charge InstancedMesh
      const enabledTypes = [s.hasIronOre, s.hasCoke, s.hasLimestone];
      const anyEnabled = enabledTypes[0] || enabledTypes[1] || enabledTypes[2];

      for (let i = 0; i < CHARGE_COUNT; i++) {
        const p = chargeData[i];
        const typeActive = enabledTypes[p.type];

        if (s.isCharging && anyEnabled) {
          const descentRate = canSmelt ? p.speed * 0.85 : p.speed * 0.35;
          p.y -= descentRate * dt;
          if (p.y < 0.92) {
            p.y = 4.68 + Math.random() * 0.25;
          }
        }

        if (!s.isCharging || !typeActive) {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          chargeInstanced.setMatrixAt(i, _dummy.matrix);
          continue;
        }

        const rMax = getFurnaceInnerRadius(p.y) - 0.08;
        const r = p.radialFrac * rMax;
        const x = Math.cos(p.angle) * r;
        const z = Math.sin(p.angle) * r;

        _dummy.position.set(x, p.y, z);
        _dummy.rotation.set(
          elapsedTotal * p.rotSpeed,
          elapsedTotal * p.rotSpeed * 0.8,
          i
        );
        // Shrink slightly near melting zone
        const meltScale = p.y < 1.45 && canSmelt ? Math.max(0.25, (p.y - 0.85) / 0.6) : 1.0;
        _dummy.scale.setScalar(p.scale * meltScale);
        _dummy.updateMatrix();
        chargeInstanced.setMatrixAt(i, _dummy.matrix);

        // Color by raw material + thermal glow in lower furnace
        if (p.type === 0) {
          _color.setHex(0xb83b1a); // Quặng sắt (nâu đỏ)
        } else if (p.type === 1) {
          _color.setHex(0x26292e); // Than cốc (đen xám)
        } else {
          _color.setHex(0xece8df); // Đá vôi (trắng ngà)
        }

        if (heatRatio > 0.2 && p.y < 2.2) {
          const glowAmt = THREE.MathUtils.clamp((2.2 - p.y) / 1.3, 0, 1) * heatRatio;
          _color.lerp(new THREE.Color(0xff4500), glowAmt * 0.78);
        }
        chargeInstanced.setColorAt(i, _color);
      }
      chargeInstanced.instanceMatrix.needsUpdate = true;
      if (chargeInstanced.instanceColor) {
        chargeInstanced.instanceColor.needsUpdate = true;
      }

      // Update Hot Blast Counter-Current Stream
      blastInstanced.visible = s.hotBlastActive;
      if (s.hotBlastActive) {
        for (let i = 0; i < BLAST_COUNT; i++) {
          const b = blastData[i];
          b.progress = (b.progress + b.speed * blastMult * dt) % 1.0;
          const t = b.progress;

          if (t < 0.28) {
            // Entering down-inward through left/right tuyere pipe
            const pt = t / 0.28;
            const x = b.side * THREE.MathUtils.lerp(1.42, 0.72, pt);
            const y = THREE.MathUtils.lerp(1.52, 1.12, pt);
            const z = Math.sin(b.swirlOffset + elapsedTotal * 6) * 0.06;
            _dummy.position.set(x, y, z - 0.08);
            _dummy.scale.setScalar(0.95);
          } else {
            // Rising counter-current up the furnace shaft
            const ut = (t - 0.28) / 0.72;
            const y = THREE.MathUtils.lerp(1.12, 3.85, ut);
            const rMax = getFurnaceInnerRadius(y) * 0.72;
            const swirl = b.swirlOffset + ut * 4.5 + elapsedTotal * 2.5;
            const x = Math.cos(swirl) * rMax * (1 - ut * 0.35);
            const z = -Math.abs(Math.sin(swirl) * rMax * 0.65);
            _dummy.position.set(x, y, z);
            _dummy.scale.setScalar((1 - ut * 0.5) * 1.1);
          }
          _dummy.updateMatrix();
          blastInstanced.setMatrixAt(i, _dummy.matrix);
        }
        blastInstanced.instanceMatrix.needsUpdate = true;
      }

      // Update Top Gas Outlet Stream (`Khí lò cao`)
      const gasActive = s.hotBlastActive || canSmelt;
      gasInstanced.visible = gasActive;
      if (gasActive) {
        for (let i = 0; i < GAS_COUNT; i++) {
          const g = gasData[i];
          g.progress = (g.progress + g.speed * dt) % 1.0;
          const t = g.progress;
          // Follow upper-right inclined outlet pipe
          const x = 0.58 + t * 1.15 + g.jitterX;
          const y = 3.68 + t * 0.78;
          const z = -0.08 + g.jitterZ;
          _dummy.position.set(x, y, z);
          _dummy.scale.setScalar(0.65 + t * 1.15);
          _dummy.updateMatrix();
          gasInstanced.setMatrixAt(i, _dummy.matrix);
        }
        gasInstanced.instanceMatrix.needsUpdate = true;
      }

      // Render scene
      renderer.render(scene, camera);

      // Project 3D label anchors to 2D screen coordinates (~20fps throttle)
      if (now - lastAnchorBroadcast > 45 && container) {
        lastAnchorBroadcast = now;
        const w = container.clientWidth;
        const h = container.clientHeight;
        const nextAnchors: Record<string, AnchorScreenPos> = {};

        for (const [id, worldPt] of Object.entries(anchorWorldPoints)) {
          _projVec.copy(worldPt).project(camera);
          nextAnchors[id] = {
            id,
            x: (_projVec.x * 0.5 + 0.5) * w,
            y: (-_projVec.y * 0.5 + 0.5) * h,
            visible: _projVec.z < 1.0,
          };
        }
        onUpdateAnchorsRef.current(nextAnchors);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    frameId = requestAnimationFrame(tick);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => onResize())
        : null;
    resizeObserver?.observe(container);

    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      resizeObserver?.disconnect();
      controls.removeEventListener('start', onControlsStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      controls.dispose();
      brickTex.dispose();
      contactTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="relative w-full h-full overflow-hidden touch-none select-none"
      aria-label="Mô hình 3D Sơ đồ lò cao sản xuất gang (Hình 13.6)"
    />
  );
};
