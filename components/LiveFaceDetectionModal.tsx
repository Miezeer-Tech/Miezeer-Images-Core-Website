import React, { useState, useEffect } from 'react';
import { X, Sparkles, Check, CheckSquare, Square, UserCheck, ShieldCheck, Loader2, AlertCircle } from 'lucide-react';
import { Event, GalleryImage, Subject } from '../types';
import { scanEventForFamiliarFaces, DetectedFaceGroup } from '../services/geminiService';
import { DataService } from '../services/dataService';
import { getOptimizedUrl } from '../services/imageOptimizer';

interface LiveFaceDetectionModalProps {
  isOpen: boolean;
  event?: Event | null;
  images: GalleryImage[];
  subjects: Subject[];
  onClose: () => void;
  onTagsApplied?: () => void;
}

export const LiveFaceDetectionModal: React.FC<LiveFaceDetectionModalProps> = ({
  isOpen,
  event,
  images = [],
  subjects = [],
  onClose,
  onTagsApplied
}) => {
  const [scanning, setScanning] = useState<boolean>(true);
  const [progress, setProgress] = useState<number>(0);
  const [faceGroups, setFaceGroups] = useState<DetectedFaceGroup[]>([]);
  const [selectedMatches, setSelectedMatches] = useState<Record<string, Set<string>>>({});
  const [applying, setApplying] = useState<boolean>(false);
  const [appliedCount, setAppliedCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setScanning(true);
      setProgress(0);
      setFaceGroups([]);
      setSelectedMatches({});
      setApplying(false);
      setAppliedCount(null);
      setError(null);
      return;
    }

    let isMounted = true;

    const runScan = async () => {
      try {
        setError(null);
        setScanning(true);
        setProgress(0);

        // STRICT EVENT FILTERING: Only photos belonging to this specific event
        const eventPhotos = event?.id
          ? images.filter(img => img && (img.eventId === event.id || img.eventId === event.slug))
          : images;

        const groups = await scanEventForFamiliarFaces(
          eventPhotos,
          subjects,
          (percent) => {
            if (isMounted) setProgress(percent);
          }
        );

        if (!isMounted) return;

        setFaceGroups(groups);
        
        // Default: select all matches initially
        const initialSelection: Record<string, Set<string>> = {};
        groups.forEach(group => {
          if (group && group.subjectId) {
            initialSelection[group.subjectId] = new Set(group.matches.map(m => m.imageId));
          }
        });
        setSelectedMatches(initialSelection);
        setScanning(false);
      } catch (err: any) {
        console.error("Scan error:", err);
        if (isMounted) {
          setError(err?.message || "AI face scanning encountered an error. Please try again.");
          setScanning(false);
        }
      }
    };

    runScan();

    return () => {
      isMounted = false;
    };
  }, [isOpen, event?.id, event?.slug, images, subjects]);

  if (!isOpen) return null;

  const toggleImageSelection = (subjectId: string, imageId: string) => {
    setSelectedMatches(prev => {
      const currentSet = new Set(prev[subjectId] || []);
      if (currentSet.has(imageId)) {
        currentSet.delete(imageId);
      } else {
        currentSet.add(imageId);
      }
      return { ...prev, [subjectId]: currentSet };
    });
  };

  const toggleSelectAllGroup = (subjectId: string, allImageIds: string[]) => {
    setSelectedMatches(prev => {
      const currentSet = prev[subjectId] || new Set();
      const isAllSelected = allImageIds.every(id => currentSet.has(id));
      
      const newSet = isAllSelected ? new Set<string>() : new Set(allImageIds);
      return { ...prev, [subjectId]: newSet };
    });
  };

  const getTotalSelectedCount = (): number => {
    return Object.values(selectedMatches).reduce((acc, set) => acc + (set ? set.size : 0), 0);
  };

  const handleApplyTags = async () => {
    setApplying(true);
    let updatedCount = 0;

    try {
      const updatePromises: Promise<any>[] = [];
      for (const group of faceGroups) {
        if (!group || !group.subjectId) continue;
        const selectedIds = selectedMatches[group.subjectId] || new Set();
        for (const imageId of Array.from(selectedIds)) {
          const targetImg = images.find(i => i && i.id === imageId);
          const currentTags = Array.isArray(targetImg?.taggedSubjects) ? targetImg.taggedSubjects : [];
          if (!currentTags.includes(group.subjectId)) {
            const newTags = [...currentTags, group.subjectId];
            if (targetImg) targetImg.taggedSubjects = newTags;
            updatePromises.push(
              DataService.update('images', imageId, { taggedSubjects: newTags }).catch(e => console.warn(e))
            );
            updatedCount++;
          }
        }
      }

      await Promise.all(updatePromises);
      setAppliedCount(updatedCount);

      setTimeout(() => {
        if (onTagsApplied) onTagsApplied();
        onClose();
      }, 1000);
    } catch (err) {
      console.error('Failed to apply face tags:', err);
    } finally {
      setApplying(false);
    }
  };

  // Compute count of scanned event photos for header
  const eventPhotosCount = event?.id
    ? images.filter(img => img && (img.eventId === event.id || img.eventId === event.slug)).length
    : images.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 md:p-6 overflow-y-auto animate-fadeIn">
      <div className="relative w-full max-w-5xl bg-[#0d0d0e] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Scan Event for Familiar Faces
                {event?.title && (
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 truncate max-w-xs">
                    {event.title}
                  </span>
                )}
              </h2>
              <p className="text-xs text-gray-400">
                Scanning {eventPhotosCount} photo{eventPhotosCount === 1 ? '' : 's'} in this event for recognized people
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-grow p-6 overflow-y-auto space-y-8 custom-scrollbar">
          {error ? (
            <div className="py-16 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto text-red-400">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-white">Scan Execution Issue</h3>
              <p className="text-xs text-gray-400 max-w-sm mx-auto">{error}</p>
              <button
                onClick={() => {
                  setError(null);
                  setScanning(true);
                }}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold rounded-xl transition-all"
              >
                Try Again
              </button>
            </div>
          ) : scanning ? (
            <div className="py-16 flex flex-col items-center justify-center text-center space-y-6">
              <div className="relative">
                <div className="w-20 h-20 rounded-full border-4 border-emerald-500/20 border-t-emerald-500 animate-spin" />
                <Sparkles className="w-8 h-8 text-emerald-400 absolute inset-0 m-auto animate-pulse" />
              </div>
              <div className="space-y-2 max-w-md">
                <h3 className="text-base font-semibold text-white">
                  Scanning {eventPhotosCount} Photos{event?.title ? ` in ${event.title}` : ''}...
                </h3>
                <p className="text-xs text-gray-400">
                  Matching faces against {subjects.length} registered system profiles
                </p>
              </div>
              <div className="w-full max-w-xs bg-white/5 rounded-full h-2 overflow-hidden border border-white/10">
                <div
                  className="bg-emerald-500 h-full transition-all duration-300 ease-out"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <span className="text-xs font-mono text-emerald-400 font-bold">{progress}% Complete</span>
            </div>
          ) : faceGroups.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-gray-400">
                <UserCheck className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-semibold text-white">No Familiar Face Matches Found</h3>
              <p className="text-xs text-gray-400 max-w-sm mx-auto">
                {eventPhotosCount === 0 
                  ? 'No photos have been added to this event yet.' 
                  : 'No registered system profiles were matched with high confidence in this event.'}
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              <div className="flex items-center justify-between bg-white/[0.02] p-4 rounded-xl border border-white/5">
                <span className="text-xs text-gray-300 font-medium">
                  Found <strong className="text-emerald-400 font-bold">{faceGroups.length} recognized {faceGroups.length === 1 ? 'person' : 'people'}</strong> in this event
                </span>
                <span className="text-xs text-gray-400 font-mono">
                  {getTotalSelectedCount()} photos selected for tagging
                </span>
              </div>

              {/* Group per Recognized Person - Horizontal Row Layout */}
              {faceGroups.map((group) => {
                if (!group || !group.subjectId) return null;
                const selectedSet = selectedMatches[group.subjectId] || new Set();
                const allImageIds = (group.matches || []).map(m => m.imageId);
                const isAllSelected = allImageIds.length > 0 && allImageIds.every(id => selectedSet.has(id));

                return (
                  <div
                    key={group.subjectId}
                    className="bg-white/[0.02] border border-white/10 rounded-2xl p-5 space-y-4 shadow-lg transition-colors hover:border-white/20"
                  >
                    {/* Header Row: Person Name & Select All Button */}
                    <div className="flex items-center justify-between flex-wrap gap-3 pb-2 border-b border-white/5">
                      <div className="flex items-center gap-3">
                        <img
                          src={group.subjectAvatar}
                          alt={group.subjectName}
                          className="w-11 h-11 rounded-full object-cover border-2 border-emerald-500/40 shadow-md"
                          loading="lazy"
                        />
                        <div>
                          <h4 className="text-base font-bold text-white flex items-center gap-2">
                            {group.subjectName}
                            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                              {group.matches.length} {group.matches.length === 1 ? 'photo' : 'photos'} found
                            </span>
                          </h4>
                          <p className="text-xs text-gray-400">
                            {selectedSet.size} of {group.matches.length} selected
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={() => toggleSelectAllGroup(group.subjectId, allImageIds)}
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-gray-200 border border-white/10 transition-colors flex items-center gap-2"
                      >
                        {isAllSelected ? <CheckSquare className="w-4 h-4 text-emerald-400" /> : <Square className="w-4 h-4 text-gray-400" />}
                        {isAllSelected ? 'Deselect All' : 'Select All'}
                      </button>
                    </div>

                    {/* Horizontal Scroll Row for Person's Photos (Fast 60fps Scroll) */}
                    <div className="flex gap-4 overflow-x-auto pb-3 pt-1 custom-scrollbar snap-x touch-pan-x transform-gpu">
                      {(group.matches || []).map((match) => {
                        if (!match || !match.imageId) return null;
                        const isSelected = selectedSet.has(match.imageId);
                        const optimizedThumbUrl = getOptimizedUrl(match.url, 400);

                        return (
                          <div
                            key={match.imageId}
                            onClick={() => toggleImageSelection(group.subjectId, match.imageId)}
                            className={`relative flex-shrink-0 w-36 h-36 sm:w-40 sm:h-40 rounded-xl overflow-hidden border cursor-pointer snap-start transition-all duration-150 hover:scale-[1.02] shadow-md group ${
                              isSelected
                                ? 'border-emerald-500 ring-2 ring-emerald-500/40 bg-emerald-950/20'
                                : 'border-white/10 opacity-70 hover:opacity-100 bg-surface'
                            }`}
                          >
                            <img
                              src={optimizedThumbUrl}
                              alt={match.title}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover transform-gpu group-hover:scale-105 transition-transform duration-200"
                            />

                            {/* Checkbox Overlay */}
                            <div className="absolute top-2 left-2 z-10">
                              <div
                                className={`w-6 h-6 rounded-lg flex items-center justify-center border transition-all ${
                                  isSelected
                                    ? 'bg-emerald-500 border-emerald-400 text-black shadow-lg scale-105'
                                    : 'bg-black/60 border-white/40 text-transparent'
                                }`}
                              >
                                <Check className="w-4 h-4 stroke-[3]" />
                              </div>
                            </div>

                            {/* Confidence Score Pill */}
                            <div className="absolute bottom-2 right-2 z-10 px-2 py-0.5 rounded-md bg-black/80 backdrop-blur-md border border-white/10 text-[10px] font-mono font-bold text-emerald-300 shadow-sm">
                              {match.confidence}% match
                            </div>

                            {/* Hover Shadow Overlay */}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-white/10 bg-white/[0.02]">
          <span className="text-xs text-gray-400">
            {appliedCount !== null ? (
              <span className="text-emerald-400 font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> Successfully tagged {appliedCount} photos in Firestore!
              </span>
            ) : (
              `Ready to tag selected photos in Firestore`
            )}
          </span>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-gray-300 hover:text-white hover:bg-white/5 border border-white/10 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleApplyTags}
              disabled={scanning || getTotalSelectedCount() === 0 || applying}
              className="px-6 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:hover:bg-emerald-500 text-black transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2"
            >
              {applying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Applying Tags...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Apply Tags ({getTotalSelectedCount()})
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
