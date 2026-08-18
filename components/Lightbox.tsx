
import React, { useEffect, useState, useRef, useMemo } from 'react';
import { GalleryImage, GalleryVideo, Campaign, Subject } from '../types';
import { X, Download, Calendar, Maximize, Sparkles, Loader2, Play, ExternalLink, ShoppingBag, ShieldCheck, Volume2, VolumeX, StopCircle, Heart, Check, Tag, Images, ChevronLeft, ChevronRight, ImageOff } from 'lucide-react';
import { CampaignService } from '../services/campaignService';
import { getOptimizedUrl } from '../services/imageOptimizer';

interface LightboxProps {
    image: GalleryImage | null;
    video?: GalleryVideo | null;
    adCampaign?: Campaign;
    isSaved?: boolean;
    isInCart?: boolean;
    subjects?: Subject[];
    allImages?: GalleryImage[];
    onClose: () => void;
    onAddToCart?: (item: GalleryImage | GalleryVideo) => void;
    onSave?: (item: GalleryImage | GalleryVideo) => void;
    onSubjectClick?: (subject: Subject) => void;
    onLicenseClick?: (item: GalleryImage | GalleryVideo) => void;
    onRelatedClick?: (item: GalleryImage) => void;
    onNext?: () => void;
    onPrev?: () => void;
    hasNext?: boolean;
    hasPrev?: boolean;
}

