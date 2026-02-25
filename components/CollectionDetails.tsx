import React, { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, Layers, Share2, Image as ImageIcon } from 'lucide-react';
import { Collection, GalleryImage, Subject } from '../types';
import { MasonryGrid } from './MasonryGrid';

interface CollectionDetailsProps {
  collection: Collection;
  images: GalleryImage[];
  onBack: () => void;
  onImageClick: (image: GalleryImage, list?: any[]) => void;
  subjects?: Subject[];
}

export const CollectionDetails: React.FC<CollectionDetailsProps> = ({
  collection,
  images,
  onBack,
  onImageClick,
  subjects
}) => {
  const [fetchedImages, setFetchedImages] = useState<GalleryImage[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Merge items from props and fetched items
  const displayImages = useMemo(() => {
    const map = new Map();
    images.forEach(img => map.set(img.id, img));
    fetchedImages.forEach(img => map.set(img.id, img));
    return Array.from(map.values());
  }, [images, fetchedImages]);

  useEffect(() => {
    const fetchCollectionImages = async () => {
      // If we have few images from props, try fetching
      if (displayImages.length < 5) {
        setIsLoading(true);
        try {
          const { DataService } = await import('../services/dataService');
          const result = await DataService.getByField<GalleryImage>('images', 'collectionId', collection.id);
          if (result.length > 0) {
            setFetchedImages(result);
          }
        } catch (error) {
          console.error("Failed to fetch collection images", error);
        } finally {
          setIsLoading(false);
        }
      }
    };
    fetchCollectionImages();
  }, [collection.id, displayImages.length]);

  return (
    <div className="w-full animate-fade-in">
      {/* Immersive Header */}
      <div className="relative w-full h-[400px] flex items-end overflow-hidden mb-12">
        {/* Blurred Background */}
        <div className="absolute inset-0">
          <img
            src={collection.image}
            alt="Background"
            className="w-full h-full object-cover blur-xl scale-110 opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-transparent" />
        </div>

        {/* Content Container */}
        <div className="relative z-10 w-full px-4 sm:px-8 pb-12 flex flex-col md:flex-row items-end justify-between gap-6">
          <div className="max-w-3xl">
            <button
              onClick={onBack}
              className="group flex items-center gap-2 text-gray-400 hover:text-white mb-6 transition-colors"
            >
              <div className="p-2 rounded-full bg-white/5 border border-white/10 group-hover:bg-white/10">
                <ArrowLeft size={16} />
              </div>
              <span className="text-sm font-medium">Back to Collections</span>
            </button>

            <h1 className="text-5xl font-bold text-white mb-4 tracking-tight shadow-sm">
              {collection.title}
            </h1>
            <p className="text-xl text-gray-300 font-light max-w-2xl">
              {collection.description}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <button className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 border border-white/10 rounded-full backdrop-blur-md text-white transition-all text-sm font-medium">
              <Share2 size={16} /> Share
            </button>
            <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-full text-gray-400 text-sm">
              <Layers size={16} /> {displayImages.length} items
            </div>
          </div>
        </div>
      </div>

      {/* Grid Content */}
      <div className="px-4 sm:px-8 pb-24">
        {displayImages.length > 0 ? (
          <MasonryGrid media={displayImages} onImageClick={onImageClick} subjects={subjects} />
        ) : (
          <div className="flex flex-col items-center justify-center py-20 bg-white/5 rounded-2xl border border-dashed border-white/10">
            {isLoading ? (
              <div className="flex flex-col items-center">
                <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mb-4"></div>
                <p className="text-gray-400">Loading collection...</p>
              </div>
            ) : (
              <>
                <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
                  <ImageIcon size={32} className="text-gray-500" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">No Images Yet</h3>
                <p className="text-gray-400">This collection is currently empty.</p>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
