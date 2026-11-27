export type RoomTypeId =
  | 'dormitorio'
  | 'sala'
  | 'cocina'
  | 'bano'
  | 'estudio'
  | 'pasadizo'
  | 'comercio'
  | 'garaje';

export type LampTypeId =
  | 'panel_led'
  | 'foco_led'
  | 'tubo_led'
  | 'incandescente';

export interface RoomTypeSpec {
  id: RoomTypeId;
  label: string;
  targetLux: number;
  minLuxRNE: number;
  recommendedKelvin: number;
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
  isIncandescent?: boolean;
  note: string;
}

export interface LightFixtureNode {
  id: string;
  /** X position in meters relative to room center (-length/2 .. +length/2) */
  x: number;
  /** Z position in meters relative to room center (-width/2 .. +width/2) */
  z: number;
  lampId: LampTypeId;
  kelvin: number;
  watts: number;
  lumens: number;
}

export interface RoomDimensions {
  lengthM: number;
  widthM: number;
  heightM: number;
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
  gridCols: number;
  gridRows: number;
  spacingX: number;
  spacingZ: number;
  totalWatts: number;
  apparentPowerVA: number;
  currentAmps220V: number;
  powerDensityWPerM2: number;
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
    label: 'Dormitorio / Habitación',
    targetLux: 150,
    minLuxRNE: 100,
    recommendedKelvin: 3000,
    normaRef: 'RNE EM.010 · Vivienda (100–150 lx)',
    description: 'Luz cálida relajante, sin deslumbramiento directo.',
  },
  {
    id: 'sala',
    label: 'Sala / Estar / Comedor',
    targetLux: 150,
    minLuxRNE: 150,
    recommendedKelvin: 3000,
    normaRef: 'RNE EM.010 · Áreas sociales (150 lx)',
    description: 'Iluminación uniforme cálida o neutra para reunión.',
  },
  {
    id: 'cocina',
    label: 'Cocina',
    targetLux: 300,
    minLuxRNE: 300,
    recommendedKelvin: 4000,
    normaRef: 'RNE EM.010 · Cocina residencial (300 lx)',
    description: 'Luz blanca neutra para nitidez y preparación segura.',
  },
  {
    id: 'bano',
    label: 'Baño',
    targetLux: 200,
    minLuxRNE: 150,
    recommendedKelvin: 4000,
    normaRef: 'RNE EM.010 · Servicios higiénicos (150–200 lx)',
    description: 'Luminaria sellada (IP44+) en zona húmeda.',
  },
  {
    id: 'estudio',
    label: 'Estudio / Oficina',
    targetLux: 500,
    minLuxRNE: 300,
    recommendedKelvin: 4000,
    normaRef: 'RNE EM.010 · Oficinas y lectura (300–500 lx)',
    description: 'Alta iluminancia para trabajo visual prolongado.',
  },
  {
    id: 'pasadizo',
    label: 'Pasadizo / Hall',
    targetLux: 100,
    minLuxRNE: 100,
    recommendedKelvin: 3000,
    normaRef: 'RNE EM.010 · Circulación interior (100 lx)',
    description: 'Iluminación de tránsito continua y de bajo consumo.',
  },
  {
    id: 'comercio',
    label: 'Local Comercial / Tienda',
    targetLux: 500,
    minLuxRNE: 500,
    recommendedKelvin: 5000,
    normaRef: 'RNE EM.010 · Comercio minorista (500 lx)',
    description: 'Luz blanca fría/día para resaltar productos.',
  },
  {
    id: 'garaje',
    label: 'Garaje / Lavandería',
    targetLux: 150,
    minLuxRNE: 100,
    recommendedKelvin: 6500,
    normaRef: 'RNE EM.010 · Zonas de servicio (100–150 lx)',
    description: 'Luz fría de alta visibilidad en áreas técnicas.',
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
    powerFactor: 0.9,
    lifespanHours: 30000,
    defaultKelvin: 4000,
    note: 'Distribución amplia 120°. Recomendado en techo residencial y oficinas.',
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
    note: 'Rosca estándar E27 en Perú. Ideal para dormitorios y ambientes compactos.',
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
    defaultKelvin: 6500,
    note: 'Alta eficiencia para cocinas, oficinas, talleres y comercios.',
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
    isIncandescent: true,
    note: 'Baja eficiencia (13 lm/W). Alto consumo eléctrico y disipación térmica.',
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

/**
 * Computes Coefficient of Utilization (CU) using standard Lumen Method cavity curve
 * assuming typical residential reflectances (ceiling 70%, walls 50%, floor 20%).
 */
function computeUtilizationFactor(roomIndexK: number): number {
  const k = Math.max(0.4, Math.min(roomIndexK, 5.0));
  // Smooth empirical fit for direct LED/lamp luminaires in standard interiors
  const cu = 0.42 + 0.34 * (1 - Math.exp(-0.75 * k));
  return Number(Math.min(0.78, Math.max(0.45, cu)).toFixed(2));
}

/**
 * Generates an optimal symmetrical grid of fixtures inside the room rectangle
 * following Peruvian RNE EM.010 Lumen Method and spacing ratio <= 1.5 * hm.
 */
export function generateOptimalFixtures(
  dimensions: RoomDimensions,
  roomType: RoomTypeId,
  lampId: LampTypeId,
  kelvin: number
): { fixtures: LightFixtureNode[]; gridCols: number; gridRows: number } {
  const length = Math.max(1, Math.min(20, dimensions.lengthM));
  const width = Math.max(1, Math.min(20, dimensions.widthM));
  const height = Math.max(2.1, Math.min(6, dimensions.heightM));

  const roomSpec = getRoomSpec(roomType);
  const lampSpec = getLampSpec(lampId);

  const area = length * width;
  const workPlaneHeight = 0.85;
  const hm = Math.max(1.0, height - workPlaneHeight);
  const roomIndexK = area / (hm * (length + width));
  const cu = computeUtilizationFactor(roomIndexK);
  const fm = 0.8; // Factor de mantenimiento estándar limpio

  const requiredLumens = (roomSpec.targetLux * area) / (cu * fm);
  const minCountByLumens = Math.max(1, Math.ceil(requiredLumens / lampSpec.lumens));

  // Ensure uniform spacing (avoid dark corners when S > 1.5 * hm)
  const maxSpacing = Math.max(1.8, hm * 1.65);
  const minColsBySpacing = Math.max(1, Math.ceil(length / maxSpacing));
  const minRowsBySpacing = Math.max(1, Math.ceil(width / maxSpacing));

  // Choose balanced cols x rows >= minCountByLumens
  let bestCols = minColsBySpacing;
  let bestRows = minRowsBySpacing;

  while (bestCols * bestRows < minCountByLumens) {
    const spacingX = length / bestCols;
    const spacingZ = width / bestRows;
    if (spacingX >= spacingZ) {
      bestCols += 1;
    } else {
      bestRows += 1;
    }
  }

  // Cap extreme counts for safety in interactive 3D
  bestCols = Math.min(bestCols, 8);
  bestRows = Math.min(bestRows, 8);

  const fixtures: LightFixtureNode[] = [];
  const stepX = length / bestCols;
  const stepZ = width / bestRows;

  for (let row = 0; row < bestRows; row++) {
    for (let col = 0; col < bestCols; col++) {
      const x = -length / 2 + stepX * (col + 0.5);
      const z = -width / 2 + stepZ * (row + 0.5);
      fixtures.push({
        id: `fix-${row}-${col}-${Math.random().toString(36).slice(2, 6)}`,
        x: Number(x.toFixed(2)),
        z: Number(z.toFixed(2)),
        lampId,
        kelvin,
        watts: lampSpec.watts,
        lumens: lampSpec.lumens,
      });
    }
  }

  return { fixtures, gridCols: bestCols, gridRows: bestRows };
}

/**
 * Evaluates electrical and photometric compliance for any list of fixtures
 * (generated or manually customized on the floorplan) under Peruvian CNE & RNE EM.010.
 */
export function evaluateElectricalCalculation(
  dimensions: RoomDimensions,
  roomType: RoomTypeId,
  fixtures: LightFixtureNode[],
  gridCols = 1,
  gridRows = 1
): ElectricalCalculationResult {
  const length = Math.max(1, dimensions.lengthM);
  const width = Math.max(1, dimensions.widthM);
  const height = Math.max(2.1, dimensions.heightM);

  const roomSpec = getRoomSpec(roomType);
  const areaM2 = Number((length * width).toFixed(2));
  const perimeterM = Number((2 * (length + width)).toFixed(2));

  const hm = Math.max(1.0, height - 0.85);
  const roomIndexK = Number((areaM2 / (hm * (length + width))).toFixed(2));
  const utilizationFactor = computeUtilizationFactor(roomIndexK);
  const maintenanceFactor = 0.8;

  const requiredLumensTotal = Math.round(
    (roomSpec.targetLux * areaM2) / (utilizationFactor * maintenanceFactor)
  );

  const installedLumensTotal = fixtures.reduce((acc, f) => acc + f.lumens, 0);
  const totalWatts = fixtures.reduce((acc, f) => acc + f.watts, 0);

  // Average weighted power factor
  const apparentPowerVA = fixtures.reduce((acc, f) => {
    const spec = getLampSpec(f.lampId);
    return acc + f.watts / spec.powerFactor;
  }, 0);

  const achievedLux =
    areaM2 > 0
      ? Math.round((installedLumensTotal * utilizationFactor * maintenanceFactor) / areaM2)
      : 0;

  // Peruvian standard single-phase voltage: 220V 60Hz
  const currentAmps220V = Number((apparentPowerVA / 220).toFixed(2));
  const powerDensityWPerM2 = areaM2 > 0 ? Number((totalWatts / areaM2).toFixed(2)) : 0;

  // CNE Utilización (Perú): Alumbrado circuits use min 2.5 mm² (14 AWG) NH-80/TW-80
  // Protected by 2x10A or 2x16A thermomagnetic breaker + 2x25A 30mA differential switch.
  const recommendedBreaker =
    currentAmps220V <= 8
      ? 'ITM 2 × 10 A (Curva C)'
      : currentAmps220V <= 13
      ? 'ITM 2 × 16 A (Curva C)'
      : 'ITM 2 × 20 A (Dividir en 2 circuitos)';

  const recommendedDifferential = 'Interruptor Diferencial 2 × 25 A · 30 mA (CNE Perú)';
  const recommendedCable =
    currentAmps220V <= 15
      ? 'Conductor NH-80 2.5 mm² (14 AWG) + Tierra 2.5 mm²'
      : 'Conductor NH-80 4.0 mm² (12 AWG) + Tierra 2.5 mm²';

  // Estimated 5 hours/day, 30 days/month, average Lima tariff ~ S/ 0.72 / kWh
  const estimatedMonthlyKWh = Number(((totalWatts / 1000) * 5 * 30).toFixed(1));
  const estimatedMonthlySoles = Number((estimatedMonthlyKWh * 0.72).toFixed(2));

  const meetsRNE = achievedLux >= roomSpec.minLuxRNE;

  const normaObservations: string[] = [];
  if (meetsRNE) {
    normaObservations.push(
      `Cumple RNE EM.010: ${achievedLux} lx logrados ≥ ${roomSpec.minLuxRNE} lx mínimos para ${roomSpec.label}.`
    );
  } else {
    normaObservations.push(
      `Déficit lumínico según RNE EM.010: ${achievedLux} lx < ${roomSpec.minLuxRNE} lx requeridos. Agrega luminarias o aumenta potencia.`
    );
  }

  const hasIncandescent = fixtures.some((f) => f.lampId === 'incandescente');
  if (hasIncandescent) {
    normaObservations.push(
      'Uso de foco incandescente detectado: su eficiencia es ~13 lm/W. Se recomienda migrar a LED para reducir hasta 80% de carga térmica y consumo.'
    );
  }

  if (powerDensityWPerM2 > 25) {
    normaObservations.push(
      `Densidad de potencia (${powerDensityWPerM2} W/m²) supera el parámetro base de 25 W/m² del CNE para alumbrado residencial.`
    );
  } else {
    normaObservations.push(
      `Densidad de carga eficiente (${powerDensityWPerM2} W/m²) dentro del límite CNE Utilización.`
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
    fixtureCount: fixtures.length,
    gridCols,
    gridRows,
    spacingX: Number((length / Math.max(1, gridCols)).toFixed(2)),
    spacingZ: Number((width / Math.max(1, gridRows)).toFixed(2)),
    totalWatts,
    apparentPowerVA: Number(apparentPowerVA.toFixed(1)),
    currentAmps220V,
    powerDensityWPerM2,
    recommendedBreaker,
    recommendedDifferential,
    recommendedCable,
    voltageSpec: '220 V ~ Monofásico · 60 Hz (Perú)',
    estimatedMonthlyKWh,
    estimatedMonthlySoles,
    normaObservations,
  };
}
