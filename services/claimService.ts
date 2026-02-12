
import { getDb } from './firebase';
import { collection, addDoc, getDocs, orderBy, query, doc, updateDoc, getDoc } from 'firebase/firestore';
import { ProfileClaim } from '../types';

export const ClaimService = {
    /**
     * Submit a new profile claim
     */
    submitClaim: async (claimData: Omit<ProfileClaim, 'id' | 'status' | 'submittedAt'>): Promise<ProfileClaim> => {
        const db = getDb();
        if (!db) throw new Error("Firebase not initialized");

        const payload = {
            subjectId: claimData.subjectId,
            claimantId: claimData.claimantId || null,
            claimantName: claimData.claimantName,
            claimantEmail: claimData.claimantEmail,
            profileName: claimData.profileName,
            notes: claimData.notes,
            proofUrl: claimData.proofUrl,
            status: 'Pending',
            submittedAt: new Date().toISOString()
        };

        const docRef = await addDoc(collection(db, 'profile_claims'), payload);

        return {
            id: docRef.id,
            ...payload
        } as ProfileClaim;
    },

    /**
     * Get all claims (Admin)
     */
    getAllClaims: async (): Promise<ProfileClaim[]> => {
        const db = getDb();
        if (!db) return [];
        try {
            const q = query(collection(db, 'profile_claims'), orderBy('submittedAt', 'desc'));
            const snap = await getDocs(q);

            const claims: ProfileClaim[] = [];

            for (const d of snap.docs) {
                const data = d.data();

                // Use stored profileName or fetch if missing (fallback)
                let profileName = data.profileName || 'Unknown';

                if (profileName === 'Unknown' && data.subjectId) {
                    const subSnap = await getDoc(doc(db, 'subjects', data.subjectId));
                    if (subSnap.exists()) {
                        profileName = subSnap.data().name;
                    }
                }

                claims.push({
                    id: d.id,
                    subjectId: data.subjectId,
                    claimantId: data.claimantId,
                    claimantName: data.claimantName,
                    claimantEmail: data.claimantEmail,
                    profileName: profileName,
                    notes: data.notes,
                    proofUrl: data.proofUrl,
                    status: data.status,
                    submittedAt: data.submittedAt,
                });
            }

            return claims;
        } catch (error) {
            console.error("Get Claims Error", error);
            return [];
        }
    },

    /**
     * Update claim status
     */
    updateStatus: async (claimId: string, status: 'Approved' | 'Rejected', subjectId: string): Promise<void> => {
        const db = getDb();
        if (!db) return;

        const claimRef = doc(db, 'profile_claims', claimId);
        const claimSnap = await getDoc(claimRef);

        if (!claimSnap.exists()) return;
        const claimData = claimSnap.data();

        await updateDoc(claimRef, { status, reviewedAt: new Date().toISOString() });

        if (status === 'Approved') {
            const subjectRef = doc(db, 'subjects', subjectId);
            const updatePayload: any = { isClaimed: true };

            // Hand over ownership to the claimant user account
            if (claimData.claimantId) {
                updatePayload.ownerId = claimData.claimantId;

                // Update claimant role to 'Subject' in users collection
                const userRef = doc(db, 'users', claimData.claimantId);
                const userSnap = await getDoc(userRef);
                if (userSnap.exists()) {
                    await updateDoc(userRef, { role: 'Subject' });
                }
            }

            await updateDoc(subjectRef, updatePayload);
        } else if (status === 'Rejected') {
            // Revocation logic: if setting to rejected, ensure subject is unclaimed
            const subjectRef = doc(db, 'subjects', subjectId);
            await updateDoc(subjectRef, {
                isClaimed: false,
                ownerId: null
            });
        }
    }
};
