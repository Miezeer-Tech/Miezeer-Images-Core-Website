import React, { useState, useMemo, useEffect } from 'react';
import { Event, GalleryImage, Subject } from '../types';
import { EventCard } from './EventCard';
import { GlassSearchBar } from './GlassSearchBar';
import { Calendar } from 'lucide-react';
import { DataService } from '../services/dataService';
import { getDb } from '../services/firebase';
import { doc, getDoc } from 'firebase/firestore';

interface EventsGridProps {
  events: Event[];
  images?: GalleryImage[];
  subjects?: Subject[];
  onEventClick: (event: Event) => void;
}

export const EventsGrid: React.FC<EventsGridProps> = ({ events, images = [], subjects = [], onEventClick }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState<'event' | 'person'>('event');
  const [extraEvents, setExtraEvents] = useState<Event[]>([]);
  const [matchedEventIds, setMatchedEventIds] = useState<Set<string>>(new Set());
  const [isSearching, setIsSearching] = useState(false);

  // Debounced Search Effect
  useEffect(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q || searchMode === 'event') {
      setExtraEvents([]);
      setMatchedEventIds(new Set());
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        // 1. Find matching subjects in local state
        const matchingSubjects = subjects.filter(s => s.name.toLowerCase().includes(q));

        if (matchingSubjects.length > 0) {
          // 2. Deep Search: Fetch images for these subjects
          const subjectsToQuery = matchingSubjects.slice(0, 3);

          const imagePromises = subjectsToQuery.map(s =>
            DataService.getByField<GalleryImage>('images', 'taggedSubjects', s.id, 'array-contains')
          );

          const imageResults = await Promise.all(imagePromises);
          const foundImages = imageResults.flat();

          // 3. Extract Event IDs
          const foundEventIds = new Set(foundImages.map(img => img.eventId).filter(Boolean) as string[]);
          setMatchedEventIds(foundEventIds);

          // 4. Identify missing events
          const knownEventIds = new Set(events.map(e => e.id));
          const missingEventIds = Array.from(foundEventIds).filter(id => !knownEventIds.has(id));

          if (missingEventIds.length > 0) {
            const db = getDb();

            if (db) {
              const eventPromises = missingEventIds.map(id => getDoc(doc(db, 'events', id)));
              const eventSnaps = await Promise.all(eventPromises);
              const newEvents = eventSnaps
                .filter(snap => snap.exists())
                .map(snap => ({ id: snap.id, ...snap.data() } as Event));

              setExtraEvents(newEvents);
            }
          } else {
            setExtraEvents([]);
          }
        } else {
          setExtraEvents([]);
          setMatchedEventIds(new Set());
        }
      } catch (error) {
        console.error("Deep search failed", error);
      } finally {
        setIsSearching(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchQuery, subjects, events, searchMode]);

  const displayEvents = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    // Combine props.events + extraEvents
    const allEvents = [...events, ...extraEvents];
    const uniqueEvents = Array.from(new Map(allEvents.map(e => [e.id, e])).values());

    if (!q) return uniqueEvents.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    // Filter Logic based on Mode
    if (searchMode === 'event') {
      return uniqueEvents.filter(event =>
        event.title.toLowerCase().includes(q) ||
        event.location.toLowerCase().includes(q) ||
        (event.description && event.description.toLowerCase().includes(q))
      ).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    } else {
      // Person Search Logic: Include events that match the deep search IDs
      const eventsWithSubjects = new Set(matchedEventIds);

      // Also check local images (fallback/speed)
      const matchingSubjectIds = new Set(
        subjects
          .filter(s => s.name.toLowerCase().includes(q))
          .map(s => s.id)
      );

      if (matchingSubjectIds.size > 0) {
        images.forEach(img => {
          if (img.eventId) {
            const hasSubject = (img.subjectId && matchingSubjectIds.has(img.subjectId)) ||
              (img.taggedSubjects?.some(id => matchingSubjectIds.has(id)));
            if (hasSubject) {
              eventsWithSubjects.add(img.eventId);
            }
          }
        });
      }

      return uniqueEvents.filter(e => eventsWithSubjects.has(e.id))
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }
  }, [events, extraEvents, images, subjects, searchQuery, searchMode, matchedEventIds]);

  return (
    <div className="w-full mx-auto px-4 sm:px-8 py-12 animate-fade-in">
      <div className="mb-12">
        <span className="text-primary font-bold text-xs tracking-widest uppercase mb-3 block">Live Coverage</span>
        <h1 className="text-5xl font-bold text-white mb-4 tracking-tight">All Events</h1>
        <p className="text-gray-400 max-w-2xl text-lg mb-8 leading-relaxed">
          Exclusive access to red carpets, galas, and global happenings.
        </p>
        <div className="max-w-xl">
          {/* Search Mode Toggles */}
          <div className="flex flex-wrap gap-4 mb-4">
            <button
              onClick={() => setSearchMode('event')}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${searchMode === 'event'
                  ? 'bg-primary text-black'
                  : 'bg-white/10 text-gray-400 hover:bg-white/20'
                }`}
            >
              Search by Event Name
            </button>
            <button
              onClick={() => setSearchMode('person')}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${searchMode === 'person'
                  ? 'bg-primary text-black'
                  : 'bg-white/10 text-gray-400 hover:bg-white/20'
                }`}
            >
              Search by Person
            </button>
          </div>

          <GlassSearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder={searchMode === 'event' ? "Search by event name or location..." : "Search by person name (e.g. Zendaya)..."}
            showButton={false}
          />
          {isSearching && <p className="text-xs text-primary mt-2 animate-pulse">Searching entire database...</p>}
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
