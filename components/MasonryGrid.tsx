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
  isOwner = false
}) => {
  // Stable column distribution for Masonry layout.
  // CSS `columns-X` is unstable because it re-balances column heights when new items are added,
  // making images "jump" columns or appear multiple times as they shift in/out of view.
  // We manually distribute images into N columns to guarantee they never move once rendered.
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

  // Create column buckets using a Greedy Balanced Distribution.
  // We place each image into the column that is currently the "shortest" based on 
  // aspect ratios. This prevents the large vertical gaps seen in simple index-based grids.
  // Because the input `media` array is stably sorted, this distribution is also stable.
  const columnData = Array.from({ length: columns }, () => [] as (GalleryImage | GalleryVideo)[]);
  const columnHeights = Array.from({ length: columns }, () => 0);

  media.forEach((item) => {
    // Find the current shortest column
    let shortestIndex = 0;
    for (let i = 1; i < columns; i++) {
      if (columnHeights[i] < columnHeights[shortestIndex]) {
        shortestIndex = i;
      }
    }

    // Add to shortest column and update its height tracker
    columnData[shortestIndex].push(item);
    
    // Normalize height by width to get relative aspect ratio (default to 1.5 for unknown)
    const ratio = (item.height && item.width) ? (item.height / item.width) : 1.5;
    // Add the ratio plus the fixed gap/padding factor (approx 1.0 item height equivalent)
    columnHeights[shortestIndex] += ratio;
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
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
