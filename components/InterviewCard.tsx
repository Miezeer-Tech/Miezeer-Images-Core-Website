
import React, { useState } from 'react';
import { PlayCircle, Film, Calendar } from 'lucide-react';
import { Interview } from '../types';
import { getOptimizedUrl } from '../services/imageOptimizer';
import { isVideoUrl } from './VideoThumbnail';

interface InterviewCardProps {
  interview: Interview;
}

export const InterviewCard: React.FC<InterviewCardProps> = ({ interview }) => {
  const [hasError, setHasError] = useState(false);
  const displaySrc = hasError ? interview.coverImage : getOptimizedUrl(interview.coverImage, 600);

  return (
    <div className="group relative h-[360px] rounded-xl overflow-hidden cursor-pointer bg-surface border border-white/5 shadow-lg hover:shadow-2xl transition-all duration-300">
      {isVideoUrl(interview.coverImage) ? (
        <video
          src={interview.coverImage}
          autoPlay
          muted
          loop
          playsInline
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          onError={() => setHasError(true)}
        />
      ) : (
        <img 
          src={displaySrc} 
          alt={interview.title}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          onError={() => setHasError(true)}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent opacity-90 transition-opacity" />
      
      {/* Play Icon Centered */}
       <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 transform scale-90 group-hover:scale-100">
            <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-2xl">
                <PlayCircle className="text-white fill-white/20" size={32} />
            </div>
        </div>

      <div className="absolute bottom-0 left-0 right-0 p-6 transform translate-y-2 group-hover:translate-y-0 transition-transform duration-300">
        <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-wider mb-3">
            <Calendar size={12} /> {interview.date}
        </div>
        <h3 className="text-2xl font-bold text-white mb-2 leading-tight line-clamp-2">{interview.title}</h3>
        {interview.description && (
            <p className="text-gray-300 text-sm line-clamp-1 mb-4 font-light">{interview.description}</p>
        )}
        
         <div className="flex items-center gap-1.5 bg-white/10 w-fit px-3 py-1 rounded-full text-xs text-gray-200 backdrop-blur-sm border border-white/5">
            <Film size={12} /> {interview.videoCount} Videos
        </div>
      </div>
    </div>
  );
};
