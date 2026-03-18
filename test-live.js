const puppeteer = require('puppeteer');
(async () => {
    const browser = await puppeteer.launch({headless: "new", args: ['--no-sandbox']});
    const page = await browser.newPage();
    page.on('console', msg => console.log('PAGE LOG:', msg.text()));
    page.on('pageerror', error => console.error('PAGE ERROR:', error.message));
    console.log("Navigating to live /events...");
    await page.goto('https://miezeer-images-c23fd.web.app/events', { waitUntil: 'networkidle0' });
    console.log("Navigating to live /events/some-event...");
    await page.goto('https://miezeer-images-c23fd.web.app/events/miami-music-week', { waitUntil: 'networkidle0' });
    await browser.close();
})();
