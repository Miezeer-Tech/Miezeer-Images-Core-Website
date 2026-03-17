
async function verifyFix() {
    const proxyUrl = "https://proxydownload-bvjxkmriwa-uc.a.run.app";
    const imageUrl = "https://firebasestorage.googleapis.com/v0/b/miezeer-images-c23fd.firebasestorage.app/o/images%2Foriginals%2F1770941070412-DSC03634-jpg.jpg?alt=media&token=5f03db6f-3ce2-4b1d-8e7a-260bf1e3e7a7";
    const testUrl = `${proxyUrl}?url=${encodeURIComponent(imageUrl)}&filename=test.jpg`;

    console.log(`Testing Proxy Fix: ${testUrl}`);

    try {
        const response = await fetch(testUrl, { method: 'HEAD' });
        console.log(`Status: ${response.status} ${response.statusText}`);
        console.log('Headers:', JSON.stringify([...response.headers.entries()], null, 2));

        if (response.status === 200) {
            console.log('✅ Fix Verified! Proxy is returning 200 OK.');
        } else {
            console.log('❌ Fix Verification Failed.');
            const getRes = await fetch(testUrl);
            console.log('Error Body:', await getRes.text());
        }
    } catch (e) {
        console.error('Verification Error:', e.message);
    }

    process.exit(0);
}

verifyFix();
