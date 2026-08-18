import React, { useState, useEffect, useRef } from 'react';
import { GalleryImage, GalleryVideo, Subject } from '../types';
import { Maximize2, Heart, ImageOff, Loader2, User, Play, Clock, EyeOff } from 'lucide-react';
import { getOptimizedUrl } from '../services/imageOptimizer';

interface ImageCardProps {
  item: GalleryImage | GalleryVideo;
  isSaved?: boolean;
  onClick: (image: GalleryImage, list?: any[]) => void;
  onVideoClick?: (video: GalleryVideo, list?: any[]) => void;
  onSave?: (e: React.MouseEvent, image: GalleryImage) => void;
  onSubjectClick?: (subject: Subject) => void;
  subjects?: Subject[];
  contextName?: string;
  isClipsOnly?: boolean;
  isHidden?: boolean;
  isOwner?: boolean;
  onToggleVisibility?: (e: React.MouseEvent, imageId: string) => void;
}

export const ImageCard: React.FC<ImageCardProps> = ({
  item,
  isSaved = false,
  onClick,
  onVideoClick,
  onSave,
  onSubjectClick,
  subjects = [],
  contextName,
  isClipsOnly = false,
  isHidden = false,
  isOwner = false,
  onToggleVisibility
}) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const isVideo = 'duration' in item;

  const taggedPeople = (item.taggedSubjects || [])
    .map(id => subjects.find(s => s.id === id))
    .filter((s): s is Subject => !!s);

  useEffect(() => {
    if (imgRef.current?.complete) {
      setIsLoaded(true);
    }
  }, []);

  // 10s Loop Logic for Videos
  const handleTimeUpdate = () => {
    if (videoRef.current && videoRef.current.currentTime >= 10) {
      videoRef.current.currentTime = 0;
    }
  };

  const displayPrice = item.eventId ? 199 : (item.price ?? 5);

  // Image handling
  const imageItem = item as GalleryImage;
  const displaySrc = imageItem.optimizedUrl || getOptimizedUrl(imageItem.url, 800);

  // Dimming logic: Dim if showing clips only and this is an image, or if the image is explicitly hidden
  const isDimmed = (isClipsOnly && !isVideo) || isHidden;

  return (
    <div
      className={`relative group rounded-2xl overflow-hidden bg-surface border border-white/5 transition-all duration-700 cursor-zoom-in mb-6 break-inside-avoid ${isDimmed ? 'opacity-40 grayscale-[50%] brightness-75 scale-95' : 'hover:shadow-2xl hover:shadow-primary/5'
        }`}
      onClick={() => isVideo ? (onVideoClick && onVideoClick(item as GalleryVideo)) : onClick(item as GalleryImage)}
    >
      <div className="relative w-full bg-white/5 overflow-hidden">
        {!isLoaded && !hasError && !isVideo && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/5 z-10 min-h-[200px]">
            <Loader2 className="text-white/20 animate-spin" size={24} />
          </div>
        )}

        {hasError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-700 bg-white/5 h-48">
            <ImageOff size={20} className="mb-2 opacity-30" />
            <span className="text-[9px] font-bold uppercase tracking-widest opacity-30">Unavailable</span>
          </div>
        )}

        {isVideo ? (
          <div className="relative aspect-video bg-black">
            <video
              ref={videoRef}
              src={item.url}
              className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity duration-700"
              muted
              autoPlay
              loop
              playsInline
              onTimeUpdate={handleTimeUpdate}
            />
            {/* Play Indicator for Video */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-12 h-12 rounded-full bg-primary/20 backdrop-blur-md border border-primary/30 flex items-center justify-center text-primary group-hover:scale-110 transition-transform duration-500">
                <Play size={20} fill="currentColor" className="translate-x-0.5" />
              </div>
            </div>
            {/* Duration Badge */}
            <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-md border border-white/10 px-2.5 py-1 rounded-full flex items-center gap-1.5 text-[10px] font-bold text-white/80">
              <Clock size={12} />
              <span>{(item as GalleryVideo).duration}</span>
              <span className="w-1 h-1 rounded-full bg-primary animate-pulse ml-1" />
            </div>
          </div>
        ) : (
          <img
            ref={imgRef}
            src={displaySrc}
            alt={item.title}
            className={`w-full h-auto block transition-all duration-700 ease-out group-hover:scale-[1.02] ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
            loading="lazy"
            decoding="async"
            onLoad={() => setIsLoaded(true)}
            onError={() => setHasError(true)}
          />
        )}

        {/* Professional Soft Watermark Overlay - Only for Images */}
        {isLoaded && !isVideo && !item.isGenerated && (
          <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden select-none opacity-20 group-hover:opacity-10 transition-opacity duration-700">
            <div className="absolute inset-0 watermark-pattern mix-blend-overlay"></div>
          </div>
        )}

        {/* Owner Visibility Toggle - Permanent on Mobile/Desktop for easy access */}
        {isOwner && onToggleVisibility && !isVideo && (
          <button
            onClick={(e) => { e.stopPropagation(); e.preventDefault(); onToggleVisibility(e, item.id); }}
            className={`absolute top-3 right-3 z-30 p-2.5 rounded-full backdrop-blur-xl border transition-all duration-300 shadow-xl ${isHidden
              ? 'bg-yellow-500 text-black border-yellow-500 shadow-yellow-500/30'
              : 'bg-black/60 text-white border-white/20 hover:bg-yellow-500 hover:text-black hover:border-yellow-500'
              }`}
            aria-label={isHidden ? "Unhide from public" : "Hide from public"}
            title={isHidden ? "Unhide from public" : "Hide from public"}
          >
            {isHidden ? <EyeOff size={16} /> : <EyeOff size={16} />}
          </button>
        )}

        {/* Hidden Image Badge — visible only to profile owners */}
        {isHidden && !isOwner && (
          <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5 bg-yellow-500/80 backdrop-blur-md text-black px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider shadow-lg">
            <EyeOff size={12} />
            <span>Hidden</span>
          </div>
        )}
      </div>

      {/* Content Overlay - Slides up on hover */}
      <div className={`absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-all duration-400 flex flex-col justify-between p-5 z-20 pointer-events-none ${isClipsOnly && !isVideo ? 'hidden' : ''}`}>
        <div className="flex justify-end gap-2 translate-y-[-10px] group-hover:translate-y-0 transition-transform duration-500 pointer-events-auto">

          {!isVideo && (
            <button
              onClick={(e) => { e.stopPropagation(); onSave && onSave(e, item as GalleryImage); }}
              className={`p-2.5 rounded-full backdrop-blur-xl border transition-all duration-300 ${isSaved
                ? 'bg-red-500 text-white border-red-500 shadow-lg shadow-red-500/20'
                : 'bg-black/40 text-white border-white/10 hover:bg-white hover:text-black'
                }`}
              aria-label={isSaved ? "Remove from saved" : "Save to favorites"}
            >
              <Heart size={16} fill={isSaved ? "currentColor" : "none"} />
            </button>
          )}
          <div className="bg-black/40 backdrop-blur-xl border border-white/10 p-2.5 rounded-full text-white">
            <Maximize2 size={16} />
          </div>
        </div>

        <div className="translate-y-[10px] group-hover:translate-y-0 transition-transform duration-500 delay-75">
          {taggedPeople.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {taggedPeople.slice(0, 2).map(subject => (
                <button
                  key={subject.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onSubjectClick) onSubjectClick(subject);
                  }}
                  className="flex items-center gap-1 bg-white/10 hover:bg-primary hover:text-black text-white text-[10px] font-bold px-2.5 py-1 rounded-full backdrop-blur-md transition-all border border-white/10"
                >
                  <User size={8} /> {subject.name}
                </button>
              ))}
            </div>
          )}

          <h3 className="text-white font-bold text-base leading-tight mb-2 line-clamp-2 drop-shadow-md">{item.title}</h3>

          <div className="flex justify-between items-center pt-2.5 border-t border-white/10">
            <p className="text-gray-300 text-[10px] font-bold uppercase tracking-wider">
              {contextName || item.category || 'Editorial'}
            </p>
            {!item.eventId && (
              <span className="text-[10px] font-black text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20 backdrop-blur-md">
                {displayPrice} CR
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
