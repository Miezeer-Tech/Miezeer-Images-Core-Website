// Avatar Backfill via Firebase REST API
// Uses API key + Firebase CLI token - no service account needed

const PROJECT_ID = 'miezeer-images-c23fd';
const API_KEY = 'AIzaSyA_cBHtdO0EpTYjOEVqA_D4ZgG_oJEO_eg';
const BASE_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

async function firestoreGet(path, params = '') {
    const res = await fetch(`${BASE_URL}/${path}?key=${API_KEY}${params}`);
    if (!res.ok) throw new Error(`GET ${path} failed: ${res.status} ${await res.text()}`);
    return res.json();
}

async function firestoreQuery(collection, field, value) {
    const body = {
        structuredQuery: {
            from: [{ collectionId: collection }],
            where: {
                fieldFilter: {
                    field: { fieldPath: field },
                    op: 'ARRAY_CONTAINS',
                    value: { stringValue: value }
                }
            },
            limit: 1
        }
    };
    const res = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents:runQuery?key=${API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error(`Query failed: ${res.status} ${await res.text()}`);
    return res.json();
}

async function firestorePatch(docPath, fields) {
    const updateMask = Object.keys(fields).map(f => `updateMask.fieldPaths=${encodeURIComponent(f)}`).join('&');
    
    const body = {
        fields: Object.fromEntries(
            Object.entries(fields).map(([k, v]) => [k, { stringValue: v }])
        )
    };

    const res = await fetch(`${BASE_URL}/${docPath}?key=${API_KEY}&${updateMask}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error(`PATCH failed: ${res.status} ${await res.text()}`);
    return res.json();
}

function getField(doc, fieldName) {
    const f = doc?.fields?.[fieldName];
    return f?.stringValue || f?.booleanValue || null;
}

async function getAllSubjects() {
    const results = [];
    let pageToken = null;

    do {
        const url = `${BASE_URL}/subjects?key=${API_KEY}&pageSize=300${pageToken ? `&pageToken=${pageToken}` : ''}`;
        const res = await fetch(url);
        const data = await res.json();
        if (data.documents) results.push(...data.documents);
        pageToken = data.nextPageToken || null;
    } while (pageToken);

    return results;
}

async function backfillAvatars() {
    console.log('Starting avatar backfill via REST API...');

    const allSubjects = await getAllSubjects();
    console.log(`Total subjects: ${allSubjects.length}`);

    const missing = allSubjects.filter(doc => {
        const avatar = getField(doc, 'avatar');
        return !avatar || avatar.trim() === '';
    });
    
    console.log(`Subjects missing avatars: ${missing.length}`);

    let updated = 0;
    for (const doc of missing) {
        const name = getField(doc, 'name') || '(unknown)';
        const slug = getField(doc, 'slug') || '';
        const docId = doc.name.split('/').pop();

        console.log(`Processing: ${name} (${docId})`);

        let foundUrl = null;

        // Try by subject ID
        const byId = await firestoreQuery('images', 'taggedSubjects', docId);
        const docFromId = byId.find(r => r.document);
        if (docFromId?.document) {
            foundUrl = getField(docFromId.document, 'optimizedUrl') || getField(docFromId.document, 'url');
        }

        // Try by subject name
        if (!foundUrl) {
            const byName = await firestoreQuery('images', 'taggedSubjects', name);
            const docFromName = byName.find(r => r.document);
            if (docFromName?.document) {
                foundUrl = getField(docFromName.document, 'optimizedUrl') || getField(docFromName.document, 'url');
            }
        }

        // Try by slug
        if (!foundUrl && slug) {
            const bySlug = await firestoreQuery('images', 'taggedSubjects', slug);
            const docFromSlug = bySlug.find(r => r.document);
            if (docFromSlug?.document) {
                foundUrl = getField(docFromSlug.document, 'optimizedUrl') || getField(docFromSlug.document, 'url');
            }
        }

        if (foundUrl) {
            await firestorePatch(`subjects/${docId}`, { avatar: foundUrl });
            console.log(`  -> Avatar set!`);
            updated++;
        } else {
            console.log(`  -> No tagged images found.`);
        }
    }

    console.log(`\nDone! Updated ${updated} / ${missing.length} subject avatars.`);
}

backfillAvatars().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
