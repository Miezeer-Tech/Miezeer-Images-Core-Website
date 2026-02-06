
import { db } from './firebase';
import { 
  collection, 
  getDocs, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  query, 
  orderBy,
  getDoc
} from 'firebase/firestore';

/**
 * Maps frontend resource names to Firestore Collection names.
 */
const COLLECTION_MAP: Record<string, string> = {
  'images': 'images',
  'events': 'events',
  'interviews': 'interviews',
  'collections': 'collections',
  'subjects': 'subjects',
  'campaigns': 'campaigns',
  'videos': 'videos',
  'users': 'users',
  'transactions': 'transactions'
};

/**
 * DataService handles communication with Firestore Database.
 */
export const DataService = {
    /**
     * Generic Fetch All from Firestore
     */
    getAll: async <T>(resource: string): Promise<T[]> => {
        const colName = COLLECTION_MAP[resource] || resource;
        
        try {
            // For users, fetch all without sort to ensure we don't miss legacy records without createdAt
            if (resource === 'users') {
                 const simpleQ = collection(db, colName);
                 const simpleSnap = await getDocs(simpleQ);
                 const results: T[] = [];
                 simpleSnap.forEach((doc) => {
                    results.push({ id: doc.id, ...doc.data() } as unknown as T);
                 });
                 // Sort in memory (Newest first)
                 return results.sort((a: any, b: any) => (b.createdAt || 0) - (a.createdAt || 0));
            }

            // Firestore excludes documents missing the 'orderBy' field.
            // We try the sorted query first for the best UX.
            const q = query(collection(db, colName), orderBy('createdAt', 'desc'));
            const querySnapshot = await getDocs(q);
            
            const results: T[] = [];
            querySnapshot.forEach((doc) => {
                results.push({ id: doc.id, ...doc.data() } as unknown as T);
            });

            // If we're fetching other resources and the result is empty, 
            // fallback to a non-ordered query just in case
            if (results.length === 0) {
                const fallbackSnap = await getDocs(collection(db, colName));
                const fallbackResults: T[] = [];
                fallbackSnap.forEach((doc) => {
                    fallbackResults.push({ id: doc.id, ...doc.data() } as unknown as T);
                });
                return fallbackResults;
            }
            
            return results;
        } catch (error) {
            console.warn(`DataService: Sorted fetch failed for ${resource}, falling back to simple fetch.`);
            try {
                 const simpleQ = collection(db, colName);
                 const simpleSnap = await getDocs(simpleQ);
                 const results: T[] = [];
                 simpleSnap.forEach((doc) => {
                    results.push({ id: doc.id, ...doc.data() } as unknown as T);
                 });
                 return results;
            } catch (retryError) {
                console.error("Retry failed", retryError);
                return [];
            }
        }
    },

    /**
     * Generic Create using Firestore
     */
    create: async (resource: string, payload: any) => {
        const colName = COLLECTION_MAP[resource] || resource;
        
        const dataToSave = {
            ...payload,
            createdAt: Date.now()
        };
        delete dataToSave.id;

        try {
            const docRef = await addDoc(collection(db, colName), dataToSave);
            return { id: docRef.id, ...dataToSave };
        } catch (error) {
            console.error(`DataService Error [create ${resource}]:`, error);
            throw error;
        }
    },

    /**
     * Generic Update using Firestore
     */
    update: async (resource: string, id: string, payload: any) => {
        const colName = COLLECTION_MAP[resource] || resource;
        
        try {
            const docRef = doc(db, colName, id);
            await updateDoc(docRef, payload);
            
            const snap = await getDoc(docRef);
            return { id: snap.id, ...snap.data() };
        } catch (error) {
            console.error(`DataService Error [update ${resource}]:`, error);
            throw error;
        }
    },

    /**
     * Generic Delete using Firestore
     */
    delete: async (resource: string, id: string) => {
        const colName = COLLECTION_MAP[resource] || resource;
        
        try {
            await deleteDoc(doc(db, colName, id));
            return { success: true };
        } catch (error) {
            console.error(`DataService Error [delete ${resource}]:`, error);
            throw error;
        }
    }
};
