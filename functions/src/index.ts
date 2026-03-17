import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import * as https from "https";

admin.initializeApp();

export const proxyDownload = functions.https.onRequest((req, res) => {
    const url = req.query.url as string;
    const filename = req.query.filename as string || "download.jpg";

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
