import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
try { initializeApp(); } catch (e) {}
const db = getFirestore();

async function checkUrl() {
    const images = await db.collection('images').get();
    for (const doc of images.docs) {
        const data = doc.data();
        if (data.title && data.title.includes('DSC00479')) {
            console.log("Found DSC00479:", data.url);
        }
    }
}
checkUrl().then(() => process.exit(0));
