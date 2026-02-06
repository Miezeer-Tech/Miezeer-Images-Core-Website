
import React, { useState, useMemo } from 'react';
import { Event } from '../types';
import { EventCard } from './EventCard';
import { GlassSearchBar } from './GlassSearchBar';
import { Calendar } from 'lucide-react';

interface EventsGridProps {
  events: Event[];
  onEventClick: (event: Event) => void;
}

export const EventsGrid: React.FC<EventsGridProps> = ({ events, onEventClick }) => {
  const [searchQuery, setSearchQuery] = useState('');

  const displayEvents = useMemo(() => {
    // 1. Filter
    const filtered = events.filter(event => 
      event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      event.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (event.description && event.description.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    // 2. Sort by Date (Newest First)
    return filtered.sort((a, b) => {
        const dateA = new Date(a.date).getTime();
        const dateB = new Date(b.date).getTime();
        
        const validA = !isNaN(dateA);
        const validB = !isNaN(dateB);

        if (validA && validB) {
            return dateB - dateA;
        }
        if (validA) return -1; // Valid dates come before invalid ones
        if (validB) return 1;
        return 0;
    });
  }, [events, searchQuery]);

  return (
    <div className="w-full mx-auto px-4 sm:px-8 py-12 animate-fade-in">
      <div className="mb-12">
         <span className="text-primary font-bold text-xs tracking-widest uppercase mb-3 block">Live Coverage</span>
         <h1 className="text-5xl font-bold text-white mb-4 tracking-tight">All Events</h1>
         <p className="text-gray-400 max-w-2xl text-lg mb-8 leading-relaxed">
            Exclusive access to red carpets, galas, and global happenings.
         </p>
         <div className="max-w-xl">
            <GlassSearchBar 
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search events by name, location..."
                showButton={false}
            />
         </div>
      </div>

      {displayEvents.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-secondary border border-dashed border-white/10 rounded-2xl bg-white/5">
          <Calendar size={48} className="mb-4 opacity-50" />
          <p className="text-lg font-bold text-white">No events found</p>
          <p className="text-sm text-gray-500">Try adjusting your search criteria.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-6">
            {displayEvents.map((event) => (
            <div key={event.id} className="h-full">
                <EventCard 
                    event={event} 
                    onClick={onEventClick} 
                />
            </div>
            ))}
        </div>
      )}
    </div>
  );
};
