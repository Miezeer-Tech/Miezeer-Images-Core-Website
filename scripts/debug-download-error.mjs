import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, where, getDocs } from 'firebase/firestore';

const firebaseConfig = {
    apiKey: "AIzaSyA_cBHtdO0EpTYjOEVqA_D4ZgG_oJEO_eg",
    authDomain: "miezeer-images-c23fd.firebaseapp.com",
    projectId: "miezeer-images-c23fd",
    storageBucket: "miezeer-images-c23fd.firebasestorage.app",
    messagingSenderId: "589039294526",
    appId: "1:589039294526:web:4433a9849a5722c463196f"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function findImage() {
    const qariaId = 'QcD0uAEgmghZFrAOvaJq';
    console.log(`\n🔍 Searching for DSC03634 tagged with Qaria Clark (${qariaId})...`);

    const imagesRef = collection(db, 'images');
    const qTagged = query(imagesRef, where('taggedSubjects', 'array-contains', qariaId));
    const taggedSnap = await getDocs(qTagged);

    taggedSnap.forEach(doc => {
        const data = doc.data();
        if ((data.title || '').includes('DSC03634')) {
            console.log(`\n✅ FOUND TARGET IMAGE: ${data.title} (${doc.id})`);
            console.log(JSON.stringify(data, null, 2));
        }
    });

    process.exit(0);
}

findImage().catch(console.error);
