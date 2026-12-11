export type PeriodicCategoryKey =
  | 'hydrogen'
  | 'alkali'
  | 'alkaliEarth'
  | 'transition'
  | 'poorMetal'
  | 'nonmetal'
  | 'halogen'
  | 'noble'
  | 'lanthanide'
  | 'actinide'
  | 'superheavy';

export type PeriodicFilterKey = 'all' | PeriodicCategoryKey;

export interface PeriodicElementData {
  z: number;
  symbol: string;
  name: string;
  use: string;
  cat: PeriodicCategoryKey;
  col: number;
  row: number;
  period: number;
  group: number;
  mass: number;
  color: string;
  isSuperheavy: boolean;
}

export const PERIODIC_COLORS: Record<PeriodicCategoryKey, string> = {
  hydrogen: '#8ecdf5',
  alkali: '#e896b8',
  alkaliEarth: '#92c0eb',
  transition: '#9cd2b0',
  poorMetal: '#bddb8f',
  nonmetal: '#f4cf62',
  halogen: '#f5b673',
  noble: '#ea95a2',
  lanthanide: '#7fd0c9',
  actinide: '#93d5c3',
  superheavy: '#d4dae3',
};

export const ROMAN_NUMERALS: readonly string[] = [
  '',
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
  'XIII',
  'XIV',
  'XV',
  'XVI',
  'XVII',
  'XVIII',
];

export const PERIODIC_CATEGORY_LABELS: Record<
  PeriodicFilterKey,
  { label: string; labelVi: string; color: string; textDark: boolean }
> = {
  all: { label: 'Tất cả (All)', labelVi: 'Tất cả nguyên tố', color: '#0c6e9e', textDark: false },
  hydrogen: { label: 'Hydrogen', labelVi: 'Hiđrô (Hydrogen)', color: PERIODIC_COLORS.hydrogen, textDark: true },
  alkali: { label: 'Alkali Metals', labelVi: 'Kim loại kiềm', color: PERIODIC_COLORS.alkali, textDark: true },
  alkaliEarth: { label: 'Alkali Earth', labelVi: 'Kim loại kiềm thổ', color: PERIODIC_COLORS.alkaliEarth, textDark: true },
  transition: { label: 'Transition Metals', labelVi: 'Kim loại chuyển tiếp', color: PERIODIC_COLORS.transition, textDark: true },
  poorMetal: { label: 'Poor Metals', labelVi: 'Kim loại hậu chuyển tiếp', color: PERIODIC_COLORS.poorMetal, textDark: true },
  nonmetal: { label: 'Nonmetals', labelVi: 'Phi kim & Á kim', color: PERIODIC_COLORS.nonmetal, textDark: true },
  halogen: { label: 'Halogens', labelVi: 'Nhóm Halogen', color: PERIODIC_COLORS.halogen, textDark: true },
  noble: { label: 'Noble Gases', labelVi: 'Khí hiếm', color: PERIODIC_COLORS.noble, textDark: true },
  lanthanide: { label: 'Rare Earth', labelVi: 'Họ Lanthan (Đất hiếm)', color: PERIODIC_COLORS.lanthanide, textDark: true },
  actinide: { label: 'Actinides', labelVi: 'Họ Actini', color: PERIODIC_COLORS.actinide, textDark: true },
  superheavy: { label: 'Superheavy', labelVi: 'Nguyên tố siêu nặng', color: PERIODIC_COLORS.superheavy, textDark: true },
};

// Format: [z, symbol, name, use, cat, col(1..18), row(1..7 or 8.35/9.35 for f-block), mass]
type RawElementTuple = [
  number,
  string,
  string,
  string,
  PeriodicCategoryKey,
  number,
  number,
  number,
];

