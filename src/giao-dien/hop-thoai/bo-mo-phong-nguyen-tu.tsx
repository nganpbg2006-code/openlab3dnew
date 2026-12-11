import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Atom,
  Search,
  Grid,
  Wrench,
  HelpCircle,
  Globe,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Cloud,
  ChevronDown,
  ChevronUp,
  X,
  Plus,
  Minus,
  Check,
  CheckCircle2,
  AlertCircle,
  Award,
  Orbit,
  Layers,
  Info,
} from 'lucide-react';
import { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  ELEMENTS,
  ElementData,
  SHELL_NAMES,
  calculateBohrShellDistribution,
  findElement,
  getShellCapacity,
  isAtomicNucleusStable,
} from '../../du-lieu/nguyen-to';
import { resolveAtomicStateFromInstance } from '../../phong-lab-3d/mo-hinh-nguyen-tu-3d';
import { AtomicStudioInitialTab } from '../phong-lab/dieu-khien-mo-hinh-nguyen-tu-bohr';
import { labSoundEngine } from '../../phong-lab-3d/dong-co-am-thanh-phong-lab';

type Language = 'vi' | 'en';

interface InspectedParticle {
  type: 'proton' | 'neutron' | 'electron' | 'shell' | 'nucleus';
  charge: string;
  mass: string;
  location: string;
  descriptionVi: string;
  descriptionEn: string;
}

interface QuizQuestion {
  questionVi: string;
  questionEn: string;
  optionsVi: string[];
  optionsEn: string[];
  correctIndex: number;
  explanationVi: string;
  explanationEn: string;
}

const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    questionVi:
      'Theo mô hình nguyên tử Rutherford - Bohr, các electron chuyển động như thế nào?',
    questionEn:
      'According to the Rutherford-Bohr atomic model, how do electrons move?',
    optionsVi: [
      'Đứng yên xung quanh hạt nhân',
      'Chuyển động xung quanh hạt nhân theo từng quỹ đạo xác định tạo thành các lớp electron',
      'Chuyển động rơi thẳng vào trong hạt nhân',
      'Chuyển động hỗn loạn không có bất kỳ quy luật nào',
    ],
    optionsEn: [
      'Stationary around the nucleus',
      'Revolving around the nucleus in discrete orbits forming electron shells',
      'Falling straight into the center of the nucleus',
      'Completely chaotic motion without any energy levels',
    ],
    correctIndex: 1,
    explanationVi:
      'Mô hình Rutherford - Bohr mô tả electron chuyển động xung quanh hạt nhân theo những quỹ đạo xác định (tương tự các hành tinh quay quanh Mặt Trời) tạo thành các lớp electron.',
    explanationEn:
      'The Rutherford-Bohr model postulates electrons moving in fixed circular orbits corresponding to quantized energy shells around the dense nucleus.',
  },
  {
    questionVi: 'Hạt nhân nguyên tử được cấu tạo bởi những loại hạt vi mô nào?',
    questionEn: 'Which subatomic particles constitute the atomic nucleus?',
    optionsVi: [
      'Chỉ gồm các hạt electron mang điện tích âm',
      'Chỉ gồm các hạt neutron không mang điện',
      'Gồm các hạt proton (mang điện tích dương) và neutron (không mang điện)',
      'Gồm các hạt proton và electron gắn kết chặt chẽ',
    ],
    optionsEn: [
      'Only negatively charged electrons',
      'Only uncharged neutrons',
      'Protons (positively charged) and neutrons (neutral, uncharged)',
      'Protons and electrons bound together',
    ],
    correctIndex: 2,
    explanationVi:
      'Hạt nhân nằm ở tâm nguyên tử, gồm proton mang điện tích dương (+1) và neutron không mang điện (0). Vỏ nguyên tử là các electron mang điện tích âm (-1).',
    explanationEn:
      'The central nucleus contains positively charged protons and uncharged neutrons. Electrons orbit around this nucleus.',
  },
  {
    questionVi:
      'Số electron tối đa có thể chứa ở lớp thứ nhất (lớp K, n = 1) là bao nhiêu?',
    questionEn:
      'What is the maximum number of electrons that can occupy the first shell (K shell, n = 1)?',
    optionsVi: ['1 electron', '2 electron', '8 electron', '18 electron'],
    optionsEn: ['1 electron', '2 electrons', '8 electrons', '18 electrons'],
    correctIndex: 1,
    explanationVi:
      'Theo công thức sức chứa tối đa 2n², với lớp thứ nhất n = 1: 2 × (1)² = 2 electron.',
    explanationEn:
      'Applying the capacity formula 2n² for n = 1 yields: 2 × (1)² = 2 electrons maximum for shell K.',
  },
  {
    questionVi:
      'Nguyên tử Natri (Na) có số hiệu nguyên tử Z = 11. Cấu hình electron theo các lớp từ trong ra ngoài là gì?',
    questionEn:
      'Sodium (Na) has atomic number Z = 11. What is its electron shell configuration from inside out?',
    optionsVi: ['2, 9', '2, 8, 1', '3, 8', '2, 7, 2'],
    optionsEn: ['2, 9', '2, 8, 1', '3, 8', '2, 7, 2'],
    correctIndex: 1,
    explanationVi:
      'Lớp K nhận tối đa 2 electron, lớp L nhận tối đa 8 electron, còn lại 1 electron nằm ở lớp ngoài cùng (lớp M). Vậy cấu hình là 2, 8, 1.',
    explanationEn:
      'Shell K takes 2, shell L takes 8 (total 10), and the 11th valence electron occupies shell M. Configuration is 2, 8, 1.',
  },
  {
    questionVi:
      'Tại sao nguyên tử luôn trung hòa về điện tích trong trạng thái bình thường?',
    questionEn:
      'Why is an atom electrically neutral in its ground state?',
    optionsVi: [
      'Vì hạt nhân không mang điện tích',
      'Vì số proton mang điện dương bằng số electron mang điện âm',
      'Vì số neutron luôn bằng số electron',
      'Vì các electron nằm quá xa hạt nhân',
    ],
    optionsEn: [
      'Because the nucleus carries no electric charge',
      'Because the number of positively charged protons equals the number of negatively charged electrons',
      'Because the number of neutrons always equals the number of electrons',
      'Because electrons are too far from the nucleus',
    ],
    correctIndex: 1,
    explanationVi:
      'Mỗi proton mang điện tích +1 và mỗi electron mang điện tích -1. Khi số proton bằng số electron, tổng điện tích của nguyên tử bằng 0 (trung hòa điện).',
    explanationEn:
      'Each proton has charge +1e and each electron has charge -1e. When the count of protons equals electrons, the net charge is zero.',
  },
];

const SHELL_PALETTE = [
  { ring: 0x38bdf8, glow: 0x0284c7, hex: '#38bdf8' },
  { ring: 0x34d399, glow: 0x059669, hex: '#34d399' },
  { ring: 0xfbbf24, glow: 0xd97706, hex: '#fbbf24' },
  { ring: 0xa855f7, glow: 0x7e22ce, hex: '#a855f7' },
  { ring: 0xf43f5e, glow: 0xbe123c, hex: '#f43f5e' },
  { ring: 0x06b6d4, glow: 0x0891b2, hex: '#06b6d4' },
  { ring: 0xec4899, glow: 0xdb2777, hex: '#ec4899' },
];

const CATEGORY_LABELS: Record<
  Language,
  Record<ElementData['category'], string>
> = {
  vi: {
    metal: 'Kim loại',
    nonmetal: 'Phi kim',
    'noble-gas': 'Khí hiếm',
    metalloid: 'Á kim (Bán kim)',
    'transition-metal': 'Kim loại chuyển tiếp',
    lanthanide: 'Họ Lantan (Đất hiếm)',
    actinide: 'Họ Actini (Phóng xạ)',
  },
  en: {
    metal: 'Metal',
    nonmetal: 'Non-metal',
    'noble-gas': 'Noble Gas',
    metalloid: 'Metalloid',
    'transition-metal': 'Transition Metal',
    lanthanide: 'Lanthanide',
    actinide: 'Actinide',
  },
};

