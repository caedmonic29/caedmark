import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  DEFAULT_BILLBOARD_CONFIG,
  loadBillboardConfigCache,
  sanitizeBillboardConfig,
  saveBillboardConfigCache,
  type BillboardConfig,
} from '../config/billboardConfig';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';

const BILLBOARD_COLLECTION = 'billboard';
const BILLBOARD_DOC_ID = 'main';
export const ADMIN_OWNER_EMAIL = 'caedmonic29@gmail.com';

export interface AdminAuthState {
  uid: string | null;
  email: string | null;
  emailVerified: boolean;
  isVerifiedAdmin: boolean;
}

export function subscribeToAdminAuth(
  onChange: (state: AdminAuthState) => void,
): () => void {
  return onAuthStateChanged(auth, (user) => {
    const email = user?.email ?? null;
    const emailVerified = Boolean(user?.emailVerified);
    onChange({
      uid: user?.uid ?? null,
      email,
      emailVerified,
      isVerifiedAdmin: Boolean(user && emailVerified && email === ADMIN_OWNER_EMAIL),
    });
  });
}

export async function signInAdminWithGoogle(): Promise<AdminAuthState> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  const user = cred.user;
  const email = user.email ?? null;
  const emailVerified = Boolean(user.emailVerified);
  return {
    uid: user.uid,
    email,
    emailVerified,
    isVerifiedAdmin: Boolean(emailVerified && email === ADMIN_OWNER_EMAIL),
  };
}

export async function signOutAdminGoogle(): Promise<void> {
  await signOut(auth);
}

export function subscribeToBillboardConfig(
  onUpdate: (config: BillboardConfig, source: 'firestore' | 'default') => void,
): () => void {
  const docRef = doc(db, BILLBOARD_COLLECTION, BILLBOARD_DOC_ID);

  return onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        const cached = loadBillboardConfigCache();
        onUpdate(cached ?? DEFAULT_BILLBOARD_CONFIG, 'default');
        return;
      }

      const data = snapshot.data() as Partial<BillboardConfig>;
      const sanitized = sanitizeBillboardConfig(data);
      saveBillboardConfigCache(sanitized);
      onUpdate(sanitized, 'firestore');
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, `${BILLBOARD_COLLECTION}/${BILLBOARD_DOC_ID}`);
      } catch {
        // Fallback smoothly to cached/default config if offline or restricted
        onUpdate(loadBillboardConfigCache(), 'default');
      }
    },
  );
}

export async function saveBillboardConfigToFirestore(
  config: BillboardConfig,
): Promise<void> {
  const sanitized = sanitizeBillboardConfig(config);
  saveBillboardConfigCache(sanitized);

  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.email !== ADMIN_OWNER_EMAIL) {
    throw new Error('ADMIN_GOOGLE_AUTH_REQUIRED');
  }

  const docPath = `${BILLBOARD_COLLECTION}/${BILLBOARD_DOC_ID}`;
  try {
    await setDoc(doc(db, BILLBOARD_COLLECTION, BILLBOARD_DOC_ID), {
      welcomeMessage: sanitized.welcomeMessage,
      videos: sanitized.videos,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}
