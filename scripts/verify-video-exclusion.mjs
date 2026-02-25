
import { VideoService } from './services/videoService';
import { initializeFirebase } from './services/firebase';

async function verifyExclusion() {
    await initializeFirebase();
    console.log('Fetching videos...');
    const results = await VideoService.getVideos();

    const interviewVideoIds = ['yIwIkACnPQ3gjXBb1VRm']; // This was an interview video I found
    const found = results.some(v => interviewVideoIds.includes(v.id));

    console.log(`Total videos returned: ${results.length}`);
    if (found) {
        console.error('FAILED: Interview videos found in stock results!');
    } else {
        console.log('SUCCESS: Interview videos excluded.');
    }

    const associatedWithInterview = results.filter(v => v.eventId === 'h2CK1X2UA9jzrmCg3j8y');
    if (associatedWithInterview.length > 0) {
        console.error(`FAILED: Found ${associatedWithInterview.length} videos associated with interview h2CK1X2UA9jzrmCg3j8y`);
    } else {
        console.log('SUCCESS: No videos associated with interview ID found.');
    }

    process.exit(0);
}

verifyExclusion();