const CATEGORY_CARD_STYLES: Record<
  ElementData['category'],
  { bg: string; border: string; hover: string }
> = {
  metal: {
    bg: 'bg-amber-950/35',
    border: 'border-amber-700/50',
    hover: 'hover:bg-amber-900/50 hover:border-amber-400',
  },
  'transition-metal': {
    bg: 'bg-blue-950/35',
    border: 'border-blue-700/50',
    hover: 'hover:bg-blue-900/50 hover:border-blue-400',
  },
  nonmetal: {
    bg: 'bg-emerald-950/35',
    border: 'border-emerald-700/50',
    hover: 'hover:bg-emerald-900/50 hover:border-emerald-400',
  },
  'noble-gas': {
    bg: 'bg-cyan-950/35',
    border: 'border-cyan-700/50',
    hover: 'hover:bg-cyan-900/50 hover:border-cyan-400',
  },
  metalloid: {
    bg: 'bg-purple-950/35',
    border: 'border-purple-700/50',
    hover: 'hover:bg-purple-900/50 hover:border-purple-400',
  },
  lanthanide: {
    bg: 'bg-pink-950/35',
    border: 'border-pink-700/50',
    hover: 'hover:bg-pink-900/50 hover:border-pink-400',
  },
  actinide: {
    bg: 'bg-rose-950/35',
    border: 'border-rose-700/50',
    hover: 'hover:bg-rose-900/50 hover:border-rose-400',
  },
};

const _studioMouse = new THREE.Vector2();

interface AtomicSimulatorModalProps {
  instance: SceneInstance;
  initialTab?: AtomicStudioInitialTab;
  onUpdateState: (
    instanceId: string,
    patch: Partial<SceneInstance['instanceState']>,
  ) => void;
  onClose: () => void;
}

