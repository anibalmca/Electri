import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Cookie,
  FileText,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';

export interface PrivacyPreferences {
  essentialLocalStorage: true;
  projectAutosave: boolean;
  uiPreferences: boolean;
  decidedAt: string;
}

export type PrivacyModalTab = 'configurar' | 'privacidad' | 'cookies' | 'arco';

const STORAGE_KEY = 'mecanos_privacy_consent_v1';

interface PrivacyConsentProps {
  externalOpenTab?: PrivacyModalTab | null;
  onCloseExternalTab?: () => void;
  onResetLocalPreferences?: () => void;
}

export const PrivacyConsent: React.FC<PrivacyConsentProps> = ({
  externalOpenTab = null,
  onCloseExternalTab,
  onResetLocalPreferences,
}) => {
  const [prefs, setPrefs] = useState<PrivacyPreferences | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as PrivacyPreferences;
      if (parsed && typeof parsed.decidedAt === 'string') return parsed;
    } catch {
      // Ignore storage access errors
    }
    return null;
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<PrivacyModalTab>('configurar');
  const [draftAutosave, setDraftAutosave] = useState(prefs?.projectAutosave ?? true);
  const [draftUiPrefs, setDraftUiPrefs] = useState(prefs?.uiPreferences ?? true);
  const [clearedNotice, setClearedNotice] = useState(false);

  useEffect(() => {
    if (externalOpenTab) {
      setActiveTab(externalOpenTab);
      setModalOpen(true);
      setClearedNotice(false);
    }
  }, [externalOpenTab]);

  const savePreferences = (next: PrivacyPreferences) => {
    setPrefs(next);
    setDraftAutosave(next.projectAutosave);
    setDraftUiPrefs(next.uiPreferences);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    setModalOpen(false);
    onCloseExternalTab?.();
  };

  const handleEssentialOnly = () => {
    savePreferences({
      essentialLocalStorage: true,
      projectAutosave: false,
      uiPreferences: false,
      decidedAt: new Date().toISOString(),
    });
  };

  const handleAcceptAll = () => {
    savePreferences({
      essentialLocalStorage: true,
      projectAutosave: true,
      uiPreferences: true,
      decidedAt: new Date().toISOString(),
    });
  };

  const handleSaveCustom = () => {
    savePreferences({
      essentialLocalStorage: true,
      projectAutosave: draftAutosave,
      uiPreferences: draftUiPrefs,
      decidedAt: new Date().toISOString(),
    });
  };

  const openModalOnTab = (tab: PrivacyModalTab) => {
    setActiveTab(tab);
    setModalOpen(true);
    setClearedNotice(false);
  };

  const closeModal = () => {
    setModalOpen(false);
    onCloseExternalTab?.();
  };

  const handleClearStoredData = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('lumex_local_notes_v1');
      localStorage.removeItem('mecanos_project_draft_v1');
    } catch {
      // Ignore
    }
    setPrefs(null);
    setClearedNotice(true);
    onResetLocalPreferences?.();
  };

  return (
    <>
      {/* Non-intrusive Bottom Privacy & Local Storage Notice */}
      {!prefs && !modalOpen && (
        <motion.aside
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          aria-label="Aviso de Privacidad y Almacenamiento Local"
          className="fixed bottom-3 left-3 right-3 md:left-auto md:right-4 md:max-w-2xl z-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-xl text-slate-900 dark:text-slate-100"
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs leading-relaxed">
                <div className="font-bold text-sm text-slate-900 dark:text-white">
                  Privacidad y Almacenamiento Local
                </div>
                <p className="text-slate-600 dark:text-slate-300">
                  Esta aplicación funciona directamente en tu navegador mediante almacenamiento local (
                  <span className="font-mono">localStorage</span>) para recordar tus planos, luminarias y
                  preferencias de interfaz, <strong>sin enviar datos personales a servidores externos</strong>.
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-400">
                  <button
                    type="button"
                    onClick={() => openModalOnTab('privacidad')}
                    className="hover:underline whitespace-nowrap"
                  >
                    Política de Privacidad
                  </button>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                  <button
                    type="button"
                    onClick={() => openModalOnTab('cookies')}
                    className="hover:underline whitespace-nowrap"
                  >
                    Cookies
                  </button>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                  <button
                    type="button"
                    onClick={() => openModalOnTab('arco')}
                    className="hover:underline whitespace-nowrap"
                  >
                    Derechos ARCO / Reclamos
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => openModalOnTab('configurar')}
                className="btn-interactive inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Configurar
              </button>
              <button
                type="button"
                onClick={handleEssentialOnly}
                className="btn-interactive inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                Solo esenciales
              </button>
              <button
                type="button"
                onClick={handleAcceptAll}
                className="btn-interactive inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 whitespace-nowrap shrink-0"
              >
                <Check className="w-3.5 h-3.5" />
                Aceptar preferencias
              </button>
            </div>
          </div>
        </motion.aside>
      )}

      {/* Privacy Configuration, Policy, Cookies & ARCO Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Centro de Privacidad y Almacenamiento Local"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-amber-700 dark:text-amber-400" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Privacidad y Almacenamiento Local
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    MECANOS ELECTRIC SAC · Ejecución local sin envío a servidores externos
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="btn-interactive rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 dark:text-slate-300"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Navigation Tabs */}
            <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-5 py-2">
              {(
                [
                  { id: 'configurar', label: 'Configurar', icon: SlidersHorizontal },
                  { id: 'privacidad', label: 'Política de Privacidad', icon: FileText },
                  { id: 'cookies', label: 'Cookies', icon: Cookie },
                  { id: 'arco', label: 'Derechos ARCO / Reclamos', icon: Scale },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`btn-interactive inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-slate-900 dark:bg-amber-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs leading-relaxed">
              {activeTab === 'configurar' && (
                <div className="space-y-3">
                  <p className="text-slate-600 dark:text-slate-300">
                    Controla qué datos técnicos guarda la aplicación exclusivamente en el almacenamiento local de tu navegador. Ningún cálculo ni plano se transmite a servidores propios o de terceros.
                  </p>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3.5 flex items-start justify-between gap-4 bg-slate-50/70 dark:bg-slate-800/50">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        Almacenamiento local esencial
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Necesario para registrar tu elección de privacidad y mantener la estabilidad de la sesión en tu navegador.
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      Siempre activo
                    </span>
                  </div>

                  <label className="rounded-lg border border-slate-200 dark:border-slate-700 p-3.5 flex items-start justify-between gap-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        Borradores de proyectos y notas técnicas
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Permite conservar localmente tus notas de cálculo y configuraciones recientes para retomarlas al abrir la página.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={draftAutosave}
                      onChange={(e) => setDraftAutosave(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-amber-700"
                    />
                  </label>

                  <label className="rounded-lg border border-slate-200 dark:border-slate-700 p-3.5 flex items-start justify-between gap-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        Preferencias visuales (Modo noche y paso CAD)
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Recuerda el tema oscuro/claro y las opciones de rejilla o escala elegidas en tu equipo.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={draftUiPrefs}
                      onChange={(e) => setDraftUiPrefs(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-amber-700"
                    />
                  </label>
                </div>
              )}

              {activeTab === 'privacidad' && (
                <div className="space-y-3 text-slate-700 dark:text-slate-300">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Política de Privacidad — MECANOS ELECTRIC SAC
                  </h3>
                  <p>
                    1. <strong>Procesamiento 100% local:</strong> Todos los cálculos eléctricos (RNE EM.010 y CNE Utilización), trazados en el esquema 2D, recorridos 3D y archivos exportados se ejecutan íntegramente en la memoria de tu navegador. No recolectamos ni enviamos datos personales, planos arquitectónicos ni métricas de uso a servidores externos.
                  </p>
                  <p>
                    2. <strong>Almacenamiento en el dispositivo:</strong> Tus preferencias de privacidad y notas guardadas se almacenan únicamente en el <span className="font-mono">localStorage</span> de tu navegador bajo tu control directo.
                  </p>
                  <p>
                    3. <strong>Servicios opcionales:</strong> Únicamente si decides conectar de forma explícita tu cuenta para exportar notas a Google Keep, la autorización se realiza directamente mediante tu sesión oficial de Google sin almacenar credenciales en servidores intermedios.
                  </p>
                </div>
              )}

              {activeTab === 'cookies' && (
                <div className="space-y-3 text-slate-700 dark:text-slate-300">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Política de Cookies y Almacenamiento Local
                  </h3>
                  <p>
                    Esta aplicación <strong>no utiliza cookies publicitarias, de rastreo ni analítica de terceros</strong>.
                  </p>
                  <p>
                    En su lugar, emplea almacenamiento local del navegador (<span className="font-mono">localStorage</span>) de forma estrictamente funcional para:
                  </p>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>Registrar tu consentimiento y preferencias de privacidad (<span className="font-mono">mecanos_privacy_consent_v1</span>).</li>
                    <li>Conservar notas técnicas locales guardadas por el usuario cuando habilitas esa opción.</li>
                    <li>Recordar preferencias locales de visualización como el Modo Noche.</li>
                  </ul>
                  <p>
                    Puedes revocar o borrar estos registros en cualquier momento desde la pestaña <strong>Derechos ARCO / Reclamos</strong> o desde la configuración de tu navegador.
                  </p>
                </div>
              )}

              {activeTab === 'arco' && (
                <div className="space-y-3 text-slate-700 dark:text-slate-300">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Derechos ARCO y Atención de Reclamos (Ley N° 29733 · Perú)
                  </h3>
                  <p>
                    Conforme a la Ley de Protección de Datos Personales del Perú (Ley N° 29733), tienes derecho de <strong>Acceso, Rectificación, Cancelación y Oposición (ARCO)</strong>. Dado que esta plataforma opera en modo local sin almacenar datos en servidores remotos, puedes ejercer la eliminación total de tus registros locales al instante desde aquí:
                  </p>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        Limpiar almacenamiento local del navegador
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Elimina preferencias y notas guardadas localmente en este dispositivo.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleClearStoredData}
                      className="btn-interactive inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/60 px-3 py-1.5 text-xs font-semibold text-rose-800 dark:text-rose-200 hover:bg-rose-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Borrar datos locales
                    </button>
                  </div>

                  {clearedNotice && (
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      Almacenamiento local eliminado correctamente en este navegador.
                    </p>
                  )}

                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Canal de Consultas, Derechos ARCO y Reclamos
                    </div>
                    <div>Responsable: MECANOS ELECTRIC SAC (create by mejia)</div>
                    <div>
                      Correo:{' '}
                      <a
                        href="mailto:anibalmejiacastillo07@gmail.com"
                        className="font-medium text-amber-800 dark:text-amber-400 hover:underline"
                      >
                        anibalmejiacastillo07@gmail.com
                      </a>
                    </div>
                    <div>TikTok: @anibalote7</div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 px-5 py-3 bg-slate-50/70 dark:bg-slate-950/40">
              <button
                type="button"
                onClick={handleEssentialOnly}
                className="btn-interactive rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
              >
                Solo esenciales
              </button>

              <div className="flex items-center gap-2">
                {activeTab === 'configurar' && (
                  <button
                    type="button"
                    onClick={handleSaveCustom}
                    className="btn-interactive rounded-lg bg-slate-900 dark:bg-slate-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                  >
                    Guardar configuración
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleAcceptAll}
                  className="btn-interactive inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" />
                  Aceptar preferencias
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </>
  );
};
