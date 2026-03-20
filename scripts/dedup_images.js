// Dedup images in Firestore by URL within each event
// Keeps the FIRST occurrence (lowest createdAt), deletes the rest

const PROJECT_ID = 'miezeer-images-c23fd';
const API_KEY = 'AIzaSyA_cBHtdO0EpTYjOEVqA_D4ZgG_oJEO_eg';
const BASE_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

function getField(doc, fieldName) {
    const f = doc?.fields?.[fieldName];
    if (!f) return null;
    return f.stringValue ?? f.integerValue ?? f.booleanValue ?? null;
}

async function getAllImageDocs() {
    const results = [];
    let pageToken = null;

    do {
        const url = `${BASE_URL}/images?key=${API_KEY}&pageSize=300${pageToken ? `&pageToken=${pageToken}` : ''}`;
        const res = await fetch(url);
        const data = await res.json();
        if (data.documents) results.push(...data.documents);
        pageToken = data.nextPageToken || null;
    } while (pageToken);

    return results;
}

async function deleteDoc(docName) {
    const res = await fetch(`https://firestore.googleapis.com/v1/${docName}?key=${API_KEY}`, {
        method: 'DELETE'
    });
    return res.ok;
}

async function deduplicateImages() {
    console.log('Fetching all image documents from Firestore...');
    const allDocs = await getAllImageDocs();
    console.log(`Total image documents: ${allDocs.length}`);

    // Group by URL — primary dedup key
    const seenUrls = new Map(); // url -> first doc
    const toDelete = [];

    // Sort by createdAt ascending so we keep the oldest (original) version
    const sorted = allDocs.sort((a, b) => {
        const aTime = parseInt(getField(a, 'createdAt') || '0');
        const bTime = parseInt(getField(b, 'createdAt') || '0');
        return aTime - bTime;
    });

    for (const doc of sorted) {
        const url = getField(doc, 'url') || getField(doc, 'optimizedUrl');
        const docId = doc.name.split('/').pop();
        const eventId = getField(doc, 'eventId') || 'no-event';

        if (!url) continue;

        // Use eventId+url as the composite key so we only dedup within same event
        const key = `${eventId}::${url}`;

        if (seenUrls.has(key)) {
            toDelete.push({ name: doc.name, docId, url: url.substring(0, 60) + '...', eventId });
        } else {
            seenUrls.set(key, docId);
        }
    }

    console.log(`\nFound ${toDelete.length} duplicate image documents to remove.`);

    if (toDelete.length === 0) {
        console.log('✅ No duplicates found!');
        return;
    }

    let deletedCount = 0;
    for (const item of toDelete) {
        console.log(`Deleting duplicate: ${item.docId} (event: ${item.eventId})`);
        const ok = await deleteDoc(item.name);
        if (ok) {
            deletedCount++;
        } else {
            console.error(`  ❌ Failed to delete ${item.docId}`);
        }
    }

    console.log(`\n✅ Done! Deleted ${deletedCount} / ${toDelete.length} duplicate image documents.`);
    console.log(`Remaining unique images: ${allDocs.length - deletedCount}`);
}

deduplicateImages().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
