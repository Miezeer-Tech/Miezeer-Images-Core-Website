import React, { useState, useEffect } from 'react';
import { X, Sparkles, Check, CheckSquare, Square, UserCheck, ShieldCheck, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import { Event, GalleryImage, Subject } from '../types';
import { scanEventForFamiliarFaces, DetectedFaceGroup } from '../services/geminiService';
import { DataService } from '../services/dataService';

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
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [applying, setApplying] = useState<boolean>(false);
  const [appliedCount, setAppliedCount] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setScanning(true);
      setProgress(0);
      setFaceGroups([]);
      setSelectedMatches({});
      setCollapsedGroups({});
      setApplying(false);
      setAppliedCount(null);
      return;
    }

    let isMounted = true;

    const runScan = async () => {
      setScanning(true);
      setProgress(0);

      const eventPhotos = images.filter(img => img.eventId === event.id || !img.eventId);
      const groups = await scanEventForFamiliarFaces(
        eventPhotos.length > 0 ? eventPhotos : images,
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
        initialSelection[group.subjectId] = new Set(group.matches.map(m => m.imageId));
      });
      setSelectedMatches(initialSelection);
      setScanning(false);
    };

    runScan();

    return () => {
      isMounted = false;
    };
  }, [isOpen, event?.id, images, subjects]);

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

  const toggleGroupCollapse = (subjectId: string) => {
    setCollapsedGroups(prev => ({ ...prev, [subjectId]: !prev[subjectId] }));
  };

  const getTotalSelectedCount = (): number => {
    return Object.values(selectedMatches).reduce((acc, set) => acc + set.size, 0);
  };

  const handleApplyTags = async () => {
    setApplying(true);
    let updatedCount = 0;

    try {
      for (const group of faceGroups) {
        const selectedIds = selectedMatches[group.subjectId] || new Set();
        for (const imageId of Array.from(selectedIds)) {
          const targetImg = images.find(i => i.id === imageId);
          const currentTags = targetImg?.taggedSubjects || [];
          if (!currentTags.includes(group.subjectId)) {
            const newTags = [...currentTags, group.subjectId];
            await DataService.update('images', imageId, { taggedSubjects: newTags });
            updatedCount++;
          }
        }
      }

      setAppliedCount(updatedCount);
      setTimeout(() => {
        if (onTagsApplied) onTagsApplied();
        onClose();
      }, 1200);
    } catch (err) {
      console.error('Failed to apply face tags:', err);
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 md:p-6 overflow-y-auto animate-fadeIn">
      <div className="relative w-full max-w-4xl bg-[#0d0d0e] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                AI Face Recognition Scanner
                {event?.title && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    {event.title}
                  </span>
                )}
              </h2>
              <p className="text-xs text-gray-400">
                Scanning event photos against known system profiles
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
        <div className="flex-grow p-6 overflow-y-auto space-y-6">
          {scanning ? (
            <div className="py-16 flex flex-col items-center justify-center text-center space-y-6">
              <div className="relative">
                <div className="w-20 h-20 rounded-full border-4 border-emerald-500/20 border-t-emerald-500 animate-spin" />
                <Sparkles className="w-8 h-8 text-emerald-400 absolute inset-0 m-auto animate-pulse" />
              </div>
              <div className="space-y-2 max-w-md">
                <h3 className="text-base font-semibold text-white">
                  Scanning {images.length} Photos{event?.title ? ` in ${event.title}` : ''}...
                </h3>
                <p className="text-xs text-gray-400">
                  Matching faces against {subjects.length} registered profiles using Gemini AI Vision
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
                No matching system profiles were detected with high confidence in this event's photos.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center justify-between bg-white/[0.02] p-4 rounded-xl border border-white/5">
                <span className="text-xs text-gray-300 font-medium">
                  Found <strong className="text-emerald-400 font-bold">{faceGroups.length} recognized profiles</strong> with matched photos
                </span>
                <span className="text-xs text-gray-400 font-mono">
                  {getTotalSelectedCount()} total photos selected
                </span>
              </div>

              {/* Group per Recognized Person */}
              {faceGroups.map((group) => {
                const selectedSet = selectedMatches[group.subjectId] || new Set();
                const allImageIds = group.matches.map(m => m.imageId);
                const isAllSelected = allImageIds.length > 0 && allImageIds.every(id => selectedSet.has(id));
                const isCollapsed = collapsedGroups[group.subjectId] || false;

                return (
                  <div
                    key={group.subjectId}
                    className="bg-white/[0.02] border border-white/10 rounded-xl overflow-hidden transition-colors"
                  >
                    {/* Section Header */}
                    <div className="flex items-center justify-between p-4 bg-white/[0.03] border-b border-white/5">
                      <div className="flex items-center gap-3">
                        <img
                          src={group.subjectAvatar}
                          alt={group.subjectName}
                          className="w-10 h-10 rounded-full object-cover border border-white/20 shadow-sm"
                        />
                        <div>
                          <h4 className="text-sm font-bold text-white flex items-center gap-2">
                            {group.subjectName}
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                              {group.matches.length} {group.matches.length === 1 ? 'photo' : 'photos'}
                            </span>
                          </h4>
                          <p className="text-[11px] text-gray-400">
                            {selectedSet.size} of {group.matches.length} selected for tagging
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => toggleSelectAllGroup(group.subjectId, allImageIds)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 text-gray-200 border border-white/10 transition-colors flex items-center gap-1.5"
                        >
                          {isAllSelected ? <CheckSquare className="w-3.5 h-3.5 text-emerald-400" /> : <Square className="w-3.5 h-3.5 text-gray-400" />}
                          {isAllSelected ? 'Deselect All' : 'Select All'}
                        </button>
                        <button
                          onClick={() => toggleGroupCollapse(group.subjectId)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
                        >
                          {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Image Grid per Person */}
                    {!isCollapsed && (
                      <div className="p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                        {group.matches.map((match) => {
                          const isSelected = selectedSet.has(match.imageId);
                          return (
                            <div
                              key={match.imageId}
                              onClick={() => toggleImageSelection(group.subjectId, match.imageId)}
                              className={`relative group rounded-lg overflow-hidden border cursor-pointer transition-all duration-200 aspect-square ${
                                isSelected
                                  ? 'border-emerald-500 ring-2 ring-emerald-500/30'
                                  : 'border-white/10 opacity-60 hover:opacity-100'
                              }`}
                            >
                              <img
                                src={match.url}
                                alt={match.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />

                              {/* Selection Indicator */}
                              <div className="absolute top-2 left-2 z-10">
                                <div
                                  className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                                    isSelected
                                      ? 'bg-emerald-500 border-emerald-400 text-black shadow-md'
                                      : 'bg-black/60 border-white/40 text-transparent'
                                  }`}
                                >
                                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                                </div>
                              </div>

                              {/* Confidence Score Pill */}
                              <div className="absolute bottom-2 right-2 z-10 px-1.5 py-0.5 rounded bg-black/70 backdrop-blur-md border border-white/10 text-[9px] font-mono font-semibold text-emerald-300">
                                {match.confidence}% match
                              </div>

                              {/* Overlay Gradient */}
                              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                          );
                        })}
                      </div>
                    )}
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
                <ShieldCheck className="w-4 h-4" /> Applied tags to {appliedCount} photos!
              </span>
            ) : (
              `Ready to update Firestore tags`
            )}
          </span>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-300 hover:text-white hover:bg-white/5 border border-white/10 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleApplyTags}
              disabled={scanning || getTotalSelectedCount() === 0 || applying}
              className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:hover:bg-emerald-500 text-black transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2"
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
