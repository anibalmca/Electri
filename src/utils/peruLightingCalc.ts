export type RoomTypeId =
  | 'dormitorio'
  | 'sala'
  | 'cocina'
  | 'bano'
  | 'estudio'
  | 'pasadizo'
  | 'comercio'
  | 'garaje'
  | 'patio';

export type LampTypeId =
  | 'panel_led'
  | 'foco_led'
  | 'tubo_led'
  | 'downlight_alta'
  | 'hermetica_ip65'
  | 'aplique_pasillo'
  | 'campana_trabajo'
  | 'incandescente';

export type RoomShape = 'rectangular' | 'cuadrada' | 'forma_l' | 'poligono';

export type FurnitureType = 'mesa' | 'silla' | 'cama';

export type ExteriorLightType = 'poste_luz' | 'faro' | 'lampara_jardin';

export interface FurnitureItem {
  id: string;
  type: FurnitureType;
  x: number;
  z: number;
  rotationY: number;
}

export interface ExteriorLightSpec {
  id: ExteriorLightType;
  label: string;
  shortLabel: string;
  watts: number;
  lumens: number;
  powerFactor: number;
  defaultHeightM: number;
  defaultKelvin: number;
  normaRef: string;
  description: string;
}

export interface ExteriorLightNode {
  id: string;
  type: ExteriorLightType;
  x: number;
  z: number;
  kelvin: number;
  watts: number;
  lumens: number;
  heightM: number;
}

export interface RoomVisualStyle {
  wallColor: string;
  floorColor: string;
  doorColor: string;
}

export interface RoomDimensions {
  shape: RoomShape;
  lengthM: number;
  widthM: number;
  heightM: number;
  armLengthM: number;
  armWidthM: number;
}

export interface LightFixtureNode {
  id: string;
  /** X position in meters relative to building local center */
  x: number;
  /** Z position in meters relative to building local center */
  z: number;
  lampId: LampTypeId;
  kelvin: number;
  watts: number;
  lumens: number;
  roomLabel?: string;
}

export interface InternalWallSegment {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
}

export interface InternalRoomZone {
  id: string;
  name: string;
  roomType: RoomTypeId;
  lampId: LampTypeId;
  x: number;
  z: number;
  lengthM: number;
  widthM: number;
}

export interface SiteBuilding {
  id: string;
  name: string;
  /** World center X on the site plan (meters) */
  worldX: number;
  /** World center Z on the site plan (meters) */
  worldZ: number;
  dimensions: RoomDimensions;
  /** Optional custom vertices in local XZ coordinates (drawn via free lines) */
  customPolygonXZ?: Array<[number, number]>;
  /** True when the free-drawn sketch is an open contour/wall rather than a closed house */
  isOpenPath?: boolean;
  /** Internal partition walls drawn inside this house */
  internalWalls?: InternalWallSegment[];
  /** Subdivided internal room zones (sala, cocina, dormitorios, pasillo, etc.) */
  internalZones?: InternalRoomZone[];
  roomType: RoomTypeId;
  lampId: LampTypeId;
  kelvin: number;
  visualStyle: RoomVisualStyle;
  fixtures: LightFixtureNode[];
}

export const WALL_COLOR_OPTIONS = [
  { label: 'Marfil Cálido', hex: '#F3E9D2' },
  { label: 'Terracota Peruana', hex: '#E07A5F' },
  { label: 'Azul Pacífico', hex: '#7DD3FC' },
  { label: 'Verde Salvia', hex: '#6EE7B7' },
  { label: 'Ocre Dorado', hex: '#FCD34D' },
  { label: 'Coral Vivo', hex: '#FDA4AF' },
] as const;

export const FLOOR_COLOR_OPTIONS = [
  { label: 'Madera Roble', hex: '#C69C6D' },
  { label: 'Porcelanato Marfil', hex: '#EAE6DF' },
  { label: 'Cerámica Terracota', hex: '#C97B5D' },
  { label: 'Cemento Pulido', hex: '#94A3B8' },
] as const;

export const CABLE_GAUGE_OPTIONS = [
  { mm2: 1.5, awg: '16 AWG', maxAmps: 15, label: '1.5 mm² (16 AWG · máx 15 A)' },
  { mm2: 2.5, awg: '14 AWG', maxAmps: 20, label: '2.5 mm² (14 AWG · máx 20 A)' },
  { mm2: 4.0, awg: '12 AWG', maxAmps: 25, label: '4.0 mm² (12 AWG · máx 25 A)' },
  { mm2: 6.0, awg: '10 AWG', maxAmps: 35, label: '6.0 mm² (10 AWG · máx 35 A)' },
] as const;

export const EXTERIOR_LIGHT_CATALOG: ExteriorLightSpec[] = [
  {
    id: 'poste_luz',
    label: 'Luz con Poste / Farola LED (60 W)',
    shortLabel: 'Poste LED 60W',
    watts: 60,
    lumens: 6600,
    powerFactor: 0.95,
    defaultHeightM: 3.8,
    defaultKelvin: 5000,
    normaRef: 'CNE Utilización · Alumbrado exterior IP65 (15–30 lx)',
    description: 'Poste metálico de 3.8 m con brazo curvo para patios y accesos.',
  },
  {
    id: 'faro',
    label: 'Faro / Reflector LED Exterior (50 W)',
    shortLabel: 'Faro LED 50W',
    watts: 50,
    lumens: 5000,
    powerFactor: 0.92,
    defaultHeightM: 0.6,
    defaultKelvin: 6500,
    normaRef: 'RNE EM.010 · Proyector exterior hermético IP66',
    description: 'Reflector orientable de alta potencia para fachadas y jardines.',
  },
  {
    id: 'lampara_jardin',
    label: 'Lámpara Bolardo de Jardín (15 W)',
    shortLabel: 'Lámpara Jardín 15W',
    watts: 15,
    lumens: 1500,
    powerFactor: 0.9,
    defaultHeightM: 0.8,
    defaultKelvin: 3000,
    normaRef: 'CNE · Senderos y áreas verdes IP54 (10–20 lx)',
    description: 'Baliza arquitectónica cálida para patios y contorno de casas.',
  },
];

