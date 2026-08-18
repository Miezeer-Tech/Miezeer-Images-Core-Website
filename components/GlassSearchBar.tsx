import React, { useState, useEffect, useRef } from 'react';
import { Search, User, CheckCircle } from 'lucide-react';
import { Subject } from '../types';

interface GlassSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  showButton?: boolean;
  onSearchClick?: () => void;
  className?: string;
  subjects?: Subject[];
  onSubjectSelect?: (subject: Subject) => void;
}

export const GlassSearchBar: React.FC<GlassSearchBarProps> = ({
  value,
  onChange,
  placeholder = "Search...",
  showButton = false,
  onSearchClick,
  className = "",
  subjects = [],
  onSubjectSelect
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      setIsOpen(false);
      if (onSearchClick) onSearchClick();
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const queryTrimmed = value.trim().toLowerCase();
  const matchingSubjects = queryTrimmed && subjects && subjects.length > 0
    ? subjects.filter(s => s.name && s.name.toLowerCase().includes(queryTrimmed)).slice(0, 6)
    : [];

  return (
    <div ref={containerRef} className={`relative group ${className}`}>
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
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="flex-1 px-4 bg-transparent text-white placeholder-white/40 outline-none text-base font-medium tracking-wide h-full"
        />

        {showButton && (
          <div className="pr-2">
            <button
              onClick={() => {
                setIsOpen(false);
                if (onSearchClick) onSearchClick();
              }}
              className="px-5 py-2 bg-primary/80 hover:bg-primary text-white font-bold rounded-xl transition-colors shadow-lg text-sm"
            >
              Search
            </button>
          </div>
        )}
      </div>

      {/* Autocomplete Dropdown for People / Profiles */}
      {isOpen && matchingSubjects.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-surface/95 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-2xl overflow-hidden z-[100] animate-fade-in divide-y divide-white/5">
          <div className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-primary bg-white/5 flex justify-between items-center">
            <span>Profiles / People</span>
            <span className="text-gray-400 text-[9px] font-normal lowercase">{matchingSubjects.length} found</span>
          </div>

          {matchingSubjects.map(subject => (
            <div
              key={subject.id}
              onClick={() => {
                setIsOpen(false);
                if (onSubjectSelect) {
                  onSubjectSelect(subject);
                } else if (onSearchClick) {
                  onChange(subject.name);
                  onSearchClick();
                }
              }}
              className="px-4 py-3 flex items-center gap-3 hover:bg-white/10 cursor-pointer transition-colors group"
            >
              <div className="w-9 h-9 rounded-full bg-white/10 overflow-hidden flex-shrink-0 border border-white/10 flex items-center justify-center text-white font-bold text-sm">
                {subject.avatar ? (
                  <img src={subject.avatar} alt={subject.name} className="w-full h-full object-cover" />
                ) : (
                  <User size={18} className="text-gray-400" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-white text-sm truncate group-hover:text-primary transition-colors flex items-center gap-1.5">
                  <span>{subject.name}</span>
                  {subject.isClaimed && <CheckCircle size={13} className="text-green-400 flex-shrink-0" />}
                </div>
                {subject.role && (
                  <p className="text-xs text-gray-400 truncate font-normal">{subject.role}</p>
                )}
              </div>
              <span className="text-xs font-semibold text-primary/80 group-hover:text-primary group-hover:translate-x-0.5 transition-all">
                View Profile &rarr;
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
