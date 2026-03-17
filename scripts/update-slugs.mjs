/**
 * One-time script to update all events and interviews in Firebase with URL-safe slugs
 * Run with: node scripts/update-slugs.mjs
 */

import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, updateDoc, doc } from 'firebase/firestore';

// Firebase config from the project
const firebaseConfig = {
    apiKey: "AIzaSyA_cBHtdO0EpTYjOEVqA_D4ZgG_oJEO_eg",
    authDomain: "miezeer-images-c23fd.firebaseapp.com",
    projectId: "miezeer-images-c23fd",
    storageBucket: "miezeer-images-c23fd.firebasestorage.app",
    messagingSenderId: "589039294526",
    appId: "1:589039294526:web:4433a9849a5722c463196f",
    measurementId: "G-YYJVSBEEHJ"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Generate URL-safe slug from title
const generateSlug = (title) => {
    return title
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
        .replace(/\s+/g, '-')          // Replace spaces with hyphens
        .replace(/-+/g, '-')           // Replace multiple hyphens with single
        .trim();
};

async function updateCollection(collectionName) {
    console.log(`\n📦 Updating ${collectionName}...`);

    const colRef = collection(db, collectionName);
    const snapshot = await getDocs(colRef);

    let updated = 0;
    let skipped = 0;

    for (const docSnap of snapshot.docs) {
        const data = docSnap.data();
        // Use title for events/interviews, name for subjects
        const titleOrName = data.title || data.name;

        if (!titleOrName) {
            console.log(`  ⚠️  Skipping ${docSnap.id} - no title/name`);
            skipped++;
            continue;
        }

        const newSlug = generateSlug(titleOrName);

        // Check if slug already exists and is correct
        if (data.slug === newSlug) {
            console.log(`  ✓ ${titleOrName} → already has correct slug`);
            skipped++;
            continue;
        }

        // Update the document with new slug
        const docRef = doc(db, collectionName, docSnap.id);
        await updateDoc(docRef, { slug: newSlug });

        console.log(`  ✅ ${titleOrName} → ${newSlug}`);
        updated++;
    }

    console.log(`\n📊 ${collectionName}: ${updated} updated, ${skipped} skipped`);
    return { updated, skipped };
}

async function main() {
    console.log('🚀 Starting slug update script...\n');
    console.log('='.repeat(50));

    try {
        const eventsResult = await updateCollection('events');
        const interviewsResult = await updateCollection('interviews');
        const subjectsResult = await updateCollection('subjects');

        console.log('\n' + '='.repeat(50));
        console.log('✅ COMPLETE!');
        console.log(`   Events: ${eventsResult.updated} updated`);
        console.log(`   Interviews: ${interviewsResult.updated} updated`);
        console.log(`   Subjects: ${subjectsResult.updated} updated`);
        console.log('='.repeat(50));

        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error);
        process.exit(1);
    }
}

main();
