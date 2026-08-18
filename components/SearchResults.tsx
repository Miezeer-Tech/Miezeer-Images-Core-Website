import React from 'react';
import { GalleryImage, Subject } from '../types';
import { MasonryGrid } from './MasonryGrid';
import { Search, UserCircle, CheckCircle, Loader2 } from 'lucide-react';

interface SearchResultsProps {
    query: string;
    images: GalleryImage[];
    foundSubjects?: Subject[];
    onImageClick: (image: GalleryImage, list?: any[]) => void;
    onSubjectClick: (subject: Subject) => void;
    subjects?: Subject[]; // Full list for grid mapping
    isLoading?: boolean;
}

export const SearchResults: React.FC<SearchResultsProps> = ({
    query,
    images,
    foundSubjects = [],
    onImageClick,
    onSubjectClick,
    subjects,
    isLoading = false
}) => {
    return (
        <div className="w-full animate-fade-in pt-8 px-4 sm:px-8 pb-20">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-8 gap-4">
                <div>
                    <div className="flex items-center gap-2 text-gray-400 mb-2">
                        <Search size={16} />
                        <span className="text-sm uppercase tracking-wider">Search Results</span>
                    </div>
                    <h1 className="text-3xl font-bold text-white">
                        "{query}"
                    </h1>
                    <p className="text-gray-400 mt-1">
                        {isLoading ? (
                            <span className="text-purple-400 flex items-center gap-2">
                                <Loader2 size={14} className="animate-spin" /> Searching media database...
                            </span>
                        ) : (
                            <>
                                {foundSubjects.length > 0 && <span className="text-white font-bold">{foundSubjects.length} Profiles, </span>}
                                {images.length} Assets Found
                            </>
                        )}
                    </p>
                </div>

                <div className="flex gap-2">
                    <select className="bg-surface border border-white/10 text-white px-4 py-2 rounded-lg text-sm outline-none">
                        <option>Most Relevant</option>
                        <option>Newest First</option>
                        <option>Most Popular</option>
                    </select>
                    <select className="bg-surface border border-white/10 text-white px-4 py-2 rounded-lg text-sm outline-none">
                        <option>All Orientations</option>
                        <option>Horizontal</option>
                        <option>Vertical</option>
                        <option>Square</option>
                    </select>
                </div>
            </div>

            {/* Loading Indicator */}
            {isLoading && (
                <div className="flex flex-col items-center justify-center py-20 bg-surface/20 rounded-2xl border border-white/5">
                    <Loader2 size={40} className="text-primary animate-spin mb-4" />
                    <p className="text-gray-400 text-sm">Searching profiles and tagged photos for "{query}"...</p>
                </div>
            )}

            {/* Profiles Section */}
            {!isLoading && foundSubjects.length > 0 && (
                <div className="mb-12">
                    <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                        <UserCircle size={20} className="text-primary" /> Profiles
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {foundSubjects.map(subject => (
                            <div
                                key={subject.id}
                                onClick={() => onSubjectClick && onSubjectClick(subject)}
                                className="bg-surface border border-white/10 hover:border-primary/50 rounded-xl p-4 flex items-center gap-4 cursor-pointer transition-all group shadow-lg hover:shadow-primary/10"
                            >
                                <div className="w-14 h-14 rounded-full bg-white/5 border border-white/10 overflow-hidden flex-shrink-0">
                                    {subject.avatar ? (
                                        <img src={subject.avatar} alt={subject.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-xl font-bold text-white bg-gradient-to-br from-white/10 to-white/5">
                                            {subject.name ? subject.name[0] : 'P'}
                                        </div>
                                    )}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <h4 className="font-bold text-white truncate group-hover:text-primary transition-colors flex items-center gap-1">
                                        {subject.name}
                                        {subject.isClaimed && <CheckCircle size={12} className="text-green-400 flex-shrink-0" />}
                                    </h4>
                                    <p className="text-xs text-gray-400 truncate">{subject.role || 'Public Figure'}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Images Section */}
            {!isLoading && images.length > 0 && (
                <MasonryGrid media={images} onImageClick={onImageClick} subjects={subjects} />
            )}

            {!isLoading && images.length === 0 && foundSubjects.length === 0 && (
                <div className="flex flex-col items-center justify-center py-20 border border-dashed border-white/10 rounded-2xl bg-surface/30">
                    <Search size={48} className="text-gray-600 mb-4" />
                    <h3 className="text-xl font-bold text-white mb-2">No results found</h3>
                    <p className="text-gray-400 max-w-md text-center">
                        We couldn't find any assets or profiles matching "{query}". Try searching for something else like a person's name or event title.
                    </p>
                </div>
            )}
        </div>
    );
};
