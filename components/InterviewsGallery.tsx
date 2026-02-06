
import React, { useState } from 'react';
import { Interview } from '../types';
import { InterviewCard } from './InterviewCard';
import { GlassSearchBar } from './GlassSearchBar';
import { Video } from 'lucide-react';

interface InterviewsGalleryProps {
  interviews: Interview[];
  onInterviewClick: (interview: Interview) => void;
}

export const InterviewsGallery: React.FC<InterviewsGalleryProps> = ({ interviews, onInterviewClick }) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredInterviews = interviews.filter(inv => 
    inv.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (inv.description && inv.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="w-full px-4 sm:px-8 py-12 animate-fade-in">
        {/* Header & Search */}
        <div className="mb-12">
            <span className="text-primary font-bold text-xs tracking-widest uppercase mb-3 block">Conversations</span>
            <h1 className="text-5xl font-bold text-white mb-4 tracking-tight">Interviews</h1>
            <p className="text-gray-400 max-w-2xl text-lg mb-8 leading-relaxed">
                In-depth discussions and exclusive soundbites from the world's most influential figures.
            </p>
            <div className="max-w-xl">
                <GlassSearchBar 
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder="Search interviews..."
                    showButton={false}
                />
            </div>
        </div>

        {filteredInterviews.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-secondary border border-dashed border-white/10 rounded-2xl bg-white/5">
                <Video size={48} className="mb-4 opacity-50" />
                <p className="text-lg font-bold text-white">No interviews found</p>
                <p className="text-sm text-gray-500">Try searching for a different person or topic.</p>
            </div>
        ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredInterviews.map(inv => (
                    <div key={inv.id} onClick={() => onInterviewClick(inv)}>
                        <InterviewCard interview={inv} />
                    </div>
                ))}
            </div>
        )}
    </div>
  );
};
