
import { getDb } from './firebase';
import { doc, updateDoc, increment, setDoc } from 'firebase/firestore';

export const AnalyticsService = {
    /**
     * Increment site-wide traffic
     */
    trackSiteView: async () => {
        const db = getDb();
        if (!db) return; // Silent fail if not ready (analytics is non-critical)

        try {
            const ref = doc(db, 'settings', 'global_stats');
            await updateDoc(ref, { totalSiteViews: increment(1) });
        } catch (e) {
            // If doc doesn't exist, create it
            const ref = doc(db, 'settings', 'global_stats');
            await setDoc(ref, { totalSiteViews: 1 }, { merge: true });
        }
    },

    /**
     * Increment views for a specific content item (Image, Video, Event, etc.)
     */
    trackView: async (collection: 'images' | 'videos' | 'events' | 'interviews', id: string) => {
        const db = getDb();
        if (!db) return;

        try {
            const ref = doc(db, collection, id);
            await updateDoc(ref, { views: increment(1) });
        } catch (e) {
            console.warn(`Could not track view for ${collection}/${id}`);
        }
    },

    /**
     * Increment downloads for an asset
     */
    trackDownload: async (type: 'images' | 'videos', id: string) => {
        const db = getDb();
        if (!db) return;

        try {
            const ref = doc(db, type, id);
            await updateDoc(ref, { downloads: increment(1) });
        } catch (e) {
            console.warn(`Could not track download for ${id}`);
        }
    }
};
