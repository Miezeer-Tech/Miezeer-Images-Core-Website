"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.proxyDownload = void 0;
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const https = require("https");
admin.initializeApp();
exports.proxyDownload = functions.https.onRequest((req, res) => {
    const url = req.query.url;
    const filename = req.query.filename || "download.jpg";
    if (!url) {
        res.status(400).send("Missing URL parameter");
        return;
    }
    // Set headers to force download
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Content-Type", "application/octet-stream");
    // Stream the file from the URL to the response
    https.get(url, (response) => {
        response.pipe(res);
    }).on("error", (err) => {
        console.error("Error fetching file:", err);
        res.status(500).send("Error fetching file");
    });
});
//# sourceMappingURL=index.js.map