export function getExteriorLightSpec(type: ExteriorLightType): ExteriorLightSpec {
  return EXTERIOR_LIGHT_CATALOG.find((e) => e.id === type) ?? EXTERIOR_LIGHT_CATALOG[0];
}

export interface RoomTypeSpec {
  id: RoomTypeId;
  label: string;
  targetLux: number;
  minLuxRNE: number;
  recommendedKelvin: number;
  recommendedLampId: LampTypeId;
  normaRef: string;
  description: string;
}

export interface LampSpec {
  id: LampTypeId;
  label: string;
  shortLabel: string;
  watts: number;
  lumens: number;
  efficacyLmPerW: number;
  powerFactor: number;
  lifespanHours: number;
  defaultKelvin: number;
  recommendedLuxRange: string;
  recommendedRooms: string;
  ipRating: string;
  isIncandescent?: boolean;
  note: string;
}

export interface ElectricalCalculationResult {
  areaM2: number;
  perimeterM: number;
  roomIndexK: number;
  utilizationFactor: number;
  maintenanceFactor: number;
  requiredLumensTotal: number;
  installedLumensTotal: number;
  achievedLux: number;
  targetLux: number;
  minLuxRNE: number;
  meetsRNE: boolean;
  fixtureCount: number;
  exteriorCount: number;
  gridCols: number;
  gridRows: number;
  spacingX: number;
  spacingZ: number;
  totalWatts: number;
  interiorWatts: number;
  exteriorWatts: number;
  apparentPowerVA: number;
  currentAmps220V: number;
  powerDensityWPerM2: number;
  voltageDropV: number;
  voltageDropPercent: number;
  meetsVoltageDropCNE: boolean;
  circuitLengthM: number;
  cableSectionMm2: number;
  recommendedBreaker: string;
  recommendedDifferential: string;
  recommendedCable: string;
  voltageSpec: string;
  estimatedMonthlyKWh: number;
  estimatedMonthlySoles: number;
  normaObservations: string[];
}

export const PERU_ROOM_TYPES: RoomTypeSpec[] = [
  {
    id: 'dormitorio',
    label: 'Dormitorio / Cuarto',
    targetLux: 150,
    minLuxRNE: 100,
    recommendedKelvin: 3000,
    recommendedLampId: 'foco_led',
    normaRef: 'RNE EM.010 · Vivienda (100–150 lx)',
    description: 'Luz cálida relajante, sin deslumbramiento directo.',
  },
  {
    id: 'sala',
    label: 'Sala / Estar / Comedor',
    targetLux: 150,
    minLuxRNE: 150,
    recommendedKelvin: 3000,
    recommendedLampId: 'panel_led',
    normaRef: 'RNE EM.010 · Áreas sociales (150 lx)',
    description: 'Iluminación uniforme cálida o neutra para reunión.',
  },
  {
    id: 'cocina',
    label: 'Cocina',
    targetLux: 300,
    minLuxRNE: 300,
    recommendedKelvin: 4000,
    recommendedLampId: 'tubo_led',
    normaRef: 'RNE EM.010 · Cocina residencial (300 lx)',
    description: 'Luz blanca neutra de alta nitidez (CRI ≥ 80).',
  },
  {
    id: 'bano',
    label: 'Baño',
    targetLux: 200,
    minLuxRNE: 150,
    recommendedKelvin: 4000,
    recommendedLampId: 'aplique_pasillo',
    normaRef: 'RNE EM.010 · Servicios higiénicos (150–200 lx)',
    description: 'Luminaria sellada (IP44+) en zona húmeda.',
  },
  {
    id: 'estudio',
    label: 'Estudio / Área de Trabajo',
    targetLux: 500,
    minLuxRNE: 300,
    recommendedKelvin: 4000,
    recommendedLampId: 'downlight_alta',
    normaRef: 'RNE EM.010 · Oficinas y lectura (300–500 lx)',
    description: 'Alta iluminancia sin parpadeo para trabajo visual.',
  },
  {
    id: 'pasadizo',
    label: 'Pasadizo / Pasillo / Hall',
    targetLux: 100,
    minLuxRNE: 100,
    recommendedKelvin: 3000,
    recommendedLampId: 'aplique_pasillo',
    normaRef: 'RNE EM.010 · Circulación interior (100 lx)',
    description: 'Iluminación de tránsito continua y de bajo consumo.',
  },
  {
    id: 'comercio',
    label: 'Local Comercial / Taller',
    targetLux: 500,
    minLuxRNE: 500,
    recommendedKelvin: 5000,
    recommendedLampId: 'campana_trabajo',
    normaRef: 'RNE EM.010 · Comercio y trabajo (500 lx)',
    description: 'Alta eficacia y luz fría/día para resaltar productos.',
  },
  {
    id: 'garaje',
    label: 'Garaje / Lavandería',
    targetLux: 150,
    minLuxRNE: 100,
    recommendedKelvin: 6500,
    recommendedLampId: 'hermetica_ip65',
    normaRef: 'RNE EM.010 · Zonas de servicio (100–150 lx)',
    description: 'Protección IP65 contra polvo y humedad.',
  },
  {
    id: 'patio',
    label: 'Patio / Terraza / Exterior',
    targetLux: 75,
    minLuxRNE: 50,
    recommendedKelvin: 4000,
    recommendedLampId: 'hermetica_ip65',
    normaRef: 'CNE · Patios y áreas exteriores (50–100 lx)',
    description: 'Luminaria resistente a intemperie IP65.',
  },
];

