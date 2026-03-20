import React, { useMemo, useState, useEffect } from 'react';
import { Subject, GalleryImage, GalleryVideo, User } from '../types';
import { MasonryGrid } from './MasonryGrid';
import { VideoThumbnail } from './VideoThumbnail';
// Added missing Check icon to imports
import { Instagram, ArrowLeft, Shield, CheckCircle, Tag, Edit, EyeOff, Info, Check, Play, Clock, FileVideo, Loader2 } from 'lucide-react';
import { getOptimizedUrl } from '../services/imageOptimizer';

interface SubjectProfileProps {
    subject: Subject;
    images: GalleryImage[];
    videos: GalleryVideo[];
    onImageClick: (image: GalleryImage, list?: any[]) => void;
    onVideoClick: (video: GalleryVideo, list?: any[]) => void;
    onBack?: () => void;
    onClaim?: () => void;
    onEdit?: () => void;
    subjects?: Subject[];
    user?: User | null;
}

export const SubjectProfile: React.FC<SubjectProfileProps> = ({ subject, images, videos, onImageClick, onVideoClick, onBack, onClaim, onEdit, subjects, user }) => {

    const handleClaimClick = () => {
        if (subject.isClaimed) return;
        if (onClaim) onClaim();
    };

    const isOwner = user && subject.isClaimed && (user.id === subject.ownerId || user.role === 'Admin');

    // Local state for fetched subject images/videos
    const [fetchedImages, setFetchedImages] = useState<GalleryImage[]>([]);
    const [fetchedVideos, setFetchedVideos] = useState<GalleryVideo[]>([]);
    const [isClipsOnly, setIsClipsOnly] = useState(false);
    const [isMediaLoading, setIsMediaLoading] = useState(true);

    // Combine props images with fetched images
    const allImages = useMemo(() => {
        const map = new Map();
        images.forEach(img => map.set(img.id, img));
        fetchedImages.forEach(img => map.set(img.id, img));
        return Array.from(map.values()) as GalleryImage[];
    }, [images, fetchedImages]);

    const allVideos = useMemo(() => {
        const map = new Map();
        videos.forEach(vid => map.set(vid.id, vid));
        fetchedVideos.forEach(vid => map.set(vid.id, vid));
        return Array.from(map.values()) as GalleryVideo[];
    }, [videos, fetchedVideos]);

    // Fetch missing subject media
    useEffect(() => {
        let isMounted = true;

        const loadSubjectMedia = async () => {
            if (!subject.id) return;

            // Start loading
            setIsMediaLoading(true);
            console.log("[SubjectProfile] Discovering media for:", subject.name, "ID:", subject.id);

            try {
                const { DataService } = await import('../services/dataService');
                // Fetch Images & Videos in parallel with fallback queries for slug, name, and legacy IDs
                const legacyId = '41fdf4c8-f60c-4897-8e24-5c1d24095d5c';
                const [
                    directImg, taggedImg, slugImg, nameImg, legacyImg,
                    directVid, taggedVid, slugVid, nameVid, legacyVid
                ] = await Promise.all([
                    DataService.getByField<GalleryImage>('images', 'subjectId', subject.id),
                    DataService.getByField<GalleryImage>('images', 'taggedSubjects', subject.id, 'array-contains'),
                    subject.slug ? DataService.getByField<GalleryImage>('images', 'taggedSubjects', subject.slug, 'array-contains') : Promise.resolve([]),
                    DataService.getByField<GalleryImage>('images', 'taggedSubjects', subject.name, 'array-contains'),
                    DataService.getByField<GalleryImage>('images', 'taggedSubjects', legacyId, 'array-contains'),
                    DataService.getByField<GalleryVideo>('videos', 'subjectId', subject.id),
                    DataService.getByField<GalleryVideo>('videos', 'taggedSubjects', subject.id, 'array-contains'),
                    subject.slug ? DataService.getByField<GalleryVideo>('videos', 'taggedSubjects', subject.slug, 'array-contains') : Promise.resolve([]),
                    DataService.getByField<GalleryVideo>('videos', 'taggedSubjects', subject.name, 'array-contains'),
                    DataService.getByField<GalleryVideo>('videos', 'taggedSubjects', legacyId, 'array-contains')
                ]);

                if (isMounted) {
                    setFetchedImages([...directImg, ...taggedImg, ...slugImg, ...nameImg, ...legacyImg]);
                    setFetchedVideos([...directVid, ...taggedVid, ...slugVid, ...nameVid, ...legacyVid]);
                    setIsMediaLoading(false);
                }
            } catch (e) {
                console.error("Failed to load subject media", e);
                if (isMounted) setIsMediaLoading(false);
            }
        };

        loadSubjectMedia();

        return () => {
            isMounted = false;
        };
    }, [subject.id]);

    // Logic: Sort and Filter images based on subject.mediaConfig
    const displayImages = useMemo(() => {
        const config = subject.mediaConfig || {};

        // 1. Sort based on custom owner order
        const sorted = [...allImages].sort((a, b) => {
            const orderA = config[a.id]?.order ?? 99999;
            const orderB = config[b.id]?.order ?? 99999;

            if (orderA !== orderB) return orderA - orderB;
            // Fallback to creation date if order is same (newest first)
            return b.createdAt - a.createdAt;
        });

        // 2. Filter hidden
        // If owner, show hidden items but mark them. If public, hide them.
        if (isOwner) return sorted;

        return sorted.filter(img => !config[img.id]?.isHidden);
    }, [allImages, subject.mediaConfig, isOwner]);

    // Mixed Media list for unified grid — uses displayImages (filtered) instead of allImages
    const displayMedia = useMemo(() => {
        return [...displayImages, ...allVideos].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }, [displayImages, allVideos]);

    // Use subject.avatar if available, otherwise fallback to the first tagged image
    const displayAvatar = subject.avatar || (displayImages.length > 0 ? (displayImages[0].optimizedUrl || displayImages[0].url) : null);

    return (
        <div className="min-h-screen bg-background text-white relative">

            {/* Immersive Profile Header */}
            <div className="absolute top-0 left-0 right-0 h-[65vh] z-0 overflow-hidden pointer-events-none">
                {subject.coverImage ? (
                    <div className="relative w-full h-full">
                        <img
                            src={getOptimizedUrl(subject.coverImage, 1600)}
                            alt="Profile Cover"
                            className="w-full h-full object-cover opacity-50 blur-[2px] scale-105 transition-opacity duration-1000"
                        />
                        <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-background/60 to-background" />
                    </div>
                ) : (
                    <div className="w-full h-full bg-gradient-to-b from-[#2563eb]/20 via-background/80 to-background opacity-50" />
                )}
            </div>

            {/* Main Content */}
            <div className="relative z-10 px-4 md:px-8 pt-8 animate-fade-in max-w-[1800px] mx-auto pb-32">

                {/* Navigation & Controls */}
                <div className="flex justify-between items-center mb-12">
                    <button
                        onClick={onBack ? onBack : () => window.history.back()}
                        className="flex items-center gap-3 px-5 py-2.5 bg-black/40 hover:bg-black/60 border border-white/10 rounded-2xl backdrop-blur-2xl transition-all text-sm font-bold shadow-xl group"
                    >
                        <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" /> Back
                    </button>

                    <div className="flex items-center gap-3">
                        {isOwner && (
                            <button
                                onClick={onEdit}
                                className="flex items-center gap-2 px-6 py-2.5 bg-white text-black font-black rounded-2xl hover:bg-gray-200 transition-all shadow-2xl shadow-white/10 uppercase tracking-widest text-xs"
                            >
                                <Edit size={16} /> Manage Profile
                            </button>
                        )}

                        {subject.isClaimed ? (
                            <div className="flex items-center gap-2 px-5 py-2.5 bg-green-500/10 border border-green-500/20 rounded-2xl text-green-400 text-xs font-black uppercase tracking-widest backdrop-blur-2xl">
                                <CheckCircle size={16} /> Verified Official
                            </div>
                        ) : (
                            <button
                                onClick={handleClaimClick}
                                className="flex items-center gap-2 px-6 py-2.5 bg-primary hover:bg-green-500 text-black font-black rounded-2xl transition-all text-xs shadow-2xl shadow-primary/20 hover:scale-105 active:scale-95 uppercase tracking-widest"
                            >
                                <Shield size={16} className="text-black" /> Claim Profile
                            </button>
                        )}
                    </div>
                </div>

                {/* Identity Header */}
                <div className="flex flex-col md:flex-row gap-10 items-start mb-20">

                    {/* Avatar - High Contrast */}
                    <div className="w-48 h-48 md:w-64 md:h-64 rounded-[3.5rem] bg-surface flex-shrink-0 overflow-hidden shadow-[0_30px_60px_-15px_rgba(0,0,0,0.7)] border-4 border-white/5 relative group transform transition-transform duration-700 hover:scale-105">
                        {displayAvatar ? (
                            <img
                                src={getOptimizedUrl(displayAvatar, 800)}
                                alt={subject.name}
                                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                            />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-6xl font-black text-white/10 bg-gradient-to-br from-white/10 to-transparent">
                                {subject.name.split(' ').map(n => n[0]).join('')}
                            </div>
                        )}
                    </div>

                    {/* Info Column */}
                    <div className="flex-1 flex flex-col justify-center h-full pt-4">
                        <h1 className="text-6xl md:text-8xl font-black text-white mb-4 tracking-tighter drop-shadow-2xl leading-none">{subject.name}</h1>

                        <div className="mb-6">
                            <span className="bg-white/5 backdrop-blur-2xl text-primary border border-primary/20 px-6 py-2 rounded-full text-xs font-black uppercase tracking-[0.2em] shadow-xl">
                                {subject.role || 'Public Figure'}
                            </span>
                        </div>

                        <p className="text-gray-300 text-lg md:text-2xl mb-10 max-w-3xl leading-relaxed font-light drop-shadow-lg italic opacity-90">
                            {subject.bio || "This verified professional hasn't added a biography yet."}
                        </p>

                        <div className="flex flex-wrap items-center gap-4">
                            {subject.socials?.instagram && (
                                <a href={`https://instagram.com/${subject.socials.instagram.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 bg-gradient-to-r from-[#833ab4] via-[#fd1d1d] to-[#fcb045] text-white px-6 py-3 rounded-2xl text-sm font-black shadow-2xl hover:scale-105 transition-all uppercase tracking-widest">
                                    <Instagram size={20} /> {subject.socials.instagram}
                                </a>
                            )}
                            {subject.socials?.twitter && (
                                <a href={`https://twitter.com/${subject.socials.twitter.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 bg-black/60 backdrop-blur-2xl border border-white/10 text-white px-6 py-3 rounded-2xl text-sm font-black shadow-2xl hover:bg-black/80 transition-all uppercase tracking-widest">
                                    <span className="text-lg">𝕏</span> {subject.socials.twitter}
                                </a>
                            )}
                            {subject.socials?.linkedin && (
                                <a href={subject.socials.linkedin} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 bg-[#0077b5] text-white px-6 py-3 rounded-2xl text-sm font-black shadow-2xl hover:bg-[#006396] transition-all uppercase tracking-widest">
                                    <Check size={20} /> LinkedIn
                                </a>
                            )}
                        </div>
                    </div>

                    {/* Metrics Dashboard */}
                    <div className="flex flex-row md:flex-col gap-4 w-full md:w-auto mt-8 md:mt-0">
                        <div className="flex-1 md:w-40 bg-black/40 backdrop-blur-2xl border border-white/10 rounded-[2rem] p-6 flex flex-col items-center justify-center text-center shadow-2xl hover:border-primary/30 transition-colors">
                            <span className="text-4xl font-black text-white leading-none">
                                {isMediaLoading ? '...' : displayImages.length}
                            </span>
                            <span className="text-[10px] text-gray-500 uppercase tracking-[0.2em] font-black mt-2">Assets</span>
                        </div>
                        <button
                            onClick={() => setIsClipsOnly(!isClipsOnly)}
                            className={`flex-1 md:w-40 backdrop-blur-2xl border rounded-[2rem] p-6 flex flex-col items-center justify-center text-center shadow-2xl transition-all duration-500 scale-100 active:scale-95 ${isClipsOnly
                                ? 'bg-purple-500/20 border-purple-500/50 text-purple-400'
                                : 'bg-black/40 border-white/10 text-white hover:border-[#a855f7]/30'
                                }`}
                        >
                            <span className="text-4xl font-black leading-none">
                                {isMediaLoading ? '...' : allVideos.length}
                            </span>
                            <span className="text-[10px] uppercase tracking-[0.2em] font-black mt-2">
                                {isClipsOnly ? 'Viewing Clips' : 'Clips'}
                            </span>
                        </button>
                    </div>
                </div>

                {/* Content Section */}
                <div className="space-y-12">
                    <div className="flex items-center justify-between border-b border-white/5 pb-8">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-primary/10 rounded-2xl text-primary shadow-inner">
                                <Tag size={24} />
                            </div>
                            <div>
                                <h2 className="text-3xl font-black text-white tracking-tighter uppercase">Curated Gallery</h2>
                                <p className="text-gray-500 text-sm">Editorial high-resolution documentation</p>
                            </div>
                        </div>
                        {isOwner && (
                            <div className="hidden sm:flex items-center gap-3 text-primary bg-primary/10 px-4 py-2 rounded-xl border border-primary/20 text-[10px] font-black uppercase tracking-widest">
                                <Info size={14} /> Owner Managed View
                            </div>
                        )}
                    </div>

                    {/* Admin/Owner Notices */}
                    {isOwner && displayImages.some(img => subject.mediaConfig?.[img.id]?.isHidden) && (
                        <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-2xl flex items-center gap-4 text-yellow-500 text-sm animate-pulse shadow-xl">
                            <div className="w-10 h-10 rounded-xl bg-yellow-500/20 flex items-center justify-center flex-shrink-0">
                                <EyeOff size={20} />
                            </div>
                            <div>
                                <strong className="block font-black uppercase tracking-widest text-[10px]">Private Assets Visible</strong>
                                <span>Some assets are hidden from the public. Only you can see them marked below.</span>
                            </div>
                        </div>
                    )}

                    {/* Mixed Masonry Grid */}
                    <div className="pb-12 min-h-[400px]">
                        {isMediaLoading ? (
                            <div className="flex flex-col items-center justify-center py-20 opacity-50">
                                <Loader2 className="animate-spin text-primary mb-4" size={40} />
                                <p className="text-xs font-black uppercase tracking-widest">Discovering Media...</p>
                            </div>
                        ) : (
                            <MasonryGrid
                                media={displayMedia}
                                onImageClick={onImageClick}
                                onVideoClick={onVideoClick}
                                subjects={subjects}
                                isClipsOnly={isClipsOnly}
                                contextName={isOwner ? "OWNER VIEW" : undefined}
                                mediaConfig={subject.mediaConfig}
                                isOwner={isOwner}
                            />
                        )}
                    </div>

                    {/* Videos Section */}
                    {allVideos.length > 0 && (
                        <div className="pt-20 border-t border-white/5">
                            <div className="flex items-center gap-4 mb-12">
                                <div className="p-3 bg-purple-500/10 rounded-2xl text-purple-400 shadow-inner">
                                    <FileVideo size={24} />
                                </div>
                                <div>
                                    <h2 className="text-3xl font-black text-white tracking-tighter uppercase">Subject Clips</h2>
                                    <p className="text-gray-500 text-sm">Professional video coverage and highlights</p>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                                {allVideos.map((video) => (
                                    <div
                                        key={video.id}
                                        onClick={() => onVideoClick(video)}
                                        className="group relative aspect-video rounded-3xl overflow-hidden cursor-pointer bg-surface border border-white/5 hover:border-purple-500/50 transition-all duration-500 shadow-2xl"
                                    >
                                        <VideoThumbnail
                                            video={video}
                                            imgClassName="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-all duration-700 scale-100 group-hover:scale-105"
                                            videoClassName="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-all duration-700 scale-100 group-hover:scale-105"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent opacity-100 group-hover:opacity-80 transition-opacity" />

                                        <div className="absolute inset-0 flex items-center justify-center">
                                            <div className="w-16 h-16 rounded-full bg-purple-500 text-black flex items-center justify-center shadow-2xl shadow-purple-500/40 transform scale-90 opacity-0 group-hover:scale-100 group-hover:opacity-100 transition-all duration-500">
                                                <Play fill="currentColor" size={32} className="translate-x-1" />
                                            </div>
                                        </div>

                                        <div className="absolute bottom-0 left-0 right-0 p-8">
                                            <h3 className="text-xl font-black text-white mb-2 tracking-tight group-hover:text-purple-400 transition-colors uppercase">{video.title}</h3>
                                            <div className="flex items-center gap-4 text-xs font-bold text-gray-400 uppercase tracking-widest">
                                                <span className="flex items-center gap-1.5"><Clock size={14} /> {video.duration}</span>
                                                <span className="bg-white/5 px-2 py-0.5 rounded border border-white/10">{video.category || 'Clip'}</span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
};
