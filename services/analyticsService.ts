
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

            // Log detailed traffic entry
            const logRef = doc(db, 'traffic_log', `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);

            // Temporary session ID for better "Live Now" estimation
            let sessionId = sessionStorage.getItem('analytics_session_id');
            if (!sessionId) {
                sessionId = Math.random().toString(36).slice(2, 10);
                sessionStorage.setItem('analytics_session_id', sessionId);
            }

            await setDoc(logRef, {
                timestamp: Date.now(),
                createdAt: Date.now(), // Added for DataService sorting compatibility
                sessionId,
                referrer: document.referrer || 'direct',
                path: window.location.pathname,
                userAgent: navigator.userAgent,
                language: navigator.language
            });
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
     * Increment downloads for an asset and log the event
     */
    trackDownload: async (type: 'images' | 'videos', id: string) => {
        const db = getDb();
        if (!db) return;

        try {
            // 1. Increment total count on the asset
            const ref = doc(db, type, id);
            await updateDoc(ref, { downloads: increment(1) });

            // 2. Log the detailed event for admin overview
            // We fetch the asset details first to have a rich log
            const { getDoc } = await import('firebase/firestore');
            const snap = await getDoc(ref);
            if (snap.exists()) {
                const data = snap.data();
                const logRef = doc(db, 'downloads_log', `${id}_${Date.now()}`);
                await setDoc(logRef, {
                    assetId: id,
                    title: data.title || 'Untitled Asset',
                    thumbnail: type === 'images' ? data.optimizedUrl || data.url : data.thumbnail || '',
                    type: type === 'images' ? 'Image' : 'Video',
                    timestamp: Date.now(),
                    createdAt: Date.now() // Added for DataService sorting compatibility
                });
            } else {
                // Fallback for logging if snap doesn't exist yet (unlikely but safe)
                const logRef = doc(db, 'downloads_log', `fallback_${id}_${Date.now()}`);
                await setDoc(logRef, {
                    assetId: id,
                    title: 'Asset (Loading Details...)',
                    thumbnail: '',
                    type: type === 'images' ? 'Image' : 'Video',
                    timestamp: Date.now(),
                    createdAt: Date.now() // Added for DataService sorting compatibility
                });
            }
        } catch (e) {
            console.warn(`Could not track download for ${id}`, e);
        }
    }
};
