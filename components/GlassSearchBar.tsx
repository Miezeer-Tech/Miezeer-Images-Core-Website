
import React from 'react';
import { Search } from 'lucide-react';

interface GlassSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  showButton?: boolean;
  onSearchClick?: () => void;
  className?: string;
}

export const GlassSearchBar: React.FC<GlassSearchBarProps> = ({ 
  value, 
  onChange, 
  placeholder = "Search...", 
  showButton = false, 
  onSearchClick,
  className = ""
}) => {
  
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && onSearchClick) {
      onSearchClick();
    }
  };

  return (
    <div className={`relative group ${className}`}>
        {/* Glow Effect */}
        <div className="absolute -inset-0.5 bg-gradient-to-r from-primary/30 to-blue-500/30 rounded-2xl blur opacity-0 group-hover:opacity-100 transition duration-500"></div>
        
        {/* Input Container */}
        <div className="relative flex items-center bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden h-12 sm:h-14 shadow-lg transition-all duration-300 hover:bg-white/10 focus-within:bg-white/10 focus-within:ring-1 focus-within:ring-white/20">
            <div className="pl-5 flex items-center pointer-events-none">
                <Search className="text-white/60" size={20} />
            </div>
            
            <input 
                id="global-search"
                name="searchQuery"
                type="text" 
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                className="flex-1 px-4 bg-transparent text-white placeholder-white/40 outline-none text-sm sm:text-base font-medium tracking-wide h-full"
            />
            
            {showButton && (
                <div className="pr-2">
                    <button 
                        onClick={onSearchClick}
                        className="px-5 py-2 bg-primary/80 hover:bg-primary text-white font-bold rounded-xl transition-colors shadow-lg text-sm"
                    >
                        Search
                    </button>
                </div>
            )}
        </div>
    </div>
  );
};