const RAW_ELEMENTS: RawElementTuple[] = [
  [1, 'H', 'Hydrogen', 'Sun and Stars', 'hydrogen', 1, 1, 1.008],
  [2, 'He', 'Helium', 'Balloons', 'noble', 18, 1, 4.0026],
  [3, 'Li', 'Lithium', 'Batteries', 'alkali', 1, 2, 6.94],
  [4, 'Be', 'Beryllium', 'Emeralds', 'alkaliEarth', 2, 2, 9.0122],
  [5, 'B', 'Boron', 'Sports Equipment', 'nonmetal', 13, 2, 10.81],
  [6, 'C', 'Carbon', "Basis of Life's Molecules", 'nonmetal', 14, 2, 12.011],
  [7, 'N', 'Nitrogen', 'Protein', 'nonmetal', 15, 2, 14.007],
  [8, 'O', 'Oxygen', 'Air', 'nonmetal', 16, 2, 15.999],
  [9, 'F', 'Fluorine', 'Toothpaste', 'halogen', 17, 2, 18.998],
  [10, 'Ne', 'Neon', 'Advertising Signs', 'noble', 18, 2, 20.18],
  [11, 'Na', 'Sodium', 'Salt', 'alkali', 1, 3, 22.99],
  [12, 'Mg', 'Magnesium', 'Chlorophyll', 'alkaliEarth', 2, 3, 24.305],
  [13, 'Al', 'Aluminum', 'Airplanes', 'poorMetal', 13, 3, 26.982],
  [14, 'Si', 'Silicon', 'Stone, Sand, and Soil', 'nonmetal', 14, 3, 28.085],
  [15, 'P', 'Phosphorus', 'Bones', 'nonmetal', 15, 3, 30.974],
  [16, 'S', 'Sulfur', 'Eggs', 'nonmetal', 16, 3, 32.06],
  [17, 'Cl', 'Chlorine', 'Swimming Pools', 'halogen', 17, 3, 35.45],
  [18, 'Ar', 'Argon', 'Light Bulbs', 'noble', 18, 3, 39.948],
  [19, 'K', 'Potassium', 'Fruits and Vegetables', 'alkali', 1, 4, 39.098],
  [20, 'Ca', 'Calcium', 'Shells and Bones', 'alkaliEarth', 2, 4, 40.078],
  [21, 'Sc', 'Scandium', 'Bicycles', 'transition', 3, 4, 44.956],
  [22, 'Ti', 'Titanium', 'Aerospace', 'transition', 4, 4, 47.867],
  [23, 'V', 'Vanadium', 'Springs', 'transition', 5, 4, 50.942],
  [24, 'Cr', 'Chromium', 'Stainless Steel', 'transition', 6, 4, 51.996],
  [25, 'Mn', 'Manganese', 'Earthmovers', 'transition', 7, 4, 54.938],
  [26, 'Fe', 'Iron', 'Steel Structures', 'transition', 8, 4, 55.845],
  [27, 'Co', 'Cobalt', 'Magnets', 'transition', 9, 4, 58.933],
  [28, 'Ni', 'Nickel', 'Coins', 'transition', 10, 4, 58.693],
  [29, 'Cu', 'Copper', 'Electric Wires', 'transition', 11, 4, 63.546],
  [30, 'Zn', 'Zinc', 'Brass Instruments', 'transition', 12, 4, 65.38],
  [31, 'Ga', 'Gallium', 'Light-Emitting Diodes (LEDs)', 'poorMetal', 13, 4, 69.723],
  [32, 'Ge', 'Germanium', 'Semiconductor Electronics', 'nonmetal', 14, 4, 72.63],
  [33, 'As', 'Arsenic', 'Poison', 'nonmetal', 15, 4, 74.922],
  [34, 'Se', 'Selenium', 'Copiers', 'nonmetal', 16, 4, 78.971],
  [35, 'Br', 'Bromine', 'Photography Film', 'halogen', 17, 4, 79.904],
  [36, 'Kr', 'Krypton', 'Flashlights', 'noble', 18, 4, 83.798],
  [37, 'Rb', 'Rubidium', 'Global Navigation', 'alkali', 1, 5, 85.468],
  [38, 'Sr', 'Strontium', 'Fireworks', 'alkaliEarth', 2, 5, 87.62],
  [39, 'Y', 'Yttrium', 'Lasers', 'transition', 3, 5, 88.906],
  [40, 'Zr', 'Zirconium', 'Chemical Pipelines', 'transition', 4, 5, 91.224],
  [41, 'Nb', 'Niobium', 'Mag Lev Trains', 'transition', 5, 5, 92.906],
  [42, 'Mo', 'Molybdenum', 'Cutting Tools', 'transition', 6, 5, 95.95],
  [43, 'Tc', 'Technetium', 'Radioactive Diagnosis', 'transition', 7, 5, 98],
  [44, 'Ru', 'Ruthenium', 'Electric Switches', 'transition', 8, 5, 101.07],
  [45, 'Rh', 'Rhodium', 'Searchlight Reflectors', 'transition', 9, 5, 102.91],
  [46, 'Pd', 'Palladium', 'Pollution Control', 'transition', 10, 5, 106.42],
  [47, 'Ag', 'Silver', 'Jewelry', 'transition', 11, 5, 107.87],
  [48, 'Cd', 'Cadmium', 'Paint', 'transition', 12, 5, 112.41],
  [49, 'In', 'Indium', 'Liquid Crystal Displays (LCDs)', 'poorMetal', 13, 5, 114.82],
  [50, 'Sn', 'Tin', 'Plated Food Cans', 'poorMetal', 14, 5, 118.71],
  [51, 'Sb', 'Antimony', 'Car Batteries', 'nonmetal', 15, 5, 121.76],
  [52, 'Te', 'Tellurium', 'Thermoelectric Coolers', 'nonmetal', 16, 5, 127.6],
  [53, 'I', 'Iodine', 'Disinfectant', 'halogen', 17, 5, 126.9],
  [54, 'Xe', 'Xenon', 'High-Intensity Lamps', 'noble', 18, 5, 131.29],
  [55, 'Cs', 'Cesium', 'Atomic Clocks', 'alkali', 1, 6, 132.91],
  [56, 'Ba', 'Barium', 'X-Ray Diagnosis', 'alkaliEarth', 2, 6, 137.33],
  // Lanthanides (57-71) -> f-block row 8.35, cols 4..18
  [57, 'La', 'Lanthanum', 'Telescope Lenses', 'lanthanide', 4, 8.35, 138.91],
  [58, 'Ce', 'Cerium', 'Lighter Flints', 'lanthanide', 5, 8.35, 140.12],
  [59, 'Pr', 'Praseodymium', "Torchworkers' Eyeglasses", 'lanthanide', 6, 8.35, 140.91],
  [60, 'Nd', 'Neodymium', 'Electric Motor Magnets', 'lanthanide', 7, 8.35, 144.24],
  [61, 'Pm', 'Promethium', 'Luminous Dials', 'lanthanide', 8, 8.35, 145],
  [62, 'Sm', 'Samarium', 'Electric Motor Magnets', 'lanthanide', 9, 8.35, 150.36],
  [63, 'Eu', 'Europium', 'Color Televisions', 'lanthanide', 10, 8.35, 151.96],
  [64, 'Gd', 'Gadolinium', 'MRI Diagnosis', 'lanthanide', 11, 8.35, 157.25],
  [65, 'Tb', 'Terbium', 'Fluorescent Lamps', 'lanthanide', 12, 8.35, 158.93],
  [66, 'Dy', 'Dysprosium', 'Smart Material Actuators', 'lanthanide', 13, 8.35, 162.5],
  [67, 'Ho', 'Holmium', 'Laser Surgery', 'lanthanide', 14, 8.35, 164.93],
  [68, 'Er', 'Erbium', 'Optical Fiber Communications', 'lanthanide', 15, 8.35, 167.26],
  [69, 'Tm', 'Thulium', 'Laser Surgery', 'lanthanide', 16, 8.35, 168.93],
  [70, 'Yb', 'Ytterbium', 'Scientific Fiber Lasers', 'lanthanide', 17, 8.35, 173.05],
  [71, 'Lu', 'Lutetium', 'Photodynamic Medicine', 'lanthanide', 18, 8.35, 174.97],
  // Period 6 continued (72-86)
  [72, 'Hf', 'Hafnium', 'Nuclear Submarines', 'transition', 4, 6, 178.49],
  [73, 'Ta', 'Tantalum', 'Mobile Phones', 'transition', 5, 6, 180.95],
  [74, 'W', 'Tungsten', 'Lamp Filaments', 'transition', 6, 6, 183.84],
  [75, 'Re', 'Rhenium', 'Rocket Engines', 'transition', 7, 6, 186.21],
  [76, 'Os', 'Osmium', 'Pen Points', 'transition', 8, 6, 190.23],
  [77, 'Ir', 'Iridium', 'Spark Plugs', 'transition', 9, 6, 192.22],
  [78, 'Pt', 'Platinum', 'Labware', 'transition', 10, 6, 195.08],
  [79, 'Au', 'Gold', 'Jewelry', 'transition', 11, 6, 196.97],
  [80, 'Hg', 'Mercury', 'Thermometers', 'transition', 12, 6, 200.59],
  [81, 'Tl', 'Thallium', 'Low-Temperature Thermometers', 'poorMetal', 13, 6, 204.38],
  [82, 'Pb', 'Lead', 'Weights', 'poorMetal', 14, 6, 207.2],
  [83, 'Bi', 'Bismuth', 'Fire Sprinklers', 'poorMetal', 15, 6, 208.98],
  [84, 'Po', 'Polonium', 'Anti-Static Brushes', 'nonmetal', 16, 6, 209],
  [85, 'At', 'Astatine', 'Radioactive Medicine', 'halogen', 17, 6, 210],
  [86, 'Rn', 'Radon', 'Surgical Implants', 'noble', 18, 6, 222],
  // Period 7 (87-88)
  [87, 'Fr', 'Francium', 'Laser Atom Traps', 'alkali', 1, 7, 223],
  [88, 'Ra', 'Radium', 'Luminous Watches', 'alkaliEarth', 2, 7, 226],
  // Actinides (89-103) -> f-block row 9.35, cols 4..18
  [89, 'Ac', 'Actinium', 'Radioactive Medicine', 'actinide', 4, 9.35, 227],
  [90, 'Th', 'Thorium', 'Gas Lamp Mantles', 'actinide', 5, 9.35, 232.04],
  [91, 'Pa', 'Protactinium', 'Radioactive Waste', 'actinide', 6, 9.35, 231.04],
  [92, 'U', 'Uranium', 'Nuclear Power', 'actinide', 7, 9.35, 238.03],
  [93, 'Np', 'Neptunium', 'Nuclear Waste', 'actinide', 8, 9.35, 237],
  [94, 'Pu', 'Plutonium', 'Nuclear Weapons', 'actinide', 9, 9.35, 244],
  [95, 'Am', 'Americium', 'Smoke Detectors', 'actinide', 10, 9.35, 243],
  [96, 'Cm', 'Curium', 'Mineral Analyzers', 'actinide', 11, 9.35, 247],
  [97, 'Bk', 'Berkelium', 'Radioactive Waste', 'actinide', 12, 9.35, 247],
  [98, 'Cf', 'Californium', 'Mineral Analyzers', 'actinide', 13, 9.35, 251],
  [99, 'Es', 'Einsteinium', 'Atomic Research Only', 'superheavy', 14, 9.35, 252],
  [100, 'Fm', 'Fermium', 'Atomic Research Only', 'superheavy', 15, 9.35, 257],
  [101, 'Md', 'Mendelevium', 'Atomic Research Only', 'superheavy', 16, 9.35, 258],
  [102, 'No', 'Nobelium', 'Atomic Research Only', 'superheavy', 17, 9.35, 259],
  [103, 'Lr', 'Lawrencium', 'Atomic Research Only', 'superheavy', 18, 9.35, 266],
  // Period 7 Superheavy (104-118)
  [104, 'Rf', 'Rutherfordium', 'Atomic Research Only', 'superheavy', 4, 7, 267],
  [105, 'Db', 'Dubnium', 'Atomic Research Only', 'superheavy', 5, 7, 268],
  [106, 'Sg', 'Seaborgium', 'Atomic Research Only', 'superheavy', 6, 7, 269],
  [107, 'Bh', 'Bohrium', 'Atomic Research Only', 'superheavy', 7, 7, 270],
  [108, 'Hs', 'Hassium', 'Atomic Research Only', 'superheavy', 8, 7, 277],
  [109, 'Mt', 'Meitnerium', 'Atomic Research Only', 'superheavy', 9, 7, 278],
  [110, 'Ds', 'Darmstadtium', 'Atomic Research Only', 'superheavy', 10, 7, 281],
  [111, 'Rg', 'Roentgenium', 'Atomic Research Only', 'superheavy', 11, 7, 282],
  [112, 'Cn', 'Copernicium', 'Atomic Research Only', 'superheavy', 12, 7, 285],
  [113, 'Nh', 'Nihonium', 'Atomic Research Only', 'superheavy', 13, 7, 286],
  [114, 'Fl', 'Flerovium', 'Atomic Research Only', 'superheavy', 14, 7, 289],
  [115, 'Mc', 'Moscovium', 'Atomic Research Only', 'superheavy', 15, 7, 290],
  [116, 'Lv', 'Livermorium', 'Atomic Research Only', 'superheavy', 16, 7, 293],
  [117, 'Ts', 'Tennessine', 'Atomic Research Only', 'superheavy', 17, 7, 294],
  [118, 'Og', 'Oganesson', 'Atomic Research Only', 'superheavy', 18, 7, 294],
];

