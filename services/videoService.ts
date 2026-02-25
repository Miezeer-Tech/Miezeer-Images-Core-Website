
import { getDb } from './firebase';
import { collection, query, where, orderBy, getDocs } from 'firebase/firestore';
import { GalleryVideo } from '../types';

export const VideoService = {
    getVideos: async (category?: string, search?: string, sort?: string): Promise<GalleryVideo[]> => {

        const constraints: any[] = [];
        let performClientSort = false;

        if (category && category !== 'All') {
            constraints.push(where('category', '==', category));
            // Firestore requires a composite index if we filter by one field and sort by another.
            // To prevent errors without manual index creation, we skip server-side sorting here and do it in memory.
            performClientSort = true;
        } else {
            // If no category filter (or 'All'), we can safely sort by createdAt on the server
            if (sort === 'Oldest') {
                constraints.push(orderBy('createdAt', 'asc'));
            } else {
                constraints.push(orderBy('createdAt', 'desc'));
            }
        }

        // Note: Firestore does not support 'ILike' text search natively.
        const db = getDb();
        if (!db) return [];

        const q = query(collection(db, 'videos'), ...constraints);
        const interviewsSnap = await getDocs(collection(db, 'interviews'));
        const interviewIds = new Set(interviewsSnap.docs.map(doc => doc.id));

        try {
            const snapshot = await getDocs(q);
            let results: GalleryVideo[] = [];

            snapshot.forEach((doc) => {
                const data = doc.data() as GalleryVideo;

                // CRITICAL: Explicitly exclude videos associated with interviews
                if (data.eventId && interviewIds.has(data.eventId)) return;

                // Exclude interviews from general "All" view based on category if still present
                if ((!category || category === 'All') && data.category === 'Interview') return;

                results.push({ id: doc.id, ...data } as GalleryVideo);
            });

            // Client-side text search (Firestore limitation workaround)
            if (search) {
                const lowerSearch = search.toLowerCase();
                results = results.filter(v =>
                    v.title.toLowerCase().includes(lowerSearch) ||
                    (v.description && v.description.toLowerCase().includes(lowerSearch))
                );
            }

            // Apply sort if we couldn't do it on the server
            if (performClientSort) {
                results.sort((a, b) => {
                    const dateA = a.createdAt || 0;
                    const dateB = b.createdAt || 0;
                    return sort === 'Oldest' ? dateA - dateB : dateB - dateA;
                });
            }

            return results;

        } catch (error) {
            console.error("Video Fetch Error:", error);
            return [];
        }
    }
};
