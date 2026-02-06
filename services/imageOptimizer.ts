
/**
 * Helper to generate optimized image URLs.
 * Optimized for Google Cloud Storage and other standard providers.
 */
export const getOptimizedUrl = (url: string, width: number, quality = 80): string => {
    if (!url) return '';
    
    // Skip optimization for base64 strings or local blobs
    if (url.startsWith('data:') || url.startsWith('blob:')) {
        return url;
    }

    // 1. Handle Firebase Storage & Google Cloud Storage URLs
    // Firebase URLs already have tokens and don't support simple query param resizing without an extension.
    // We return them as-is to ensure they load.
    if (url.includes('firebasestorage.googleapis.com') || url.includes('storage.googleapis.com')) {
        return url;
    }

    // 2. Handle Unsplash URLs
    if (url.includes('images.unsplash.com')) {
        const separator = url.includes('?') ? '&' : '?';
        return `${url}${separator}w=${width}&q=${quality}&fm=webp&auto=format&fit=max`;
    }

    // 3. Handle Picsum (for demo consistency)
    if (url.includes('picsum.photos')) {
        return url;
    }

    return url;
};
