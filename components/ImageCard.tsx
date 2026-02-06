
import React, { useState, useEffect, useRef } from 'react';
import { GalleryImage, Subject } from '../types';
import { Maximize2, Heart, ImageOff, Loader2, User } from 'lucide-react';
import { getOptimizedUrl } from '../services/imageOptimizer';

interface ImageCardProps {
  image: GalleryImage;
  isSaved?: boolean;
  onClick: (image: GalleryImage) => void;
  onSave?: (e: React.MouseEvent, image: GalleryImage) => void;
  onSubjectClick?: (subject: Subject) => void;
  subjects?: Subject[];
  contextName?: string; 
}

export const ImageCard: React.FC<ImageCardProps> = ({ 
  image, 
  isSaved = false, 
  onClick, 
  onSave, 
  onSubjectClick, 
  subjects = [], 
  contextName 
}) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  const taggedPeople = (image.taggedSubjects || [])
    .map(id => subjects.find(s => s.id === id))
    .filter((s): s is Subject => !!s);

  useEffect(() => {
    if (imgRef.current?.complete) {
      setIsLoaded(true);
    }
  }, []);

  const displayPrice = image.eventId ? 1 : (image.price ?? 5);
  // Optimize for card size (e.g. 800px width for standard grid)
  const displaySrc = image.optimizedUrl || getOptimizedUrl(image.url, 800);

  return (
    <div 
      className="relative group rounded-2xl overflow-hidden bg-surface border border-white/5 transition-all duration-500 hover:shadow-2xl hover:shadow-primary/5 cursor-zoom-in mb-6 break-inside-avoid"
      onClick={() => onClick(image)}
    >
      <div className="relative w-full bg-white/5 overflow-hidden">
        {!isLoaded && !hasError && (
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

        {/* Full Image Display - No Object Cover cropping */}
        <img
            ref={imgRef}
            src={displaySrc}
            alt={image.title}
            className={`w-full h-auto block transition-all duration-700 ease-out group-hover:scale-[1.02] ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
            loading="lazy"
            onLoad={() => setIsLoaded(true)}
            onError={() => setHasError(true)}
        />

        {/* Professional Soft Watermark Overlay */}
        {isLoaded && !image.isGenerated && (
            <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden select-none opacity-20 group-hover:opacity-10 transition-opacity duration-700">
                <div className="absolute inset-0 watermark-pattern mix-blend-overlay"></div>
            </div>
        )}
      </div>
      
      {/* Content Overlay - Slides up on hover */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-all duration-400 flex flex-col justify-between p-5 z-20">
        <div className="flex justify-end gap-2 translate-y-[-10px] group-hover:translate-y-0 transition-transform duration-500">
             <button 
                onClick={(e) => { e.stopPropagation(); onSave && onSave(e, image); }}
                className={`p-2.5 rounded-full backdrop-blur-xl border transition-all duration-300 ${
                    isSaved 
                    ? 'bg-red-500 text-white border-red-500 shadow-lg shadow-red-500/20' 
                    : 'bg-black/40 text-white border-white/10 hover:bg-white hover:text-black'
                }`}
             >
                <Heart size={16} fill={isSaved ? "currentColor" : "none"} />
            </button>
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

          <h3 className="text-white font-bold text-base leading-tight mb-2 line-clamp-2 drop-shadow-md">{image.title}</h3>
          
          <div className="flex justify-between items-center pt-2.5 border-t border-white/10">
             <p className="text-gray-300 text-[10px] font-bold uppercase tracking-wider">
                {contextName || image.category || 'Editorial'}
             </p>
             <span className="text-[10px] font-black text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20 backdrop-blur-md">
                {displayPrice} CR
             </span>
          </div>
        </div>
      </div>
    </div>
  );
};
