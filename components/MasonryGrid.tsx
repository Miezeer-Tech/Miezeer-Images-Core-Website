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

  return (
    <div className="w-full px-2 sm:px-4 animate-fade-in">
      <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 2xl:columns-5 gap-6">
        {media.map((item) => {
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
    </div>
  );
};
