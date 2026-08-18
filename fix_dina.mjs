import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

try { initializeApp(); } catch (e) {}
const db = getFirestore();

async function fixDina() {
    try {
        const snapshot = await db.collection('subjects').where('name', '==', '𝐃𝐢𝐧𝐚 𝐒𝐮𝐣𝐲𝐚𝐧').get();
        if (snapshot.empty) {
            console.log("Dina Sujyan not found by exact name match. Searching all subjects...");
            const all = await db.collection('subjects').get();
            let found = false;
            for (const doc of all.docs) {
                const data = doc.data();
                if (data.name && data.name.includes('Sujyan') || data.name && data.name.includes('Dina')) {
                    console.log(`Found possible Dina: ID=${doc.id}, Name=${data.name}, Slug=${data.slug}`);
                    if (data.slug.startsWith('-')) {
                        console.log("Updating slug to dina-sujyan and name to standard Dina Sujyan");
                        await doc.ref.update({
                            slug: 'dina-sujyan',
                            name: 'Dina Sujyan'
                        });
                        console.log("Updated!");
                        found = true;
                    }
                }
            }
            if (!found) console.log("Still not found.");
        } else {
            console.log(`Found ${snapshot.size} records for Dina Sujyan`);
            for (const doc of snapshot.docs) {
                console.log(`Updating ${doc.id}...`);
                await doc.ref.update({
                    slug: 'dina-sujyan',
                    name: 'Dina Sujyan' // Standardizing name so it searches better later
                });
                console.log(`Updated ${doc.id} successfully!`);
            }
        }
    } catch (e) {
        console.error("Error fixing Dina:", e);
    }
}
fixDina().then(() => process.exit(0));