export const LAMP_CATALOG: LampSpec[] = [
  {
    id: 'panel_led',
    label: 'Panel LED Empotrable / Adosable (18 W)',
    shortLabel: 'Panel LED 18W',
    watts: 18,
    lumens: 1800,
    efficacyLmPerW: 100,
    powerFactor: 0.92,
    lifespanHours: 30000,
    defaultKelvin: 4000,
    recommendedLuxRange: '150–300 lx',
    recommendedRooms: 'Sala, Dormitorios, Comedor',
    ipRating: 'IP20',
    note: 'Distribución uniforme 120° según RNE EM.010.',
  },
  {
    id: 'foco_led',
    label: 'Foco Bulbo LED E27 (12 W)',
    shortLabel: 'Foco LED 12W',
    watts: 12,
    lumens: 1140,
    efficacyLmPerW: 95,
    powerFactor: 0.9,
    lifespanHours: 25000,
    defaultKelvin: 3000,
    recommendedLuxRange: '100–150 lx',
    recommendedRooms: 'Dormitorios, Cuartos, Pasillos',
    ipRating: 'IP20',
    note: 'Rosca estándar E27 en Perú. Ideal para dormitorios cálidos.',
  },
  {
    id: 'tubo_led',
    label: 'Listón / Tubo LED T8 (18 W · 1.20 m)',
    shortLabel: 'Tubo LED 18W',
    watts: 18,
    lumens: 1980,
    efficacyLmPerW: 110,
    powerFactor: 0.92,
    lifespanHours: 35000,
    defaultKelvin: 4000,
    recommendedLuxRange: '300–500 lx',
    recommendedRooms: 'Cocina, Lavandería, Oficina',
    ipRating: 'IP40',
    note: 'Alta nitidez y rendimiento 110 lm/W para cocinas y mesones.',
  },
  {
    id: 'downlight_alta',
    label: 'Downlight LED Profesional (24 W)',
    shortLabel: 'Downlight 24W',
    watts: 24,
    lumens: 2640,
    efficacyLmPerW: 110,
    powerFactor: 0.94,
    lifespanHours: 40000,
    defaultKelvin: 4000,
    recommendedLuxRange: '300–500 lx',
    recommendedRooms: 'Estudio, Sala amplia, Comercio',
    ipRating: 'IP44',
    note: 'Bajo deslumbramiento (UGR < 19) para lectura y oficinas.',
  },
  {
    id: 'aplique_pasillo',
    label: 'Plafón / Aplique LED Sellado (9 W)',
    shortLabel: 'Plafón LED 9W',
    watts: 9,
    lumens: 850,
    efficacyLmPerW: 94.4,
    powerFactor: 0.9,
    lifespanHours: 30000,
    defaultKelvin: 3000,
    recommendedLuxRange: '100–200 lx',
    recommendedRooms: 'Pasadizos, Baños, Escaleras',
    ipRating: 'IP44',
    note: 'Compacto IP44 anti-humedad para circulación y baños.',
  },
  {
    id: 'hermetica_ip65',
    label: 'Luminaria Hermética LED Exterior (36 W)',
    shortLabel: 'Hermética IP65 36W',
    watts: 36,
    lumens: 3960,
    efficacyLmPerW: 110,
    powerFactor: 0.95,
    lifespanHours: 40000,
    defaultKelvin: 5000,
    recommendedLuxRange: '75–200 lx',
    recommendedRooms: 'Patios, Garajes, Exteriores',
    ipRating: 'IP65',
    note: 'Carcasa sellada CNE contra lluvia, vapor y polvo.',
  },
  {
    id: 'campana_trabajo',
    label: 'Luminaria Lineal Trabajo / Comercio (40 W)',
    shortLabel: 'Lineal Trabajo 40W',
    watts: 40,
    lumens: 4800,
    efficacyLmPerW: 120,
    powerFactor: 0.95,
    lifespanHours: 50000,
    defaultKelvin: 5000,
    recommendedLuxRange: '500+ lx',
    recommendedRooms: 'Comercio, Talleres, Áreas de Trabajo',
    ipRating: 'IP54',
    note: 'Máxima eficacia (120 lm/W) para grandes alturas y locales.',
  },
  {
    id: 'incandescente',
    label: 'Foco Incandescente Tradicional (60 W)',
    shortLabel: 'Incandescente 60W',
    watts: 60,
    lumens: 800,
    efficacyLmPerW: 13.3,
    powerFactor: 1.0,
    lifespanHours: 1000,
    defaultKelvin: 2700,
    recommendedLuxRange: '50–100 lx',
    recommendedRooms: 'Uso decorativo / Referencia',
    ipRating: 'IP20',
    isIncandescent: true,
    note: 'Baja eficiencia (13.3 lm/W). Alto consumo eléctrico y calor.',
  },
];

