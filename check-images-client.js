
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";

const firebaseConfig = {
    apiKey: "AIzaSyA_cBHtdO0EpTYjOEVqA_D4ZgG_oJEO_eg",
    authDomain: "miezeer-images-c23fd.firebaseapp.com",
    projectId: "miezeer-images-c23fd",
    storageBucket: "miezeer-images-c23fd.firebasestorage.app",
    messagingSenderId: "589039294526",
    appId: "1:589039294526:web:4433a9849a5722c463196f",
    measurementId: "G-YYJVSBEEHJ"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function check() {
    console.log("Fetching events...");
    try {
        const eventsSnap = await getDocs(collection(db, "events"));
        const events = eventsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

        const malikEvent = events.find(e => e.title && e.title.includes("Malik"));

        if (malikEvent) {
            console.log(`\nFound Event: "${malikEvent.title}"`);
            console.log(`Event ID: ${malikEvent.id}`);
            console.log(`Reported Image Count: ${malikEvent.imageCount}`);

            console.log("\nFetching images linked to this event...");
            const imagesSnap = await getDocs(collection(db, "images"));
            const allImages = imagesSnap.docs.map(d => ({ id: d.id, ...d.data() }));

            const linkedImages = allImages.filter(img => img.eventId === malikEvent.id);
            console.log(`Found ${linkedImages.length} images linked to event ${malikEvent.id}`);

            if (linkedImages.length < 10) {
                console.log("\nFirst few linked images:");
                linkedImages.forEach(img => console.log(`- ${img.id}: ${img.title} (${img.url})`));

                console.log("\nSearching for unlinked images with matching keywords...");
                const potentialMatches = allImages.filter(img =>
                    (img.title && img.title.toLowerCase().includes("malik")) ||
                    (img.category && img.category.toLowerCase().includes("event"))
                ).slice(0, 10);

                console.log(`Found ${potentialMatches.length} potential matches (by keyword):`);
                potentialMatches.forEach(img => console.log(`- ${img.id}: ${img.title} (EventID: ${img.eventId})`));
            }

        } else {
            console.log("Malik Yusef event not found.");
        }

    } catch (e) {
        console.error("Error fetching data:", e);
    }
}

check();
