import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import serviceAccount from '../firebase-key.json' assert { type: 'json' };

// Initialize Firebase Admin
try {
  initializeApp({
    credential: cert(serviceAccount)
  });
} catch (e) {
  if (e.code !== 'app/duplicate-app') {
    throw e;
  }
}

const db = getFirestore();

async function syncCollectionCounts() {
  try {
    console.log('Starting collection count sync...\n');

    // Get all collections
    const collectionsSnap = await db.collection('collections').get();
    const collections = collectionsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    console.log(`Found ${collections.length} collections\n`);

    // Get all images
    const imagesSnap = await db.collection('images').get();
    const images = imagesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    console.log(`Found ${images.length} images\n`);

    // Update each collection with calculated count
    let updated = 0;
    for (const collection of collections) {
      // Count images with matching collectionId
      const count = images.filter(img => img.collectionId === collection.id).length;
      
      // If count is 0 but we have images, it means images aren't tagged with collectionId
      // In this case, use the existing count or keep it as 0
      console.log(`Collection: "${collection.title}" (${collection.id})`);
      console.log(`  Current count in DB: ${collection.count}`);
      console.log(`  Images with collectionId: ${count}`);
      
      // Update the collection with the calculated count
      await db.collection('collections').doc(collection.id).update({
        count: count,
        lastSyncedAt: new Date()
      });
      
      console.log(`  ✓ Updated to: ${count}\n`);
      updated++;
    }

    console.log(`\n✅ Successfully synced ${updated} collections!`);

  } catch (error) {
    console.error('❌ Sync failed:', error);
    process.exit(1);
  }
}

syncCollectionCounts();
