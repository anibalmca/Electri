import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  Copy,
  ExternalLink,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  createGoogleKeepNote,
  deleteGoogleKeepNote,
  hasKeepScope,
  initWorkspaceAuth,
  KeepNoteItem,
  listGoogleKeepNotes,
  logoutWorkspace,
  signInWithGoogleForKeep,
} from '../utils/keepWorkspace';

interface KeepNotesModalProps {
  isOpen: boolean;
  onClose: () => void;
  draftNote: { title: string; body: string };
}

const LOCAL_NOTES_KEY = 'lumex_peru_saved_notes_v1';

export const KeepNotesModal: React.FC<KeepNotesModalProps> = ({
  isOpen,
  onClose,
  draftNote,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [keepAuthorized, setKeepAuthorized] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [requestEnterpriseKeep, setRequestEnterpriseKeep] = useState(false);

  const [keepNotes, setKeepNotes] = useState<KeepNoteItem[]>([]);
  const [localNotes, setLocalNotes] = useState<KeepNoteItem[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_NOTES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [loadingNotes, setLoadingNotes] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Mandatory confirmation dialog state for mutating/destructive Google Keep operations
  const [pendingAction, setPendingAction] = useState<
    | { type: 'create'; title: string; body: string }
    | { type: 'delete'; noteName: string; title: string }
    | null
  >(null);
  const [executingAction, setExecutingAction] = useState(false);

  useEffect(() => {
    const unsub = initWorkspaceAuth(
      (authedUser, _token, scopeGranted) => {
        setUser(authedUser);
        setNeedsAuth(false);
        setKeepAuthorized(scopeGranted);
      },
      () => {
        setUser(null);
        setNeedsAuth(true);
        setKeepAuthorized(false);
        setKeepNotes([]);
      }
    );
    return () => unsub();
  }, []);

  const persistLocalNotes = (notes: KeepNoteItem[]) => {
    setLocalNotes(notes);
    try {
      localStorage.setItem(LOCAL_NOTES_KEY, JSON.stringify(notes));
    } catch {
      // Ignore storage quota errors
    }
  };

  const loadKeepNotes = async () => {
    if (!hasKeepScope()) return;
    setLoadingNotes(true);
    setErrorMsg(null);
    try {
      const items = await listGoogleKeepNotes();
      setKeepNotes(items);
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          'No se pudieron obtener las notas de Google Keep. Recuerda que la API de Google Keep requiere una cuenta Google Workspace Enterprise con delegación.'
      );
    } finally {
      setLoadingNotes(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    setErrorMsg(null);
    try {
      const res = await signInWithGoogleForKeep(requestEnterpriseKeep);
      if (res) {
        setUser(res.user);
        setNeedsAuth(false);
        setKeepAuthorized(res.keepScopeGranted);
        if (res.keepScopeGranted) {
          await loadKeepNotes();
        }
      }
    } catch (err: any) {
      const raw = String(err?.message || err);
      if (raw.includes('invalid_scope') || raw.includes('keep')) {
        setErrorMsg(
          'Google rechazó el alcance de Google Keep para esta cuenta. La API oficial de Google Keep es exclusiva de cuentas Google Workspace Enterprise; puedes iniciar sesión sin la casilla Enterprise o copiar/guardar tus notas localmente.'
        );
      } else {
        setErrorMsg(raw || 'No se pudo completar el inicio de sesión con Google.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logoutWorkspace();
    setUser(null);
    setNeedsAuth(true);
    setKeepAuthorized(false);
    setKeepNotes([]);
  };

  const handleConfirmMutation = async () => {
    if (!pendingAction) return;
    setExecutingAction(true);
    setErrorMsg(null);
    try {
      if (pendingAction.type === 'create') {
        const created = await createGoogleKeepNote(
          pendingAction.title,
          pendingAction.body
        );
        setKeepNotes((prev) => [created, ...prev]);
      } else if (pendingAction.type === 'delete') {
        await deleteGoogleKeepNote(pendingAction.noteName);
        setKeepNotes((prev) => prev.filter((n) => n.name !== pendingAction.noteName));
      }
      setPendingAction(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error al actualizar datos en Google Keep.');
      setPendingAction(null);
    } finally {
      setExecutingAction(false);
    }
  };

  const handleSaveLocal = () => {
    const newNote: KeepNoteItem = {
      name: `local-${Date.now()}`,
      title: draftNote.title,
      bodyText: draftNote.body,
      createTime: new Date().toISOString(),
      source: 'local',
    };
    persistLocalNotes([newNote, ...localNotes]);
  };

  const handleCopyForKeep = async () => {
    try {
      await navigator.clipboard.writeText(`${draftNote.title}\n\n${draftNote.body}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg('No se pudo copiar al portapapeles.');
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Notas de cálculo y Google Keep"
    >
      <div className="relative w-full max-w-2xl max-h-[88vh] flex flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Notas de Cálculo y Google Keep
            </h2>
            <p className="text-xs text-slate-500">
              Guarda el detalle luminotécnico RNE EM.010 y circuito 220V en Google Keep o en tu historial local.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            aria-label="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Current Calculation Draft */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Resumen listo para guardar
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyForKeep}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copiar texto
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleSaveLocal}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Guardar en Notas Locales
                </button>
              </div>
            </div>
            <pre className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs font-mono text-slate-700 whitespace-pre-wrap">
              {draftNote.title}
              {'\n\n'}
              {draftNote.body}
            </pre>
          </div>

          <hr className="border-slate-200" />

          {/* Google Workspace Keep Connection */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Sincronización con Google Keep
                </h3>
                <p className="text-xs text-slate-500">
                  La API oficial <span className="font-mono">keep.googleapis.com</span> es exclusiva de cuentas Google Workspace Enterprise.
                </p>
              </div>
              {!needsAuth && user && (
                <div className="flex items-center gap-3 text-xs text-slate-600">
                  <span className="truncate max-w-[180px]">{user.email}</span>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 underline"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Salir
                  </button>
                </div>
              )}
            </div>

            {needsAuth ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={requestEnterpriseKeep}
                    onChange={(e) => setRequestEnterpriseKeep(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>
                    Solicitar permiso de API Google Keep (solo para cuentas{' '}
                    <strong>Google Workspace Enterprise</strong> con delegación de dominio; las cuentas personales <span className="font-mono">@gmail.com</span> deben dejar esta opción desmarcada).
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={isLoggingIn}
                    className="gsi-material-button"
                  >
                    <div className="gsi-material-button-state" />
                    <div className="gsi-material-button-content-wrapper">
                      <div className="gsi-material-button-icon">
                        <svg
                          version="1.1"
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 48 48"
                          style={{ display: 'block' }}
                        >
                          <path
                            fill="#EA4335"
                            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                          />
                          <path
                            fill="#4285F4"
                            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                          />
                          <path
                            fill="#34A853"
                            d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                          />
                        </svg>
                      </div>
                      <span className="gsi-material-button-contents">
                        {isLoggingIn ? 'Conectando...' : 'Sign in with Google'}
                      </span>
                    </div>
                  </button>

                  <a
                    href="https://keep.google.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 underline"
                  >
                    Abrir Google Keep web
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {keepAuthorized ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setPendingAction({
                          type: 'create',
                          title: draftNote.title,
                          body: draftNote.body,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-amber-800 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Crear nota en Google Keep
                    </button>
                    <button
                      type="button"
                      onClick={loadKeepNotes}
                      disabled={loadingNotes}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingNotes ? 'animate-spin' : ''}`} />
                      Actualizar notas Keep
                    </button>
                  </div>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Sesión iniciada como <strong>{user?.email}</strong>. Usa «Copiar texto» y pégalo en Google Keep web, o guarda abajo en tus Notas Locales.
                    </span>
                    <a
                      href="https://keep.google.com/"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-amber-800 hover:underline"
                    >
                      Ir a keep.google.com
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}

                {keepNotes.length > 0 && (
                  <div className="space-y-2">
                    {keepNotes.map((note) => (
                      <div
                        key={note.name}
                        className="rounded-lg border border-slate-200 p-3 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <h4 className="text-xs font-semibold text-slate-900 truncate">
                            {note.title}
                          </h4>
                          <p className="mt-1 text-xs text-slate-600 whitespace-pre-line line-clamp-3">
                            {note.bodyText}
                          </p>
                        </div>
                        {note.name && (
                          <button
                            type="button"
                            onClick={() =>
                              setPendingAction({
                                type: 'delete',
                                noteName: note.name!,
                                title: note.title,
                              })
                            }
                            className="p-1.5 text-slate-400 hover:text-rose-700 transition-colors"
                            title="Eliminar nota de Google Keep"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {errorMsg && (
              <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {errorMsg}
              </p>
            )}
          </div>

          <hr className="border-slate-200" />

          {/* Local Saved Notes */}
          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-2">
              Notas guardadas en este equipo ({localNotes.length})
            </h3>
            {localNotes.length === 0 ? (
              <p className="text-xs text-slate-500">
                Aún no has guardado notas locales. Haz clic en «Guardar en Notas Locales» arriba para conservar un cálculo.
              </p>
            ) : (
              <div className="space-y-2">
                {localNotes.map((note) => (
                  <div
                    key={note.name}
                    className="rounded-lg border border-slate-200 bg-white p-3 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-slate-900">{note.title}</span>
                        {note.createTime && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{new Date(note.createTime).toLocaleDateString('es-PE')}</span>
                          </>
                        )}
                      </div>
                      <pre className="mt-1.5 text-xs font-mono text-slate-600 whitespace-pre-wrap">
                        {note.bodyText}
                      </pre>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        persistLocalNotes(localNotes.filter((n) => n.name !== note.name))
                      }
                      className="p-1.5 text-slate-400 hover:text-rose-700 transition-colors shrink-0"
                      title="Eliminar nota local"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Mandatory Explicit Confirmation Dialog for Mutating Google Keep Operations */}
        {pendingAction && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-slate-900/50 p-4">
            <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-lg">
              <h4 className="text-base font-semibold text-slate-900">
                {pendingAction.type === 'create'
                  ? '¿Crear nota en tu cuenta de Google Keep?'
                  : '¿Eliminar nota de Google Keep?'}
              </h4>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                {pendingAction.type === 'create'
                  ? `Se creará una nueva nota en Google Keep titulada «${pendingAction.title}» con el resumen completo del cálculo luminotécnico y eléctrico.`
                  : `Esta acción eliminará permanentemente la nota «${pendingAction.title}» de tu cuenta de Google Keep y no se puede deshacer.`}
              </p>
              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  disabled={executingAction}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmMutation}
                  disabled={executingAction}
                  className={`rounded-lg px-3.5 py-2 text-xs font-medium text-white ${
                    pendingAction.type === 'delete'
                      ? 'bg-rose-700 hover:bg-rose-800'
                      : 'bg-slate-900 hover:bg-slate-800'
                  }`}
                >
                  {executingAction
                    ? 'Procesando...'
                    : pendingAction.type === 'delete'
                    ? 'Confirmar eliminación'
                    : 'Confirmar y crear nota'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
