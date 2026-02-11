/**
 * Database Cleanup Script
 * Removes all Unsplash URLs from Firebase Firestore
 * 
 * Run with: npx ts-node scripts/cleanup-unsplash.ts
 */

import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// Initialize Firebase Admin (you may need to set up a service account)
// Option 1: Use environment variable GOOGLE_APPLICATION_CREDENTIALS
// Option 2: Pass credentials directly
const app = initializeApp();
const db = getFirestore(app);

const COLLECTIONS_TO_CHECK = [
    'settings',
    'images',
    'videos',
    'events',
    'interviews',
    'collections',
    'subjects',
    'campaigns'
];

const FIELDS_TO_CHECK = [
    'heroImage',
    'eventsImage',
    'interviewsImage',
    'url',
    'optimizedUrl',
    'thumbnail',
    'coverImage',
    'avatar',
    'image',
    'mediaUrl'
];

async function cleanupUnsplashUrls() {
    console.log('🔍 Scanning database for Unsplash URLs...\n');

    let totalFound = 0;
    let totalCleaned = 0;

    for (const collectionName of COLLECTIONS_TO_CHECK) {
        console.log(`📁 Checking collection: ${collectionName}`);

        try {
            const snapshot = await db.collection(collectionName).get();

            for (const doc of snapshot.docs) {
                const data = doc.data();
                const updates: Record<string, string> = {};

                for (const field of FIELDS_TO_CHECK) {
                    const value = data[field];
                    if (typeof value === 'string' && value.includes('unsplash.com')) {
                        console.log(`  ⚠️  Found Unsplash URL in ${collectionName}/${doc.id}.${field}`);
                        console.log(`      URL: ${value.substring(0, 60)}...`);
                        updates[field] = ''; // Set to empty string
                        totalFound++;
                    }
                }

                if (Object.keys(updates).length > 0) {
                    await db.collection(collectionName).doc(doc.id).update(updates);
                    console.log(`  ✅ Cleaned ${Object.keys(updates).length} field(s) in ${doc.id}`);
                    totalCleaned++;
                }
            }
        } catch (err: any) {
            console.log(`  ⏭️  Skipped (error: ${err.message})`);
        }
    }

    console.log('\n--- SUMMARY ---');
    console.log(`Found: ${totalFound} Unsplash URLs`);
    console.log(`Cleaned: ${totalCleaned} documents`);
    console.log('✅ Database cleanup complete!');
}

cleanupUnsplashUrls().catch(console.error);
