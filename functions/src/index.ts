import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import * as https from "https";
import * as nodemailer from "nodemailer";
import { defineSecret } from "firebase-functions/params";

admin.initializeApp();

const GMAIL_USER = defineSecret("GMAIL_USER");
const GMAIL_PASS = defineSecret("GMAIL_PASS");

// ────────────────────────────────────────────────
// Proxy Download Helper
// ────────────────────────────────────────────────
export const proxyDownload = functions.https.onRequest((req, res) => {
    const url = req.query.url as string;
    const filename = (req.query.filename as string) || "download.jpg";

    if (!url) {
        res.status(400).send("Missing URL parameter");
        return;
    }

    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Content-Type", "application/octet-stream");

    https.get(url, (response) => {
        response.pipe(res);
    }).on("error", (err) => {
        console.error("Error fetching file:", err);
        res.status(500).send("Error fetching file");
    });
});

// ────────────────────────────────────────────────
// Email Notification: New Image Tagged on Profile
// ────────────────────────────────────────────────
export const notifyOnNewImage = functions
    .runWith({ secrets: ["GMAIL_USER", "GMAIL_PASS"] })
    .firestore
    .document("images/{imageId}")
    .onCreate(async (snap) => {
        const db = admin.firestore();
        const image = snap.data();

        if (!image || !image.taggedSubjects || !Array.isArray(image.taggedSubjects) || image.taggedSubjects.length === 0) {
            console.log("No tagged subjects on this image. Skipping.");
            return;
        }

        const taggedIds: string[] = image.taggedSubjects;
        const imageUrl: string = image.optimizedUrl || image.url || "";
        const imageTitle: string = image.title || "New Photo";

        for (const subjectId of taggedIds) {
            try {
                // Fetch subject
                const subjectDoc = await db.collection("subjects").doc(subjectId).get();
                if (!subjectDoc.exists) continue;

                const subject = subjectDoc.data()!;
                if (!subject.isClaimed || !subject.ownerId) {
                    console.log(`Subject ${subjectId} not claimed. Skipping.`);
                    continue;
                }

                // Fetch the owner's email from Firebase Auth
                const userRecord = await admin.auth().getUser(subject.ownerId);
                const email = userRecord.email;
                if (!email) {
                    console.log(`No email found for owner ${subject.ownerId}. Skipping.`);
                    continue;
                }

                const profileUrl = `https://miezeerimages.com/profile/${subject.slug || subjectId}`;

                // Build and send the email
                const transporter = nodemailer.createTransport({
                    service: "gmail",
                    auth: {
                        user: GMAIL_USER.value(),
                        pass: GMAIL_PASS.value(),
                    },
                });

                const htmlBody = `
                <!DOCTYPE html>
                <html>
                <head>
                  <meta charset="UTF-8"/>
                  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
                </head>
                <body style="margin:0;padding:0;background:#0a0a0a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
                  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0a;padding:40px 20px;">
                    <tr><td align="center">
                      <table width="600" cellpadding="0" cellspacing="0" style="background:#111;border-radius:16px;overflow:hidden;border:1px solid #222;">
                        
                        <!-- Header -->
                        <tr>
                          <td style="background:linear-gradient(135deg,#0f0f0f,#1a1a1a);padding:32px;border-bottom:1px solid #222;text-align:center;">
                            <h1 style="color:#fff;font-size:22px;font-weight:900;margin:0;letter-spacing:-0.5px;">MIEZEER <span style="color:#22c55e;">IMAGES</span></h1>
                            <p style="color:#666;font-size:11px;margin:8px 0 0;text-transform:uppercase;letter-spacing:3px;">Photo Notification</p>
                          </td>
                        </tr>

                        <!-- Body -->
                        <tr>
                          <td style="padding:40px 32px;">
                            <p style="color:#aaa;font-size:14px;margin:0 0 8px;">Hello, <strong style="color:#fff;">${subject.name}</strong></p>
                            <h2 style="color:#fff;font-size:24px;font-weight:800;margin:0 0 16px;line-height:1.3;">
                              A new photo has been added to your profile!
                            </h2>
                            <p style="color:#666;font-size:14px;line-height:1.6;margin:0 0 28px;">
                              A new photo titled <strong style="color:#fff;">"${imageTitle}"</strong> has been tagged and added to your Miezeer Images profile. Click below to view your full gallery.
                            </p>
                            
                            ${imageUrl ? `
                            <!-- Image Preview -->
                            <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 28px;">
                              <tr><td align="center">
                                <img src="${imageUrl}" alt="${imageTitle}" width="480" style="border-radius:12px;max-width:100%;display:block;border:1px solid #222;"/>
                              </td></tr>
                            </table>` : ""}

                            <!-- CTA Button -->
                            <table cellpadding="0" cellspacing="0" style="margin:0 auto 32px;">
                              <tr>
                                <td style="border-radius:12px;background:#22c55e;">
                                  <a href="${profileUrl}" style="display:inline-block;color:#000;font-weight:900;font-size:14px;text-decoration:none;padding:16px 36px;letter-spacing:1px;text-transform:uppercase;">
                                    View My Profile →
                                  </a>
                                </td>
                              </tr>
                            </table>

                            <p style="color:#444;font-size:12px;text-align:center;margin:0;">
                              You're receiving this because you have a claimed profile on Miezeer Images.<br/>
                              <a href="${profileUrl}" style="color:#22c55e;text-decoration:none;">Manage your profile</a>
                            </p>
                          </td>
                        </tr>

                        <!-- Footer -->
                        <tr>
                          <td style="background:#0a0a0a;border-top:1px solid #1a1a1a;padding:24px 32px;text-align:center;">
                            <p style="color:#333;font-size:11px;margin:0;">© ${new Date().getFullYear()} Miezeer Images · <a href="https://miezeerimages.com" style="color:#444;text-decoration:none;">miezeerimages.com</a></p>
                          </td>
                        </tr>

                      </table>
                    </td></tr>
                  </table>
                </body>
                </html>`;

                await transporter.sendMail({
                    from: `"Miezeer Images" <noreply@miezeerimages.com>`,
                    to: email,
                    subject: `📸 New photo added to your Miezeer Images profile`,
                    html: htmlBody,
                });

                console.log(`✅ Email notification sent to ${email} for subject ${subject.name}`);

            } catch (err) {
                console.error(`❌ Error sending email for subject ${subjectId}:`, err);
            }
        }
    });
