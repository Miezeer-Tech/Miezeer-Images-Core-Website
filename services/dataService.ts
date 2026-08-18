
import { getDb } from './firebase';
import {
    collection,
    getDocs,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    query,
    orderBy,
    getDoc,
    limit,
    where,
    onSnapshot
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
    'transactions': 'transactions',
    'claims': 'profile_claims'
};

/**
 * DataService handles communication with Firestore Database.
 */
export const DataService = {
    /**
     * Generic Fetch All from Firestore
     */
    getAll: async <T>(resource: string, limitCount?: number): Promise<T[]> => {
        const db = getDb();
        if (!db) return [];

        const colName = COLLECTION_MAP[resource] || resource;

        try {
            // For users and subjects, fetch all without sort to ensure we don't miss legacy records without createdAt
            if (resource === 'users' || resource === 'subjects') {
                const simpleQ = limitCount
                    ? query(collection(db, colName), limit(limitCount))
                    : collection(db, colName);

                const simpleSnap = await getDocs(simpleQ);
                const results: T[] = [];
                simpleSnap.forEach((doc) => {
                    results.push({ id: doc.id, ...doc.data() } as unknown as T);
                });
                // Sort in memory (Newest first)
                return results.sort((a: any, b: any) => (b.createdAt || 0) - (a.createdAt || 0));
            }

            // Determine the correct sorting field
            const sortField = resource === 'claims' ? 'submittedAt' : 'createdAt';

            // Firestore excludes documents missing the 'orderBy' field.
            // We try the sorted query first for the best UX.
            let q = query(collection(db, colName), orderBy(sortField, 'desc'));

            if (limitCount) {
                q = query(q, limit(limitCount));
            }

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
        const db = getDb();
        if (!db) throw new Error("Firebase not initialized");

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
        const db = getDb();
        if (!db) throw new Error("Firebase not initialized");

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
     * Delete using Firestore
     */
    delete: async (resource: string, id: string) => {
        const db = getDb();
        if (!db) throw new Error("Firebase not initialized");

        const colName = COLLECTION_MAP[resource] || resource;

        try {
            await deleteDoc(doc(db, colName, id));
            return { success: true };
        } catch (error) {
            console.error(`DataService Error [delete ${resource}]:`, error);
            throw error;
        }
    },

    /**
     * Query by specific field
     */
    getByField: async <T>(resource: string, field: string, value: string | number | boolean, operator: '==' | 'array-contains' = '=='): Promise<T[]> => {
        // Wait up to 3s for Firebase to initialize (fixes race condition on SSR-rewritten routes)
        let db = getDb();
        if (!db) {
            const { initializeFirebase } = await import('./firebase');
            await initializeFirebase();
            db = getDb();
        }
        if (!db) return [];

        const colName = COLLECTION_MAP[resource] || resource;
        try {
            const q = query(collection(db, colName), where(field, operator, value));
            const snapshot = await getDocs(q);
            const results: T[] = [];
            snapshot.forEach((doc) => {
                results.push({ id: doc.id, ...doc.data() } as unknown as T);
            });
            return results;
        } catch (error) {
            console.error(`DataService: Query failed for ${resource} where ${field} ${operator} ${value}`, error);
            return [];
        }
    },

    /**
     * Real-time subscription to a resource
     */
    subscribe: (resource: string, callback: (data: any[]) => void, limitCount?: number) => {
        const db = getDb();
        if (!db) return () => { };

        const colName = COLLECTION_MAP[resource] || resource;
        let q;

        if (resource === 'users' || resource === 'subjects') {
            // For users and subjects, don't use orderBy by default as it filters out records missing the createdAt field
            q = limitCount
                ? query(collection(db, colName), limit(limitCount))
                : query(collection(db, colName));
        } else {
            const sortField = resource === 'claims' ? 'submittedAt' : 'createdAt';
            q = query(collection(db, colName), orderBy(sortField, 'desc'));
            if (limitCount) {
                q = query(q, limit(limitCount));
            }
        }

        return onSnapshot(q, (snapshot) => {
            const results: any[] = [];
            snapshot.forEach((doc) => {
                results.push({ id: doc.id, ...doc.data() });
            });
            callback(results);
        }, (error) => {
            console.error(`DataService Subscribe Error [${resource}]:`, error);
        });
    }
};
