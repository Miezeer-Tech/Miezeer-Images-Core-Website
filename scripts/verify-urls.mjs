
async function verifyOtherUrl() {
    const imageUrl = "https://firebasestorage.googleapis.com/v0/b/miezeer-images-c23fd.firebasestorage.app/o/images%2Foriginals%2F1769948056869-DSC03634-JPG.JPG?alt=media&token=e18ba547-7845-435c-8eb4-82e5f6c87e6a";

    console.log('--- Verifying SECOND Image URL ---');

    try {
        console.log(`Checking: ${imageUrl}`);
        const res1 = await fetch(imageUrl, { method: 'HEAD' });
        console.log(`Status: ${res1.status} ${res1.statusText}`);

        if (res1.status === 200) {
            const contentType = res1.headers.get('content-type');
            const contentLength = res1.headers.get('content-length');
            console.log(`Content-Type: ${contentType}`);
            console.log(`Content-Length: ${contentLength}`);
        } else {
            console.log('Error Body:');
            const resGet = await fetch(imageUrl);
            console.log(await resGet.text());
        }
    } catch (e) {
        console.error('Fetch Error:', e.message);
    }

    process.exit(0);
}

verifyOtherUrl();
