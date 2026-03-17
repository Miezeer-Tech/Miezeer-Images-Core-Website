import { getDb } from './firebase';
import { collection, addDoc } from 'firebase/firestore';

export const EmailService = {
    /**
     * Send an email to a user when their profile claim is approved.
     * Uses the Firebase "Trigger Email" extension pattern.
     */
    sendProfileApprovedEmail: async (to: string, userName: string) => {
        const db = getDb();
        if (!db) {
            console.error("EmailService: Firebase DB not initialized");
            return;
        }

        const emailContent = {
            to,
            message: {
                subject: `Your Profile on Miezeer Images has been Approved!`,
                html: `
                    <div style="font-family: sans-serif; line-height: 1.6; color: #333;">
                        <h2 style="color: #b187ff;">Hello ${userName},</h2>
                        <p>Your Profile on Miezeer Images has been <strong>Approved</strong>. You can now login and do the following if you choose:</p>
                        <ul style="list-style-type: none; padding-left: 0;">
                            <li>✅ Hide Images from your profile page.</li>
                            <li>✅ Add Icon Image to Profile.</li>
                            <li>✅ Rearrange images on your profile page.</li>
                            <li>✅ Add Bio</li>
                            <li>✅ Change Your Title.</li>
                            <li>✅ Change Your Name.</li>
                            <li>✅ Add a background Image.</li>
                            <li>✅ Download all Your Images at once.</li>
                        </ul>
                        <p style="margin-top: 24px;">Welcome to the Miezeer family!</p>
                        <hr style="border: 0; border-top: 1px solid #eee; margin: 24px 0;" />
                        <p style="font-size: 12px; color: #666;">This is an automated message from Miezeer Images.</p>
                    </div>
                `
            },
            createdAt: Date.now()
        };

        try {
            await addDoc(collection(db, 'mail'), emailContent);
            console.log(`Email notification queued for ${to}`);
        } catch (error) {
            console.error("EmailService: Failed to queue email", error);
            throw error;
        }
    }
};
