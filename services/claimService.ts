
import { getDb } from './firebase';
import { collection, addDoc, getDocs, orderBy, query, doc, updateDoc, getDoc } from 'firebase/firestore';
import { ProfileClaim } from '../types';
import { EmailService } from './emailService';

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
     * Returns the user data object if a user was created/updated (on Approval), null otherwise.
     */
    updateStatus: async (claimId: string, status: 'Approved' | 'Rejected', subjectId: string): Promise<{ id: string; email: string; name: string; role: string; credits: number; status: string } | null> => {
        const db = getDb();
        if (!db) return null;

        const claimRef = doc(db, 'profile_claims', claimId);
        const claimSnap = await getDoc(claimRef);

        if (!claimSnap.exists()) return null;
        const claimData = claimSnap.data();

        await updateDoc(claimRef, { status, reviewedAt: new Date().toISOString() });

        if (status === 'Approved') {
            const subjectRef = doc(db, 'subjects', subjectId);
            const updatePayload: any = { isClaimed: true };

            // Determine user doc ID: use claimantId if logged in, otherwise generate from email
            const userId = claimData.claimantId || `claim_${(claimData.claimantEmail || '').replace(/[^a-zA-Z0-9]/g, '_')}`;
            updatePayload.ownerId = userId;

            const userRef = doc(db, 'users', userId);
            const userSnap = await getDoc(userRef);

            const userData = {
                email: claimData.claimantEmail || '',
                name: claimData.claimantName || '',
                role: 'Subject',
                credits: 0,
                status: 'Active',
                joinDate: new Date().toISOString(),
                createdAt: Date.now(),
                savedImageIds: []
            };

            if (userSnap.exists()) {
                // User exists — upgrade role to 'Subject'
                await updateDoc(userRef, { role: 'Subject' });
                const existingData = userSnap.data();
                await updateDoc(subjectRef, updatePayload);

                // Send Approval Email
                try {
                    await EmailService.sendProfileApprovedEmail(
                        existingData.email || claimData.claimantEmail || '',
                        existingData.name || claimData.claimantName || 'there'
                    );
                } catch (emailError) {
                    console.error("Failed to send approval email", emailError);
                }

                return {
                    id: userId,
                    email: existingData.email || userData.email,
                    name: existingData.name || userData.name,
                    role: 'Subject',
                    credits: existingData.credits ?? 0,
                    status: existingData.status || 'Active'
                };
            } else {
                // User doesn't exist yet — create a new user record
                const { setDoc } = await import('firebase/firestore');
                await setDoc(userRef, userData);
                await updateDoc(subjectRef, updatePayload);

                // Send Approval Email
                try {
                    await EmailService.sendProfileApprovedEmail(
                        claimData.claimantEmail || '',
                        claimData.claimantName || 'there'
                    );
                } catch (emailError) {
                    console.error("Failed to send approval email", emailError);
                }

                return {
                    id: userId,
                    email: userData.email,
                    name: userData.name,
                    role: 'Subject',
                    credits: 0,
                    status: 'Active'
                };
            }
        } else if (status === 'Rejected') {
            // Revocation logic: if setting to rejected, ensure subject is unclaimed
            const subjectRef = doc(db, 'subjects', subjectId);
            await updateDoc(subjectRef, {
                isClaimed: false,
                ownerId: null
            });
        }

        return null;
    }
};
