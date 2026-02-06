
import React, { useState, useEffect } from 'react';
import { Play, Video, Clock } from 'lucide-react';
import { GalleryVideo, Category } from '../types';
import { VideoService } from '../services/videoService';
import { GlassSearchBar } from './GlassSearchBar';

interface VideoGalleryProps {
  onVideoClick: (video: GalleryVideo, list?: GalleryVideo[]) => void;
  categories: Category[];
}

/* Fix: Used React.FC and updated onClick signature to resolve TypeScript errors and properly handle the 'key' prop in list rendering */
const VideoCard: React.FC<{ video: GalleryVideo; onClick: () => void }> = ({ video, onClick }) => {
    const [imgError, setImgError] = useState(false);

    return (
        <div 
            onClick={onClick}
            className="group relative aspect-video rounded-xl overflow-hidden cursor-pointer bg-surface border border-white/5 hover:border-[#a855f7]/50 transition-all duration-300 shadow-lg"
        >
            {!imgError ? (
                <img 
                    src={video.thumbnail} 
                    alt={video.title} 
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 opacity-80 group-hover:opacity-100"
                    onError={() => setImgError(true)}
                />
            ) : (
                // Fallback: If thumbnail fails, show the video itself as a "screenshot"
                <video 
                    src={video.url}
                    className="w-full h-full object-cover opacity-80 group-hover:opacity-100"
                    preload="metadata"
                    muted
                    playsInline
                    onMouseEnter={(e) => e.currentTarget.play()}
                    onMouseLeave={(e) => { e.currentTarget.pause(); e.currentTarget.currentTime = 0; }}
                />
            )}
            
            {/* Play Button Overlay */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-16 h-16 rounded-full bg-[#a855f7]/90 backdrop-blur-md flex items-center justify-center text-white transition-all duration-300 scale-90 opacity-0 group-hover:scale-100 group-hover:opacity-100 shadow-2xl">
                    <Play fill="currentColor" className="translate-x-1" size={32} />
                </div>
            </div>

            {/* Price Badge */}
             <div className="absolute top-4 right-4 bg-black/60 backdrop-blur-md px-2 py-1 rounded text-xs font-bold text-white border border-white/10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                {video.price} Cr
             </div>

            {/* Info Gradient */}
            <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black via-black/80 to-transparent translate-y-2 group-hover:translate-y-0 transition-transform duration-300 pointer-events-none">
                <h3 className="text-lg font-bold text-white mb-1 line-clamp-1 group-hover:text-[#d8b4fe] transition-colors">{video.title}</h3>
                <div className="flex items-center justify-between text-xs text-gray-300">
                    <span className="line-clamp-1 opacity-80 max-w-[70%]">{video.description}</span>
                    <div className="flex items-center gap-1 bg-white/10 px-2 py-1 rounded text-[10px] font-mono border border-white/5">
                        <Clock size={10} /> {video.duration}
                    </div>
                </div>
            </div>
        </div>
    );
};

export const VideoGallery: React.FC<VideoGalleryProps> = ({ onVideoClick, categories }) => {
  const [videos, setVideos] = useState<GalleryVideo[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [sortBy, setSortBy] = useState('Newest');

  const categoryNames = ['All', ...categories.map(c => c.name)];

  useEffect(() => {
    const fetchVideos = async () => {
      setLoading(true);
      try {
        const data = await VideoService.getVideos(activeCategory, searchQuery, sortBy);
        setVideos(data);
      } catch (err) {
        console.error("Error fetching videos", err);
      } finally {
        setLoading(false);
      }
    };

    // Debounce search
    const timer = setTimeout(() => {
        fetchVideos();
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, activeCategory, sortBy]);

  return (
    <div className="w-full min-h-screen bg-background text-white animate-fade-in pb-20">
      
      {/* Header Section */}
      <div className="pt-16 pb-8 px-4 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#9333ea] border border-white/10 text-white text-xs font-bold mb-6 shadow-[0_0_15px_rgba(147,51,234,0.3)]">
            <Video size={14} fill="currentColor" /> Stock Video Library
        </div>
        
        <h1 className="text-5xl font-bold text-white mb-4 tracking-tight">
            Premium Stock <span className="text-[#a855f7]">Videos</span>
        </h1>
        <p className="text-gray-400 text-lg max-w-2xl mx-auto mb-10">
            High-quality video footage for your creative projects. 4K, HD, and more.
        </p>

        {/* Central Search Bar */}
        <div className="max-w-2xl mx-auto mb-8">
            <GlassSearchBar 
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search videos..."
                showButton={true}
                onSearchClick={() => {}}
            />
        </div>

        {/* Categories Pills */}
        <div className="flex flex-wrap justify-center gap-3 mb-8">
            {categoryNames.map(cat => (
                <button 
                    key={cat}
                    onClick={() => setActiveCategory(cat)}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-all border ${
                        activeCategory === cat 
                        ? 'bg-[#a855f7] text-white border-[#a855f7]' 
                        : 'bg-surface text-gray-400 border-white/5 hover:border-white/20 hover:text-white'
                    }`}
                >
                    {cat}
                </button>
            ))}
        </div>
      </div>

      {/* Toolbar */}
      <div className="border-t border-white/5 bg-black/20">
          <div className="max-w-[1600px] mx-auto px-4 sm:px-8 py-4 flex items-center justify-between">
              <span className="text-gray-400 text-sm">
                  {loading ? 'Loading...' : `${videos.length} videos found`}
              </span>
              
              <div className="flex items-center gap-2">
                  <span className="text-gray-500 text-sm">Sort by:</span>
                  <select 
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="bg-surface border border-white/10 text-white text-sm rounded-lg px-3 py-1.5 outline-none focus:border-[#a855f7]"
                  >
                      <option value="Newest">Newest</option>
                      <option value="Oldest">Oldest</option>
                      <option value="Popular">Popular</option>
                  </select>
              </div>
          </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-[1600px] mx-auto px-4 sm:px-8 py-12 min-h-[400px]">
        {loading ? (
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {[1,2,3,4,5,6].map(i => (
                    <div key={i} className="aspect-video bg-white/5 rounded-xl animate-pulse"></div>
                ))}
             </div>
        ) : videos.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 animate-slide-up">
                {videos.map((video) => (
                    /* Fix: Corrected onClick signature to match VideoCard's expectations */
                    <VideoCard 
                        key={video.id} 
                        video={video} 
                        onClick={() => onVideoClick(video, videos)} 
                    />
                ))}
            </div>
        ) : (
            <div className="flex flex-col items-center justify-center py-32 animate-fade-in">
                <div className="w-24 h-24 bg-white/5 rounded-full flex items-center justify-center mb-6">
                    <Video size={48} className="text-[#a855f7] opacity-50" />
                </div>
                <h3 className="text-2xl font-bold text-white mb-2">No videos found</h3>
                <p className="text-gray-400 max-w-md text-center">
                    Check back soon for new video content or try a different search term.
                </p>
            </div>
        )}
      </div>
    </div>
  );
};
