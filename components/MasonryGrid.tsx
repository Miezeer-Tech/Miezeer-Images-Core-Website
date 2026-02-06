
import React from 'react';
import { GalleryImage, Subject } from '../types';
import { ImageCard } from './ImageCard';
import { ImageOff } from 'lucide-react';

interface MasonryGridProps {
  images: GalleryImage[];
  savedIds?: Set<string>;
  onImageClick: (image: GalleryImage) => void;
  onSave?: (e: React.MouseEvent, image: GalleryImage) => void;
  onSubjectClick?: (subject: Subject) => void; 
  subjects?: Subject[];
  contextName?: string;
}

export const MasonryGrid: React.FC<MasonryGridProps> = ({ 
  images, 
  savedIds, 
  onImageClick, 
  onSave, 
  onSubjectClick, 
  subjects = [], 
  contextName 
}) => {
  if (images.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-secondary text-center border border-dashed border-white/10 rounded-[2.5rem] bg-surface/30 mx-4">
        <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6">
            <ImageOff size={32} className="opacity-20" />
        </div>
        <p className="text-xl font-semibold text-white/40">No assets found</p>
        <p className="text-sm mt-2 text-gray-600 max-w-xs">Try adjusting your filters or search terms.</p>
      </div>
    );
  }

  return (
    <div className="w-full px-2 sm:px-4 animate-fade-in">
      {/* 
          CSS Columns for Masonry Waterfall Layout:
          - 'columns-x' handles the responsive column count.
          - 'gap-6' handles horizontal space between columns.
          - Vertical spacing is handled by margin-bottom on the ImageCard component.
      */}
      <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 2xl:columns-5 gap-6">
        {images.map((image) => (
            <ImageCard 
                key={image.id}
                image={image} 
                isSaved={savedIds?.has(image.id)}
                onClick={onImageClick} 
                onSave={onSave}
                onSubjectClick={onSubjectClick}
                subjects={subjects}
                contextName={contextName}
            />
        ))}
      </div>
    </div>
  );
};
