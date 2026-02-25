
async function testProxySim() {
    const targetUrl = "https://firebasestorage.googleapis.com/v0/b/miezeer-images-c23fd.firebasestorage.app/o/images%2Foriginals%2F1770941070412-DSC03634-jpg.jpg?alt=media&token=5f03db6f-3ce2-4b1d-8e7a-260bf1e3e7a7";

    console.log(`Simulating Proxy for: ${targetUrl}`);

    try {
        const response = await fetch(targetUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
                'Accept': '*/*',
            }
        });

        console.log(`Proxy Fetch Status: ${response.status} ${response.statusText}`);
        if (!response.ok) {
            const text = await response.text();
            console.log(`Proxy Fetch Error Text: ${text}`);
        } else {
            console.log(`Proxy Fetch Success! Content-Type: ${response.headers.get('content-type')}`);
            console.log(`Content-Length: ${response.headers.get('content-length')}`);
        }
    } catch (e) {
        console.error(`Proxy Sim Error: ${e.message}`);
    }

    process.exit(0);
}

testProxySim();
