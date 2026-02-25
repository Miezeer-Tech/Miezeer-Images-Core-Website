import React from 'react';
import { ArrowRight, Layers } from 'lucide-react';
import { Collection } from '../types';

interface CollectionsProps {
  collections: Collection[];
  images?: any[];
  onCollectionClick: (collection: Collection) => void;
}

export const Collections: React.FC<CollectionsProps> = ({ collections, images = [], onCollectionClick }) => {
  return (
    <div className="w-full px-4 sm:px-8 py-12 animate-fade-in">
      <div className="flex items-end justify-between mb-12 border-b border-white/10 pb-6">
        <div>
          <h2 className="text-4xl font-bold text-white mb-2">Curated Collections</h2>
          <p className="text-gray-400">Hand-picked sets of the highest quality imagery.</p>
        </div>
        <div className="hidden sm:flex items-center gap-2 text-sm text-gray-400">
           <Layers size={16} />
           <span>{collections.length} Collections</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {collections.map((collection) => {
          // Calculate the actual count of images in this collection
          // If images have collectionId set, use that. Otherwise fall back to the stored count.
          const collectionImageCount = images.filter(img => img.collectionId === collection.id).length;
          const displayCount = collectionImageCount > 0 ? collectionImageCount : (collection.count || 0);
          
          return (
          <div 
            key={collection.id} 
            className="group relative h-80 rounded-2xl overflow-hidden cursor-pointer border border-white/5"
            onClick={() => onCollectionClick(collection)}
          >
            {/* Background Image */}
            <img 
              src={collection.image} 
              alt={collection.title}
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 brightness-75 group-hover:brightness-100"
            />
            
            {/* Overlay Gradient */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent opacity-90 group-hover:opacity-80 transition-opacity duration-300" />
            
            {/* Content */}
            <div className="absolute bottom-0 left-0 right-0 p-8 transform translate-y-2 group-hover:translate-y-0 transition-transform duration-300">
              <h3 className="text-2xl font-bold text-white mb-2 drop-shadow-lg">{collection.title}</h3>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-300 font-medium">{displayCount} resources</span>
                <span className="flex items-center gap-2 text-sm font-semibold text-white opacity-0 group-hover:opacity-100 transition-opacity transform translate-x-4 group-hover:translate-x-0 duration-300">
                  Explore <ArrowRight size={16} />
                </span>
              </div>
            </div>
            
            {/* Glass Border Effect */}
            <div className="absolute inset-0 border-2 border-white/0 group-hover:border-white/10 rounded-2xl transition-colors pointer-events-none"></div>
          </div>
          );
        })}
      </div>
    </div>
  );
};