export const KELVIN_OPTIONS = [
  { value: 2700, label: '2700 K · Cálida Suave', hex: '#FFB36B' },
  { value: 3000, label: '3000 K · Blanco Cálido', hex: '#FFD1A3' },
  { value: 4000, label: '4000 K · Blanco Neutro', hex: '#FFF2E2' },
  { value: 5000, label: '5000 K · Luz Día', hex: '#F7FAFF' },
  { value: 6500, label: '6500 K · Blanco Frío', hex: '#E4EEFF' },
] as const;

export function kelvinToHex(kelvin: number): string {
  if (kelvin <= 2700) return '#FFB36B';
  if (kelvin <= 3200) return '#FFD1A3';
  if (kelvin <= 4300) return '#FFF1E0';
  if (kelvin <= 5500) return '#F7FAFF';
  return '#E4EEFF';
}

export function kelvinCategoryLabel(kelvin: number): string {
  if (kelvin <= 3200) return 'Luz Cálida';
  if (kelvin <= 4500) return 'Luz Neutra';
  return 'Luz Fría / Día';
}

export function getRoomSpec(roomType: RoomTypeId): RoomTypeSpec {
  return PERU_ROOM_TYPES.find((r) => r.id === roomType) ?? PERU_ROOM_TYPES[0];
}

export function getLampSpec(lampId: LampTypeId): LampSpec {
  return LAMP_CATALOG.find((l) => l.id === lampId) ?? LAMP_CATALOG[0];
}

export function normalizeDimensions(dimensions: RoomDimensions): {
  shape: RoomShape;
  lengthM: number;
  widthM: number;
  heightM: number;
  armLengthM: number;
  armWidthM: number;
} {
  const lengthM = Math.max(0.5, Math.min(40, dimensions.lengthM || 1));
  const widthM =
    dimensions.shape === 'cuadrada'
      ? lengthM
      : Math.max(0.5, Math.min(40, dimensions.widthM || 1));
  const heightM = Math.max(0.5, Math.min(15, dimensions.heightM || 2.6));

  const armLengthM = Math.max(
    0.4,
    Math.min(lengthM - 0.4, dimensions.armLengthM || lengthM * 0.5)
  );
  const armWidthM = Math.max(
    0.4,
    Math.min(widthM - 0.4, dimensions.armWidthM || widthM * 0.5)
  );

  return {
    shape: dimensions.shape,
    lengthM,
    widthM,
    heightM,
    armLengthM: Number(armLengthM.toFixed(2)),
    armWidthM: Number(armWidthM.toFixed(2)),
  };
}

export function getPolygonAreaAndPerimeter(
  verticesXZ: Array<[number, number]>,
  isOpenPath = false
): { areaM2: number; perimeterM: number } {
  if (verticesXZ.length < 2) return { areaM2: 0, perimeterM: 0 };

  let perimeter = 0;
  const edgeLimit = isOpenPath ? verticesXZ.length - 1 : verticesXZ.length;
  for (let i = 0; i < edgeLimit; i++) {
    const [x1, z1] = verticesXZ[i];
    const [x2, z2] = verticesXZ[(i + 1) % verticesXZ.length];
    perimeter += Math.hypot(x2 - x1, z2 - z1);
  }

  if (isOpenPath || verticesXZ.length < 3) {
    return {
      areaM2: Number(Math.max(1, perimeter * 1.2).toFixed(2)),
      perimeterM: Number(perimeter.toFixed(2)),
    };
  }

  let twiceArea = 0;
  for (let i = 0; i < verticesXZ.length; i++) {
    const [x1, z1] = verticesXZ[i];
    const [x2, z2] = verticesXZ[(i + 1) % verticesXZ.length];
    twiceArea += x1 * z2 - x2 * z1;
  }

  return {
    areaM2: Number(Math.max(0.5, Math.abs(twiceArea) / 2).toFixed(2)),
    perimeterM: Number(perimeter.toFixed(2)),
  };
}

export function getRoomAreaAndPerimeter(
  dimensions: RoomDimensions,
  customPolygonXZ?: Array<[number, number]>,
  isOpenPath = false
): {
  areaM2: number;
  perimeterM: number;
} {
  if (customPolygonXZ && customPolygonXZ.length >= 2) {
    return getPolygonAreaAndPerimeter(customPolygonXZ, isOpenPath);
  }

  const norm = normalizeDimensions(dimensions);
  if (norm.shape === 'forma_l') {
    const cutoutW = Math.max(0, norm.lengthM - norm.armLengthM);
    const cutoutD = Math.max(0, norm.widthM - norm.armWidthM);
    const areaM2 = Number((norm.lengthM * norm.widthM - cutoutW * cutoutD).toFixed(2));
    const perimeterM = Number((2 * (norm.lengthM + norm.widthM)).toFixed(2));
    return { areaM2, perimeterM };
  }
  const areaM2 = Number((norm.lengthM * norm.widthM).toFixed(2));
  const perimeterM = Number((2 * (norm.lengthM + norm.widthM)).toFixed(2));
  return { areaM2, perimeterM };
}

