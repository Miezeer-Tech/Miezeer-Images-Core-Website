import React, { useState, useEffect } from 'react';
import { GlassSearchBar } from './GlassSearchBar';
import { SiteSettings, Subject } from '../types';

interface HeroProps {
  onSearch: (query: string) => void;
  settings: SiteSettings | null;
  subjects?: Subject[];
  onSubjectSelect?: (subject: Subject) => void;
}

const HERO_CACHE_KEY = 'miezeer_hero_image_url';

export const Hero: React.FC<HeroProps> = ({ onSearch, settings, subjects, onSubjectSelect }) => {
  const [query, setQuery] = useState('');

  // Read from localStorage immediately for instant LCP on repeat visits
  const [bgImage, setBgImage] = useState<string>(() => {
    try {
      return localStorage.getItem(HERO_CACHE_KEY) || '';
    } catch {
      return '';
    }
  });

  // When settings arrive from Firestore, update and persist to cache
  useEffect(() => {
    if (settings?.heroImage && settings.heroImage !== bgImage) {
      setBgImage(settings.heroImage);
      try {
        localStorage.setItem(HERO_CACHE_KEY, settings.heroImage);
      } catch { }
    }
  }, [settings?.heroImage]);

  const title = settings?.heroTitle || 'Miezeer Images';
  const subtitle = settings?.heroSubtitle || 'Premium Stock Media & Editorial Coverage';

  return (
    <div className="relative w-full h-[320px] md:h-[400px] flex items-center justify-center overflow-hidden">
      {/* Background with Blur & Overlay */}
      <div className="absolute inset-0 w-full h-full">
        {bgImage && (
          <img
            src={bgImage}
            alt=""
            fetchPriority="high"
            loading="eager"
            decoding="async"
            width={1920}
            height={400}
            aria-hidden="true"
            className="w-full h-full object-cover opacity-60 scale-105"
          />
        )}
        <div className="absolute inset-0 bg-background/40 backdrop-blur-sm"></div>
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/20 to-background"></div>
      </div>

      {/* Content Container */}
      <div className="relative z-10 w-full max-w-4xl px-4 text-center flex flex-col items-center justify-center h-full pt-4">
        <div className="animate-fade-in w-full max-w-3xl">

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
            placeholder="Search Event Name or Person Name"
            showButton={true}
            className="mb-8 w-full shadow-2xl"
            subjects={subjects}
            onSubjectSelect={onSubjectSelect}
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