export const Lightbox: React.FC<LightboxProps> = ({
    image, video, adCampaign, isSaved, isInCart, subjects = [], allImages = [],
    onClose, onAddToCart, onSave, onSubjectClick, onLicenseClick, onRelatedClick,
    onNext, onPrev, hasNext, hasPrev
}) => {
    const [isAdPlaying, setIsAdPlaying] = useState(false);
    const [isAdReady, setIsAdReady] = useState(false);
    const [timeLeft, setTimeLeft] = useState(0);
    const [isMuted, setIsMuted] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);
    const [isImageLoaded, setIsImageLoaded] = useState(false);

    const countdownStarted = useRef(false);
    const videoRef = useRef<HTMLVideoElement>(null);
    const sidebarScrollRef = useRef<HTMLDivElement>(null);
    const activeItem = image || video;

    // Auto-scroll to bottom on mobile to ensure tagged people are visible immediately
    useEffect(() => {
        if (activeItem && window.innerWidth < 768 && sidebarScrollRef.current) {
            // Small delay to ensure content is fully rendered before scrolling
            setTimeout(() => {
                if (sidebarScrollRef.current) {
                    sidebarScrollRef.current.scrollTop = sidebarScrollRef.current.scrollHeight;
                }
            }, 150);
        }
    }, [activeItem]);

    // Preload Ad Content immediately when lightbox opens (smoother playback)
    useEffect(() => {
        if (adCampaign && adCampaign.status === 'Active' && (adCampaign.mediaUrl || (adCampaign.adType === 'Google' && adCampaign.adCode))) {
            if (adCampaign.adType === 'Video' && adCampaign.sourceType !== 'YouTube') {
                // Initialize video for background preloading
                if (videoRef.current) {
                    videoRef.current.src = adCampaign.mediaUrl;
                    videoRef.current.load();
                    // We don't play yet, or we play muted in background if needed
                }
            } else if (adCampaign.adType === 'Image') {
                const img = new Image();
                img.src = adCampaign.mediaUrl;
                setIsAdReady(true); // Image is usually fast or cached
            } else if (adCampaign.adType === 'Google') {
                setIsAdReady(true); // Google ad is ready immediately
            }
        }
    }, [adCampaign]);

    useEffect(() => {
        if (!activeItem) {
            setIsAdPlaying(false);
            setIsAdReady(false);
            setTimeLeft(0);
            setIsDownloading(false);
            countdownStarted.current = false;
            setIsMuted(false);
            setIsImageLoaded(false);
        }
    }, [activeItem]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (isAdPlaying) return;
            if (e.key === 'Escape') onClose();
            else if (e.key === 'ArrowRight' && onNext && hasNext) onNext();
            else if (e.key === 'ArrowLeft' && onPrev && hasPrev) onPrev();
        };

        if (activeItem) {
            document.body.style.overflow = 'hidden';
            window.addEventListener('keydown', handleKeyDown);
        }

        return () => {
            document.body.style.overflow = 'unset';
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [activeItem, onClose, isAdPlaying, onNext, onPrev, hasNext, hasPrev]);

    useEffect(() => {
        if (!isAdPlaying || !isAdReady) return;

        if (timeLeft > 0) {
            countdownStarted.current = true;
            const interval = setInterval(() => {
                setTimeLeft((prev) => prev - 1);
            }, 1000);
            return () => clearInterval(interval);
        } else if (timeLeft === 0 && countdownStarted.current) {
            countdownStarted.current = false;
            setIsAdPlaying(false);
            setIsAdReady(false);

            // Explicitly pause the ad video if playing
            if (videoRef.current) {
                videoRef.current.pause();
                videoRef.current.currentTime = 0;
            }

            triggerDownload();
        }
    }, [isAdPlaying, isAdReady, timeLeft]);

    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.muted = isMuted;
        }
    }, [isMuted]);

    const triggerDownload = async () => {
        if (!activeItem) return;
        setIsDownloading(true);

        const isVideoItem = 'duration' in activeItem || activeItem.url.includes('.mp4');
        const ext = isVideoItem ? 'mp4' : 'jpg';
        const safeTitle = (activeItem.title || 'asset').replace(/[^a-z0-9]/gi, '-').toLowerCase();
        const filename = `miezeer-${safeTitle}-${activeItem.id.slice(0, 8)}.${ext}`;

        try {
            // DIRECT DOWNLOAD STRATEGY:
            // We use the streaming proxy to avoid CORS and ensure valid headers.
            // Instead of fetching via JS (which buffers in memory and crashes on large files),
            // we treat this as a direct navigation. The proxy sends 'Content-Disposition: attachment',
            // so the browser stays on the page and handles the download natively in the background.
            // This also BYPASSES popup blockers because it's a direct user-initiated action (click) 
            // within the same window context.

            // Bypass Firebase Hosting limits (32MB) for videos by routing directly to Cloud Run
            const proxyUrl = isVideoItem
                ? `https://proxydownload-bvjxkmriwa-uc.a.run.app/?url=${encodeURIComponent(activeItem.url)}&filename=${encodeURIComponent(filename)}&_t=${Date.now()}`
                : `/api/proxy-download?url=${encodeURIComponent(activeItem.url)}&filename=${encodeURIComponent(filename)}&_t=${Date.now()}`;

            const link = document.createElement('a');
            link.href = proxyUrl;
            link.setAttribute('download', filename); // Helper hint
            // link.target = '_self'; // Default, checks content-disposition

            document.body.appendChild(link);
            link.click();

            // Track download in analytics
            const dbType = 'duration' in activeItem || activeItem.url.includes('.mp4') ? 'videos' : 'images';
            import('../services/analyticsService').then(m => m.AnalyticsService.trackDownload(dbType, activeItem.id));

            // Cleanup after a delay to ensure click registered
            setTimeout(() => {
                document.body.removeChild(link);
                setIsDownloading(false);
            }, 2000);

        } catch (error: any) {
            console.error('Download trigger error:', error);
            setIsDownloading(false);
            // Fallback: If creating a link fails (rare), try opening in new tab
            window.open(activeItem.url, '_blank');
        }
    };

    const handleDownloadClick = () => {
        if (adCampaign && adCampaign.status === 'Active') {
            const duration = Math.max(1, adCampaign.duration || 10);
            setTimeLeft(duration);
            setIsAdPlaying(true);
            // If it's an image or google ad, it's already ready. If video, onPlay will set it.
            if (adCampaign.adType === 'Image' || adCampaign.adType === 'Google') setIsAdReady(true);

            setIsMuted(false);
            countdownStarted.current = false;

            // If it's a video, ensure it starts playing immediately
            if (adCampaign.adType === 'Video' && adCampaign.sourceType !== 'YouTube' && videoRef.current) {
                videoRef.current.play().catch(err => {
                    console.warn("Autoplay prevented, user interaction required", err);
                    // If blocked, the user already clicked "Download", so it might work now
                });
            }

            CampaignService.track(adCampaign.id, 'impression');
        } else {
            triggerDownload();
        }
    };

    const handleVideoAdPlay = () => {
        setIsAdReady(true);
    };

    const handleStopAd = () => {
        setIsAdPlaying(false);
        setIsAdReady(false);
        setTimeLeft(0);
        countdownStarted.current = false;

        // Explicitly pause the ad video
        if (videoRef.current) {
            videoRef.current.pause();
            videoRef.current.currentTime = 0;
        }
    };

    const handleAdClick = () => {
        if (adCampaign) CampaignService.track(adCampaign.id, 'click');
    };

    const getYouTubeEmbedUrl = (url: string, muted: boolean) => {
        try {
            let videoId = '';
            if (url.includes('youtube.com/watch?v=')) videoId = url.split('v=')[1].split('&')[0];
            else if (url.includes('youtu.be/')) videoId = url.split('youtu.be/')[1];
            if (videoId) return `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=${muted ? 1 : 0}&controls=0&modestbranding=1&rel=0`;
        } catch (e) { }
        return url;
    };

    if (!activeItem) return null;
    const taggedPeople = (activeItem.taggedSubjects || []).map(id => subjects.find(s => s.id === id)).filter(Boolean) as Subject[];

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md animate-fade-in p-2 sm:p-4">

            {/* PERSISTENT AD PLAYER (Smoother Transition) */}
            <div className={`absolute inset-0 z-[60] flex items-center justify-center bg-black/95 backdrop-blur-2xl transition-all duration-500 ${isAdPlaying && adCampaign ? 'opacity-100 pointer-events-auto scale-100' : 'opacity-0 pointer-events-none scale-105'}`}>
                {adCampaign && (
                    <div className="relative w-full max-w-5xl h-[70vh] flex flex-col bg-black border border-white/10 rounded-2xl shadow-2xl overflow-hidden">
                        <div className="absolute top-0 left-0 right-0 z-20 flex justify-between items-center p-4 bg-gradient-to-b from-black/80 to-transparent">
                            <div className="flex items-center gap-3">
                                <span className="text-xs font-bold tracking-widest text-white/80 uppercase bg-white/10 px-2 py-1 rounded">Advertisement</span>
                                <span className="text-sm font-medium text-white">
                                    {isAdReady ? `${timeLeft}s remaining` : 'Preparing Download...'}
                                </span>
                            </div>
                            <button onClick={handleStopAd} className="flex items-center gap-2 bg-red-500/20 hover:bg-red-500/40 text-red-400 px-4 py-2 rounded-lg text-sm font-bold transition-colors border border-red-500/20 backdrop-blur-md" aria-label="Stop Ad">
                                <StopCircle size={16} /> Stop Ad
                            </button>
                        </div>

                        <div className="relative flex-1 bg-gray-900 flex items-center justify-center overflow-hidden">
                            {adCampaign.adType === 'Google' && adCampaign.adCode ? (
                                <div className="w-full h-full bg-white flex items-center justify-center">
                                    <iframe 
                                        srcDoc={adCampaign.adCode} 
                                        style={{ width: '100%', height: '100%', border: 'none' }} 
                                        title="Advertisement"
                                        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                                    />
                                </div>
                            ) : adCampaign.adType === 'Video' ? (
                                adCampaign.sourceType === 'YouTube' ? (
                                    <div className="w-full h-full">
                                        <iframe
                                            width="100%"
                                            height="100%"
                                            src={getYouTubeEmbedUrl(adCampaign.mediaUrl, isMuted)}
                                            title="Ad Video"
                                            frameBorder="0"
                                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                            className="pointer-events-none"
                                            onLoad={() => setTimeout(() => setIsAdReady(true), 1000)}
                                        />
                                    </div>
                                ) : (
                                    <video
                                        ref={videoRef}
                                        src={adCampaign.mediaUrl}
                                        playsInline
                                        muted={isMuted}
                                        onPlay={handleVideoAdPlay}
                                        onCanPlay={() => !isAdPlaying && setIsAdReady(true)} // Buffer ready in background
                                        className="w-full h-full object-contain"
                                    />
                                )
                            ) : (
                                <div className="relative w-full h-full">
                                    <img src={adCampaign.mediaUrl} alt="Ad" className="w-full h-full object-cover" />
                                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/20 backdrop-blur-[2px]">
                                        <Sparkles size={64} className="text-white drop-shadow-lg mb-4 animate-pulse" />
                                        <h2 className="text-4xl font-bold text-white drop-shadow-lg text-center px-4">{adCampaign.adTitle}</h2>
                                        <p className="text-xl text-white/90 mt-2 font-medium drop-shadow-md">{adCampaign.adCTA}</p>
                                    </div>
                                </div>
                            )}

                            {!isAdReady && adCampaign.adType === 'Video' && isAdPlaying && (
                                <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                                    <Loader2 className="animate-spin text-primary" size={48} />
                                </div>
                            )}
                        </div>

                        {/* Ad Footer */}
                        <div className="relative z-20 p-6 bg-surface border-t border-white/10 flex flex-col gap-6">
                            <div className="w-full">
                                <h3 className="text-xl font-bold text-white truncate">{adCampaign.adTitle}</h3>
                                {adCampaign.adLink && (
                                    <a href={adCampaign.adLink} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline text-sm flex items-center gap-1 mt-1" onClick={handleAdClick}>
                                        Visit Website <ExternalLink size={12} />
                                    </a>
                                )}
                            </div>
                            <div className="flex items-center justify-between gap-4 w-full border-t border-white/5 pt-4">
                                {adCampaign.adType === 'Video' ? (
                                    <button onClick={() => setIsMuted(!isMuted)} className="p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors" aria-label={isMuted ? "Unmute Ad" : "Mute Ad"}>
                                        {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
                                    </button>
                                ) : <div></div>}

                                <div className="flex items-center gap-3 bg-white/5 px-6 py-3 rounded-xl border border-white/5 whitespace-nowrap ml-auto">
                                    {isAdReady ? (
                                        <>
                                            <Loader2 className="animate-spin text-primary" size={20} />
                                            <span className="font-medium text-white">Downloading in {timeLeft}s...</span>
                                        </>
                                    ) : (
                                        <span className="text-gray-400 text-sm">Preparing...</span>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-center z-10 bg-gradient-to-b from-black/80 to-transparent pointer-events-none">
                <div className="flex items-center text-white/80 space-x-4 pointer-events-auto">
                    {image && image.isGenerated && (
                        <span className="flex items-center text-xs font-semibold text-yellow-400 bg-yellow-400/10 px-3 py-1 rounded-full border border-yellow-400/20">
                            <Sparkles size={12} className="mr-1.5" /> Generated with Gemini
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-3 pointer-events-auto">
                    <button onClick={() => onSave && onSave(activeItem)} className={`p-2 rounded-full backdrop-blur-sm transition-colors ${isSaved ? 'bg-red-500/20 text-red-500' : 'bg-white/10 text-white hover:bg-white/20'}`} aria-label={isSaved ? "Remove from saved" : "Save to favorites"}>
                        <Heart size={24} fill={isSaved ? "currentColor" : "none"} />
                    </button>
                    <button onClick={onClose} className="p-2 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors backdrop-blur-sm" disabled={isAdPlaying} aria-label="Close lightbox">
                        <X size={24} />
                    </button>
                </div>
            </div>

            <div className="relative max-w-7xl w-full h-full flex flex-col md:flex-row items-center justify-center gap-4 md:gap-8 p-0 md:p-4">
                {/* 
            IMAGE CONTAINER
            Using max-h-[80vh] to ensure the image is always fully visible with padding,
            preventing cutoff by headers or footers on any screen size.
        */}
                <div className="relative flex-1 w-full min-h-0 flex items-center justify-center group h-full">
                    {hasPrev && (
                        <button onClick={(e) => { e.stopPropagation(); onPrev && onPrev(); }} className="absolute left-2 md:left-4 top-1/2 -translate-y-1/2 z-40 p-2 md:p-3 rounded-full bg-black/50 hover:bg-black/80 text-white border border-white/10 transition-all" aria-label="Previous image">
                            <ChevronLeft size={24} />
                        </button>
                    )}
                    {hasNext && (
                        <button onClick={(e) => { e.stopPropagation(); onNext && onNext(); }} className="absolute right-2 md:right-4 top-1/2 -translate-y-1/2 z-40 p-2 md:p-3 rounded-full bg-black/50 hover:bg-black/80 text-white border border-white/10 transition-all" aria-label="Next image">
                            <ChevronRight size={24} />
                        </button>
                    )}

                    {video ? (
                        <div className="relative w-full h-full flex items-center justify-center bg-black rounded-lg overflow-hidden shadow-2xl animate-slide-up">
                            <video src={video.url} controls autoPlay playsInline className="max-w-full max-h-[80vh] w-auto h-auto object-contain" />
                        </div>
                    ) : (
                        <div className="relative w-full h-full flex items-center justify-center animate-slide-up p-4">
                            <img
                                src={image?.optimizedUrl || image?.url}
                                alt={activeItem.title}
                                className="max-w-full max-h-[80vh] w-auto h-auto object-contain shadow-2xl rounded-sm"
                                onLoad={() => setIsImageLoaded(true)}
                            />

                            {/* 
                    GLASS EFFECT WATERMARK
                 */}
                            {isImageLoaded && image && !image.isGenerated && (
                                <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden select-none flex items-center justify-center">
                                    <div className="relative px-12 py-6 rounded-full overflow-hidden transform -rotate-12 border border-white/20 shadow-2xl opacity-60">
                                        <div className="absolute inset-0 bg-white/10 backdrop-blur-[4px]"></div>
                                        <div className="relative z-10 flex items-center gap-4">
                                            <span className="text-white font-black text-4xl sm:text-6xl tracking-[0.25em] uppercase drop-shadow-xl">Miezeer</span>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* 
            INFO SIDEBAR
        */}
                <div className="w-full md:w-80 lg:w-96 flex-shrink-0 bg-surface/80 backdrop-blur-md border border-white/10 rounded-2xl p-5 text-white animate-slide-up flex flex-col max-h-[40vh] md:max-h-none h-auto relative z-30">
                    <div
                        ref={sidebarScrollRef}
                        className="flex-1 overflow-y-auto custom-scrollbar pr-1"
                    >
                        <h2 className="text-xl md:text-2xl font-bold mb-1 leading-tight">{activeItem.title}</h2>
                        <p className="text-gray-400 text-xs md:text-sm mb-4 leading-relaxed">
                            {activeItem.description || 'Editorial High-Resolution Capture.'}
                        </p>

                        {taggedPeople.length > 0 && (
                            <div className="mb-6 p-4 bg-white/5 rounded-xl border border-white/5">
                                <div className="flex items-center gap-2 mb-3 text-primary">
                                    <Tag size={14} />
                                    <span className="text-xs font-bold uppercase tracking-wider">In This Image</span>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {taggedPeople.map(person => (
                                        <button
                                            key={person.id}
                                            onClick={() => { onClose(); if (onSubjectClick) onSubjectClick(person); }}
                                            className="flex items-center gap-2 pl-1 pr-3 py-1 bg-black/40 hover:bg-black/60 border border-primary/30 rounded-full transition-all"
                                        >
                                            {person.avatar ? (
                                                <img src={person.avatar} className="w-6 h-6 rounded-full object-cover" />
                                            ) : (
                                                <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-[10px] text-primary font-bold">{person.name[0]}</div>
                                            )}
                                            <span className="text-xs font-bold text-primary">{person.name}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex flex-col gap-2.5 mt-4 pt-4 border-t border-white/10">
                        <button
                            onClick={handleDownloadClick}
                            disabled={isDownloading}
                            className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold py-3.5 rounded-xl transition-all shadow-lg group"
                        >
                            {isDownloading ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
                            <span>{isDownloading ? 'Preparing...' : 'Free Download'}</span>
                            {!isDownloading && <span className="text-[10px] font-normal opacity-80 ml-1 border-l border-white/20 pl-2">Watch Ad</span>}
                        </button>

                        <button
                            onClick={() => onAddToCart && onAddToCart(activeItem)}
                            disabled={isInCart}
                            className={`w-full flex items-center justify-center gap-2 font-bold py-3 rounded-xl transition-colors ${isInCart ? 'bg-white/10 text-gray-400 cursor-not-allowed' : 'bg-primary hover:bg-green-500 text-black'}`}
                        >
                            {isInCart ? <Check size={18} /> : <ShoppingBag size={18} />}
                            {isInCart ? 'In Cart' : 'Add to Cart'}
                        </button>

                        <button
                            onClick={() => onLicenseClick && onLicenseClick(activeItem)}
                            className="w-full flex items-center justify-center gap-2 bg-white hover:bg-gray-200 text-black font-bold py-3 rounded-xl transition-colors"
                        >
                            <ShieldCheck size={18} /> License Now
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
