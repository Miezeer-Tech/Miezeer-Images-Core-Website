const functions = require('firebase-functions');
const admin = require('firebase-admin');
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

// Initialize Firebase Admin
admin.initializeApp();
const db = admin.firestore();

const app = express();
app.use(cors({ origin: true }));

// Settings Cache
let settingsCache = {
    data: {
        heroTitle: "Miezeer Images",
        heroSubtitle: "Premium Stock Media & Editorial Coverage",
        heroImage: "",
        eventsImage: "",
        interviewsImage: "",
        totalSiteViews: 0
    },
    lastUpdated: 0
};
const CACHE_TTL = 300000; // 5 minutes

async function fetchSettings() {
    try {
        const doc = await db.collection('settings').doc('global_stats').get();
        if (doc.exists) {
            settingsCache = {
                data: doc.data(),
                lastUpdated: Date.now()
            };
            console.log("Settings updated from Firestore");
        }
    } catch (e) {
        console.error("Failed to fetch settings", e);
    }
}

// Initial fetch moved to request handler to prevent deployment issues
// fetchSettings();

// Load HTML Template
const indexHtmlPath = path.join(__dirname, 'dist', 'index.html');
let indexHtml = '';
try {
    indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
} catch (e) {
    console.error("Coordinate error: Could not read index.html from", indexHtmlPath, e);
    indexHtml = '<h1>Error: Site Under Maintenance</h1>';
}

// Handler for /profile/:slug
app.get('/profile/:slug', async (req, res) => {
    const { slug } = req.params;

    // Refresh settings if stale
    if (Date.now() - settingsCache.lastUpdated > CACHE_TTL) {
        fetchSettings(); // async refresh
    }

    let html = indexHtml;

    try {
        const subjectsRef = db.collection('subjects');
        const snapshot = await subjectsRef.where('slug', '==', slug).limit(1).get();

        if (snapshot.empty) {
            console.log(`[SEO] Profile not found: ${slug}`);
            res.status(404);
            // Fallback to default meta
        } else {
            const subject = snapshot.docs[0].data();
            const title = `${subject.name} - Miezeer Images`;
            const description = subject.bio ? subject.bio.substring(0, 160) : `View the official portfolio of ${subject.name} on Miezeer Images.`;
            const image = subject.avatar || 'https://miezeerimages.com/assets/default-avatar.png';

            // Inject Meta
            html = html.replace('<title>Miezeer Images</title>', `<title>${title}</title>`);

            const metaTags = `
        <meta name="description" content="${description.replace(/"/g, '&quot;')}">
        <meta property="og:title" content="${title.replace(/"/g, '&quot;')}">
        <meta property="og:description" content="${description.replace(/"/g, '&quot;')}">
        <meta property="og:image" content="${image}">
        <meta property="og:url" content="https://miezeerimages.com/profile/${slug}">
        <meta name="twitter:card" content="summary_large_image">
        <script>window.INITIAL_SUBJECT = ${JSON.stringify(subject)};</script>
        <script>window.INITIAL_SETTINGS = ${JSON.stringify(settingsCache.data)};</script>
      `;

            html = html.replace('</head>', `${metaTags}\n</head>`);
            console.log(`[SEO] Injected tags for ${slug}`);
        }

        res.send(html);

    } catch (error) {
        console.error("Profile SSR Error:", error);
        res.status(500).send(indexHtml); // Fallback to CSR
    }
});

// Fallback for everything else (if routed here)
app.get('*', (req, res) => {
    res.send(indexHtml);
});

exports.ssr = functions.https.onRequest(app);
