import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeftRight,
  BookOpen,
  Calculator,
  Lightbulb,
  X,
  Zap,
} from 'lucide-react';
import {
  getLampSpec,
  getRoomSpec,
  LAMP_CATALOG,
  LampTypeId,
  PERU_ROOM_TYPES,
  RoomTypeId,
} from '../utils/peruLightingCalc';

interface LuminaireCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultAreaM2?: number;
  defaultRoomType?: RoomTypeId;
  defaultLampId?: LampTypeId;
}

type CalcTab = 'principal' | 'conversiones' | 'formulario';

const BEAM_ANGLES = [
  { label: '360° Omnidireccional (4π = 12.57 sr)', sr: 4 * Math.PI },
  { label: '120° Panel / Amplio (3.14 sr)', sr: 2 * Math.PI * (1 - Math.cos((60 * Math.PI) / 180)) },
  { label: '90° Downlight (1.84 sr)', sr: 2 * Math.PI * (1 - Math.cos((45 * Math.PI) / 180)) },
  { label: '60° Reflector / Faro (0.84 sr)', sr: 2 * Math.PI * (1 - Math.cos((30 * Math.PI) / 180)) },
];

export const LuminaireCalculatorModal: React.FC<LuminaireCalculatorModalProps> = ({
  isOpen,
  onClose,
  defaultAreaM2 = 12,
  defaultRoomType = 'sala',
  defaultLampId = 'panel_led',
}) => {
  const [tab, setTab] = useState<CalcTab>('principal');

  // Principal Tab States
  const [areaM2, setAreaM2] = useState<number>(defaultAreaM2);
  const [roomType, setRoomType] = useState<RoomTypeId>(defaultRoomType);
  const [lampId, setLampId] = useState<LampTypeId>(defaultLampId);
  const [customTargetLux, setCustomTargetLux] = useState<number>(
    getRoomSpec(defaultRoomType).targetLux
  );
  const [cuFactor, setCuFactor] = useState<number>(0.65);
  const [fmFactor, setFmFactor] = useState<number>(0.8);

  // Conversiones Tab States
  const [convLumens, setConvLumens] = useState<number>(1800);
  const [convArea, setConvArea] = useState<number>(12);
  const [convWatts, setConvWatts] = useState<number>(18);
  const [convCandela, setConvCandela] = useState<number>(600);
  const [convDistanceM, setConvDistanceM] = useState<number>(2.5);
  const [convBeamIdx, setConvBeamIdx] = useState<number>(1);
  const [convLuxInput, setConvLuxInput] = useState<number>(300);

  const selectedRoom = getRoomSpec(roomType);
  const selectedLamp = getLampSpec(lampId);

  const principalResults = useMemo(() => {
    const safeArea = Math.max(0.5, areaM2 || 1);
    const safeCu = Math.max(0.2, Math.min(1, cuFactor || 0.65));
    const safeFm = Math.max(0.4, Math.min(1, fmFactor || 0.8));
    const reqLumens = (customTargetLux * safeArea) / (safeCu * safeFm);
    const count = Math.max(1, Math.ceil(reqLumens / selectedLamp.lumens));
    const installedLumens = count * selectedLamp.lumens;
    const achievedLux = Math.round((installedLumens * safeCu * safeFm) / safeArea);
    const totalWatts = count * selectedLamp.watts;
    const currentAmps = totalWatts / (220 * selectedLamp.powerFactor);
    return {
      reqLumens: Math.round(reqLumens),
      count,
      installedLumens,
      achievedLux,
      totalWatts,
      currentAmps: Number(currentAmps.toFixed(2)),
    };
  }, [areaM2, customTargetLux, cuFactor, fmFactor, selectedLamp]);

  if (!isOpen) return null;

  const beamSr = BEAM_ANGLES[convBeamIdx]?.sr ?? 3.14;
  const luxFromLumens = convArea > 0 ? convLumens / convArea : 0;
  const lmPerWatt = convWatts > 0 ? convLumens / convWatts : 0;
  const luxPerWatt = convWatts > 0 && convArea > 0 ? (convLumens / convArea) / convWatts : 0;
  const lmFromCd = convCandela * beamSr;
  const cdFromLm = beamSr > 0 ? convLumens / beamSr : 0;
  const luxFromCdDist = convDistanceM > 0 ? convCandela / (convDistanceM * convDistanceM) : 0;
  const footCandlesFromLux = convLuxInput * 0.092903;
  const luxFromFootCandles = convLuxInput * 10.76391;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-400 flex items-center justify-center">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Calculadora Fotométrica y de Iluminación (Lúmenes / Lux)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ventana superpuesta · Tu plano actual permanece intacto debajo
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="btn-interactive rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
            aria-label="Cerrar calculadora"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Top Tabs: Principal | Conversiones | Cálculos / Formulario */}
        <div className="px-6 pt-4">
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 gap-1">
            {(
              [
                { id: 'principal', label: 'Principal', icon: Lightbulb },
                { id: 'conversiones', label: 'Conversiones', icon: ArrowLeftRight },
                { id: 'formulario', label: 'Cálculos / Formulario', icon: BookOpen },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`btn-interactive inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
                    active
                      ? 'bg-slate-900 dark:bg-amber-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {tab === 'principal' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Inputs */}
              <div className="space-y-3.5 rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-slate-50/70 dark:bg-slate-800/40">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Ambiente (Norma Perú RNE EM.010)
                  </label>
                  <select
                    value={roomType}
                    onChange={(e) => {
                      const rt = e.target.value as RoomTypeId;
                      setRoomType(rt);
                      setCustomTargetLux(getRoomSpec(rt).targetLux);
                    }}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
                  >
                    {PERU_ROOM_TYPES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label} ({r.targetLux} lx)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Área del espacio (m²)
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.5"
                      value={areaM2}
                      onChange={(e) => setAreaM2(Math.max(0.5, Number(e.target.value) || 1))}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Iluminancia objetivo (Lux)
                    </label>
                    <input
                      type="number"
                      min="20"
                      step="10"
                      value={customTargetLux}
                      onChange={(e) =>
                        setCustomTargetLux(Math.max(20, Number(e.target.value) || 100))
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Luminaria seleccionada ({selectedLamp.lumens} lm · {selectedLamp.watts} W)
                  </label>
                  <select
                    value={lampId}
                    onChange={(e) => setLampId(e.target.value as LampTypeId)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    {LAMP_CATALOG.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.shortLabel} · {l.lumens} lm · {l.efficacyLmPerW} lm/W ({l.recommendedRooms})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Coef. Utilización (CU)
                    </label>
                    <input
                      type="number"
                      min="0.2"
                      max="1"
                      step="0.05"
                      value={cuFactor}
                      onChange={(e) => setCuFactor(Number(e.target.value) || 0.65)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Factor Mantenimiento (FM)
                    </label>
                    <input
                      type="number"
                      min="0.4"
                      max="1"
                      step="0.05"
                      value={fmFactor}
                      onChange={(e) => setFmFactor(Number(e.target.value) || 0.8)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono tabular-nums"
                    />
                  </div>
                </div>
              </div>

              {/* Results */}
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3.5">
                    <div className="text-xs text-amber-900 dark:text-amber-300">
                      Luminarias requeridas
                    </div>
                    <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      {principalResults.count} u
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                      {selectedLamp.shortLabel}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/50 p-3.5">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Flujo luminoso requerido
                    </div>
                    <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      {principalResults.reqLumens} lm
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Instalado: {principalResults.installedLumens} lm
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/50 p-3.5">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Iluminancia resultante
                    </div>
                    <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {principalResults.achievedLux} lx
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Norma RNE mín. {selectedRoom.minLuxRNE} lx
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/50 p-3.5">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Potencia / Corriente 220V
                    </div>
                    <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      {principalResults.totalWatts} W
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {principalResults.currentAmps} A · fp {selectedLamp.powerFactor}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    Recomendación normativa: {selectedRoom.normaRef}
                  </div>
                  <div>
                    Uso ideal de {selectedLamp.shortLabel}: {selectedLamp.recommendedRooms} ({selectedLamp.ipRating}).
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'conversiones' && (
            <div className="space-y-4">
              {/* Inputs strip for unit conversions */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Flujo (Lúmenes)
                  </label>
                  <input
                    type="number"
                    value={convLumens}
                    onChange={(e) => setConvLumens(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Área (m²)
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    step="0.5"
                    value={convArea}
                    onChange={(e) => setConvArea(Math.max(0.1, Number(e.target.value) || 1))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Potencia (Vatios W)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={convWatts}
                    onChange={(e) => setConvWatts(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Intensidad (Candela cd)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={convCandela}
                    onChange={(e) => setConvCandela(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Distancia d (m)
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    step="0.5"
                    value={convDistanceM}
                    onChange={(e) => setConvDistanceM(Math.max(0.1, Number(e.target.value) || 1))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Valor Lux / fc
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={convLuxInput}
                    onChange={(e) => setConvLuxInput(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-medium text-slate-600 dark:text-slate-400">
                  Ángulo sólido (Ω) para Lumen ↔ Candela:
                </span>
                <select
                  value={convBeamIdx}
                  onChange={(e) => setConvBeamIdx(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs"
                >
                  {BEAM_ANGLES.map((b, i) => (
                    <option key={b.label} value={i}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* 6 Requested Photometric Conversion Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-xs font-bold text-amber-700 dark:text-amber-400">
                    1. Lumen / Lux
                  </div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums">
                    {luxFromLumens.toFixed(1)} lx
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {convLumens} lm ÷ {convArea} m² · Inverso: {convLuxInput} lx × {convArea} m² = {(convLuxInput * convArea).toFixed(0)} lm
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-xs font-bold text-amber-700 dark:text-amber-400">
                    2. Lumen / Vatio (Eficacia)
                  </div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums">
                    {lmPerWatt.toFixed(1)} lm/W
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {convLumens} lm ÷ {convWatts} W (LED moderno: 90–130 lm/W)
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-xs font-bold text-amber-700 dark:text-amber-400">
                    3. Lux / Vatio
                  </div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums">
                    {luxPerWatt.toFixed(2)} lx/W
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Rendimiento en {convArea} m²: {(luxPerWatt * convWatts).toFixed(1)} lx totales
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-xs font-bold text-indigo-700 dark:text-indigo-400">
                    4. Lumen / Candela
                  </div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums">
                    {lmFromCd.toFixed(0)} lm ↔ {cdFromLm.toFixed(0)} cd
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {convCandela} cd × {beamSr.toFixed(2)} sr · {convLumens} lm ÷ {beamSr.toFixed(2)} sr
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-xs font-bold text-indigo-700 dark:text-indigo-400">
                    5. Lux / Candela (Distancia d)
                  </div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums">
                    {luxFromCdDist.toFixed(1)} lx
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    E = {convCandela} cd ÷ ({convDistanceM} m)² = {luxFromCdDist.toFixed(1)} lx
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    6. Lux / Pie-candela (fc)
                  </div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums">
                    {footCandlesFromLux.toFixed(2)} fc
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {convLuxInput} lx = {footCandlesFromLux.toFixed(2)} fc · {convLuxInput} fc = {luxFromFootCandles.toFixed(0)} lx
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'formulario' && (
            <div className="space-y-5">
              {/* Power comparison across lamps for current area & target lux */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-600" />
                    Comparación de Potencia y Consumo para {areaM2} m² ({customTargetLux} lx)
                  </h3>
                </div>
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-2.5 font-semibold">Luminaria</th>
                        <th className="px-3 py-2.5 font-semibold">Flujo</th>
                        <th className="px-3 py-2.5 font-semibold">Eficacia</th>
                        <th className="px-3 py-2.5 font-semibold">Cantidad</th>
                        <th className="px-3 py-2.5 font-semibold">Potencia Total</th>
                        <th className="px-3 py-2.5 font-semibold">Corriente 220V</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {LAMP_CATALOG.map((l) => {
                        const reqLm = (customTargetLux * areaM2) / (cuFactor * fmFactor);
                        const qty = Math.max(1, Math.ceil(reqLm / l.lumens));
                        const totW = qty * l.watts;
                        const amps = totW / (220 * l.powerFactor);
                        return (
                          <tr
                            key={l.id}
                            className={
                              l.id === lampId
                                ? 'bg-amber-50/70 dark:bg-amber-950/30 font-semibold'
                                : ''
                            }
                          >
                            <td className="px-3 py-2">{l.shortLabel}</td>
                            <td className="px-3 py-2 font-mono tabular-nums">{l.lumens} lm</td>
                            <td className="px-3 py-2 font-mono tabular-nums">{l.efficacyLmPerW} lm/W</td>
                            <td className="px-3 py-2 font-mono tabular-nums">{qty} u</td>
                            <td className="px-3 py-2 font-mono tabular-nums">{totW} W</td>
                            <td className="px-3 py-2 font-mono tabular-nums">{amps.toFixed(2)} A</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Photometric & Electrical Formula Reference */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
                  <div className="font-bold text-slate-900 dark:text-white">
                    Fórmulas Luminotécnicas Base (RNE EM.010)
                  </div>
                  <p className="font-mono text-slate-700 dark:text-slate-300">
                    • Flujo Total: Φ = (E × A) / (CU × FM)
                  </p>
                  <p className="font-mono text-slate-700 dark:text-slate-300">
                    • N° Luminarias: N = Φ / Φ_lámpara
                  </p>
                  <p className="font-mono text-slate-700 dark:text-slate-300">
                    • Iluminancia puntual: E = I (cd) / d² · (1 fc = 10.764 lx)
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
                  <div className="font-bold text-slate-900 dark:text-white">
                    Fórmulas Eléctricas (CNE Perú · 220 V 60 Hz)
                  </div>
                  <p className="font-mono text-slate-700 dark:text-slate-300">
                    • Corriente monofásica: I = P / (220 V × cos φ)
                  </p>
                  <p className="font-mono text-slate-700 dark:text-slate-300">
                    • Caída de tensión: ΔV = (2 × L × I × 0.0178) / S (mm²)
                  </p>
                  <p className="font-mono text-slate-700 dark:text-slate-300">
                    • Límite CNE circuito derivado: ΔV ≤ 2.5% (5.5 V)
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
