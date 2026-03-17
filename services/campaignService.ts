
import { getDb } from './firebase';
import { doc, getDoc, updateDoc, increment } from 'firebase/firestore';

export const CampaignService = {
    /**
     * Track an impression or click for an ad campaign via Firestore increment
     */
    track: async (campaignId: string, type: 'impression' | 'click'): Promise<void> => {
        const db = getDb();
        if (!db) return; // Silent fail tracking if db not ready

        try {
            const campaignRef = doc(db, 'campaigns', campaignId);

            const field = type === 'impression' ? 'impressions' : 'clicks';

            // Firestore atomic increment
            await updateDoc(campaignRef, {
                [field]: increment(1)
            });

        } catch (error) {
            console.error("Ad Tracking Error:", error);
        }
    }
};
