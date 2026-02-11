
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
    console.log("Fetching images from miezeer-images-c23fd...");
    try {
        const snap = await getDocs(collection(db, "images"));
        console.log(`Found ${snap.size} images.`);
        if (snap.size > 0) {
            console.log("First 3 images:");
            snap.docs.slice(0, 3).forEach(doc => {
                const data = doc.data();
                console.log(`- ID: ${doc.id}, Title: ${data.title}, URL: ${data.url}, Optimized: ${data.optimizedUrl}`);
            });
        } else {
            console.log("Collection is empty.");
        }

        console.log("\nChecking other collections:");
        const eventsSnap = await getDocs(collection(db, "events"));
        console.log(`Events: ${eventsSnap.size}`);

    } catch (e) {
        console.error("Error fetching data:", e);
    }
}

check();