export function isPointInsidePolygon(
  x: number,
  z: number,
  poly: Array<[number, number]>
): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];

    const intersect =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isPointInsideRoom(
  x: number,
  z: number,
  dimensions: RoomDimensions,
  margin = 0,
  customPolygonXZ?: Array<[number, number]>
): boolean {
  if (customPolygonXZ && customPolygonXZ.length >= 3) {
    return isPointInsidePolygon(x, z, customPolygonXZ);
  }

  const norm = normalizeDimensions(dimensions);
  const halfL = norm.lengthM / 2;
  const halfW = norm.widthM / 2;

  if (x < -halfL + margin || x > halfL - margin) return false;
  if (z < -halfW + margin || z > halfW - margin) return false;

  if (norm.shape === 'forma_l') {
    const innerX = -halfL + norm.armLengthM;
    const innerZ = -halfW + norm.armWidthM;
    if (x > innerX - margin && z > innerZ - margin) {
      return false;
    }
  }
  return true;
}

export function getRoomVerticesXZ(
  dimensions: RoomDimensions,
  customPolygonXZ?: Array<[number, number]>
): Array<[number, number]> {
  if (customPolygonXZ && customPolygonXZ.length >= 2) {
    return customPolygonXZ;
  }

  const norm = normalizeDimensions(dimensions);
  const halfL = norm.lengthM / 2;
  const halfW = norm.widthM / 2;

  if (norm.shape === 'forma_l') {
    const innerX = -halfL + norm.armLengthM;
    const innerZ = -halfW + norm.armWidthM;
    return [
      [-halfL, -halfW],
      [halfL, -halfW],
      [halfL, innerZ],
      [innerX, innerZ],
      [innerX, halfW],
      [-halfL, halfW],
    ];
  }

  return [
    [-halfL, -halfW],
    [halfL, -halfW],
    [halfL, halfW],
    [-halfL, halfW],
  ];
}

function computeUtilizationFactor(roomIndexK: number): number {
  const k = Math.max(0.4, Math.min(roomIndexK, 5.0));
  const cu = 0.42 + 0.34 * (1 - Math.exp(-0.75 * k));
  return Number(Math.min(0.78, Math.max(0.45, cu)).toFixed(2));
}

function generateFixturesForZone(
  cx: number,
  cz: number,
  zoneL: number,
  zoneW: number,
  targetCount: number,
  hm: number,
  lampId: LampTypeId,
  kelvin: number,
  prefix: string,
  roomLabel?: string
): { items: LightFixtureNode[]; cols: number; rows: number } {
  const lampSpec = getLampSpec(lampId);
  const maxSpacing = Math.max(1.4, hm * 1.65);
  let cols = Math.max(1, Math.ceil(zoneL / maxSpacing));
  let rows = Math.max(1, Math.ceil(zoneW / maxSpacing));

  while (cols * rows < targetCount) {
    if (zoneL / cols >= zoneW / rows) cols += 1;
    else rows += 1;
  }

  cols = Math.min(cols, 8);
  rows = Math.min(rows, 8);

  const items: LightFixtureNode[] = [];
  const stepX = zoneL / cols;
  const stepZ = zoneW / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = cx - zoneL / 2 + stepX * (c + 0.5);
      const z = cz - zoneW / 2 + stepZ * (r + 0.5);
      items.push({
        id: `${prefix}-${r}-${c}-${Math.random().toString(36).slice(2, 6)}`,
        x: Number(x.toFixed(2)),
        z: Number(z.toFixed(2)),
        lampId,
        kelvin,
        watts: lampSpec.watts,
        lumens: lampSpec.lumens,
        roomLabel,
      });
    }
  }
  return { items, cols, rows };
}

/**
 * Automatically subdivides a large rectangular/square house into realistic Peruvian
 * rooms (Sala, Cocina, Dormitorio, Pasadizo) with internal partition walls!
 */
export function buildSubdividedHouseTemplate(dimensions: RoomDimensions): {
  internalWalls: InternalWallSegment[];
  internalZones: InternalRoomZone[];
} {
  const norm = normalizeDimensions(dimensions);
  const L = norm.lengthM;
  const W = norm.widthM;

  // Vertical wall dividing left social/kitchen half from right bedroom/hall half,
  // plus horizontal dividers on each side (with doorway gaps!).
  const internalWalls: InternalWallSegment[] = [
    // Center vertical wall with 1m central corridor gap
    { id: `iw-1-${Date.now()}`, x1: 0, z1: -W / 2, x2: 0, z2: -0.45 },
    { id: `iw-2-${Date.now()}`, x1: 0, z1: 0.45, x2: 0, z2: W / 2 },
    // Left side divider (Cocina top-left, Sala bottom-left)
    { id: `iw-3-${Date.now()}`, x1: -L / 2, z1: 0, x2: -0.9, z2: 0 },
    // Right side divider (Dormitorio 1 top-right, Dormitorio 2 bottom-right)
    { id: `iw-4-${Date.now()}`, x1: 0.9, z1: 0, x2: L / 2, z2: 0 },
  ];

  const halfL = L / 2;
  const halfW = W / 2;
  const internalZones: InternalRoomZone[] = [
    {
      id: `iz-cocina-${Date.now()}`,
      name: 'Cocina',
      roomType: 'cocina',
      lampId: 'tubo_led',
      x: -halfL / 2,
      z: -halfW / 2,
      lengthM: halfL,
      widthM: halfW,
    },
    {
      id: `iz-sala-${Date.now()}`,
      name: 'Sala / Comedor',
      roomType: 'sala',
      lampId: 'panel_led',
      x: -halfL / 2,
      z: halfW / 2,
      lengthM: halfL,
      widthM: halfW,
    },
    {
      id: `iz-dorm1-${Date.now()}`,
      name: 'Dormitorio 1',
      roomType: 'dormitorio',
      lampId: 'foco_led',
      x: halfL / 2,
      z: -halfW / 2,
      lengthM: halfL,
      widthM: halfW,
    },
    {
      id: `iz-dorm2-${Date.now()}`,
      name: 'Dormitorio 2',
      roomType: 'dormitorio',
      lampId: 'foco_led',
      x: halfL / 2,
      z: halfW / 2,
      lengthM: halfL,
      widthM: halfW,
    },
  ];

  return { internalWalls, internalZones };
}

