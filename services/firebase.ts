// @ts-ignore -- Fix for module resolution issues
import { initializeApp, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';

// Your web app's Firebase configuration
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
};

// Singleton instances — Auth, Storage, Analytics are lazy-loaded on demand
let app: FirebaseApp | undefined;
let db: Firestore | undefined;

// --- Core Init: Only initializes App + Firestore (fast, no Auth/Storage overhead) ---
export const initializeFirebase = async () => {
  if (app) return { app, db: db! };

  app = initializeApp(firebaseConfig);
  db = getFirestore(app);

  return { app, db };
};

// --- Lazy Auth: Only loaded when user auth is actually needed ---
let authInstance: any;
let authModule: any;

export const getAuthLazy = async () => {
  if (authInstance) return authInstance;
  if (!app) await initializeFirebase();
  authModule = await import('firebase/auth');
  authInstance = authModule.getAuth(app!);
  return authInstance;
};

// Re-export auth functions lazily (consumers should use getAuthLazy first)
export const onAuthStateChanged = async (auth: any, callback: any) => {
  if (!authModule) authModule = await import('firebase/auth');
  return authModule.onAuthStateChanged(auth, callback);
};

export const createUserWithEmailAndPassword = async (auth: any, email: string, password: string) => {
  if (!authModule) authModule = await import('firebase/auth');
  return authModule.createUserWithEmailAndPassword(auth, email, password);
};

export const signInWithEmailAndPassword = async (auth: any, email: string, password: string) => {
  if (!authModule) authModule = await import('firebase/auth');
  return authModule.signInWithEmailAndPassword(auth, email, password);
};

export const signInAnonymously = async (auth: any) => {
  if (!authModule) authModule = await import('firebase/auth');
  return authModule.signInAnonymously(auth);
};

export const sendPasswordResetEmail = async (auth: any, email: string) => {
  if (!authModule) authModule = await import('firebase/auth');
  return authModule.sendPasswordResetEmail(auth, email);
};

// --- Lazy Storage: Only loaded when uploads/downloads are needed ---
export const getStorageInstance = async () => {
  if (!app) await initializeFirebase();
  const { getStorage } = await import('firebase/storage');
  const storage = getStorage(app!);
  storage.maxUploadRetryTime = 300000;
  storage.maxOperationRetryTime = 120000;
  return storage;
};

/**
 * Uploads a file to Firebase Storage and returns the public download URL.
 */
export const uploadToFirebase = async (file: File, folder: 'images' | 'videos' | 'webp' = 'images', subfolder: string = ''): Promise<string> => {
  try {
    const { getStorage, ref, uploadBytes, getDownloadURL } = await import('firebase/storage');
    if (!app) await initializeFirebase();
    const storage = getStorage(app!);

    // Sanitize filename
    const fileExt = file.name.split('.').pop();
    const cleanName = file.name.replace(/[^a-zA-Z0-9]/g, '-');
    const fileName = `${Date.now()}-${cleanName}.${fileExt}`;

    // Construct path
    const fullPath = subfolder ? `${folder}/${subfolder}/${fileName}` : `${folder}/${fileName}`;
    const storageRef = ref(storage, fullPath);

    // Upload
    const snapshot = await uploadBytes(storageRef, file);

    // Get URL
    const downloadURL = await getDownloadURL(snapshot.ref);

    return downloadURL;
  } catch (error: any) {
    if (error.code === 'storage/retry-limit-exceeded') {
      throw new Error('Upload timed out. Please check your internet connection and try again.');
    }
    throw new Error(error.message || 'Failed to upload file to storage.');
  }
};

/**
 * Verifies connection to Firebase Storage
 */
export const checkStorageConnection = async (): Promise<{ connected: boolean; error?: string }> => {
  try {
    const { getStorage, ref, getMetadata } = await import('firebase/storage');
    if (!app) await initializeFirebase();
    const storage = getStorage(app!);
    const testRef = ref(storage, 'health_check_probe_' + Date.now());
    await getMetadata(testRef);
    return { connected: true };
  } catch (e: any) {
    if (e.code === 'storage/object-not-found' || e.code === 'storage/unauthorized') {
      return { connected: true };
    }
    return { connected: false, error: e.message || 'Connection failed' };
  }
};

// --- Lazy Analytics: Loaded in the background after page is interactive ---
let analyticsInstance: any;
export const getAnalyticsLazy = async () => {
  if (analyticsInstance) return analyticsInstance;
  if (!app) await initializeFirebase();
  const { getAnalytics } = await import('firebase/analytics');
  analyticsInstance = getAnalytics(app!);
  return analyticsInstance;
};

// Export getters for legacy compatibility
export const getDb = () => db;
export const getAuthInstance = () => authInstance;

export default app;