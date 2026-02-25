// @ts-ignore -- Fix for module resolution issues
import { initializeApp, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL, getMetadata, FirebaseStorage } from 'firebase/storage';
// @ts-ignore -- Fix for module resolution issues with Firebase v9 Auth exports
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signInAnonymously, sendPasswordResetEmail, Auth } from 'firebase/auth';
import { getAnalytics, Analytics } from "firebase/analytics";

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

// Singleton instances
let app: FirebaseApp | undefined;
let db: Firestore | undefined;
let storage: FirebaseStorage | undefined;
let auth: Auth | undefined;
let analytics: Analytics | undefined;

// Lazy Initializer
export const initializeFirebase = async () => {
  if (app) return { app, db: db!, storage: storage!, auth: auth!, analytics: analytics! };

  app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  storage = getStorage(app);
  // Increase max upload retry time to 5 minutes
  storage.maxUploadRetryTime = 300000;
  storage.maxOperationRetryTime = 120000;

  auth = getAuth(app);
  analytics = getAnalytics(app);

  return { app, db, storage, auth, analytics };
};

// Re-export specific auth functions for convenience (only usable after init)
export {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInAnonymously,
  sendPasswordResetEmail
};

// Helper for lazy storage access
export const getStorageInstance = async () => {
  if (!storage) await initializeFirebase();
  return storage!;
};

/**
 * Uploads a file to Firebase Storage and returns the public download URL.
 */
export const uploadToFirebase = async (file: File, folder: 'images' | 'videos' | 'webp' = 'images', subfolder: string = ''): Promise<string> => {
  try {
    const { storage } = await initializeFirebase();

    // Sanitize filename
    const fileExt = file.name.split('.').pop();
    const cleanName = file.name.replace(/[^a-zA-Z0-9]/g, '-');
    const fileName = `${Date.now()}-${cleanName}.${fileExt}`;

    // Construct path
    const fullPath = subfolder ? `${folder}/${subfolder}/${fileName}` : `${folder}/${fileName}`;
    const storageRef = ref(storage, fullPath);

    console.log(`Uploading to Firebase Storage: ${fullPath}`);

    // Upload
    const snapshot = await uploadBytes(storageRef, file);
    console.log('Uploaded a blob or file!', snapshot);

    // Get URL
    const downloadURL = await getDownloadURL(snapshot.ref);
    console.log('File available at', downloadURL);

    return downloadURL;
  } catch (error: any) {
    console.error('Firebase Storage Upload Error:', error);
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
    const { storage } = await initializeFirebase();
    console.log("[System] Checking storage connection...");
    const testRef = ref(storage, 'health_check_probe_' + Date.now());
    await getMetadata(testRef);
    console.log("[System] Storage connection verified (File found).");
    return { connected: true };
  } catch (e: any) {
    if (e.code === 'storage/object-not-found' || e.code === 'storage/unauthorized') {
      console.log("[System] Storage connection verified (Server reachable).");
      return { connected: true };
    }
    console.error("[System] Storage Connection Check Failed:", e.code, e.message);
    return { connected: false, error: e.message || 'Connection failed' };
  }
};

// Export getters for legacy compatibility (should trigger init if accessed essentially)
// But practically, components should wait for auth state
export const getDb = () => db;
export const getAuthInstance = () => auth;

export default app;