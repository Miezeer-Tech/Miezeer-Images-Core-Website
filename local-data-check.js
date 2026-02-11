
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// Initialize with default credentials (should work if gcloud auth is set, otherwise might need key)
// Assuming user uses default creds or I can try with no-arg init which picks up ADC
try {
    initializeApp();
} catch (e) {
    if (e.code !== 'app/duplicate-app') console.error(e);
}

const db = getFirestore();

async function checkCollections() {
    const collections = ['images', 'videos', 'events', 'campaigns', 'subjects', 'users'];
    console.log("Checking Firestore Collections...");

    for (const colName of collections) {
        try {
            const snapshot = await db.collection(colName).count().get();
            console.log(`${colName}: ${snapshot.data().count} documents`);
        } catch (e) {
            console.error(`Error checking ${colName}:`, e.message);
        }
    }
}

checkCollections();