export function generateOptimalFixtures(
  dimensions: RoomDimensions,
  roomType: RoomTypeId,
  lampId: LampTypeId,
  kelvin: number,
  customPolygonXZ?: Array<[number, number]>,
  isOpenPath = false,
  internalZones?: InternalRoomZone[]
): { fixtures: LightFixtureNode[]; gridCols: number; gridRows: number } {
  const norm = normalizeDimensions(dimensions);
  const workPlaneHeight = Math.min(0.85, norm.heightM * 0.45);
  const hm = Math.max(0.5, norm.heightM - workPlaneHeight);

  // If the building is subdivided into internal room zones, compute lights per zone!
  if (!isOpenPath && internalZones && internalZones.length > 0) {
    const allZoneFixtures: LightFixtureNode[] = [];
    internalZones.forEach((zone, zIdx) => {
      const rSpec = getRoomSpec(zone.roomType);
      const lSpec = getLampSpec(zone.lampId);
      const area = zone.lengthM * zone.widthM;
      const perim = 2 * (zone.lengthM + zone.widthM);
      const kIdx = (2 * area) / Math.max(0.5, hm * perim);
      const cu = computeUtilizationFactor(kIdx);
      const reqLm = (rSpec.targetLux * area) / (cu * 0.8);
      const count = Math.max(1, Math.ceil(reqLm / lSpec.lumens));
      const res = generateFixturesForZone(
        zone.x,
        zone.z,
        zone.lengthM,
        zone.widthM,
        count,
        hm,
        zone.lampId,
        rSpec.recommendedKelvin,
        `zone-${zIdx}`,
        zone.name
      );
      allZoneFixtures.push(...res.items);
    });
    return {
      fixtures: allZoneFixtures,
      gridCols: Math.max(1, Math.round(Math.sqrt(allZoneFixtures.length))),
      gridRows: Math.max(1, Math.ceil(allZoneFixtures.length / 2)),
    };
  }

  const roomSpec = getRoomSpec(roomType);
  const lampSpec = getLampSpec(lampId);
  const { areaM2, perimeterM } = getRoomAreaAndPerimeter(
    norm,
    customPolygonXZ,
    isOpenPath
  );

  // Open wall path drawn by lines -> place luminaires along wall segments
  if (isOpenPath && customPolygonXZ && customPolygonXZ.length >= 2) {
    const items: LightFixtureNode[] = [];
    for (let i = 0; i < customPolygonXZ.length - 1; i++) {
      const [x1, z1] = customPolygonXZ[i];
      const [x2, z2] = customPolygonXZ[i + 1];
      const segLen = Math.hypot(x2 - x1, z2 - z1);
      const count = Math.max(1, Math.round(segLen / 2.6));
      for (let s = 0; s < count; s++) {
        const t = (s + 0.5) / count;
        items.push({
          id: `path-${i}-${s}-${Math.random().toString(36).slice(2, 6)}`,
          x: Number((x1 + (x2 - x1) * t).toFixed(2)),
          z: Number((z1 + (z2 - z1) * t).toFixed(2)),
          lampId,
          kelvin,
          watts: lampSpec.watts,
          lumens: lampSpec.lumens,
        });
      }
    }
    return { fixtures: items, gridCols: items.length, gridRows: 1 };
  }

  const roomIndexK = (2 * areaM2) / Math.max(0.5, hm * perimeterM);
  const cu = computeUtilizationFactor(roomIndexK);
  const fm = 0.8;

  const requiredLumens = (roomSpec.targetLux * areaM2) / (cu * fm);
  const minCountByLumens = Math.max(1, Math.ceil(requiredLumens / lampSpec.lumens));

  // Arbitrary closed polygon drawn with lines
  if (customPolygonXZ && customPolygonXZ.length >= 3) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    customPolygonXZ.forEach(([px, pz]) => {
      minX = Math.min(minX, px);
      maxX = Math.max(maxX, px);
      minZ = Math.min(minZ, pz);
      maxZ = Math.max(maxZ, pz);
    });
    const boxL = Math.max(1, maxX - minX);
    const boxW = Math.max(1, maxZ - minZ);
    const boxCx = (minX + maxX) / 2;
    const boxCz = (minZ + maxZ) / 2;

    const candidate = generateFixturesForZone(
      boxCx,
      boxCz,
      boxL,
      boxW,
      Math.ceil(minCountByLumens * ((boxL * boxW) / Math.max(0.5, areaM2))),
      hm,
      lampId,
      kelvin,
      'poly'
    );
    const inside = candidate.items.filter((it) =>
      isPointInsidePolygon(it.x, it.z, customPolygonXZ)
    );
    if (inside.length > 0) {
      return { fixtures: inside, gridCols: candidate.cols, gridRows: candidate.rows };
    }
    const cx =
      customPolygonXZ.reduce((s, p) => s + p[0], 0) / customPolygonXZ.length;
    const cz =
      customPolygonXZ.reduce((s, p) => s + p[1], 0) / customPolygonXZ.length;
    return {
      fixtures: [
        {
          id: `poly-c-${Math.random().toString(36).slice(2, 6)}`,
          x: Number(cx.toFixed(2)),
          z: Number(cz.toFixed(2)),
          lampId,
          kelvin,
          watts: lampSpec.watts,
          lumens: lampSpec.lumens,
        },
      ],
      gridCols: 1,
      gridRows: 1,
    };
  }

  if (norm.shape === 'forma_l') {
    const halfL = norm.lengthM / 2;
    const halfW = norm.widthM / 2;

    const zoneAL = norm.lengthM;
    const zoneAW = norm.armWidthM;
    const zoneAArea = zoneAL * zoneAW;

    const zoneBL = norm.armLengthM;
    const zoneBW = Math.max(0.4, norm.widthM - norm.armWidthM);

    const shareA = Math.max(1, Math.round((minCountByLumens * zoneAArea) / areaM2));
    const shareB = Math.max(1, minCountByLumens - shareA);

    const resA = generateFixturesForZone(
      0,
      -halfW + zoneAW / 2,
      zoneAL,
      zoneAW,
      shareA,
      hm,
      lampId,
      kelvin,
      'fixA'
    );
    const resB = generateFixturesForZone(
      -halfL + zoneBL / 2,
      -halfW + norm.armWidthM + zoneBW / 2,
      zoneBL,
      zoneBW,
      shareB,
      hm,
      lampId,
      kelvin,
      'fixB'
    );

    return {
      fixtures: [...resA.items, ...resB.items],
      gridCols: resA.cols,
      gridRows: resA.rows + resB.rows,
    };
  }

  const res = generateFixturesForZone(
    0,
    0,
    norm.lengthM,
    norm.widthM,
    minCountByLumens,
    hm,
    lampId,
    kelvin,
    'fix'
  );
  return { fixtures: res.items, gridCols: res.cols, gridRows: res.rows };
}

