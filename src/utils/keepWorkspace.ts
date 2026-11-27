import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

export const KEEP_SCOPE = 'https://www.googleapis.com/auth/keep';

export interface KeepNoteItem {
  name?: string;
  title: string;
  bodyText: string;
  createTime?: string;
  updateTime?: string;
  source: 'google_keep' | 'local';
}

// Strictly in-memory token cache (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
let cachedKeepScopeGranted = false;
let isSigningIn = false;

export const initWorkspaceAuth = (
  onAuthSuccess?: (user: User, token: string, keepScopeGranted: boolean) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken, cachedKeepScopeGranted);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        cachedKeepScopeGranted = false;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      cachedKeepScopeGranted = false;
      onAuthFailure?.();
    }
  });
};

export const signInWithGoogleForKeep = async (
  requestKeepEnterpriseScope: boolean
): Promise<{
  user: User;
  accessToken: string;
  keepScopeGranted: boolean;
} | null> => {
  const provider = new GoogleAuthProvider();
  if (requestKeepEnterpriseScope) {
    provider.addScope(KEEP_SCOPE);
  }
  provider.setCustomParameters({ prompt: 'select_account' });

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('No se pudo obtener el token de acceso de Google.');
    }

    cachedAccessToken = credential.accessToken;
    cachedKeepScopeGranted = requestKeepEnterpriseScope;
    return {
      user: result.user,
      accessToken: cachedAccessToken,
      keepScopeGranted: cachedKeepScopeGranted,
    };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const hasKeepScope = (): boolean => cachedKeepScopeGranted;

export const logoutWorkspace = async () => {
  await auth.signOut();
  cachedAccessToken = null;
  cachedKeepScopeGranted = false;
};

function extractNoteBodyText(rawNote: any): string {
  if (rawNote?.body?.text?.text) {
    return String(rawNote.body.text.text);
  }
  if (Array.isArray(rawNote?.body?.list?.listItems)) {
    return rawNote.body.list.listItems
      .map((item: any) => `${item.checked ? '[x]' : '[ ]'} ${item.text?.text ?? ''}`)
      .join('\n');
  }
  return '';
}

export async function listGoogleKeepNotes(): Promise<KeepNoteItem[]> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('AUTH_REQUIRED');
  }

  const res = await fetch('https://keep.googleapis.com/v1/notes?pageSize=20', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    const errPayload = await res.json().catch(() => ({}));
    const msg =
      errPayload?.error?.message ||
      `Error HTTP ${res.status} al consultar Google Keep.`;
    throw new Error(msg);
  }

  const data = await res.json();
  const notes = Array.isArray(data?.notes) ? data.notes : [];
  return notes.map((n: any) => ({
    name: n.name,
    title: n.title || 'Nota sin título',
    bodyText: extractNoteBodyText(n),
    createTime: n.createTime,
    updateTime: n.updateTime,
    source: 'google_keep' as const,
  }));
}

export async function createGoogleKeepNote(
  title: string,
  bodyText: string
): Promise<KeepNoteItem> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('AUTH_REQUIRED');
  }

  const res = await fetch('https://keep.googleapis.com/v1/notes', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title,
      body: {
        text: {
          text: bodyText,
        },
      },
    }),
  });

  if (!res.ok) {
    const errPayload = await res.json().catch(() => ({}));
    const msg =
      errPayload?.error?.message ||
      `Error HTTP ${res.status} al crear nota en Google Keep.`;
    throw new Error(msg);
  }

  const created = await res.json();
  return {
    name: created.name,
    title: created.title || title,
    bodyText: extractNoteBodyText(created) || bodyText,
    createTime: created.createTime,
    updateTime: created.updateTime,
    source: 'google_keep',
  };
}

export async function deleteGoogleKeepNote(noteName: string): Promise<void> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('AUTH_REQUIRED');
  }

  const normalizedPath = noteName.startsWith('notes/')
    ? noteName
    : `notes/${noteName}`;

  const res = await fetch(`https://keep.googleapis.com/v1/${normalizedPath}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    const errPayload = await res.json().catch(() => ({}));
    const msg =
      errPayload?.error?.message ||
      `Error HTTP ${res.status} al eliminar nota en Google Keep.`;
    throw new Error(msg);
  }
}
