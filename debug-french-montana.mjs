
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';

const firebaseConfig = {
    apiKey: "AIzaSyA_cBHtdO0EpTYjOEVqA_D4ZgG_oJEO_eg",
    authDomain: "miezeer-images-c23fd.firebaseapp.com",
    projectId: "miezeer-images-c23fd",
    storageBucket: "miezeer-images-c23fd.firebasestorage.app",
    messagingSenderId: "589039294526",
    appId: "1:589039294526:web:4433a9849a5722c463196f",
    measurementId: "G-YYJVSBEEHJ"
};

async function checkAllCounts() {
    console.log("Initializing Firebase...");
    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);

    console.log("Fetching all events...");
    const eventsSnap = await getDocs(collection(db, 'events'));
    const allEvents = [];
    eventsSnap.forEach(doc => allEvents.push({ id: doc.id, ...doc.data() }));

    console.log("Fetching all images for count verification (this might take a moment)...");
    const imagesSnap = await getDocs(collection(db, 'images'));
    const imageEventMap = {};

    imagesSnap.forEach(doc => {
        const data = doc.data();
        if (data.eventId) {
            imageEventMap[data.eventId] = (imageEventMap[data.eventId] || 0) + 1;
        }
    });

    console.log("\n--- Discrepancy Report ---");
    let discrepanciesFound = 0;
    allEvents.forEach(event => {
        const actualCount = imageEventMap[event.id] || 0;
        const dbCount = event.imageCount || 0;

        if (actualCount !== dbCount) {
            console.log(`Event: ${event.title}`);
            console.log(`  - ID: ${event.id}`);
            console.log(`  - DB Count: ${dbCount}`);
            console.log(`  - Actual Count: ${actualCount}`);
            console.log(`  - STATUS: OUT OF SYNC`);
            discrepanciesFound++;
        }
    });

    if (discrepanciesFound === 0) {
        console.log("All event counts are perfectly in sync!");
    } else {
        console.log(`\nFound ${discrepanciesFound} events with incorrect counts.`);
    }

    process.exit(0);
}

checkAllCounts().catch(console.error);
