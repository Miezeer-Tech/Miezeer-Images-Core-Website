const admin = require('firebase-admin');

// We have to mock the service account logic or use default app credentials.
// Let's just use the application default credentials if available, otherwise this will fail locally without the proper key.
try {
    admin.initializeApp();
    const db = admin.firestore();

    async function testQuery() {
        console.log("Fetching subjects...");
        const snapps = await db.collection('subjects').get();
        if (snapps.empty) {
            console.log("No subjects found.");
            return;
        }
        snapps.forEach(doc => {
           console.log(doc.id, doc.data().name, doc.data().slug);
        });
    }
    testQuery();
} catch (e) {
    console.error(e);
}
