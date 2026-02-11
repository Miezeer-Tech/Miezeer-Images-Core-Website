
import { getDb } from './firebase';
import { doc, getDoc, updateDoc, collection, addDoc, query, where, getDocs, deleteDoc } from 'firebase/firestore';
import { User, GalleryImage, GalleryVideo } from '../types';

export const UserService = {
    /**
     * Purchase (Add) Credits to a user's account
     */
    addCredits: async (userId: string, amount: number, cost: number): Promise<User> => {
        const db = getDb();
        if (!db) throw new Error("Firebase not initialized");
        try {
            const userRef = doc(db, 'users', userId);
            const userSnap = await getDoc(userRef);

            if (!userSnap.exists()) throw new Error("User not found");
            const userData = userSnap.data();

            const newCredits = (userData.credits || 0) + amount;

            await updateDoc(userRef, { credits: newCredits });

            // Log Transaction
            await addDoc(collection(db, 'transactions'), {
                itemId: userId,
                itemType: 'Credit Pack',
                buyerEmail: userData.email,
                amount: cost,
                status: 'Completed',
                paymentMethod: 'Credit Card',
                createdAt: Date.now()
            });

            return { id: userId, ...userData, credits: newCredits } as User;
        } catch (error) {
            console.error("UserService: Add Credits Failed", error);
            throw error;
        }
    },

    /**
     * Spend (Deduct) Credits for items
     */
    spendCredits: async (userId: string, amount: number, items: any[]): Promise<User> => {
        const db = getDb();
        if (!db) throw new Error("Firebase not initialized");
        try {
            const userRef = doc(db, 'users', userId);
            const userSnap = await getDoc(userRef);

            if (!userSnap.exists()) throw new Error("User not found");
            const userData = userSnap.data();

            if ((userData.credits || 0) < amount) throw new Error("Insufficient credits");

            const newCredits = userData.credits - amount;

            await updateDoc(userRef, { credits: newCredits });

            // Log purchases
            const batchPromises = items.map(item =>
                addDoc(collection(db, 'transactions'), {
                    itemId: item.id,
                    itemType: item.duration ? 'Video' : 'Image',
                    buyerEmail: userData.email,
                    amount: item.eventId ? 1 : (item.price || 1),
                    status: 'Completed',
                    paymentMethod: 'Credits',
                    createdAt: Date.now()
                })
            );
            await Promise.all(batchPromises);

            return { id: userId, ...userData, credits: newCredits } as User;
        } catch (error) {
            console.error("UserService: Spend Credits Failed", error);
            throw error;
        }
    },

    /**
     * Get items purchased by the user
     */
    getPurchasedAssets: async (userId: string): Promise<(GalleryImage | GalleryVideo)[]> => {
        const db = getDb();
        if (!db) return [];
        try {
            const userSnap = await getDoc(doc(db, 'users', userId));
            if (!userSnap.exists()) return [];
            const userData = userSnap.data();

            const q = query(
                collection(db, 'transactions'),
                where('buyerEmail', '==', userData.email),
                where('status', '==', 'Completed')
            );
            const txSnap = await getDocs(q);

            const transactions: any[] = [];
            txSnap.forEach(d => transactions.push(d.data()));

            if (transactions.length === 0) return [];

            const imageIds = transactions.filter(t => t.itemType === 'Image').map(t => t.itemId);
            const videoIds = transactions.filter(t => t.itemType === 'Video').map(t => t.itemId);

            const assets: (GalleryImage | GalleryVideo)[] = [];

            // Firestore 'in' query supports up to 10 items. For simplicity in this demo, we loop fetch if needed, 
            // or fetch all and filter in memory if dataset is small. 
            // Here we'll do simple fetches assuming small batches.

            if (imageIds.length > 0) {
                // Fetching via IDs in Firestore usually requires document references or batch get.
                // Simplified: Fetch all images (which is cached) or query using 'in' (batches of 10)
                // For 'surgical' code: iterate for now or use `where('id', 'in', ...)`

                // Chunking for 'in' query limitation of 10
                for (let i = 0; i < imageIds.length; i += 10) {
                    const chunk = imageIds.slice(i, i + 10);
                    const imgQ = query(collection(db, 'images'), where('__name__', 'in', chunk)); // __name__ is doc ID
                    const imgSnap = await getDocs(imgQ);
                    imgSnap.forEach(d => assets.push({ id: d.id, ...d.data() } as GalleryImage));
                }
            }

            if (videoIds.length > 0) {
                for (let i = 0; i < videoIds.length; i += 10) {
                    const chunk = videoIds.slice(i, i + 10);
                    const vidQ = query(collection(db, 'videos'), where('__name__', 'in', chunk));
                    const vidSnap = await getDocs(vidQ);
                    vidSnap.forEach(d => assets.push({ id: d.id, ...d.data() } as GalleryVideo));
                }
            }

            return assets;

        } catch (error) {
            console.error("UserService: Get Purchases Failed", error);
            return [];
        }
    },

    getSavedItems: async (userId: string): Promise<string[]> => {
        const db = getDb();
        if (!db) return [];
        try {
            const q = query(collection(db, 'saved_items'), where('userId', '==', userId));
            const snap = await getDocs(q);
            const ids: string[] = [];
            snap.forEach(d => ids.push(d.data().itemId));
            return ids;
        } catch (error) {
            console.error("UserService: Get Saved Items Failed", error);
            return [];
        }
    },

    saveItem: async (userId: string, itemId: string): Promise<void> => {
        const db = getDb();
        if (!db) return;
        // Check existence first to prevent dupes (or use setDoc with composite ID)
        const q = query(collection(db, 'saved_items'), where('userId', '==', userId), where('itemId', '==', itemId));
        const snap = await getDocs(q);
        if (snap.empty) {
            await addDoc(collection(db, 'saved_items'), { userId, itemId, createdAt: Date.now() });
        }
    },

    unsaveItem: async (userId: string, itemId: string): Promise<void> => {
        const db = getDb();
        if (!db) return;
        const q = query(collection(db, 'saved_items'), where('userId', '==', userId), where('itemId', '==', itemId));
        const snap = await getDocs(q);
        snap.forEach(async (d) => {
            await deleteDoc(d.ref);
        });
    }
};
