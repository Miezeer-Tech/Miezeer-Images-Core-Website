
import React, { useState } from 'react';
import { GlassSearchBar } from './GlassSearchBar';
import { SiteSettings } from '../types';

interface HeroProps {
  onSearch: (query: string) => void;
  settings: SiteSettings | null;
}

export const Hero: React.FC<HeroProps> = ({ onSearch, settings }) => {
  const [query, setQuery] = useState('');

  // Fallback defaults to ensure Hero always renders visibly
  const bgImage = settings?.heroImage || "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=2564&auto=format&fit=crop";
  const title = settings?.heroTitle || "Find your vision.";
  const subtitle = settings?.heroSubtitle || "Premium royalty-free assets.";

  return (
    <div className="relative w-full h-[320px] md:h-[400px] flex items-center justify-center overflow-hidden">
      {/* Background with Blur & Overlay */}
      <div className="absolute inset-0 w-full h-full">
         <img 
            src={bgImage} 
            alt="Hero Background" 
            className="w-full h-full object-cover opacity-60 scale-105 transition-all duration-1000"
        />
        <div className="absolute inset-0 bg-background/40 backdrop-blur-sm"></div>
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/20 to-background"></div>
      </div>

      {/* Content Container */}
      <div className="relative z-10 w-full max-w-4xl px-4 text-center flex flex-col items-center justify-center h-full pt-4">
        <div className="animate-slide-up w-full max-w-3xl">
            
            <h1 className="text-4xl md:text-6xl font-black tracking-tighter text-white mb-2 drop-shadow-2xl">
                {title}
            </h1>
            
            <p className="text-gray-300 text-sm md:text-lg mb-8 font-medium opacity-90 drop-shadow-lg">
                {subtitle}
            </p>
            
            <GlassSearchBar 
                value={query}
                onChange={setQuery}
                onSearchClick={() => query.trim() && onSearch(query)}
                placeholder="Search over 340 million assets..."
                showButton={true}
                className="mb-8 w-full shadow-2xl"
            />

            {/* Glass Pills */}
            <div className="flex flex-wrap justify-center gap-2">
                {['Nature', 'Business', 'Technology', 'People', 'Abstract'].map((pill) => (
                    <button 
                        key={pill}
                        onClick={() => onSearch(pill)}
                        className="px-4 py-1.5 rounded-full text-xs font-bold text-white/70 bg-white/5 hover:bg-white/10 border border-white/5 hover:border-white/20 backdrop-blur-lg transition-all hover:scale-105 hover:text-white"
                    >
                        {pill}
                    </button>
                ))}
            </div>

        </div>
      </div>
    </div>
  );
};
