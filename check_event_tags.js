
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

try {
    initializeApp();
} catch (e) {
    if (e.code !== 'app/duplicate-app') console.error(e);
}

const db = getFirestore();

async function checkEventSchema() {
    console.log("Fetching one event...");
    try {
        const snapshot = await db.collection('events').limit(1).get();
        if (snapshot.empty) {
            console.log("No events found.");
            return;
        }

        snapshot.forEach(doc => {
            console.log("Event ID:", doc.id);
            console.log("Data:", JSON.stringify(doc.data(), null, 2));
        });
    } catch (e) {
        console.error("Error fetching event:", e);
    }
}

checkEventSchema();