export const AtomicSimulatorModal: React.FC<AtomicSimulatorModalProps> = ({
  instance,
  initialTab = 'viewer',
  onUpdateState,
  onClose,
}) => {
  const resolved = useMemo(
    () => resolveAtomicStateFromInstance(instance),
    [instance],
  );

  const [lang, setLang] = useState<Language>('vi');
  const [activeSubModal, setActiveSubModal] = useState<
    'none' | 'periodic-table' | 'build-atom' | 'quiz'
  >(initialTab === 'viewer' ? 'none' : initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isDockCollapsed, setIsDockCollapsed] = useState(false);
  const [isInfoCollapsed, setIsInfoCollapsed] = useState(false);
  const [inspectedParticle, setInspectedParticle] =
    useState<InspectedParticle | null>(null);

  // Periodic table filter state
  const [ptSearch, setPtSearch] = useState('');
  const [ptCategory, setPtCategory] = useState<string>('all');

  // Build atom sandbox state (initialized from current instance)
  const [buildProtons, setBuildProtons] = useState<number>(
    Math.min(20, resolved.protons),
  );
  const [buildNeutrons, setBuildNeutrons] = useState<number>(
    Math.min(25, resolved.neutrons),
  );
  const [buildElectrons, setBuildElectrons] = useState<number>(
    Math.min(22, resolved.totalElectrons),
  );

  // Quiz state
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizFinished, setQuizFinished] = useState(false);

  // 3D WebGL mount & refs
  const mountRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const stateRef = useRef({
    orbitSpeed: resolved.orbitSpeed,
    isPaused: resolved.isPaused,
    viewMode: resolved.viewMode,
    nucleusSpread: resolved.nucleusSpread,
    showTrails: resolved.showTrails,
    showQuantumCloud: resolved.showQuantumCloud,
    lang,
  });

  useEffect(() => {
    stateRef.current = {
      orbitSpeed: resolved.orbitSpeed,
      isPaused: resolved.isPaused,
      viewMode: resolved.viewMode,
      nucleusSpread: resolved.nucleusSpread,
      showTrails: resolved.showTrails,
      showQuantumCloud: resolved.showQuantumCloud,
      lang,
    };
  }, [
    resolved.orbitSpeed,
    resolved.isPaused,
    resolved.viewMode,
    resolved.nucleusSpread,
    resolved.showTrails,
    resolved.showQuantumCloud,
    lang,
  ]);

  const patchAtom = (patch: Partial<SceneInstance['instanceState']>) => {
    onUpdateState(instance.instanceId, patch);
  };

  const handleSelectElement = (elem: ElementData) => {
    labSoundEngine.play('ui-toggle', 0.8);
    setSearchError(null);
    setSearchQuery('');
    patchAtom({
      atomicZ: elem.z,
      atomicProtons: elem.protons,
      atomicNeutrons: elem.neutrons,
      atomicElectrons: elem.protons,
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = findElement(searchQuery);
    if (found) {
      handleSelectElement(found);
    } else {
      setSearchError(
        lang === 'vi'
          ? 'Không tìm thấy nguyên tố! Nhập tên, ký hiệu (VD: Na, Carbon) hoặc số hiệu Z (1–118).'
          : 'Element not found! Try a name, symbol (e.g., Na, Carbon), or Z (1–118).',
      );
    }
  };

  const handleResetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    const maxR = 4.4 + Math.max(0, resolved.shells.length - 1) * 3.4;
    const dist = Math.max(28, maxR * 2.15);
    cameraRef.current.position.set(0, dist * 0.42, dist * 0.9);
    controlsRef.current.target.set(0, 0, 0);
    controlsRef.current.update();
  };

  // Keyboard shortcuts inside modal (Space = play/pause, R = reset camera, Esc = close submodal/modal)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        if (inspectedParticle) setInspectedParticle(null);
        else if (activeSubModal !== 'none') setActiveSubModal('none');
        else onClose();
      } else if (e.code === 'Space' && activeSubModal === 'none') {
        e.preventDefault();
        patchAtom({ atomicPaused: !stateRef.current.isPaused });
      } else if ((e.key === 'r' || e.key === 'R') && activeSubModal === 'none') {
        handleResetCamera();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSubModal, inspectedParticle]);

  const shellsKey = resolved.shells.join(',');

  // Interactive 3D AtomCanvas (faithful to MoHinhNguyenTu with Software-WebGL guard & clean disposal)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040915);
    scene.fog = new THREE.FogExp2(0x040915, 0.0075);

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 620;
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    const maxShellRadius = 4.4 + Math.max(0, resolved.shells.length - 1) * 3.4;
    const defaultCamDist = Math.max(28, maxShellRadius * 2.15);
    camera.position.set(0, defaultCamDist * 0.42, defaultCamDist * 0.9);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 6;
    controls.maxDistance = Math.max(90, maxShellRadius * 4.0);
    controls.maxPolarAngle = Math.PI - 0.05;
    controlsRef.current = controls;

    // 3-point warm/cool studio lighting
    scene.add(new THREE.HemisphereLight(0x38bdf8, 0x020617, 0.9));
    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    keyLight.position.set(20, 30, 20);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x38bdf8, 1.3);
    fillLight.position.set(-20, -10, -20);
    scene.add(fillLight);
    const coreLight = new THREE.PointLight(0xffedd5, 1.8, 25);
    scene.add(coreLight);

    // Subtle procedural cosmic starfield backdrop (faithful to MoHinhNguyenTu space viewport)
    const starCount = 420;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 85 + Math.random() * 140;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      starPositions[i * 3 + 2] = r * Math.cos(phi);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xbae6fd,
      size: 0.75,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const starPoints = new THREE.Points(starGeo, starMat);
    scene.add(starPoints);

    // Procedural radial glow sprite textures (zero external asset dependencies)
    const makeGlowTex = (c0: string, c1: string, c2: string) => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const g2 = c.getContext('2d');
      if (g2) {
        const gr = g2.createRadialGradient(64, 64, 2, 64, 64, 62);
        gr.addColorStop(0, c0);
        gr.addColorStop(0.32, c1);
        gr.addColorStop(0.7, c2);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g2.fillStyle = gr;
        g2.fillRect(0, 0, 128, 128);
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const eGlowTex = makeGlowTex(
      'rgba(224,242,254,1)',
      'rgba(56,189,248,0.78)',
      'rgba(2,132,199,0.16)',
    );
    const nGlowTex = makeGlowTex(
      'rgba(254,226,226,0.85)',
      'rgba(239,68,68,0.42)',
      'rgba(245,158,11,0.1)',
    );
    const eGlowMat = new THREE.SpriteMaterial({
      map: eGlowTex,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const nGlowMat = new THREE.SpriteMaterial({
      map: nGlowTex,
      color: 0xfb7185,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const rootAtomGroup = new THREE.Group();
    scene.add(rootAtomGroup);
    const nucleusGroup = new THREE.Group();
    rootAtomGroup.add(nucleusGroup);
    const shellsGroup = new THREE.Group();
    rootAtomGroup.add(shellsGroup);

    const nucleonRadius = 0.5;
    const protonGeo = new THREE.SphereGeometry(nucleonRadius, 20, 20);
    const neutronGeo = new THREE.SphereGeometry(nucleonRadius * 0.98, 20, 20);
    const electronGeo = new THREE.SphereGeometry(0.32, 16, 16);

    const protonMat = new THREE.MeshPhysicalMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.48,
      metalness: 0.22,
      roughness: 0.25,
      clearcoat: 0.9,
      clearcoatRoughness: 0.16,
    });
    const neutronMat = new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      emissive: 0x334155,
      emissiveIntensity: 0.26,
      metalness: 0.44,
      roughness: 0.36,
      clearcoat: 0.55,
    });
    const electronMat = new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.25,
      metalness: 0.08,
      roughness: 0.1,
      clearcoat: 1.0,
    });

    const nucleusHaloGeo = new THREE.SphereGeometry(1.7, 20, 16);
    const nucleusHaloMat = new THREE.MeshBasicMaterial({
      color: 0xf87171,
      transparent: true,
      opacity: 0.1,
      wireframe: true,
      depthWrite: false,
    });
    const nucleusHalo = new THREE.Mesh(nucleusHaloGeo, nucleusHaloMat);
    nucleusGroup.add(nucleusHalo);

    const nucleusAuraSprite = new THREE.Sprite(nGlowMat);
    nucleusAuraSprite.scale.setScalar(4.8);
    nucleusGroup.add(nucleusAuraSprite);

    const interactiveObjects: THREE.Object3D[] = [];
    const nucleons: Array<{
      mesh: THREE.Mesh;
      basePos: THREE.Vector3;
    }> = [];

    const totalNucleons = resolved.protons + resolved.neutrons;
    const nucleonTypes: ('proton' | 'neutron')[] = [];
    let pC = 0;
    let nC = 0;
    for (let i = 0; i < totalNucleons; i++) {
      if (pC < resolved.protons && (nC >= resolved.neutrons || i % 2 === 0)) {
        nucleonTypes.push('proton');
        pC++;
      } else if (nC < resolved.neutrons) {
        nucleonTypes.push('neutron');
        nC++;
      } else {
        nucleonTypes.push('proton');
        pC++;
      }
    }

    const goldenRatio = (1 + Math.sqrt(5)) / 2;
    for (let i = 0; i < totalNucleons; i++) {
      const type = nucleonTypes[i];
      const isProton = type === 'proton';
      const mesh = new THREE.Mesh(
        isProton ? protonGeo : neutronGeo,
        isProton ? protonMat : neutronMat,
      );
      let basePos: THREE.Vector3;
      if (totalNucleons === 1) {
        basePos = new THREE.Vector3(0, 0, 0);
      } else {
        const layer = Math.floor(i / 12);
        const idxInLayer = i % 12;
        const countInLayer = Math.min(12, totalNucleons - layer * 12);
        const phi = Math.acos(1 - (2 * (idxInLayer + 0.5)) / countInLayer);
        const theta = (2 * Math.PI * (idxInLayer + 0.5)) / goldenRatio;
        const layerRadius = Math.max(
          0.32,
          (layer + 0.92) * (nucleonRadius * 1.48) * Math.pow(Math.max(1, totalNucleons), 0.14),
        );
        basePos = new THREE.Vector3(
          layerRadius * Math.sin(phi) * Math.cos(theta),
          layerRadius * Math.sin(phi) * Math.sin(theta),
          layerRadius * Math.cos(phi),
        );
      }
      mesh.position.copy(basePos);
      mesh.userData = { type };
      nucleusGroup.add(mesh);
      nucleons.push({ mesh, basePos });
      interactiveObjects.push(mesh);
    }

    const tiltAngles = [
      new THREE.Euler(0.65, 0.25, 0.4),
      new THREE.Euler(-0.7, 0.8, -0.3),
      new THREE.Euler(0.3, -0.6, 0.9),
      new THREE.Euler(-0.8, -0.4, 0.6),
      new THREE.Euler(0.4, 0.7, -0.5),
      new THREE.Euler(-0.5, 0.4, 0.8),
      new THREE.Euler(0.6, -0.3, -0.4),
    ];

    const disposables: Array<{ dispose: () => void }> = [
      envTex,
      starGeo,
      starMat,
      eGlowTex,
      nGlowTex,
      eGlowMat,
      nGlowMat,
      protonGeo,
      neutronGeo,
      electronGeo,
      protonMat,
      neutronMat,
      electronMat,
      nucleusHaloGeo,
      nucleusHaloMat,
    ];

    const shellVisuals: Array<{
      orbitGroup: THREE.Group;
      cloudMesh: THREE.Mesh;
      targetRotation: THREE.Euler;
    }> = [];
    const electronList: Array<{
      mesh: THREE.Mesh;
      trailLine: THREE.Line;
      trailPts: Float32Array;
      shellRadius: number;
      speed: number;
      angle: number;
    }> = [];

    const baseShellRadius = 4.4;
    const shellStep = 3.5;

    resolved.shells.forEach((eCount, sIdx) => {
      const radius = baseShellRadius + sIdx * shellStep;
      const palette = SHELL_PALETTE[sIdx % SHELL_PALETTE.length];
      const targetRotation = tiltAngles[sIdx % tiltAngles.length];

      const orbitGroup = new THREE.Group();
      shellsGroup.add(orbitGroup);

      const ringGeo = new THREE.TorusGeometry(radius, 0.05, 14, 96);
      const ringMat = new THREE.MeshStandardMaterial({
        color: palette.ring,
        emissive: palette.glow,
        emissiveIntensity: 0.65,
        metalness: 0.8,
        roughness: 0.2,
        transparent: true,
        opacity: 0.78,
      });
      disposables.push(ringGeo, ringMat);

      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI / 2;
      ringMesh.userData = {
        type: 'shell',
        shellName: SHELL_NAMES[sIdx] || `Shell ${sIdx + 1}`,
        shellIndex: sIdx + 1,
        electronCount: eCount,
        maxCapacity: getShellCapacity(sIdx),
      };
      orbitGroup.add(ringMesh);
      interactiveObjects.push(ringMesh);

      const cloudGeo = new THREE.SphereGeometry(radius * 0.95, 24, 14);
      const cloudMat = new THREE.MeshBasicMaterial({
        color: palette.ring,
        transparent: true,
        opacity: 0.045,
        wireframe: true,
        depthWrite: false,
      });
      disposables.push(cloudGeo, cloudMat);
      const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
      cloudMesh.visible = stateRef.current.showQuantumCloud;
      orbitGroup.add(cloudMesh);

      shellVisuals.push({ orbitGroup, cloudMesh, targetRotation });

      const angularSpeed = 1.65 / Math.sqrt(sIdx + 1);
      for (let eIdx = 0; eIdx < eCount; eIdx++) {
        const startAngle = (eIdx / Math.max(1, eCount)) * Math.PI * 2;
        const eMesh = new THREE.Mesh(electronGeo, electronMat);
        eMesh.position.set(
          Math.cos(startAngle) * radius,
          0,
          Math.sin(startAngle) * radius,
        );
        eMesh.userData = {
          type: 'electron',
          location: SHELL_NAMES[sIdx] || `Shell ${sIdx + 1}`,
        };
        const eAura = new THREE.Sprite(eGlowMat);
        eAura.scale.setScalar(1.5);
        eMesh.add(eAura);
        orbitGroup.add(eMesh);
        interactiveObjects.push(eMesh);

        const trailCount = 16;
        const trailPts = new Float32Array(trailCount * 3);
        const trailGeo = new THREE.BufferGeometry();
        trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPts, 3));
        const trailMat = new THREE.LineBasicMaterial({
          color: palette.ring,
          transparent: true,
          opacity: 0.65,
        });
        disposables.push(trailGeo, trailMat);
        const trailLine = new THREE.Line(trailGeo, trailMat);
        orbitGroup.add(trailLine);

        electronList.push({
          mesh: eMesh,
          trailLine,
          trailPts,
          shellRadius: radius,
          speed: angularSpeed,
          angle: startAngle,
        });
      }
    });

    // Click-to-inspect raycaster for Proton / Neutron / Electron / Shell
    const raycaster = new THREE.Raycaster();
    let pointerDownPos = { x: 0, y: 0 };
    const handlePointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };
    const handlePointerUp = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y) > 6) {
        return;
      }
      const rect = renderer.domElement.getBoundingClientRect();
      _studioMouse.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      _studioMouse.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_studioMouse, camera);
      const hits = raycaster.intersectObjects(interactiveObjects, false);
      if (hits.length === 0) return;

      const data = hits[0].object.userData;
      if (!data?.type) return;
      const curLang = stateRef.current.lang;

      if (data.type === 'proton') {
        labSoundEngine.play('ui-click', 0.8);
        setInspectedParticle({
          type: 'proton',
          charge: '+1 (1.602 × 10⁻¹⁹ C)',
          mass: '1.0073 amu (~1.673 × 10⁻²⁷ kg)',
          location: curLang === 'vi' ? 'Hạt nhân nguyên tử' : 'Atomic Nucleus',
          descriptionVi:
            'Hạt mang điện tích dương nằm trong hạt nhân. Số proton quyết định điện tích hạt nhân (Z) và xác định nguyên tố hóa học.',
          descriptionEn:
            'Positively charged nucleon. The number of protons defines the atomic number (Z) and the chemical identity of the element.',
        });
      } else if (data.type === 'neutron') {
        labSoundEngine.play('ui-click', 0.7);
        setInspectedParticle({
          type: 'neutron',
          charge: '0 (Không mang điện)',
          mass: '1.0087 amu (~1.675 × 10⁻²⁷ kg)',
          location: curLang === 'vi' ? 'Hạt nhân nguyên tử' : 'Atomic Nucleus',
          descriptionVi:
            'Hạt trung hòa về điện, cùng với proton tạo nên khối lượng hầu như toàn bộ của nguyên tử và giúp ổn định hạt nhân.',
          descriptionEn:
            'Subatomic particle with zero electric charge, co-occupying the nucleus and stabilizing it.',
        });
      } else if (data.type === 'electron') {
        labSoundEngine.play('ui-toggle', 0.8);
        setInspectedParticle({
          type: 'electron',
          charge: '-1 (-1.602 × 10⁻¹⁹ C)',
          mass: '0.00055 amu (~9.109 × 10⁻³¹ kg)',
          location:
            data.location || (curLang === 'vi' ? 'Vỏ nguyên tử' : 'Electron Shell'),
          descriptionVi:
            'Hạt mang điện tích âm, chuyển động rất nhanh xung quanh hạt nhân và được sắp xếp thành từng lớp năng lượng (K, L, M, N...).',
          descriptionEn:
            'Negatively charged subatomic particle orbiting the nucleus in discrete energy shells.',
        });
      } else if (data.type === 'shell') {
        labSoundEngine.play('ui-toggle', 0.7);
        setInspectedParticle({
          type: 'shell',
          charge: `${data.electronCount}e⁻`,
          mass: `${data.electronCount} / ${data.maxCapacity} e⁻`,
          location: `${data.shellName}`,
          descriptionVi: `Lớp electron thứ ${data.shellIndex} (${data.shellName}). Hiện chứa ${data.electronCount} electron. Sức chứa tối đa theo quy tắc 2n² là ${data.maxCapacity} electron.`,
          descriptionEn: `Electron shell n=${data.shellIndex} (${data.shellName}). Currently holding ${data.electronCount} electrons. Maximum capacity (2n²) is ${data.maxCapacity}.`,
        });
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const {
        orbitSpeed,
        isPaused,
        viewMode,
        nucleusSpread,
        showTrails,
        showQuantumCloud,
      } = stateRef.current;

      controls.update();

      // 1. Nucleus spread
      for (const n of nucleons) {
        n.mesh.position.x = THREE.MathUtils.damp(
          n.mesh.position.x,
          n.basePos.x * nucleusSpread,
          8,
          delta,
        );
        n.mesh.position.y = THREE.MathUtils.damp(
          n.mesh.position.y,
          n.basePos.y * nucleusSpread,
          8,
          delta,
        );
        n.mesh.position.z = THREE.MathUtils.damp(
          n.mesh.position.z,
          n.basePos.z * nucleusSpread,
          8,
          delta,
        );
      }

      const haloScale = nucleusSpread * 0.95 + Math.sin(elapsed * 3) * 0.05;
      nucleusHalo.scale.setScalar(haloScale);

      // 2. 3D vs 2D textbook view interpolation (2D aligns concentric rings upright facing the viewer)
      for (const sv of shellVisuals) {
        const gx = viewMode === '2d' ? Math.PI / 2 : sv.targetRotation.x;
        const gy = viewMode === '2d' ? 0 : sv.targetRotation.y;
        const gz = viewMode === '2d' ? 0 : sv.targetRotation.z;
        sv.orbitGroup.rotation.x = THREE.MathUtils.damp(sv.orbitGroup.rotation.x, gx, 6, delta);
        sv.orbitGroup.rotation.y = THREE.MathUtils.damp(sv.orbitGroup.rotation.y, gy, 6, delta);
        sv.orbitGroup.rotation.z = THREE.MathUtils.damp(sv.orbitGroup.rotation.z, gz, 6, delta);
        sv.cloudMesh.visible = showQuantumCloud;
      }

      // 3. Orbiting electrons & light trails
      if (!isPaused && orbitSpeed > 0) {
        for (const e of electronList) {
          e.angle += delta * orbitSpeed * e.speed * 1.6;
          e.mesh.position.set(
            Math.cos(e.angle) * e.shellRadius,
            0,
            Math.sin(e.angle) * e.shellRadius,
          );
          e.trailLine.visible = showTrails;
          if (showTrails) {
            const count = e.trailPts.length / 3;
            for (let i = 0; i < count; i++) {
              const ta = e.angle - (i / count) * 0.65;
              e.trailPts[i * 3] = Math.cos(ta) * e.shellRadius;
              e.trailPts[i * 3 + 1] = 0;
              e.trailPts[i * 3 + 2] = Math.sin(ta) * e.shellRadius;
            }
            (e.trailLine.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate =
              true;
          }
        }
        if (viewMode === '2d') {
          rootAtomGroup.rotation.y = THREE.MathUtils.damp(rootAtomGroup.rotation.y, 0, 6, delta);
        } else {
          rootAtomGroup.rotation.y += delta * 0.05 * (orbitSpeed || 0.5);
        }
      } else {
        for (const e of electronList) {
          e.trailLine.visible = showTrails;
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 620;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      for (const d of disposables) d.dispose();
      scene.clear();
      renderer.dispose();
    };
  }, [resolved.protons, resolved.neutrons, shellsKey]);

  // Filtered elements for Periodic Table
  const filteredPeriodicElements = useMemo(() => {
    const q = ptSearch.trim().toLowerCase();
    return ELEMENTS.filter((el) => {
      if (ptCategory !== 'all' && el.category !== ptCategory) return false;
      if (!q) return true;
      return (
        el.symbol.toLowerCase().includes(q) ||
        el.nameVi.toLowerCase().includes(q) ||
        el.nameEn.toLowerCase().includes(q) ||
        String(el.z) === q ||
        el.applicationVi.toLowerCase().includes(q)
      );
    });
  }, [ptSearch, ptCategory]);

  // Build Atom derived calculations
  const buildShells = calculateBohrShellDistribution(buildElectrons);
  const buildMatched = ELEMENTS.find((e) => e.z === buildProtons);
  const buildNetCharge = buildProtons - buildElectrons;
  const buildStable = isAtomicNucleusStable(buildProtons, buildNeutrons);

  const valenceElectrons = resolved.shells[resolved.shells.length - 1] ?? 0;

  return (
    <div className="fixed inset-0 z-[95] bg-[#040915] text-slate-100 flex flex-col overflow-hidden select-none">
      {/* 3D Interactive Atom Viewport (Full background, zero occlusion) */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* Top Header Bar: Title, Search, Quick Pick, Action Tools & Close */}
      <header className="relative z-20 px-3 sm:px-5 py-2.5 bg-slate-950/90 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300 shrink-0">
            <Atom className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
              {lang === 'vi'
                ? 'Mô Hình Nguyên Tử 3D (Rutherford - Bohr)'
                : '3D Atomic Structure Model (Rutherford - Bohr)'}
            </h2>
            <p className="text-[11px] text-slate-400 truncate">
              {lang === 'vi'
                ? 'KHTN 7 · 118 nguyên tố · Nhấp vào Proton, Neutron, Electron hoặc Lớp vỏ để xem chi tiết'
                : 'Grade 7 Science · 118 Elements · Click any Proton, Neutron, Electron, or Shell to inspect'}
            </p>
          </div>
        </div>

        {/* Search Input */}
        <form
          onSubmit={handleSearchSubmit}
          className="flex items-center gap-1.5 flex-1 max-w-sm min-w-[200px]"
        >
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (searchError) setSearchError(null);
              }}
              placeholder={
                lang === 'vi'
                  ? 'Tìm nguyên tố (Na, Carbon, O, 11...)'
                  : 'Search element (Na, Carbon, O, 11...)'
              }
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer transition-colors whitespace-nowrap"
          >
            {lang === 'vi' ? 'Xem' : 'View'}
          </button>
        </form>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveSubModal('periodic-table')}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-100 flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Grid className="w-3.5 h-3.5 text-cyan-400" />
            <span>{lang === 'vi' ? 'Bảng tuần hoàn' : 'Periodic Table'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setBuildProtons(Math.min(20, resolved.protons));
              setBuildNeutrons(Math.min(25, resolved.neutrons));
              setBuildElectrons(Math.min(22, resolved.totalElectrons));
              setActiveSubModal('build-atom');
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-100 flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Wrench className="w-3.5 h-3.5 text-emerald-400" />
            <span>{lang === 'vi' ? 'Tự tạo nguyên tử' : 'Build Atom'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubModal('quiz')}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-100 flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
            <span>{lang === 'vi' ? 'Ôn tập' : 'Quiz'}</span>
          </button>
          <button
            type="button"
            onClick={() => setLang((l) => (l === 'vi' ? 'en' : 'vi'))}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-cyan-300 flex items-center gap-1 cursor-pointer transition-colors"
            title="Chuyển ngôn ngữ Việt / Anh"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'VI' : 'EN'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
            <span>{lang === 'vi' ? 'Về bàn 3D' : 'Back to Lab'}</span>
          </button>
        </div>

        {searchError && (
          <div className="w-full text-[11px] font-semibold text-rose-300 bg-rose-950/70 border border-rose-500/40 rounded-lg px-3 py-1">
            {searchError}
          </div>
        )}
      </header>

      {/* Right-Side Collapsible Scientific Info Panel */}
      <aside className="fixed right-3 top-20 z-20 w-[290px] sm:w-[320px] max-h-[calc(100vh-175px)] flex flex-col pointer-events-auto">
        <div className="rounded-xl bg-slate-950/92 border border-slate-800 shadow-2xl overflow-hidden flex flex-col">
          <button
            type="button"
            onClick={() => setIsInfoCollapsed((c) => !c)}
            className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between text-left cursor-pointer hover:bg-slate-900/80 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <span className="text-2xl font-black font-mono text-cyan-300">
                {resolved.element.symbol}
              </span>
              <div>
                <div className="text-sm font-extrabold text-white leading-tight">
                  {lang === 'vi' ? resolved.element.nameVi : resolved.element.nameEn}
                </div>
                <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                  Z = {resolved.protons} · A = {resolved.protons + resolved.neutrons}
                </div>
              </div>
            </div>
            {isInfoCollapsed ? (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            )}
          </button>

          {!isInfoCollapsed && (
            <div className="p-3.5 space-y-3 overflow-y-auto text-xs">
              {/* Subatomic particles metrics */}
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2 rounded-lg bg-rose-950/40 border border-rose-800/50 text-center">
                  <div className="text-[10px] text-rose-300 font-semibold">Proton (p⁺)</div>
                  <div className="text-base font-black font-mono text-rose-400 tabular-nums">
                    {resolved.protons}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-slate-900 border border-slate-700/70 text-center">
                  <div className="text-[10px] text-slate-300 font-semibold">Neutron (n⁰)</div>
                  <div className="text-base font-black font-mono text-slate-200 tabular-nums">
                    {resolved.neutrons}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-cyan-950/40 border border-cyan-800/50 text-center">
                  <div className="text-[10px] text-cyan-300 font-semibold">Electron (e⁻)</div>
                  <div className="text-base font-black font-mono text-cyan-400 tabular-nums">
                    {resolved.totalElectrons}
                  </div>
                </div>
              </div>

              {/* Net Charge & Nuclear Stability */}
              <div className="flex items-center justify-between gap-2 text-[11px] border-y border-slate-800 py-2">
                <div>
                  <span className="text-slate-400">
                    {lang === 'vi' ? 'Điện tích: ' : 'Charge: '}
                  </span>
                  <span
                    className={`font-bold font-mono ${
                      resolved.netCharge === 0
                        ? 'text-emerald-400'
                        : resolved.netCharge > 0
                          ? 'text-rose-400'
                          : 'text-cyan-400'
                    }`}
                  >
                    {resolved.netCharge === 0
                      ? lang === 'vi'
                        ? 'Trung hòa (0)'
                        : 'Neutral (0)'
                      : resolved.netCharge > 0
                        ? `Ion dương (+${resolved.netCharge})`
                        : `Ion âm (${resolved.netCharge})`}
                  </span>
                </div>
                <span
                  className={`font-bold ${
                    resolved.isStable ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {resolved.isStable
                    ? lang === 'vi'
                      ? 'Hạt nhân bền'
                      : 'Stable'
                    : lang === 'vi'
                      ? 'Kém bền / Phóng xạ'
                      : 'Unstable'}
                </span>
              </div>

              {/* Electron Shell Breakdown (2n² Rule) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-200 flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5 text-cyan-400" />
                    <span>
                      {lang === 'vi'
                        ? `Cấu hình lớp (${resolved.shells.length} lớp)`
                        : `Shells (${resolved.shells.length})`}
                    </span>
                  </span>
                  <span className="font-mono text-slate-400">2n²</span>
                </div>
                <div className="space-y-1">
                  {resolved.shells.map((cnt, idx) => {
                    const maxCap = getShellCapacity(idx);
                    const pct = Math.min(100, Math.round((cnt / maxCap) * 100));
                    const pal = SHELL_PALETTE[idx % SHELL_PALETTE.length];
                    return (
                      <div key={idx} className="space-y-0.5">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                          <span className="text-slate-300">
                            {SHELL_NAMES[idx] || `Lớp ${idx + 1}`}
                          </span>
                          <span className="font-bold text-white">
                            {cnt} / {maxCap} e⁻
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${pct}%`, backgroundColor: pal.hex }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Metadata line (clean unboxed typography) */}
              <div className="text-[11px] text-slate-300 space-y-1 pt-1 border-t border-slate-800">
                <div>
                  <span className="text-slate-400">
                    {lang === 'vi' ? 'e⁻ lớp ngoài cùng: ' : 'Valence e⁻: '}
                  </span>
                  <strong className="font-mono text-amber-300">{valenceElectrons}</strong>
                  <span className="mx-1.5 text-slate-600">·</span>
                  <span className="text-slate-400">
                    {lang === 'vi' ? 'Chu kỳ ' : 'Period '}
                  </span>
                  <strong className="font-mono text-white">{resolved.element.period}</strong>
                  <span className="mx-1.5 text-slate-600">·</span>
                  <span className="text-slate-400">
                    {lang === 'vi' ? 'Nhóm ' : 'Group '}
                  </span>
                  <strong className="font-mono text-white">{resolved.element.group}</strong>
                </div>
                <div>
                  <span className="text-slate-400">
                    {lang === 'vi' ? 'Phân loại: ' : 'Category: '}
                  </span>
                  <strong className="text-slate-100">
                    {CATEGORY_LABELS[lang][resolved.element.category]}
                  </strong>
                </div>
              </div>

              {/* Practical Real-World Applications */}
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
                <div className="text-[11px] font-bold text-amber-300">
                  {lang === 'vi' ? 'Ứng dụng thực tế' : 'Real-World Applications'}
                </div>
                <p className="text-[11.5px] text-slate-300 leading-relaxed">
                  {lang === 'vi'
                    ? resolved.element.applicationVi
                    : resolved.element.applicationEn}
                </p>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                <span>
                  {lang === 'vi'
                    ? resolved.element.descriptionVi
                    : resolved.element.descriptionEn}
                </span>
              </p>
            </div>
          )}
        </div>
      </aside>

      {/* Bottom Unified Collapsible Control Dock */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 max-w-[95vw] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setIsDockCollapsed((v) => !v)}
          className="px-3 py-1 rounded-t-lg bg-slate-950/92 border border-b-0 border-slate-700 text-[11px] font-bold text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
        >
          {isDockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Mở bảng điều khiển' : 'Show Controls'}</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Thu gọn' : 'Hide Controls'}</span>
            </>
          )}
        </button>

        {!isDockCollapsed && (
          <div className="px-4 py-2.5 rounded-xl bg-slate-950/92 border border-slate-700 shadow-2xl flex flex-wrap items-center justify-center gap-3">
            {/* Play/Pause */}
            <button
              type="button"
              onClick={() => patchAtom({ atomicPaused: !resolved.isPaused })}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors ${
                resolved.isPaused
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 hover:bg-slate-700 text-white'
              }`}
            >
              {resolved.isPaused ? (
                <Play className="w-3.5 h-3.5" />
              ) : (
                <Pause className="w-3.5 h-3.5" />
              )}
              <span>
                {resolved.isPaused
                  ? lang === 'vi'
                    ? 'Chạy'
                    : 'Play'
                  : lang === 'vi'
                    ? 'Tạm dừng'
                    : 'Pause'}
              </span>
            </button>

            {/* Orbit Speed */}
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <span className="font-semibold whitespace-nowrap">
                {lang === 'vi' ? 'Tốc độ' : 'Speed'}
              </span>
              <input
                type="range"
                min={0}
                max={3}
                step={0.1}
                value={resolved.orbitSpeed}
                onChange={(e) =>
                  patchAtom({ atomicOrbitSpeed: parseFloat(e.target.value) })
                }
                className="w-20 accent-cyan-400 cursor-pointer"
              />
              <span className="font-mono text-cyan-300 w-8 tabular-nums">
                {resolved.orbitSpeed.toFixed(1)}x
              </span>
            </label>

            {/* Nucleus Spread */}
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <span className="font-semibold whitespace-nowrap">
                {lang === 'vi' ? 'Giãn hạt nhân' : 'Nucleus'}
              </span>
              <input
                type="range"
                min={1}
                max={4}
                step={0.1}
                value={resolved.nucleusSpread}
                onChange={(e) =>
                  patchAtom({ atomicNucleusSpread: parseFloat(e.target.value) })
                }
                className="w-20 accent-rose-400 cursor-pointer"
              />
              <span className="font-mono text-rose-300 w-8 tabular-nums">
                {resolved.nucleusSpread.toFixed(1)}x
              </span>
            </label>

            {/* 3D vs 2D SGK Segmented Toggle */}
            <div className="flex items-center bg-slate-900 border border-slate-700 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => patchAtom({ atomicViewMode: '3d' })}
                className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                  resolved.viewMode === '3d'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {lang === 'vi' ? 'Không gian 3D' : '3D Spatial'}
              </button>
              <button
                type="button"
                onClick={() => patchAtom({ atomicViewMode: '2d' })}
                className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                  resolved.viewMode === '2d'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {lang === 'vi' ? 'Sơ đồ 2D (SGK)' : '2D Diagram'}
              </button>
            </div>

            {/* Trails & Quantum Cloud */}
            <button
              type="button"
              onClick={() => patchAtom({ atomicShowTrails: !resolved.showTrails })}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer border transition-colors ${
                resolved.showTrails
                  ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Vệt sáng' : 'Trails'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                patchAtom({ atomicShowQuantumCloud: !resolved.showQuantumCloud })
              }
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer border transition-colors ${
                resolved.showQuantumCloud
                  ? 'bg-purple-500/25 border-purple-400 text-purple-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Đám mây' : 'Cloud'}</span>
            </button>

            <button
              type="button"
              onClick={handleResetCamera}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              title={lang === 'vi' ? 'Đặt lại góc nhìn (R)' : 'Reset Camera (R)'}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Sub-modal 1: Particle Inspect Modal */}
      {inspectedParticle && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/70"
          onClick={() => setInspectedParticle(null)}
        >
          <div
            className="bg-slate-900 border border-cyan-500/40 rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300">
                  <Orbit className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    {inspectedParticle.type === 'proton'
                      ? lang === 'vi'
                        ? 'Hạt Proton (p⁺)'
                        : 'Proton (p⁺)'
                      : inspectedParticle.type === 'neutron'
                        ? lang === 'vi'
                          ? 'Hạt Neutron (n⁰)'
                          : 'Neutron (n⁰)'
                        : inspectedParticle.type === 'electron'
                          ? lang === 'vi'
                            ? 'Hạt Electron (e⁻)'
                            : 'Electron (e⁻)'
                          : lang === 'vi'
                            ? 'Lớp Năng Lượng Electron'
                            : 'Electron Shell'}
                  </h3>
                  <div className="text-xs font-mono text-cyan-300">
                    {inspectedParticle.location}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedParticle(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-slate-400 mb-1">
                  {lang === 'vi' ? 'Điện tích' : 'Charge'}
                </div>
                <div className="font-mono font-bold text-white">
                  {inspectedParticle.charge}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-slate-400 mb-1">
                  {lang === 'vi' ? 'Khối lượng / Sức chứa' : 'Mass / Capacity'}
                </div>
                <div className="font-mono font-bold text-white">
                  {inspectedParticle.mass}
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/60 p-3 rounded-xl border border-slate-800">
              {lang === 'vi'
                ? inspectedParticle.descriptionVi
                : inspectedParticle.descriptionEn}
            </p>

            <button
              type="button"
              onClick={() => setInspectedParticle(null)}
              className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
            >
              {lang === 'vi' ? 'Đã hiểu' : 'Understood'}
            </button>
          </div>
        </div>
      )}

      {/* Sub-modal 2: Complete 118-Element Periodic Table */}
      {activeSubModal === 'periodic-table' && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80"
          onClick={() => setActiveSubModal('none')}
        >
          <div
            className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-6xl max-h-[90vh] flex flex-col p-4 sm:p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-white">
                  {lang === 'vi'
                    ? 'Bảng Tuần Hoàn 118 Nguyên Tố Hóa Học'
                    : 'Periodic Table of All 118 Elements'}
                </h3>
                <p className="text-xs text-slate-400">
                  {lang === 'vi'
                    ? 'Chọn bất kỳ nguyên tố nào để hiển thị đồng bộ trên mô hình 3D & bàn thí nghiệm OpenLab'
                    : 'Select any element to sync the 3D Rutherford-Bohr model and lab bench'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={ptSearch}
                    onChange={(e) => setPtSearch(e.target.value)}
                    placeholder={
                      lang === 'vi' ? 'Lọc nhanh 118 nguyên tố...' : 'Filter 118 elements...'
                    }
                    className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 w-48 sm:w-64"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSubModal('none')}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Category filter bar */}
            <div className="flex items-center gap-1.5 py-2.5 overflow-x-auto border-b border-slate-800/80 text-xs">
              {(
                [
                  'all',
                  'metal',
                  'transition-metal',
                  'nonmetal',
                  'noble-gas',
                  'metalloid',
                  'lanthanide',
                  'actinide',
                ] as const
              ).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setPtCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    ptCategory === cat
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  {cat === 'all'
                    ? lang === 'vi'
                      ? 'Tất cả (118)'
                      : 'All (118)'
                    : CATEGORY_LABELS[lang][cat]}
                </button>
              ))}
            </div>

            {/* 118 Elements Grid */}
            <div className="overflow-y-auto py-3 flex-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
              {filteredPeriodicElements.map((el) => {
                const isSelected = el.z === resolved.protons;
                const style = CATEGORY_CARD_STYLES[el.category];
                return (
                  <button
                    key={el.z}
                    type="button"
                    onClick={() => {
                      handleSelectElement(el);
                      setActiveSubModal('none');
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'ring-2 ring-cyan-400 bg-cyan-950/70 border-cyan-400'
                        : `${style.bg} ${style.border} ${style.hover}`
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10.5px] font-mono text-slate-300 tabular-nums">
                      <span className="font-bold">#{el.z}</span>
                      <span className="text-slate-400">{el.shells.join('-')}</span>
                    </div>
                    <div className="my-1">
                      <div className="text-xl font-black font-mono text-white">
                        {el.symbol}
                      </div>
                      <div className="text-xs font-bold text-slate-100 truncate">
                        {lang === 'vi' ? el.nameVi : el.nameEn}
                      </div>
                    </div>
                    <p className="text-[10.5px] text-slate-300 line-clamp-2 leading-snug mb-1.5">
                      {lang === 'vi' ? el.applicationVi : el.applicationEn}
                    </p>
                    <div className="text-[10px] font-mono text-slate-400 flex items-center justify-between border-t border-white/10 pt-1 tabular-nums">
                      <span>A ≈ {Math.round(el.atomicMass)}</span>
                      <span>{el.group}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Sub-modal 3: Build an Atom Sandbox */}
      {activeSubModal === 'build-atom' && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/80"
          onClick={() => setActiveSubModal('none')}
        >
          <div
            className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-base font-extrabold text-white">
                  {lang === 'vi'
                    ? 'Tự Tạo Nguyên Tử & Ion'
                    : 'Build an Atom & Ion Sandbox'}
                </h3>
                <p className="text-xs text-slate-400">
                  {lang === 'vi'
                    ? 'Thêm/bớt p⁺, n⁰, e⁻ để kiểm chứng quy luật điện tích, cấu hình lớp 2n² và độ bền hạt nhân'
                    : 'Adjust p⁺, n⁰, and e⁻ to explore identity, 2n² shell filling, ions, and stability'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSubModal('none')}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Live Synthesized Result */}
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-slate-400">
                    {lang === 'vi' ? 'Nguyên tố hình thành' : 'Synthesized Element'}
                  </div>
                  <div className="text-lg font-extrabold text-white flex items-center gap-2">
                    <span className="font-mono text-cyan-400">
                      {buildMatched ? buildMatched.symbol : `Z=${buildProtons}`}
                    </span>
                    <span>
                      {buildMatched
                        ? lang === 'vi'
                          ? buildMatched.nameVi
                          : buildMatched.nameEn
                        : ''}
                    </span>
                  </div>
                </div>
                <div className="text-right text-xs font-mono">
                  <div
                    className={`font-bold ${
                      buildNetCharge === 0
                        ? 'text-emerald-400'
                        : buildNetCharge > 0
                          ? 'text-rose-400'
                          : 'text-cyan-400'
                    }`}
                  >
                    {buildNetCharge === 0
                      ? lang === 'vi'
                        ? 'Trung hòa (0)'
                        : 'Neutral (0)'
                      : buildNetCharge > 0
                        ? `Ion dương (+${buildNetCharge})`
                        : `Ion âm (${buildNetCharge})`}
                  </div>
                  <div
                    className={`text-[11px] font-semibold ${
                      buildStable ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {buildStable
                      ? lang === 'vi'
                        ? 'Hạt nhân bền'
                        : 'Stable nucleus'
                      : lang === 'vi'
                        ? 'Hạt nhân kém bền'
                        : 'Unstable nucleus'}
                  </div>
                </div>
              </div>
              {buildMatched && (
                <p className="text-[11px] text-slate-300 border-t border-slate-800 pt-2">
                  <strong className="text-amber-300">
                    {lang === 'vi' ? 'Ứng dụng: ' : 'Application: '}
                  </strong>
                  {lang === 'vi'
                    ? buildMatched.applicationVi
                    : buildMatched.applicationEn}
                </p>
              )}
            </div>

            {/* Particle Adjusters */}
            <div className="space-y-2.5">
              {/* Protons */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-rose-950/25 border border-rose-900/50">
                <div>
                  <div className="text-xs font-bold text-rose-300">Proton (p⁺)</div>
                  <div className="text-[10.5px] text-slate-400">
                    {lang === 'vi'
                      ? 'Quyết định số hiệu Z & tên nguyên tố (1–20)'
                      : 'Determines atomic number Z (1–20)'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={buildProtons <= 1}
                    onClick={() => setBuildProtons((p) => Math.max(1, p - 1))}
                    className="w-7 h-7 rounded-lg bg-rose-900/60 hover:bg-rose-800 text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center font-mono font-black text-base text-rose-400 tabular-nums">
                    {buildProtons}
                  </span>
                  <button
                    type="button"
                    disabled={buildProtons >= 20}
                    onClick={() => setBuildProtons((p) => Math.min(20, p + 1))}
                    className="w-7 h-7 rounded-lg bg-rose-900/60 hover:bg-rose-800 text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Neutrons */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-800/50 border border-slate-700">
                <div>
                  <div className="text-xs font-bold text-slate-200">Neutron (n⁰)</div>
                  <div className="text-[10.5px] text-slate-400">
                    {lang === 'vi'
                      ? `Số khối A = p + n = ${buildProtons + buildNeutrons}`
                      : `Mass number A = p + n = ${buildProtons + buildNeutrons}`}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={buildNeutrons <= 0}
                    onClick={() => setBuildNeutrons((n) => Math.max(0, n - 1))}
                    className="w-7 h-7 rounded-lg bg-slate-700 hover:bg-slate-600 text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center font-mono font-black text-base text-slate-200 tabular-nums">
                    {buildNeutrons}
                  </span>
                  <button
                    type="button"
                    disabled={buildNeutrons >= 25}
                    onClick={() => setBuildNeutrons((n) => Math.min(25, n + 1))}
                    className="w-7 h-7 rounded-lg bg-slate-700 hover:bg-slate-600 text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Electrons */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-cyan-950/25 border border-cyan-900/50">
                <div>
                  <div className="text-xs font-bold text-cyan-300">Electron (e⁻)</div>
                  <div className="text-[10.5px] text-slate-400 font-mono">
                    {lang === 'vi'
                      ? `Xếp lớp: [${buildShells.join(', ')}]`
                      : `Shells: [${buildShells.join(', ')}]`}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={buildElectrons <= 0}
                    onClick={() => setBuildElectrons((e) => Math.max(0, e - 1))}
                    className="w-7 h-7 rounded-lg bg-cyan-900/60 hover:bg-cyan-800 text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center font-mono font-black text-base text-cyan-400 tabular-nums">
                    {buildElectrons}
                  </span>
                  <button
                    type="button"
                    disabled={buildElectrons >= 22}
                    onClick={() => setBuildElectrons((e) => Math.min(22, e + 1))}
                    className="w-7 h-7 rounded-lg bg-cyan-900/60 hover:bg-cyan-800 text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setBuildProtons(6);
                  setBuildNeutrons(6);
                  setBuildElectrons(6);
                }}
                className="px-3 py-1.5 rounded-lg text-xs text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Đặt lại (Carbon)' : 'Reset (Carbon)'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  labSoundEngine.play('step-complete', 0.85);
                  patchAtom({
                    atomicZ: buildProtons,
                    atomicProtons: buildProtons,
                    atomicNeutrons: buildNeutrons,
                    atomicElectrons: buildElectrons,
                  });
                  setActiveSubModal('none');
                }}
                className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>
                  {lang === 'vi'
                    ? 'Áp dụng lên Mô hình 3D'
                    : 'Apply to 3D Model'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sub-modal 4: KHTN 7 Rutherford-Bohr Review Quiz */}
      {activeSubModal === 'quiz' && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/80"
          onClick={() => setActiveSubModal('none')}
        >
          <div
            className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-base font-extrabold text-white">
                  {lang === 'vi'
                    ? 'Luyện tập KHTN 7: Mô hình Rutherford - Bohr'
                    : 'Grade 7 Quiz: Rutherford-Bohr Model'}
                </h3>
                <div className="text-xs text-slate-400 font-mono">
                  {lang === 'vi'
                    ? `Câu ${quizIdx + 1} / ${QUIZ_QUESTIONS.length}`
                    : `Question ${quizIdx + 1} of ${QUIZ_QUESTIONS.length}`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveSubModal('none')}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!quizFinished ? (
              (() => {
                const q = QUIZ_QUESTIONS[quizIdx];
                const answered = quizAnswers[quizIdx] !== undefined;
                const correct = quizAnswers[quizIdx] === q.correctIndex;
                return (
                  <div className="py-4 space-y-3">
                    <h4 className="text-sm font-bold text-slate-100 leading-relaxed">
                      {lang === 'vi' ? q.questionVi : q.questionEn}
                    </h4>
                    <div className="space-y-2">
                      {(lang === 'vi' ? q.optionsVi : q.optionsEn).map(
                        (opt, oIdx) => {
                          const isSel = quizAnswers[quizIdx] === oIdx;
                          const isRight = oIdx === q.correctIndex;
                          let cls =
                            'bg-slate-800/75 border-slate-700 text-slate-200 hover:bg-slate-800';
                          if (answered) {
                            if (isRight)
                              cls =
                                'bg-emerald-950/75 border-emerald-500 text-emerald-200';
                            else if (isSel)
                              cls = 'bg-rose-950/75 border-rose-500 text-rose-200';
                            else
                              cls =
                                'bg-slate-900/50 border-slate-800 text-slate-500 opacity-60';
                          }
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              disabled={answered}
                              onClick={() => {
                                setQuizAnswers((prev) => ({
                                  ...prev,
                                  [quizIdx]: oIdx,
                                }));
                                labSoundEngine.play(
                                  oIdx === q.correctIndex
                                    ? 'step-complete'
                                    : 'ui-click',
                                  0.8,
                                );
                              }}
                              className={`w-full p-3 text-left rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between cursor-pointer transition-colors ${cls}`}
                            >
                              <span>{opt}</span>
                              {answered && isRight && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 ml-2" />
                              )}
                              {answered && isSel && !isRight && (
                                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 ml-2" />
                              )}
                            </button>
                          );
                        },
                      )}
                    </div>

                    {answered && (
                      <div
                        className={`p-3 rounded-xl border text-xs leading-relaxed ${
                          correct
                            ? 'bg-emerald-950/45 border-emerald-700 text-emerald-200'
                            : 'bg-rose-950/45 border-rose-700 text-rose-200'
                        }`}
                      >
                        <div className="font-extrabold mb-1">
                          {correct
                            ? lang === 'vi'
                              ? 'Chính xác!'
                              : 'Correct!'
                            : lang === 'vi'
                              ? 'Chưa chính xác'
                              : 'Incorrect'}
                        </div>
                        <p>{lang === 'vi' ? q.explanationVi : q.explanationEn}</p>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                      <button
                        type="button"
                        disabled={quizIdx === 0}
                        onClick={() => setQuizIdx((i) => Math.max(0, i - 1))}
                        className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold disabled:opacity-30 cursor-pointer"
                      >
                        {lang === 'vi' ? 'Câu trước' : 'Previous'}
                      </button>
                      <button
                        type="button"
                        disabled={!answered}
                        onClick={() => {
                          if (quizIdx < QUIZ_QUESTIONS.length - 1) {
                            setQuizIdx((i) => i + 1);
                          } else {
                            setQuizFinished(true);
                          }
                        }}
                        className="px-4 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                      >
                        {quizIdx < QUIZ_QUESTIONS.length - 1
                          ? lang === 'vi'
                            ? 'Câu kế tiếp'
                            : 'Next'
                          : lang === 'vi'
                            ? 'Xem kết quả'
                            : 'Finish'}
                      </button>
                    </div>
                  </div>
                );
              })()
            ) : (
              (() => {
                const score = Object.entries(quizAnswers).filter(
                  ([idx, ans]) => ans === QUIZ_QUESTIONS[Number(idx)].correctIndex,
                ).length;
                return (
                  <div className="py-6 text-center space-y-4">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-400 flex items-center justify-center text-slate-950 shadow-lg">
                      <Award className="w-8 h-8" />
                    </div>
                    <h4 className="text-lg font-extrabold text-white">
                      {lang === 'vi'
                        ? 'Hoàn thành bài ôn tập!'
                        : 'Quiz Completed!'}
                    </h4>
                    <div className="text-3xl font-black font-mono text-cyan-400 tabular-nums">
                      {score} / {QUIZ_QUESTIONS.length}
                    </div>
                    <div className="flex items-center justify-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setQuizAnswers({});
                          setQuizIdx(0);
                          setQuizFinished(false);
                        }}
                        className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{lang === 'vi' ? 'Làm lại' : 'Retry'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveSubModal('none')}
                        className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                      >
                        {lang === 'vi' ? 'Quay lại mô hình 3D' : 'Back to 3D Model'}
                      </button>
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}
    </div>
  );
};