export function evaluateElectricalCalculation(
  dimensions: RoomDimensions,
  roomType: RoomTypeId,
  fixtures: LightFixtureNode[],
  gridCols = 1,
  gridRows = 1,
  extraBuildings: SiteBuilding[] = [],
  exteriorLights: ExteriorLightNode[] = [],
  circuitOptions?: { circuitLengthM: number; cableSectionMm2: number },
  primaryCustomPoly?: Array<[number, number]>,
  primaryOpenPath = false
): ElectricalCalculationResult {
  const norm = normalizeDimensions(dimensions);
  const roomSpec = getRoomSpec(roomType);
  const primaryStats = getRoomAreaAndPerimeter(
    norm,
    primaryCustomPoly,
    primaryOpenPath
  );

  const extraArea = extraBuildings.reduce(
    (sum, b) =>
      sum + getRoomAreaAndPerimeter(b.dimensions, b.customPolygonXZ, b.isOpenPath).areaM2,
    0
  );
  const extraPerim = extraBuildings.reduce(
    (sum, b) =>
      sum +
      getRoomAreaAndPerimeter(b.dimensions, b.customPolygonXZ, b.isOpenPath).perimeterM,
    0
  );

  const areaM2 = Number((primaryStats.areaM2 + extraArea).toFixed(2));
  const perimeterM = Number((primaryStats.perimeterM + extraPerim).toFixed(2));

  const workPlaneHeight = Math.min(0.85, norm.heightM * 0.45);
  const hm = Math.max(0.5, norm.heightM - workPlaneHeight);
  const roomIndexK = Number(
    ((2 * primaryStats.areaM2) / Math.max(0.5, hm * primaryStats.perimeterM)).toFixed(2)
  );
  const utilizationFactor = computeUtilizationFactor(roomIndexK);
  const maintenanceFactor = 0.8;

  const requiredLumensTotal = Math.round(
    (roomSpec.targetLux * primaryStats.areaM2) / (utilizationFactor * maintenanceFactor)
  );

  const primaryLumens = fixtures.reduce((acc, f) => acc + f.lumens, 0);
  const extraLumens = extraBuildings.reduce(
    (sum, b) => sum + b.fixtures.reduce((s, f) => s + f.lumens, 0),
    0
  );
  const exteriorLumens = exteriorLights.reduce((acc, e) => acc + e.lumens, 0);
  const installedLumensTotal = primaryLumens + extraLumens + exteriorLumens;

  const primaryWatts = fixtures.reduce((acc, f) => acc + f.watts, 0);
  const extraWatts = extraBuildings.reduce(
    (sum, b) => sum + b.fixtures.reduce((s, f) => s + f.watts, 0),
    0
  );
  const interiorWatts = primaryWatts + extraWatts;
  const exteriorWatts = exteriorLights.reduce((acc, e) => acc + e.watts, 0);
  const totalWatts = interiorWatts + exteriorWatts;

  const primaryVA = fixtures.reduce((acc, f) => {
    const spec = getLampSpec(f.lampId);
    return acc + f.watts / spec.powerFactor;
  }, 0);
  const extraVA = extraBuildings.reduce(
    (sum, b) =>
      sum +
      b.fixtures.reduce((s, f) => s + f.watts / getLampSpec(f.lampId).powerFactor, 0),
    0
  );
  const exteriorVA = exteriorLights.reduce(
    (acc, e) => acc + e.watts / getExteriorLightSpec(e.type).powerFactor,
    0
  );
  const apparentPowerVA = primaryVA + extraVA + exteriorVA;

  const achievedLux =
    primaryStats.areaM2 > 0
      ? Math.round((primaryLumens * utilizationFactor * maintenanceFactor) / primaryStats.areaM2)
      : 0;

  const currentAmps220V = Number((apparentPowerVA / 220).toFixed(2));
  const powerDensityWPerM2 = areaM2 > 0 ? Number((interiorWatts / areaM2).toFixed(2)) : 0;

  const circuitLengthM = Math.max(1, circuitOptions?.circuitLengthM ?? 15);
  const cableSectionMm2 =
    circuitOptions?.cableSectionMm2 ?? (currentAmps220V <= 15 ? 2.5 : 4.0);
  const voltageDropV = Number(
    ((2 * circuitLengthM * currentAmps220V * 0.0178) / cableSectionMm2).toFixed(2)
  );
  const voltageDropPercent = Number(((voltageDropV / 220) * 100).toFixed(2));
  const meetsVoltageDropCNE = voltageDropPercent <= 2.5;

  const recommendedBreaker =
    currentAmps220V <= 8
      ? 'ITM 2 × 10 A (Curva C)'
      : currentAmps220V <= 13
      ? 'ITM 2 × 16 A (Curva C)'
      : 'ITM 2 × 20 A (Dividir en 2 circuitos)';

  const recommendedDifferential = 'Interruptor Diferencial 2 × 25 A · 30 mA (CNE Perú)';
  const recommendedCable =
    cableSectionMm2 >= 4.0 || currentAmps220V > 15
      ? `Conductor NH-80 ${cableSectionMm2.toFixed(1)} mm² + Tierra 2.5 mm²`
      : `Conductor NH-80 ${cableSectionMm2.toFixed(1)} mm² (14/16 AWG) + Tierra 2.5 mm²`;

  const estimatedMonthlyKWh = Number(((totalWatts / 1000) * 5 * 30).toFixed(1));
  const estimatedMonthlySoles = Number((estimatedMonthlyKWh * 0.72).toFixed(2));

  const meetsRNE = achievedLux >= roomSpec.minLuxRNE;

  const totalFixtureCount =
    fixtures.length + extraBuildings.reduce((s, b) => s + b.fixtures.length, 0);

  const normaObservations: string[] = [];
  if (meetsRNE) {
    normaObservations.push(
      `Cumple RNE EM.010 en ambiente principal: ${achievedLux} lx logrados ≥ ${roomSpec.minLuxRNE} lx mínimos para ${roomSpec.label}.`
    );
  } else {
    normaObservations.push(
      `Déficit lumínico según RNE EM.010: ${achievedLux} lx < ${roomSpec.minLuxRNE} lx requeridos. Agrega luminarias o aumenta potencia.`
    );
  }

  normaObservations.push(
    `Caída de tensión (${circuitLengthM} m, calibre ${cableSectionMm2} mm²): ${voltageDropV} V (${voltageDropPercent}%) — ${
      meetsVoltageDropCNE
        ? 'Cumple CNE Utilización (≤ 2.5% en circuito derivado).'
        : 'Supera el 2.5% recomendado; incrementa calibre de conductor.'
    }`
  );

  if (extraBuildings.length > 0) {
    normaObservations.push(
      `Proyecto multi-edificación activo: ${1 + extraBuildings.length} construcciones evaluadas (${areaM2} m² totales).`
    );
  }

  if (exteriorLights.length > 0) {
    normaObservations.push(
      `Alumbrado exterior CNE: ${exteriorLights.length} punto(s) exteriores (${exteriorWatts} W). Usar circuito independiente con tubería PVC SAP y protección IP65+.`
    );
  }

  const hasIncandescent = fixtures.some((f) => f.lampId === 'incandescente');
  if (hasIncandescent) {
    normaObservations.push(
      'Uso de foco incandescente detectado: su eficiencia es ~13.3 lm/W. Se recomienda migrar a LED para ahorrar hasta 80%.'
    );
  }

  return {
    areaM2,
    perimeterM,
    roomIndexK,
    utilizationFactor,
    maintenanceFactor,
    requiredLumensTotal,
    installedLumensTotal,
    achievedLux,
    targetLux: roomSpec.targetLux,
    minLuxRNE: roomSpec.minLuxRNE,
    meetsRNE,
    fixtureCount: totalFixtureCount,
    exteriorCount: exteriorLights.length,
    gridCols,
    gridRows,
    spacingX: Number((norm.lengthM / Math.max(1, gridCols)).toFixed(2)),
    spacingZ: Number((norm.widthM / Math.max(1, gridRows)).toFixed(2)),
    totalWatts,
    interiorWatts,
    exteriorWatts,
    apparentPowerVA: Number(apparentPowerVA.toFixed(1)),
    currentAmps220V,
    powerDensityWPerM2,
    voltageDropV,
    voltageDropPercent,
    meetsVoltageDropCNE,
    circuitLengthM,
    cableSectionMm2,
    recommendedBreaker,
    recommendedDifferential,
    recommendedCable,
    voltageSpec: '220 V ~ Monofásico · 60 Hz (Perú)',
    estimatedMonthlyKWh,
    estimatedMonthlySoles,
    normaObservations,
  };
}
