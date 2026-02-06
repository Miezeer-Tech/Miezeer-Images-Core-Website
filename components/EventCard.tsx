
import React, { useState } from 'react';
import { MapPin, Calendar, Images, ImageOff } from 'lucide-react';
import { Event } from '../types';
import { getOptimizedUrl } from '../services/imageOptimizer';

interface EventCardProps {
  event: Event;
  onClick: (event: Event) => void;
}

export const EventCard: React.FC<EventCardProps> = ({ event, onClick }) => {
  const [hasError, setHasError] = useState(false);
  const displaySrc = hasError ? event.coverImage : getOptimizedUrl(event.coverImage, 600);

  return (
    <div 
      className="group cursor-pointer relative h-full flex flex-col"
      onClick={() => onClick(event)}
    >
      <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-surface border border-white/5 shadow-lg group-hover:shadow-primary/20 group-hover:border-primary/30 transition-all duration-300">
        <img 
          src={displaySrc} 
          alt={event.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          onError={() => setHasError(true)}
        />
        
        {/* Overlay for hover state to show info more prominently */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4">
            <h3 className="font-bold text-lg text-white drop-shadow-md translate-y-2 group-hover:translate-y-0 transition-transform">{event.title}</h3>
            <div className="flex items-center justify-between text-gray-200 text-xs mt-1 translate-y-2 group-hover:translate-y-0 transition-transform delay-75">
            <span className="flex items-center gap-1.5"><MapPin size={12} /> {event.location}</span>
            <span className="flex items-center gap-1.5"><Calendar size={12} /> {event.date}</span>
            <span className="flex items-center gap-1.5 bg-white/10 px-1.5 py-0.5 rounded">
                <Images size={10} /> {Number.isNaN(event.imageCount) ? 0 : event.imageCount || 0}
            </span>
            </div>
        </div>
      </div>
      
      {/* Title below image for grid readability if not hovering */}
      <div className="mt-3 px-1">
          <h3 className="font-bold text-white text-sm line-clamp-1 group-hover:text-primary transition-colors">{event.title}</h3>
          <p className="text-xs text-gray-400 mt-0.5">{event.date}</p>
      </div>
    </div>
  );
};
