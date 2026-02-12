import React, { useState } from 'react';
import { GalleryVideo } from '../types';

/** Check if a URL points to a video file rather than an image */
export const isVideoUrl = (url?: string): boolean => {
    if (!url) return false;
    const lower = url.split('?')[0].toLowerCase();
    return ['.mov', '.mp4', '.webm', '.avi', '.mkv', '.m4v'].some(ext => lower.endsWith(ext));
};

interface VideoThumbnailProps {
    video: GalleryVideo | { url: string; thumbnail?: string; title?: string };
    className?: string;
    style?: React.CSSProperties;
    imgClassName?: string;
    videoClassName?: string;
}

/** Video thumbnail component with smart fallbacks */
export const VideoThumbnail: React.FC<VideoThumbnailProps> = ({
    video,
    className = "",
    style,
    imgClassName = "w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 opacity-90 group-hover:opacity-100",
    videoClassName = "w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 opacity-90 group-hover:opacity-100"
}) => {
    const [imgError, setImgError] = useState(false);
    // Access property safely
    const v = video as { url: string; thumbnail?: string; title?: string };
    const thumbnail = v.thumbnail;
    const url = v.url || thumbnail;
    const title = v.title || '';

    const thumbnailIsVideo = isVideoUrl(thumbnail);

    // If the thumbnail is actually a video URL or the image failed to load, use <video> to grab a frame
    if (thumbnailIsVideo || imgError) {
        return (
            <div className={`relative w-full h-full ${className}`} style={style}>
                <video
                    src={url || thumbnail}
                    muted
                    preload="metadata"
                    playsInline
                    className={videoClassName}
                    onLoadedData={(e) => {
                        // Seek to 1 second to get a meaningful frame
                        const vid = e.currentTarget;
                        if (vid.duration > 1) vid.currentTime = 1;
                    }}
                />
                {/* Gradient overlay to ensure text readability when video poster is dark */}
                <div className="absolute inset-0 bg-black/10" />
            </div>
        );
    }

    return (
        <div className={`relative w-full h-full ${className}`} style={style}>
            <img
                src={thumbnail}
                alt={title}
                className={imgClassName}
                onError={() => setImgError(true)}
            />
        </div>
    );
};
