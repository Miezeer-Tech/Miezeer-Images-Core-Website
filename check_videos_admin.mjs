import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

try { initializeApp(); } catch (e) {}
const db = getFirestore();

async function checkVideos() {
    try {
        const snapshot = await db.collection('videos').orderBy('createdAt', 'desc').limit(5).get();
        console.log(`Found ${snapshot.size} recent videos:`);
        snapshot.forEach(doc => {
            const data = doc.data();
            console.log(`ID: ${doc.id}`);
            console.log(`Title: ${data.title}`);
            console.log(`URL: ${data.url}`);
            console.log(`Category: ${data.category}`);
            console.log(`Event ID: ${data.eventId}`);
            console.log(`Collection ID: ${data.collectionId}`);
            console.log(`Thumbnail: ${data.thumbnail}`);
            console.log('---');
        });
    } catch (e) {
        console.error("Error fetching videos:", e);
    }
}
checkVideos().then(() => process.exit(0));
