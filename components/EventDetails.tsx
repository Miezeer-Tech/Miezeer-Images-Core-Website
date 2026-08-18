
import React, { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, Share2, Facebook, Linkedin, Twitter, Link as LinkIcon, Check, ChevronDown, Sparkles } from 'lucide-react';
import { Event, GalleryImage, Subject } from '../types';
import { MasonryGrid } from './MasonryGrid';
import { getOptimizedUrl } from '../services/imageOptimizer';
import { GlassSearchBar } from './GlassSearchBar';
import { LiveFaceDetectionModal } from './LiveFaceDetectionModal';

interface EventDetailsProps {
   event: Event;
   images: GalleryImage[];
   onBack: () => void;
   onImageClick: (image: GalleryImage, list?: any[]) => void;
   subjects?: Subject[];
}

export const EventDetails: React.FC<EventDetailsProps> = ({ event, images = [], onBack, onImageClick, subjects = [] }) => {
   const [copied, setCopied] = useState(false);
   const [isScanModalOpen, setIsScanModalOpen] = useState(false);

   // Pagination State
   const BATCH_SIZE = 40;
   const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);

   // Reset pagination when event changes
   useEffect(() => {
      setVisibleCount(BATCH_SIZE);

      // Track event view in analytics
      if (event?.id) {
         import('../services/analyticsService').then(({ AnalyticsService }) => {
            AnalyticsService.trackView('events', event.id);
         });
      }
   }, [event?.id]);

   // IMPORTANT: App.tsx already fetches ALL images with no limit.
   // The secondary fetch was causing a mid-scroll data switch:
   // when it resolved it injected images with no createdAt (sorted to position 0),
   // shifting the whole list and making already-seen images reappear. Removed.
    const displayImages = useMemo(() => {
       // FINAL SAFETY DEDUP: Ensure no redundant image records reach the gallery.
       // We prioritize DSC filenames as unique keys, then fallback to base URL.
       const seen = new Set<string>();
       return images.filter(img => {
          const filename = (img.title && img.title.toUpperCase().startsWith('DSC')) 
            ? img.title.toUpperCase().split('.')[0] 
            : null;
            
          const rawUrl = img.url || img.optimizedUrl;
          const urlKey = rawUrl ? rawUrl.split('?')[0] : null;
          
          const key = filename || urlKey || img.id;
          
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
       });
    }, [images]);

   // Defensive guard: move AFTER hooks to satisfy Rules of Hooks (Fixes Error #310)
   if (!event) {
      return <div className="flex items-center justify-center min-h-[400px]"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div></div>;
   }

   const handleLoadMore = () => {
      setVisibleCount(prev => prev + BATCH_SIZE);
   };

   // Derived Values
   const [searchQuery, setSearchQuery] = useState('');

   // Derived Values: Filter images based on search
   const filteredImages = useMemo(() => {
      // Safety dedup by ID — prevents any duplicate document from appearing twice in the grid
      const idSeen = new Set<string>();
      const unique = displayImages.filter(img => {
         if (idSeen.has(img.id)) return false;
         idSeen.add(img.id);
         return true;
      });

      // Sort oldest-first. 
      // CRITICAL: Use image.id as a stable tiebreaker. This prevents 
      // already-rendered images from shifting positions when they share 
      // the exact same createdAt timestamp (common in batch uploads).
      const baseImages = [...unique].sort((a, b) => 
        (a.createdAt || 0) - (b.createdAt || 0) || a.id.localeCompare(b.id)
      );

      if (!searchQuery.trim()) return baseImages;
      
      const query = searchQuery.toLowerCase();
      
      return baseImages.filter(img => {
         if (img.title?.toLowerCase().includes(query)) return true;
         if (img.description?.toLowerCase().includes(query)) return true;
         
         if (subjects && img.taggedSubjects) {
         const taggedIds = Array.isArray(img.taggedSubjects) 
            ? img.taggedSubjects 
            : typeof img.taggedSubjects === 'string' 
               ? (img.taggedSubjects as string).split(',').map(s => s.trim()) 
               : [];
               
         return subjects.some(sub => 
            taggedIds.includes(sub.id) && sub.name.toLowerCase().includes(query)
         );
         }
         return false;
      });
   }, [displayImages, searchQuery, subjects]);

   const visibleImages = filteredImages.slice(0, visibleCount);
   const remainingCount = Math.max(0, filteredImages.length - visibleCount);

   // Use the production domain for the shareable link as requested
   const shareUrl = `https://miezeerimages.com/events/${event.slug || event.id}`;

   const handleCopy = () => {
      navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
   };

   return (
      <div className="w-full min-h-screen bg-background animate-fade-in pb-20">
         <div className="max-w-[1600px] mx-auto px-4 sm:px-8 py-8">

            {/* Back Button */}
            <button
               onClick={onBack}
               className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors mb-8 text-sm font-medium group"
            >
               <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" /> Back to Events
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16 mb-20">

               {/* Left Column: Featured Image - Full Display */}
               <div className="relative w-full rounded-2xl overflow-hidden bg-surface border border-white/5 shadow-2xl">
                  <img
                     src={getOptimizedUrl(event.coverImage, 1200)}
                     alt={event.title}
                     className="w-full h-auto max-h-[80vh] object-contain bg-black/50"
                     onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        if (target.src !== event.coverImage) target.src = event.coverImage;
                     }}
                  />
               </div>

               {/* Right Column: Details */}
               <div className="flex flex-col justify-center">

                  <div className="mb-3">
                     <span className="text-primary font-bold text-xs tracking-[0.2em] uppercase">Event Gallery</span>
                  </div>

                  <h1 className="text-5xl sm:text-6xl md:text-7xl font-black text-white mb-3 uppercase tracking-tighter leading-none">
                     {event.title}
                  </h1>

                  <p className="text-gray-400 font-mono text-base mb-6">{event.date}</p>

                  <div className="w-12 h-1 bg-primary mb-8 rounded-full"></div>

                  <p className="text-gray-300 text-lg leading-relaxed mb-10 font-light">
                     {event.description || `${event.title} located at ${event.location}. This gallery contains exclusive high-resolution assets available for editorial licensing.`}
                  </p>

                  {/* Info Boxes */}
                  <div className="grid grid-cols-2 gap-4 mb-8">
                     <div className="bg-surface border border-white/10 rounded-xl p-6 hover:border-white/20 transition-colors">
                        <span className="block text-[10px] text-gray-500 font-bold uppercase tracking-wider mb-2">Images</span>
                        <span className="block text-2xl font-bold text-white">{displayImages.length} Assets</span>
                     </div>
                     <div className="bg-surface border border-white/10 rounded-xl p-6 hover:border-white/20 transition-colors">
                        <span className="block text-[10px] text-gray-500 font-bold uppercase tracking-wider mb-2">License</span>
                        <span className="block text-2xl font-bold text-white">Editorial Only</span>
                     </div>
                  </div>

                  {/* Share Section */}
                  <div className="bg-surface border border-white/10 rounded-xl p-6">
                     <div className="flex items-center gap-2 text-primary font-bold text-sm mb-5">
                        <Share2 size={16} /> Share this event
                     </div>

                     <div className="flex flex-wrap items-center gap-3 mb-5">
                        <button
                           onClick={handleCopy}
                           className="flex items-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors"
                        >
                           {copied ? <Check size={16} className="text-primary" /> : <LinkIcon size={16} />}
                           {copied ? 'Copied Link' : 'Copy Link'}
                        </button>

                         <button
                            onClick={() => setIsScanModalOpen(true)}
                            className="flex items-center gap-2 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-5 py-2.5 rounded-lg text-sm font-bold transition-all shadow-lg shadow-emerald-500/10"
                         >
                            <Sparkles size={16} className="animate-pulse" />
                            Scan Event for Familiar Faces
                         </button>

                        <button className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-gray-400 hover:text-[#1DA1F2] transition-colors">
                           <Twitter size={18} />
                        </button>
                        <button className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-gray-400 hover:text-[#4267B2] transition-colors">
                           <Facebook size={18} />
                        </button>
                        <button className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-gray-400 hover:text-green-500 transition-colors">
                           <Share2 size={18} />
                        </button>
                        <button className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-gray-400 hover:text-[#0077b5] transition-colors">
                           <Linkedin size={18} />
                        </button>
                     </div>

                     <div className="bg-black/30 border border-white/5 rounded-lg px-4 py-3 flex items-center justify-between text-gray-500 text-sm font-mono truncate select-all">
                        {shareUrl}
                     </div>
                  </div>

               </div>
            </div>

            {/* Gallery Section */}
            <div className="border-t border-white/10 pt-12">
               <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                  <div className="flex items-center gap-3">
                     <h2 className="text-2xl font-bold text-white">Gallery</h2>
                     <span className="bg-primary text-black text-xs font-bold px-2 py-0.5 rounded">{filteredImages.length}</span>
                  </div>
                  
                  {/* Search Bar */}
                  <div className="w-full sm:w-auto flex-1 max-w-lg relative">
                      <label htmlFor="event-search" className="block text-center text-sm font-bold text-gray-200 mb-2">
                          Search for your name to find your photos
                      </label>
                      <GlassSearchBar 
                          value={searchQuery}
                          onChange={setSearchQuery}
                          placeholder="Type your name here..."
                          showButton={false}
                      />
                  </div>
               </div>

               {filteredImages.length === 0 ? (
                  <div className="text-center py-20 bg-white/5 rounded-2xl border border-white/10">
                      <p className="text-gray-400 text-lg mb-2">No images found for "{searchQuery}"</p>
                      <button 
                          onClick={() => setSearchQuery('')}
                          className="text-primary hover:underline text-sm font-medium transition-all"
                      >
                          Clear Search
                      </button>
                  </div>
               ) : (
                  <MasonryGrid media={visibleImages} onImageClick={onImageClick} subjects={subjects} contextName={event.title} />
               )}

               {/* Load More Button */}
               {remainingCount > 0 && (
                  <div className="mt-12 flex justify-center">
                     <button
                        onClick={handleLoadMore}
                        className="flex items-center gap-2 px-8 py-4 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-full text-white font-bold transition-all hover:scale-105 group"
                     >
                        Load More <span className="text-gray-400 font-normal">({remainingCount} remaining)</span>
                        <ChevronDown size={18} className="group-hover:translate-y-1 transition-transform" />
                     </button>
                  </div>
               )}
             </div>

          </div>

          <LiveFaceDetectionModal
             isOpen={isScanModalOpen}
             event={event}
             images={images}
             subjects={subjects}
             onClose={() => setIsScanModalOpen(false)}
          />
       </div>
    );
};
