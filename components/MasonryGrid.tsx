import React, { useState, useEffect } from 'react';
import { GalleryImage, GalleryVideo, Subject } from '../types';
import { ImageCard } from './ImageCard';
import { ImageOff } from 'lucide-react';

interface MasonryGridProps {
  media: (GalleryImage | GalleryVideo)[];
  savedIds?: Set<string>;
  onImageClick: (image: GalleryImage, list?: any[]) => void;
  onVideoClick?: (video: GalleryVideo, list?: any[]) => void;
  onSave?: (e: React.MouseEvent, image: GalleryImage) => void;
  onSubjectClick?: (subject: Subject) => void;
  subjects?: Subject[];
  contextName?: string;
  isClipsOnly?: boolean;
  mediaConfig?: { [imageId: string]: { isHidden?: boolean; order?: number } };
  isOwner?: boolean;
  onToggleVisibility?: (e: React.MouseEvent, imageId: string) => void;
}

export const MasonryGrid: React.FC<MasonryGridProps> = ({
  media,
  savedIds,
  onImageClick,
  onVideoClick,
  onSave,
  onSubjectClick,
  subjects = [],
  contextName,
  isClipsOnly = false,
  mediaConfig,
  isOwner = false,
  onToggleVisibility
}) => {
  const [columns, setColumns] = useState(1);

  useEffect(() => {
    const updateColumns = () => {
      const width = window.innerWidth;
      if (width >= 1536) setColumns(5);      // 2xl
      else if (width >= 1280) setColumns(4); // xl
      else if (width >= 1024) setColumns(3); // lg
      else if (width >= 640) setColumns(2);  // sm
      else setColumns(1);
    };

    updateColumns();
    window.addEventListener('resize', updateColumns);
    return () => window.removeEventListener('resize', updateColumns);
  }, []);

  if (media.length === 0) {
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

  // Distribute items into N columns by adding each item to the shortest column.
  // This balances total column heights perfectly, eliminating empty gaps in the grid.
  const columnData = Array.from({ length: columns }, () => [] as (GalleryImage | GalleryVideo)[]);
  const columnHeights = Array.from({ length: columns }, () => 0);

  media.forEach((item) => {
    // Find the index of the shortest column
    let minColIndex = 0;
    let minHeight = columnHeights[0];

    for (let i = 1; i < columns; i++) {
      if (columnHeights[i] < minHeight) {
        minHeight = columnHeights[i];
        minColIndex = i;
      }
    }

    // Estimate item aspect ratio (height / width)
    let ratio = 1.0; // default square
    if (item.width && item.height && item.width > 0) {
      ratio = item.height / item.width;
      // Clamp ratio to reasonable bounds (0.5 to 2.0) to prevent outliers
      ratio = Math.max(0.5, Math.min(2.0, ratio));
    }

    columnData[minColIndex].push(item);
    // Accumulate height estimate (aspect ratio + vertical gap padding)
    columnHeights[minColIndex] += ratio + 0.08;
  });

  return (
    <div className="w-full px-2 sm:px-4 animate-fade-in pb-20">
      <div className="flex gap-6 items-start">
        {columnData.map((colItems, colIndex) => (
          <div key={colIndex} className="flex-1 flex flex-col gap-6">
            {colItems.map((item) => {
              const isHidden = isOwner && mediaConfig?.[item.id]?.isHidden;
              return (
                <ImageCard
                  key={item.id}
                  item={item}
                  isSaved={savedIds?.has(item.id)}
                  onClick={(img) => onImageClick(img, media)}
                  onVideoClick={(vid) => onVideoClick?.(vid, media)}
                  onSave={onSave}
                  onSubjectClick={onSubjectClick}
                  subjects={subjects}
                  contextName={contextName}
                  isClipsOnly={isClipsOnly}
                  isHidden={!!isHidden}
                  isOwner={isOwner}
                  onToggleVisibility={onToggleVisibility}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
