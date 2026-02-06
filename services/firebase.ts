// @ts-ignore -- Fix for module resolution issues
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL, getMetadata } from 'firebase/storage';
// @ts-ignore -- Fix for module resolution issues with Firebase v9 Auth exports
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signInAnonymously } from 'firebase/auth';

// Your web app's Firebase configuration
export const firebaseConfig = {
  apiKey: "AIzaSyA_cBHtdO0EpTYjOEVqA_D4ZgG_oJEO_eg",
  authDomain: "miezeer-images-c23fd.firebaseapp.com", 
  projectId: "miezeer-images-c23fd",
  storageBucket: "miezeer-images-c23fd.firebasestorage.app",
  messagingSenderId: "589039294526",
  appId: "1:589039294526:web:4433a9849a5722c463196f",
  measurementId: "G-YYJVSBEEHJ"
};

// Initialize Firebase
// @ts-ignore -- Fix for module resolution issues with Firebase v9 App exports
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const storage = getStorage(app);

// Increase max upload retry time to 5 minutes (300,000 ms) to prevent timeout errors on slow connections
storage.maxUploadRetryTime = 300000; 
storage.maxOperationRetryTime = 120000;

export const auth = getAuth(app);

// Export auth functions for use in components
export { 
  onAuthStateChanged, 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signInAnonymously 
};

/**
 * Uploads a file to Firebase Storage and returns the public download URL.
 * @param file The file object to upload
 * @param folder 'images', 'videos', or 'webp' (acts as the bucket)
 * @param subfolder Optional subfolder path
 */
export const uploadToFirebase = async (file: File, folder: 'images' | 'videos' | 'webp' = 'images', subfolder: string = ''): Promise<string> => {
  try {
    // Sanitize filename
    const fileExt = file.name.split('.').pop();
    const cleanName = file.name.replace(/[^a-zA-Z0-9]/g, '-');
    const fileName = `${Date.now()}-${cleanName}.${fileExt}`;
    
    // Construct path
    // If folder is 'webp', we treat it as a distinct root container for optimized assets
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
        console.log("[System] Checking storage connection...");
        // Attempt to access a root path reference. 
        // We check metadata for a likely non-existent file to test connectivity.
        // 'object-not-found' means we successfully talked to the server.
        // Using a unique path prevents caching false positives
        const testRef = ref(storage, 'health_check_probe_' + Date.now());
        await getMetadata(testRef);
        console.log("[System] Storage connection verified (File found).");
        return { connected: true };
    } catch (e: any) {
        // These codes imply successful communication with the server, just the file logic failed
        if (e.code === 'storage/object-not-found' || e.code === 'storage/unauthorized') {
            console.log("[System] Storage connection verified (Server reachable).");
            return { connected: true };
        }
        console.error("[System] Storage Connection Check Failed:", e.code, e.message);
        return { connected: false, error: e.message || 'Connection failed' };
    }
};

export default app;