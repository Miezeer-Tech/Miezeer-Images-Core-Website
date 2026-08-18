import * as functions from "firebase-functions/v1";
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

    try {
        const parsedUrl = new URL(url);
        if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
            res.status(400).send("Invalid URL protocol");
            return;
        }

        const client = parsedUrl.protocol === 'https:' ? https : require('http');

        client.get(url, (response: any) => {
            if (response.statusCode !== 200) {
                console.error(`Failed to fetch ${url}. Status code: ${response.statusCode}`);
                res.status(response.statusCode || 500).send("File not found or access denied.");
                return;
            }

            res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
            const contentType = response.headers['content-type'] || "application/octet-stream";
            res.setHeader("Content-Type", contentType);

            response.pipe(res);
        }).on("error", (err: any) => {
            console.error("Error fetching file:", err);
            if (!res.headersSent) {
                res.status(500).send("Error fetching file");
            }
        });
    } catch (e) {
        console.error("Invalid URL format:", e);
        res.status(400).send("Invalid URL");
    }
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

// ────────────────────────────────────────────────
// Email Notification: Profile Claim Approved
// ────────────────────────────────────────────────
export const notifyOnClaimApproved = functions
    .runWith({ secrets: ["GMAIL_USER", "GMAIL_PASS"] })
    .firestore
    .document("profile_claims/{claimId}")
    .onWrite(async (change) => {
        const afterData = change.after.exists ? change.after.data() : null;
        const beforeData = change.before.exists ? change.before.data() : null;

        if (!afterData) return;

        // Trigger only when status changes to 'Approved'
        if (afterData.status === "Approved" && beforeData?.status !== "Approved") {
            const email = afterData.claimantEmail;
            const userName = afterData.claimantName || "there";
            const profileName = afterData.profileName || "your profile";

            if (!email) return;

            try {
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
                            <p style="color:#22c55e;font-size:11px;margin:8px 0 0;text-transform:uppercase;letter-spacing:3px;font-weight:700;">Profile Claim Approved</p>
                          </td>
                        </tr>

                        <!-- Body -->
                        <tr>
                          <td style="padding:40px 32px;">
                            <p style="color:#aaa;font-size:14px;margin:0 0 8px;">Hello, <strong style="color:#fff;">${userName}</strong></p>
                            <h2 style="color:#fff;font-size:24px;font-weight:800;margin:0 0 16px;line-height:1.3;">
                              Your Profile Claim Has Been Approved! 🎉
                            </h2>
                            <p style="color:#ccc;font-size:14px;line-height:1.6;margin:0 0 24px;">
                              Great news! Your claim for <strong style="color:#22c55e;">"${profileName}"</strong> has been reviewed and verified by our team.
                            </p>
                            
                            <p style="color:#aaa;font-size:13px;line-height:1.6;margin:0 0 24px;">
                              You can now log in to your account on Miezeer Images to:
                            </p>
                            <ul style="color:#ddd;font-size:13px;line-height:1.8;padding-left:20px;margin:0 0 28px;">
                              <li>✨ Customize your profile avatar, cover image, &amp; bio</li>
                              <li>✨ Manage and organize tagged photos on your profile</li>
                              <li>✨ Download high-resolution images of yourself</li>
                              <li>✨ Update your title, name, &amp; social links</li>
                            </ul>

                            <!-- CTA Button -->
                            <table cellpadding="0" cellspacing="0" style="margin:0 auto 32px;">
                              <tr>
                                <td style="border-radius:12px;background:#22c55e;">
                                  <a href="https://miezeerimages.com" style="display:inline-block;color:#000;font-weight:900;font-size:14px;text-decoration:none;padding:16px 36px;letter-spacing:1px;text-transform:uppercase;">
                                    Log In &amp; View Profile →
                                  </a>
                                </td>
                              </tr>
                            </table>

                            <p style="color:#444;font-size:12px;text-align:center;margin:0;">
                              Welcome to the Miezeer Images family!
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
                    subject: `🎉 Your Miezeer Images Profile Claim has been Approved!`,
                    html: htmlBody,
                });

                console.log(`✅ Profile claim approval email sent to ${email} for claim ${change.after.id}`);
            } catch (err) {
                console.error(`❌ Error sending claim approval email:`, err);
            }
        }
    });

