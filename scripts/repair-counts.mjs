
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, updateDoc, writeBatch } from 'firebase/firestore';

const firebaseConfig = {
    apiKey: "AIzaSyA_cBHtdO0EpTYjOEVqA_D4ZgG_oJEO_eg",
    authDomain: "miezeer-images-c23fd.firebaseapp.com",
    projectId: "miezeer-images-c23fd",
    storageBucket: "miezeer-images-c23fd.firebasestorage.app",
    messagingSenderId: "589039294526",
    appId: "1:589039294526:web:4433a9849a5722c463196f",
    measurementId: "G-YYJVSBEEHJ"
};

async function repairCounts() {
    console.log("🚀 Initializing Repair Script...");
    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);

    console.log("📥 Fetching data...");
    const [imagesSnap, videosSnap, eventsSnap, interviewsSnap, collectionsSnap] = await Promise.all([
        getDocs(collection(db, 'images')),
        getDocs(collection(db, 'videos')),
        getDocs(collection(db, 'events')),
        getDocs(collection(db, 'interviews')),
        getDocs(collection(db, 'collections'))
    ]);

    const imageEventMap = {};
    const videoInterviewMap = {};
    const collectionMap = {}; // Covers both images and videos

    imagesSnap.forEach(snap => {
        const data = snap.data();
        if (data.eventId) imageEventMap[data.eventId] = (imageEventMap[data.eventId] || 0) + 1;
        if (data.collectionId) collectionMap[data.collectionId] = (collectionMap[data.collectionId] || 0) + 1;
    });

    videosSnap.forEach(snap => {
        const data = snap.data();
        if (data.eventId) videoInterviewMap[data.eventId] = (videoInterviewMap[data.eventId] || 0) + 1;
        if (data.collectionId) collectionMap[data.collectionId] = (collectionMap[data.collectionId] || 0) + 1;
    });

    const batch = writeBatch(db);
    let updates = 0;

    console.log("\n🛠 Processing Events...");
    eventsSnap.forEach(snap => {
        const data = snap.data();
        const actual = imageEventMap[snap.id] || 0;
        if (data.imageCount !== actual) {
            console.log(`  [UPDATE] Event: ${data.title} (${snap.id}) | DB: ${data.imageCount} -> Actual: ${actual}`);
            batch.update(snap.ref, { imageCount: actual });
            updates++;
        }
    });

    console.log("\n🛠 Processing Interviews...");
    interviewsSnap.forEach(snap => {
        const data = snap.data();
        const actual = videoInterviewMap[snap.id] || 0;
        if (data.videoCount !== actual) {
            console.log(`  [UPDATE] Interview: ${data.title} (${snap.id}) | DB: ${data.videoCount} -> Actual: ${actual}`);
            batch.update(snap.ref, { videoCount: actual });
            updates++;
        }
    });

    console.log("\n🛠 Processing Collections...");
    collectionsSnap.forEach(snap => {
        const data = snap.data();
        const actual = collectionMap[snap.id] || 0;
        if (data.count !== actual) {
            console.log(`  [UPDATE] Collection: ${data.title} (${snap.id}) | DB: ${data.count} -> Actual: ${actual}`);
            batch.update(snap.ref, { count: actual });
            updates++;
        }
    });

    if (updates > 0) {
        console.log(`\n💾 Committing ${updates} updates...`);
        await batch.commit();
        console.log("✅ Repair complete!");
    } else {
        console.log("\n✨ Everything is already in sync!");
    }

    process.exit(0);
}

repairCounts().catch(console.error);
