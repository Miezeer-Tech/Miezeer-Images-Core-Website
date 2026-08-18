import React, { useState, useEffect } from 'react';
import { X, ScanFace, Loader2, CheckCircle, Tag, AlertTriangle, Save, Brain, Star, Search, User, Check, Plus } from 'lucide-react';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { getDb } from '../../services/firebase';
import { GalleryImage, Subject } from '../../types';

interface AITagModalProps {
    isOpen: boolean;
    onClose: () => void;
    eventId: string;
    subjects: Subject[];
    images: GalleryImage[];
    seedImage?: GalleryImage | null;
}

export const AITagModal: React.FC<AITagModalProps> = ({ isOpen, onClose, eventId, subjects, images, seedImage }) => {
    const [step, setStep] = useState<'select' | 'processing' | 'results'>('select');
    const [selectedSubjectId, setSelectedSubjectId] = useState('');
    const [subjectSearch, setSubjectSearch] = useState('');
    const [scanMatches, setScanMatches] = useState<any[]>([]);
    const [approvedMatchIds, setApprovedMatchIds] = useState<Set<string>>(new Set());
    const [rejectedMatchIds, setRejectedMatchIds] = useState<Set<string>>(new Set());
    const [isSaving, setIsSaving] = useState(false);
    const [addToRosterIds, setAddToRosterIds] = useState<Set<string>>(new Set()); // embeddingIds to add to Known Faces
    const [usedStoredReference, setUsedStoredReference] = useState(false);
    const [showManualPicker, setShowManualPicker] = useState(false);
    const [manualUntaggedOnly, setManualUntaggedOnly] = useState(false);

    useEffect(() => {
        if (!isOpen) {
            setStep('select');
            setSelectedSubjectId('');
            setSubjectSearch('');
            setScanMatches([]);
            setApprovedMatchIds(new Set());
            setRejectedMatchIds(new Set());
            setAddToRosterIds(new Set());
            setUsedStoredReference(false);
        }
    }, [isOpen]);

    const selectedSubject = subjects.find(s => s.id === selectedSubjectId);
    const hasStoredReference = (selectedSubject?.referenceEmbeddingIds?.length ?? 0) > 0;
    const referenceCount = selectedSubject?.referenceEmbeddingIds?.length ?? 0;

    const filteredSubjects = subjects.filter(s =>
        s.name && s.name.toLowerCase().includes(subjectSearch.toLowerCase().trim())
    );

    const handleRunAI = async () => {
        if (!selectedSubjectId) return;
        // Require seed image only if no stored reference exists
        if (!hasStoredReference && !seedImage) return;

        setStep('processing');
        const functions = getFunctions(undefined, 'us-central1');

        try {
            const triggerFaceScan = httpsCallable(functions, 'trigger_face_scan');

            const payload: Record<string, string> = { eventId, subjectId: selectedSubjectId };
            // If a seed image was selected, pass it to triggerFaceScan
            if (seedImage) {
                payload.seedImageId = seedImage.id;
            }

            const result = await triggerFaceScan(payload);
            const data = result.data as any;
            const matches = data.matches || [];
            setUsedStoredReference(!!data.usedStoredReference);

            // Filter out the seed image itself (only relevant when seed image was used)
            const filteredMatches = seedImage
                ? matches.filter((m: any) => m.imageId !== seedImage.id)
                : matches;
            setScanMatches(filteredMatches);

            // Pre-approve high confidence matches
            const initialApproved = new Set<string>();
            filteredMatches.forEach((m: any) => {
                if (m.confidence >= 0.98) {
                    initialApproved.add(m.embeddingId);
                }
            });
            setApprovedMatchIds(initialApproved);

            setStep('results');
        } catch (error) {
            console.error("AI Tagging Error:", error);
            alert("AI Tagging failed. Ensure Python Cloud Functions are deployed.");
            setStep('select');
        }
    };

    const handleSaveTags = async () => {
        setIsSaving(true);
        const functions = getFunctions(undefined, 'us-central1');
        const confirmKnownFace = httpsCallable(functions, 'confirm_known_face');

        try {
            const db = getDb();

            // 1. Save approved tags to images
            const batchPromises = Array.from(approvedMatchIds).map(async (embId) => {
                const match = scanMatches.find(m => m.embeddingId === embId);
                if (!match) return;
                const imgRef = doc(db, 'images', match.imageId);
                await updateDoc(imgRef, { taggedSubjects: arrayUnion(selectedSubjectId) });
            });

            // Also tag the seed image itself (if one was used)
            if (seedImage && !hasStoredReference) {
                const seedRef = doc(db, 'images', seedImage.id);
                batchPromises.push(updateDoc(seedRef, { taggedSubjects: arrayUnion(selectedSubjectId) }));
            }

            await Promise.all(batchPromises);

            // 2. Add approved matches to Known Faces Roster
            const newRosterEmbIds = Array.from(approvedMatchIds).filter(embId => addToRosterIds.has(embId));
            if (seedImage && !hasStoredReference) {
                newRosterEmbIds.push(`${seedImage.id}_face_0`);
            }

            if (newRosterEmbIds.length > 0) {
                // Direct Firestore update so roster updates immediately
                const subjRef = doc(db, 'subjects', selectedSubjectId);
                await updateDoc(subjRef, {
                    referenceEmbeddingIds: arrayUnion(...newRosterEmbIds)
                });

                // Call backend Cloud Function in parallel to extract/verify face vectors
                const rosterPromises = newRosterEmbIds.map(embId =>
                    confirmKnownFace({ subjectId: selectedSubjectId, embeddingId: embId })
                );
                await Promise.allSettled(rosterPromises);
            }

            const taggedCount = approvedMatchIds.size + (seedImage && !hasStoredReference ? 1 : 0);
            const rosterCount = newRosterEmbIds.length;
            alert(`✅ Tagged ${taggedCount} image${taggedCount !== 1 ? 's' : ''}!${rosterCount > 0 ? ` Added ${rosterCount} face photo${rosterCount !== 1 ? 's' : ''} to ${selectedSubject?.name || 'this person'}'s Known Faces Roster.` : ''}`);
            onClose();
        } catch (err) {
            console.error("Error saving tags:", err);
            alert("Failed to save tags.");
        } finally {
            setIsSaving(false);
        }
    };

    const toggleRoster = (embId: string) => {
        setAddToRosterIds(prev => {
            const next = new Set(prev);
            next.has(embId) ? next.delete(embId) : next.add(embId);
            return next;
        });
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-fade-in">
            <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
                <div className="p-6 border-b border-white/10 flex justify-between items-center bg-white/5">
                    <h3 className="text-xl font-bold text-white flex items-center gap-3">
                        <ScanFace className="text-purple-400" />
                        AI Face Detection &amp; Tagging
                    </h3>
                    <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full text-gray-400 hover:text-white transition-colors">
                        <X size={20} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                    {step === 'select' && (
                        <div className="space-y-8 animate-fade-in">
                            <div className="bg-purple-500/10 border border-purple-500/20 p-4 rounded-xl flex items-start gap-4">
                                <ScanFace className="text-purple-400 shrink-0 mt-1" />
                                <div>
                                    <h4 className="text-purple-400 font-bold mb-1">How it works</h4>
                                    <p className="text-gray-300 text-sm">
                                        The AI will extract facial features and scan all images in this event for matches. Select a person below — if they're in the Known Faces Roster, no seed image is needed!
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                {/* Seed Image — only shown if no stored reference */}
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-4 tracking-widest">
                                        {hasStoredReference ? 'Known Faces Roster' : 'Selected Seed Image'}
                                    </label>
                                    {hasStoredReference ? (
                                        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-6 flex flex-col items-center justify-center gap-3 text-center">
                                            <Brain size={40} className="text-emerald-400" />
                                            <div>
                                                <p className="text-emerald-400 font-bold">Known Person</p>
                                                <p className="text-gray-400 text-sm mt-1">
                                                    {referenceCount} reference face{referenceCount !== 1 ? 's' : ''} stored
                                                </p>
                                                <p className="text-gray-500 text-xs mt-2">No seed image needed — the system already knows this person.</p>
                                            </div>
                                        </div>
                                    ) : seedImage ? (
                                        <div className="rounded-xl overflow-hidden aspect-video bg-black flex items-center justify-center border border-white/10">
                                            <img src={seedImage.optimizedUrl || seedImage.url} className="h-full object-contain" />
                                        </div>
                                    ) : (
                                        <div className="rounded-xl aspect-video bg-white/5 border border-white/10 flex items-center justify-center text-gray-500">
                                            No image selected
                                        </div>
                                    )}
                                </div>

                                {/* Searchable Subject Selection with Face Images */}
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2 tracking-widest flex justify-between items-center">
                                        <span>Select Subject to Tag</span>
                                        <span className="text-[10px] text-gray-400 font-normal lowercase">{filteredSubjects.length} of {subjects.length} people</span>
                                    </label>

                                    {/* Search Input Bar */}
                                    <div className="relative mb-3">
                                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                        <input
                                            type="text"
                                            value={subjectSearch}
                                            onChange={(e) => setSubjectSearch(e.target.value)}
                                            placeholder="Search person by name..."
                                            className="w-full bg-black/60 border border-white/10 rounded-xl pl-10 pr-8 py-2.5 text-sm text-white placeholder-gray-500 focus:border-purple-500 outline-none transition-colors"
                                        />
                                        {subjectSearch && (
                                            <button
                                                onClick={() => setSubjectSearch('')}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                                            >
                                                <X size={14} />
                                            </button>
                                        )}
                                    </div>

                                    {/* Scrollable Subject List Cards */}
                                    <div className="max-h-64 overflow-y-auto space-y-1.5 custom-scrollbar pr-1 bg-black/30 border border-white/10 rounded-xl p-2">
                                        {filteredSubjects.length > 0 ? (
                                            filteredSubjects.map(s => {
                                                const isSelected = selectedSubjectId === s.id;
                                                const refCount = s.referenceEmbeddingIds?.length ?? 0;
                                                const hasRef = refCount > 0;

                                                return (
                                                    <div
                                                        key={s.id}
                                                        onClick={() => setSelectedSubjectId(s.id)}
                                                        className={`flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-all ${
                                                            isSelected
                                                                ? 'bg-purple-600/30 border border-purple-500 text-white shadow-md'
                                                                : 'bg-white/5 hover:bg-white/10 border border-transparent text-gray-300'
                                                        }`}
                                                    >
                                                        <div className="flex items-center gap-3 min-w-0">
                                                            {/* Face / Avatar Image */}
                                                            <div className="w-10 h-10 rounded-full bg-black/60 border border-white/15 overflow-hidden flex-shrink-0 flex items-center justify-center text-white font-bold text-xs shadow-inner">
                                                                {s.avatar ? (
                                                                    <img src={s.avatar} alt={s.name} className="w-full h-full object-cover" />
                                                                ) : (
                                                                    <User size={18} className="text-gray-400" />
                                                                )}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="font-bold text-sm text-white truncate flex items-center gap-1.5">
                                                                    <span>{s.name}</span>
                                                                    {s.isClaimed && <CheckCircle size={12} className="text-green-400 flex-shrink-0" />}
                                                                </p>
                                                                {s.role && <p className="text-xs text-gray-400 truncate">{s.role}</p>}
                                                            </div>
                                                        </div>

                                                        <div className="flex items-center gap-2 flex-shrink-0">
                                                            {hasRef && (
                                                                <span className="bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                                                                    <Brain size={10} /> {refCount} ref{refCount !== 1 ? 's' : ''}
                                                                </span>
                                                            )}
                                                            {isSelected && <Check size={18} className="text-purple-400" />}
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        ) : (
                                            <div className="text-center py-8 text-gray-500 text-xs">
                                                No person matching "{subjectSearch}"
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="pt-6 border-t border-white/10 flex justify-end">
                                <button
                                    onClick={handleRunAI}
                                    disabled={!selectedSubjectId || (!hasStoredReference && !seedImage)}
                                    className="bg-purple-600 hover:bg-purple-500 text-white font-bold px-8 py-4 rounded-xl flex items-center gap-3 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-purple-900/50"
                                >
                                    <ScanFace size={20} />
                                    {hasStoredReference ? 'Scan Event (Using Stored Reference)' : 'Scan Event for Matches'}
                                </button>
                            </div>
                        </div>
                    )}

                    {step === 'processing' && (
                        <div className="flex flex-col items-center justify-center py-20 animate-fade-in text-center">
                            <div className="relative mb-8">
                                <div className="absolute inset-0 border-4 border-purple-500/30 rounded-full animate-ping"></div>
                                <div className="w-24 h-24 bg-purple-500/20 border-4 border-purple-500 rounded-full flex items-center justify-center shadow-[0_0_50px_rgba(168,85,247,0.4)]">
                                    <ScanFace size={48} className="text-purple-400 animate-pulse" />
                                </div>
                            </div>
                            <h3 className="text-2xl font-bold text-white mb-2">Analyzing Faces...</h3>
                            <p className="text-purple-400 font-mono text-sm max-w-md mx-auto">
                                {hasStoredReference
                                    ? 'Using stored reference faces to scan the event...'
                                    : 'Generating embeddings for any new images, and scanning the event for facial matches...'}
                            </p>
                        </div>
                    )}

                    {step === 'results' && (
                        <div className="animate-fade-in space-y-6">
                            <div className="flex justify-between items-end mb-6 flex-wrap gap-4">
                                <div>
                                    <h4 className="text-white font-bold text-lg mb-1">Review Matches</h4>
                                    <p className="text-gray-400 text-sm">
                                        Found {scanMatches.length} potential matches.
                                        {usedStoredReference && <span className="text-emerald-400 ml-1">Used stored reference face(s).</span>}
                                        {' '}Green = pre-approved. <Star size={12} className="inline text-yellow-400" /> = will be added to Known Faces Roster.
                                    </p>
                                </div>
                                <div className="flex items-center gap-3 flex-wrap">
                                    <button
                                        onClick={() => setShowManualPicker(!showManualPicker)}
                                        className="px-4 py-3 rounded-xl border border-yellow-500/40 bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-300 text-sm font-bold flex items-center gap-2 transition-all"
                                    >
                                        <Plus size={16} />
                                        {showManualPicker ? 'Hide Manual Picker' : 'Bypass & Manually Tag Photo'}
                                    </button>
                                    <button
                                        onClick={() => {
                                            const allSelected = scanMatches.every(m => approvedMatchIds.has(m.embeddingId));
                                            if (allSelected) {
                                                setApprovedMatchIds(new Set());
                                            } else {
                                                setApprovedMatchIds(new Set(scanMatches.map(m => m.embeddingId)));
                                                setRejectedMatchIds(new Set());
                                            }
                                        }}
                                        className="px-4 py-3 rounded-xl border border-white/20 hover:border-white/40 text-sm font-bold text-gray-300 hover:text-white transition-all bg-white/5 hover:bg-white/10"
                                    >
                                        {scanMatches.every(m => approvedMatchIds.has(m.embeddingId)) ? 'Deselect All' : `Select All (${scanMatches.length})`}
                                    </button>
                                    <button
                                        onClick={handleSaveTags}
                                        disabled={isSaving}
                                        className="bg-green-500 hover:bg-green-400 text-black font-bold px-6 py-3 rounded-xl flex items-center gap-2 transition-all disabled:opacity-50"
                                    >
                                        {isSaving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                                        Save {approvedMatchIds.size + (seedImage && !hasStoredReference ? 1 : 0)} Tags
                                    </button>
                                </div>
                            </div>

                            {/* Manual Override Photo Picker */}
                            {showManualPicker && (
                                <div className="bg-yellow-500/10 border border-yellow-500/30 p-5 rounded-2xl space-y-4 mb-6 animate-fade-in">
                                    <div className="flex justify-between items-center flex-wrap gap-2">
                                        <div>
                                            <h5 className="text-yellow-400 font-bold text-sm flex items-center gap-2">
                                                <Star size={16} /> Manual Bypass: Pick Any Photo from Event
                                            </h5>
                                            <p className="text-gray-300 text-xs mt-0.5">
                                                Click any photo below to manually tag it for <strong>{selectedSubject?.name}</strong> AND save its face to their Known Faces Roster!
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-amber-300 bg-black/40 px-2.5 py-1 rounded-lg border border-amber-500/30 hover:bg-black/60">
                                                <input
                                                    type="checkbox"
                                                    checked={manualUntaggedOnly}
                                                    onChange={(e) => setManualUntaggedOnly(e.target.checked)}
                                                    className="w-4 h-4 rounded text-amber-500 border-white/20 bg-black"
                                                />
                                                Show Untagged Only
                                            </label>
                                            <button onClick={() => setShowManualPicker(false)} className="text-gray-400 hover:text-white text-xs">
                                                <X size={16} />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3 max-h-56 overflow-y-auto custom-scrollbar p-2 bg-black/40 rounded-xl">
                                        {(manualUntaggedOnly
                                            ? images.filter(img => {
                                                const rawTags = (img as any).taggedSubjects;
                                                const count = Array.isArray(rawTags)
                                                    ? rawTags.length
                                                    : (typeof rawTags === 'string' && rawTags.trim() ? rawTags.split(',').filter(Boolean).length : 0);
                                                return count === 0;
                                            })
                                            : images
                                        ).map(img => {
                                            const embId = `${img.id}_face_0`;
                                            const isSelected = approvedMatchIds.has(embId);
                                            const inRoster = addToRosterIds.has(embId);

                                            return (
                                                <div
                                                    key={img.id}
                                                    onClick={() => {
                                                        const newMatch = {
                                                            embeddingId: embId,
                                                            imageId: img.id,
                                                            eventId: eventId,
                                                            confidence: 1.0,
                                                            imageUrl: img.optimizedUrl || img.url
                                                        };
                                                        setScanMatches(prev => {
                                                            if (prev.some(m => m.imageId === img.id)) return prev;
                                                            return [newMatch, ...prev];
                                                        });
                                                        setApprovedMatchIds(prev => {
                                                            const s = new Set(prev);
                                                            s.has(embId) ? s.delete(embId) : s.add(embId);
                                                            return s;
                                                        });
                                                        setAddToRosterIds(prev => {
                                                            const s = new Set(prev);
                                                            s.has(embId) ? s.delete(embId) : s.add(embId);
                                                            return s;
                                                        });
                                                    }}
                                                    className={`aspect-square rounded-lg overflow-hidden border-2 cursor-pointer transition-all relative ${
                                                        isSelected ? 'border-green-500 shadow-[0_0_15px_rgba(34,197,94,0.4)]' : 'border-white/10 hover:border-white/40'
                                                    }`}
                                                >
                                                    <img src={img.optimizedUrl || img.url} alt={img.title} className="w-full h-full object-cover" />
                                                    {isSelected && (
                                                        <div className="absolute inset-0 bg-green-500/20 flex flex-col items-center justify-center gap-1">
                                                            <CheckCircle className="text-green-400" size={24} />
                                                            <span className="bg-black/80 text-yellow-400 text-[9px] font-bold px-1.5 py-0.5 rounded">Tagged + Ref</span>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {scanMatches.length > 0 ? (
                                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                                    {scanMatches.map(match => {
                                        const isApproved = approvedMatchIds.has(match.embeddingId);
                                        const isRejected = rejectedMatchIds.has(match.embeddingId);
                                        const inRoster = addToRosterIds.has(match.embeddingId);

                                        return (
                                            <div
                                                key={match.embeddingId}
                                                className={`relative rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${isApproved ? 'border-green-500 shadow-[0_0_15px_rgba(34,197,94,0.3)]' : isRejected ? 'border-red-500/50 opacity-50' : 'border-white/10 hover:border-white/30'}`}
                                                onClick={() => {
                                                    if (isApproved) {
                                                        setApprovedMatchIds(prev => { const s = new Set(prev); s.delete(match.embeddingId); return s; });
                                                        setRejectedMatchIds(prev => { const s = new Set(prev); s.add(match.embeddingId); return s; });
                                                    } else {
                                                        setApprovedMatchIds(prev => { const s = new Set(prev); s.add(match.embeddingId); return s; });
                                                        setRejectedMatchIds(prev => { const s = new Set(prev); s.delete(match.embeddingId); return s; });
                                                    }
                                                }}
                                            >
                                                <div className="aspect-square bg-black relative">
                                                    <img src={match.imageUrl} className="w-full h-full object-cover" />

                                                    {isApproved && (
                                                        <div className="absolute inset-0 bg-green-500/20 flex items-center justify-center">
                                                            <CheckCircle size={32} className="text-green-500 drop-shadow-md" />
                                                        </div>
                                                    )}
                                                    {isRejected && (
                                                        <div className="absolute inset-0 bg-red-500/20 flex items-center justify-center">
                                                            <X size={32} className="text-red-500 drop-shadow-md" />
                                                        </div>
                                                    )}

                                                    {/* Known Faces Roster toggle — available on any match card */}
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            if (!isApproved) {
                                                                setApprovedMatchIds(prev => { const s = new Set(prev); s.add(match.embeddingId); return s; });
                                                                setRejectedMatchIds(prev => { const s = new Set(prev); s.delete(match.embeddingId); return s; });
                                                            }
                                                            toggleRoster(match.embeddingId);
                                                        }}
                                                        title={inRoster ? 'Saved to Known Faces Roster' : 'Add face photo to Known Faces Roster'}
                                                        className={`absolute top-2 right-2 p-1.5 rounded-full transition-all z-10 ${
                                                            inRoster
                                                                ? 'bg-yellow-500 text-black shadow-lg shadow-yellow-500/50'
                                                                : 'bg-black/70 text-gray-300 hover:text-yellow-400 hover:bg-black/90'
                                                        }`}
                                                    >
                                                        <Star size={14} fill={inRoster ? 'currentColor' : 'none'} />
                                                    </button>
                                                </div>
                                                <div className="absolute bottom-0 inset-x-0 bg-black/80 backdrop-blur-sm p-2 text-center">
                                                    <span className={`text-xs font-bold ${match.confidence >= 0.98 ? 'text-green-400' : 'text-orange-400'}`}>
                                                        {Math.round(match.confidence * 100)}% Match
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="text-center py-12 text-gray-500 bg-white/5 rounded-xl border border-dashed border-white/10 space-y-4">
                                    <AlertTriangle size={48} className="mx-auto text-orange-500/50" />
                                    <div>
                                        <p className="text-white font-bold mb-1">No AI matches found automatically</p>
                                        <p className="text-xs text-gray-400 max-w-sm mx-auto">
                                            If you know a photo in this event belongs to this person, click the bypass button below to pick and tag it manually!
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => setShowManualPicker(true)}
                                        className="bg-yellow-500 hover:bg-yellow-400 text-black font-bold text-xs px-5 py-2.5 rounded-xl inline-flex items-center gap-2 transition-all shadow-lg"
                                    >
                                        <Plus size={16} /> Bypass AI &amp; Manually Pick Photo from Event
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
