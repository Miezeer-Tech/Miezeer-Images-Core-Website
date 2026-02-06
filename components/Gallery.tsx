
import React from 'react';
import { GalleryImage, Subject } from '../types';
import { MasonryGrid } from './MasonryGrid';
import { Image as ImageIcon } from 'lucide-react';

interface GalleryProps {
  images: GalleryImage[];
  onImageClick: (image: GalleryImage) => void;
  onSave: (e: React.MouseEvent, image: GalleryImage) => void;
  onSubjectClick?: (subject: Subject) => void;
  savedIds: Set<string>;
  subjects?: Subject[];
}

export const Gallery: React.FC<GalleryProps> = ({ images, onImageClick, onSave, onSubjectClick, savedIds, subjects }) => {
  return (
    <div className="w-full min-h-screen bg-background pt-12 px-4 sm:px-8 pb-20 animate-fade-in">
      <div className="mb-12 text-center max-w-3xl mx-auto">
         <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-white/5 border border-white/10 mb-4 text-primary">
            <ImageIcon size={24} />
         </div>
         <h1 className="text-5xl font-black text-white mb-4 tracking-tighter">Full Gallery</h1>
         <p className="text-gray-400 text-lg leading-relaxed">
            Explore our complete collection of high-resolution, uncropped assets. 
            All images are displayed in their original aspect ratio.
         </p>
      </div>
      
      <div className="border-t border-white/5 pt-8">
        <MasonryGrid 
            images={images} 
            onImageClick={onImageClick} 
            onSave={onSave}
            onSubjectClick={onSubjectClick}
            savedIds={savedIds}
            subjects={subjects}
        />
      </div>
    </div>
  );
};
