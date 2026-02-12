import React, { useState } from 'react';
import { ArrowLeft, Share2, Filter, Play, Clock, Download, Calendar, Film } from 'lucide-react';
import { Interview, GalleryVideo } from '../types';

interface InterviewDetailsProps {
    interview: Interview;
    videos: GalleryVideo[];
    onBack: () => void;
    onVideoClick: (video: GalleryVideo) => void;
}

/** Check if a URL points to a video file rather than an image */
const isVideoUrl = (url: string): boolean => {
    if (!url) return false;
    const lower = url.split('?')[0].toLowerCase();
    return ['.mov', '.mp4', '.webm', '.avi', '.mkv', '.m4v'].some(ext => lower.endsWith(ext));
};

/** Video thumbnail component with smart fallbacks */
const VideoThumbnail: React.FC<{ video: GalleryVideo }> = ({ video }) => {
    const [imgError, setImgError] = useState(false);
    const thumbnailIsVideo = isVideoUrl(video.thumbnail);

    // If the thumbnail is actually a video URL or the image failed to load, use <video> to grab a frame
    if (thumbnailIsVideo || imgError) {
        return (
            <>
                <video
                    src={video.url || video.thumbnail}
                    muted
                    preload="metadata"
                    playsInline
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 opacity-90 group-hover:opacity-100"
                    onLoadedData={(e) => {
                        // Seek to 1 second to get a meaningful frame
                        const vid = e.currentTarget;
                        if (vid.duration > 1) vid.currentTime = 1;
                    }}
                />
                {/* Gradient overlay to ensure text readability when video poster is dark */}
                <div className="absolute inset-0 bg-black/10" />
            </>
        );
    }

    return (
        <img
            src={video.thumbnail}
            alt={video.title}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 opacity-90 group-hover:opacity-100"
            onError={() => setImgError(true)}
        />
    );
};

export const InterviewDetails: React.FC<InterviewDetailsProps> = ({ interview, videos, onBack, onVideoClick }) => {
    const [heroError, setHeroError] = useState(false);

    return (
        <div className="w-full animate-fade-in">
            {/* Header */}
            <div className="relative h-[60vh] min-h-[500px] w-full overflow-hidden">
                {!heroError ? (
                    <img
                        src={interview.coverImage}
                        alt={interview.title}
                        className="w-full h-full object-cover brightness-[0.4]"
                        onError={() => setHeroError(true)}
                    />
                ) : (
                    <div className="w-full h-full bg-gradient-to-br from-gray-900 via-gray-800 to-black" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />

                <div className="absolute inset-0 flex flex-col justify-end px-4 sm:px-8 pb-12 max-w-7xl mx-auto">
                    <button
                        onClick={onBack}
                        className="absolute top-24 left-4 sm:left-8 flex items-center gap-2 text-white/80 hover:text-white transition-colors bg-black/20 backdrop-blur-sm px-4 py-2 rounded-full border border-white/10"
                    >
                        <ArrowLeft size={18} /> Back to Collections
                    </button>

                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
                        <div className="max-w-4xl">
                            <div className="flex items-center gap-3 text-primary font-bold text-sm uppercase tracking-wider mb-3">
                                <span className="bg-primary/20 px-2 py-1 rounded border border-primary/20">Video Collection</span>
                                <span className="flex items-center gap-1 text-gray-300"><Calendar size={14} /> {interview.date}</span>
                            </div>
                            <h1 className="text-4xl md:text-6xl font-bold text-white mb-4 leading-tight">{interview.title}</h1>
                            {interview.description && (
                                <p className="text-xl text-gray-300 font-light mb-6 leading-relaxed max-w-2xl">{interview.description}</p>
                            )}
                        </div>

                        <div className="flex gap-3">
                            <button className="flex items-center gap-2 bg-white text-black px-6 py-3 rounded-lg font-bold hover:bg-gray-200 transition-colors">
                                <Download size={18} /> Download All
                            </button>
                            <button className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white px-4 py-3 rounded-lg font-medium backdrop-blur-md border border-white/10 transition-colors">
                                <Share2 size={18} />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Toolbar */}
            <div className="sticky top-20 z-30 bg-background/95 backdrop-blur-md border-y border-white/10 px-4 sm:px-8 py-4">
                <div className="max-w-7xl mx-auto flex items-center justify-between">
                    <div className="flex items-center gap-4 text-sm text-gray-400">
                        <span className="text-white font-medium">{videos.length} Videos</span>
                        <span className="hidden sm:inline">|</span>
                        <span className="hidden sm:inline">HD & 4K Available</span>
                    </div>
                    <button className="flex items-center gap-2 text-sm text-white hover:text-primary transition-colors">
                        <Filter size={16} /> Filter Videos
                    </button>
                </div>
            </div>

            {/* Video Grid */}
            <div className="px-4 sm:px-8 py-12 max-w-[1600px] mx-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {videos.map((video) => (
                        <div
                            key={video.id}
                            onClick={() => onVideoClick(video)}
                            className="group relative aspect-video rounded-xl overflow-hidden cursor-pointer bg-surface border border-white/5 hover:border-white/20 transition-all duration-300 shadow-lg"
                        >
                            <VideoThumbnail video={video} />

                            {/* Play Button Overlay */}
                            <div className="absolute inset-0 flex items-center justify-center">
                                <div className="w-14 h-14 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center border border-white/20 group-hover:bg-primary group-hover:border-primary transition-all duration-300 group-hover:scale-110 shadow-2xl">
                                    <Play fill="currentColor" className="text-white translate-x-1" size={24} />
                                </div>
                            </div>

                            {/* Info */}
                            <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black via-black/80 to-transparent">
                                <h3 className="text-base font-bold text-white mb-1 line-clamp-1">{video.title}</h3>
                                <div className="flex items-center justify-between text-xs text-gray-300">
                                    <span className="line-clamp-1 opacity-80">{video.description}</span>
                                    <div className="flex items-center gap-1 bg-white/10 px-1.5 py-0.5 rounded text-[10px] font-mono border border-white/5">
                                        <Clock size={10} /> {video.duration}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                    {videos.length === 0 && (
                        <div className="col-span-full py-12 text-center text-gray-500">
                            No videos found for this collection.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