export const PERIODIC_ELEMENTS: PeriodicElementData[] = RAW_ELEMENTS.map((e) => ({
  z: e[0],
  symbol: e[1],
  name: e[2],
  use: e[3],
  cat: e[4],
  col: e[5],
  row: e[6],
  period: e[6] > 9 ? 7 : e[6] > 8 ? 6 : e[6],
  group: e[6] > 8 ? 3 : e[5],
  mass: e[7],
  color: PERIODIC_COLORS[e[4]],
  isSuperheavy: e[0] >= 99,
}));

export const PERIODIC_ELEMENT_BY_Z: ReadonlyMap<number, PeriodicElementData> = new Map(
  PERIODIC_ELEMENTS.map((el) => [el.z, el]),
);

/**
 * Compute realistic Bohr electron shells for atomic number Z (1..118)
 */
export function getElectronShells(z: number): number[] {
  const subshells: Array<[number, number]> = [
    [1, 2],
    [2, 2],
    [2, 6],
    [3, 2],
    [3, 6],
    [4, 2],
    [3, 10],
    [4, 6],
    [5, 2],
    [4, 10],
    [5, 6],
    [6, 2],
    [4, 14],
    [5, 10],
    [6, 6],
    [7, 2],
    [5, 14],
    [6, 10],
    [7, 6],
  ];
  const shells = [0, 0, 0, 0, 0, 0, 0];
  let rem = z;
  for (let i = 0; i < subshells.length && rem > 0; i++) {
    const [n, cap] = subshells[i];
    const add = Math.min(rem, cap);
    shells[n - 1] += add;
    rem -= add;
  }
  return shells.filter((v) => v > 0);
}
