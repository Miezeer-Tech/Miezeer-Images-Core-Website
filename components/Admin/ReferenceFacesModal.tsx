import React, { useState, useEffect } from 'react';
import { X, ScanFace, Trash2, Plus, Search, Image as ImageIcon, Loader2, Check, CheckCircle, Brain, User, AlertCircle } from 'lucide-react';
import { doc, getDoc, updateDoc, arrayRemove, collection, getDocs, query, where, limit } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { getDb } from '../../services/firebase';
import { Subject, GalleryImage, Event } from '../../types';

interface ReferenceFacesModalProps {
    isOpen: boolean;
    onClose: () => void;
    subject: Subject;
    onUpdateSubject: (updatedSubject: Subject) => void;
    images?: GalleryImage[];
    events?: Event[];
}

interface StoredRefFace {
    embeddingId: string;
    imageId: string;
    imageUrl: string;
    imageTitle?: string;
    eventId?: string;
    eventName?: string;
    boundingBox?: { x: number; y: number; w: number; h: number };
    loading?: boolean;
}

export const ReferenceFacesModal: React.FC<ReferenceFacesModalProps> = ({
    isOpen,
    onClose,
    subject,
    onUpdateSubject,
    images = [],
    events = []
}) => {
    const [refFaces, setRefFaces] = useState<StoredRefFace[]>([]);
    const [loading, setLoading] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    // Mode: 'view' | 'add'
    const [activeTab, setActiveTab] = useState<'view' | 'add'>('view');

    // Add Mode state
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedImage, setSelectedImage] = useState<GalleryImage | null>(null);
    const [isDetecting, setIsDetecting] = useState(false);
    const [detectedFaces, setDetectedFaces] = useState<Array<{ embeddingId: string; box?: any }>>([]);
    const [isSavingRef, setIsSavingRef] = useState<string | null>(null);
    const [addError, setAddError] = useState<string | null>(null);

    // Fetch details for all referenceEmbeddingIds
    useEffect(() => {
        if (!isOpen || !subject) return;

        const loadReferenceFaces = async () => {
            setLoading(true);
            const refIds = subject.referenceEmbeddingIds || [];
            if (refIds.length === 0) {
                setRefFaces([]);
                setLoading(false);
                return;
            }

            try {
                const db = getDb();
                const facesList: StoredRefFace[] = [];

                for (const embId of refIds) {
                    try {
                        // 1. Try to fetch embedding doc from ai_embeddings collection
                        const embSnap = await getDoc(doc(db, 'ai_embeddings', embId));
                        let imageId = embId.includes('_face_') ? embId.split('_face_')[0] : '';
                        let bbox: any = null;

                        if (embSnap.exists()) {
                            const data = embSnap.data();
                            if (data.imageId) imageId = data.imageId;
                            if (data.boundingBox) bbox = data.boundingBox;
                        }

                        // 2. Fetch image doc details
                        let imgUrl = '';
                        let imgTitle = 'Reference Image';
                        let eventId = '';

                        // Look up in passed images prop first
                        const foundInProp = images.find(img => img.id === imageId);
                        if (foundInProp) {
                            imgUrl = foundInProp.optimizedUrl || foundInProp.url;
                            imgTitle = foundInProp.title || 'Untitled Image';
                            eventId = foundInProp.eventId || '';
                        } else if (imageId) {
                            // Otherwise query Firestore directly
                            const imgSnap = await getDoc(doc(db, 'images', imageId));
                            if (imgSnap.exists()) {
                                const imgData = imgSnap.data();
                                imgUrl = imgData.optimizedUrl || imgData.url || '';
                                imgTitle = imgData.title || 'Untitled Image';
                                eventId = imgData.eventId || '';
                            }
                        }

                        // Event name lookup
                        const eventObj = events.find(e => e.id === eventId);

                        facesList.push({
                            embeddingId: embId,
                            imageId: imageId || embId,
                            imageUrl: imgUrl || subject.avatar,
                            imageTitle: imgTitle,
                            eventId: eventId,
                            eventName: eventObj ? eventObj.title : undefined,
                            boundingBox: bbox
                        });
                    } catch (err) {
                        console.warn(`Failed to resolve reference embedding ${embId}:`, err);
                        facesList.push({
                            embeddingId: embId,
                            imageId: embId,
                            imageUrl: subject.avatar,
                            imageTitle: 'Stored Reference Face'
                        });
                    }
                }

                setRefFaces(facesList);
            } catch (err) {
                console.error("Error loading reference faces:", err);
            } finally {
                setLoading(false);
            }
        };

        loadReferenceFaces();
    }, [isOpen, subject, subject?.referenceEmbeddingIds]);

    if (!isOpen) return null;

    const handleRemoveRef = async (embId: string) => {
        if (!confirm("Are you sure you want to remove this face reference from this person's roster?")) return;
        setDeletingId(embId);

        try {
            const db = getDb();
            const subjRef = doc(db, 'subjects', subject.id);
            await updateDoc(subjRef, {
                referenceEmbeddingIds: arrayRemove(embId)
            });

            const updatedRefs = (subject.referenceEmbeddingIds || []).filter(id => id !== embId);
            const updatedSubject = { ...subject, referenceEmbeddingIds: updatedRefs };
            onUpdateSubject(updatedSubject);
            setRefFaces(prev => prev.filter(f => f.embeddingId !== embId));
        } catch (err) {
            console.error("Error removing reference face:", err);
            alert("Failed to remove reference face.");
        } finally {
            setDeletingId(null);
        }
    };

    const handleSelectImageForDetection = async (img: GalleryImage) => {
        setSelectedImage(img);
        setIsDetecting(true);
        setAddError(null);
        setDetectedFaces([]);

        try {
            const functions = getFunctions(undefined, 'us-central1');
            const processEventFaces = httpsCallable(functions, 'process_event_faces');

            const payload = {
                imageId: img.id,
                imageUrl: img.optimizedUrl || img.url,
                eventId: img.eventId || ''
            };

            const result = await processEventFaces(payload);
            const data = result.data as any;

            if (data.faces && data.faces.length > 0) {
                setDetectedFaces(data.faces);
            } else {
                setAddError("No faces detected in this image. Try picking a clearer photo of the face.");
            }
        } catch (err: any) {
            console.error("Face detection failed:", err);
            setAddError("Face detection failed: " + (err.message || 'Ensure Python Cloud Functions are running.'));
        } finally {
            setIsDetecting(false);
        }
    };

    const handleAddFaceToRoster = async (embeddingId: string) => {
        setIsSavingRef(embeddingId);
        setAddError(null);

        try {
            const functions = getFunctions(undefined, 'us-central1');
            const confirmKnownFace = httpsCallable(functions, 'confirm_known_face');

            await confirmKnownFace({
                subjectId: subject.id,
                embeddingId: embeddingId
            });

            const updatedRefs = Array.from(new Set([...(subject.referenceEmbeddingIds || []), embeddingId]));
            const updatedSubject = { ...subject, referenceEmbeddingIds: updatedRefs };
            onUpdateSubject(updatedSubject);

            alert(`✅ Added face reference to ${subject.name}'s Known Faces Roster!`);
            setActiveTab('view');
            setSelectedImage(null);
            setDetectedFaces([]);
        } catch (err: any) {
            console.error("Error adding face reference:", err);
            setAddError("Failed to save face reference: " + (err.message || 'Unknown error'));
        } finally {
            setIsSavingRef(null);
        }
    };

    const [selectedEventFilter, setSelectedEventFilter] = useState('');

    const filteredGalleryImages = images.filter(img => {
        const matchesEvent = !selectedEventFilter || img.eventId === selectedEventFilter;
        const matchesSearch = !searchQuery ||
            (img.title && img.title.toLowerCase().includes(searchQuery.toLowerCase().trim())) ||
            (img.category && img.category.toLowerCase().includes(searchQuery.toLowerCase().trim())) ||
            (img.description && img.description.toLowerCase().includes(searchQuery.toLowerCase().trim()));
        return matchesEvent && matchesSearch;
    });

    return (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-fade-in">
            <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
                {/* Header */}
                <div className="p-6 border-b border-white/10 flex justify-between items-center bg-white/5">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-purple-500/20 border border-purple-500/30 overflow-hidden flex items-center justify-center">
                            {subject.avatar ? (
                                <img src={subject.avatar} alt={subject.name} className="w-full h-full object-cover" />
                            ) : (
                                <User className="text-purple-400" size={20} />
                            )}
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-white flex items-center gap-2">
                                <span>{subject.name}</span>
                                <span className="bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                                    <Brain size={12} /> {subject.referenceEmbeddingIds?.length ?? 0} face ref{(subject.referenceEmbeddingIds?.length ?? 0) !== 1 ? 's' : ''}
                                </span>
                            </h3>
                            <p className="text-xs text-gray-400">Known Faces Roster — Visual face references for AI auto-tagging</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full text-gray-400 hover:text-white transition-colors">
                        <X size={20} />
                    </button>
                </div>

                {/* Sub-Header Tabs */}
                <div className="flex border-b border-white/10 bg-black/40 px-6 pt-3 gap-4">
                    <button
                        onClick={() => setActiveTab('view')}
                        className={`pb-3 text-sm font-bold flex items-center gap-2 border-b-2 transition-all ${
                            activeTab === 'view'
                                ? 'border-purple-500 text-purple-400'
                                : 'border-transparent text-gray-400 hover:text-white'
                        }`}
                    >
                        <Brain size={16} />
                        Stored Reference Photos ({subject.referenceEmbeddingIds?.length ?? 0})
                    </button>
                    <button
                        onClick={() => setActiveTab('add')}
                        className={`pb-3 text-sm font-bold flex items-center gap-2 border-b-2 transition-all ${
                            activeTab === 'add'
                                ? 'border-purple-500 text-purple-400'
                                : 'border-transparent text-gray-400 hover:text-white'
                        }`}
                    >
                        <Plus size={16} />
                        Add New Face Reference
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                    {activeTab === 'view' && (
                        <div>
                            {loading ? (
                                <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                                    <Loader2 className="animate-spin text-purple-400 mb-3" size={32} />
                                    <p className="text-sm">Loading reference face photos...</p>
                                </div>
                            ) : refFaces.length > 0 ? (
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                                    {refFaces.map((face, i) => (
                                        <div key={face.embeddingId || i} className="group relative rounded-xl overflow-hidden bg-black/50 border border-white/10 hover:border-purple-500/50 transition-all flex flex-col">
                                            {/* Image Thumbnail */}
                                            <div className="aspect-square bg-black relative overflow-hidden flex items-center justify-center">
                                                <img src={face.imageUrl} alt={face.imageTitle} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />

                                                {/* Badge */}
                                                <div className="absolute top-2 left-2 bg-purple-600/80 backdrop-blur-md text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                                                    Ref #{i + 1}
                                                </div>

                                                {/* Delete Button */}
                                                <button
                                                    onClick={() => handleRemoveRef(face.embeddingId)}
                                                    disabled={deletingId === face.embeddingId}
                                                    title="Remove this reference face"
                                                    className="absolute top-2 right-2 p-1.5 rounded-full bg-red-600/80 hover:bg-red-600 text-white opacity-0 group-hover:opacity-100 transition-all shadow-lg"
                                                >
                                                    {deletingId === face.embeddingId ? <Loader2 className="animate-spin" size={14} /> : <Trash2 size={14} />}
                                                </button>
                                            </div>

                                            {/* Info */}
                                            <div className="p-3 bg-white/5 flex-1 flex flex-col justify-between">
                                                <p className="text-xs font-bold text-white truncate" title={face.imageTitle}>{face.imageTitle}</p>
                                                {face.eventName && <p className="text-[10px] text-gray-400 truncate">{face.eventName}</p>}
                                                <p className="text-[9px] font-mono text-purple-400/70 truncate mt-1">{face.embeddingId}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-16 bg-white/5 rounded-xl border border-dashed border-white/10">
                                    <Brain size={48} className="mx-auto text-purple-400/50 mb-3" />
                                    <h4 className="text-white font-bold mb-1">No Stored Reference Faces</h4>
                                    <p className="text-gray-400 text-sm max-w-md mx-auto mb-6">
                                        This person doesn't have any saved reference faces in their Known Faces Roster yet.
                                    </p>
                                    <button
                                        onClick={() => setActiveTab('add')}
                                        className="bg-purple-600 hover:bg-purple-500 text-white font-bold px-6 py-2.5 rounded-xl text-sm inline-flex items-center gap-2 transition-all"
                                    >
                                        <Plus size={16} /> Add First Face Reference
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'add' && (
                        <div className="space-y-6">
                            <div className="bg-purple-500/10 border border-purple-500/20 p-4 rounded-xl flex items-start gap-3">
                                <ScanFace className="text-purple-400 shrink-0 mt-0.5" size={20} />
                                <div>
                                    <h4 className="text-purple-400 font-bold text-sm">Add a Face Reference to Roster</h4>
                                    <p className="text-gray-300 text-xs mt-0.5">
                                        Select any photo of <strong>{subject.name}</strong> from any event or album below. You can run AI face detection or force-add the photo as a reference!
                                    </p>
                                </div>
                            </div>

                            {addError && (
                                <div className="bg-red-500/10 border border-red-500/20 p-3 rounded-xl flex items-center gap-3 text-red-400 text-xs">
                                    <AlertCircle size={16} className="shrink-0" />
                                    <span>{addError}</span>
                                </div>
                            )}

                            {/* Step 1: Filter by Album / Event & Search */}
                            <div className="space-y-3">
                                <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest">
                                    Step 1: Choose Album / Event & Pick Photo
                                </label>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {/* Album Dropdown Selector */}
                                    <div>
                                        <select
                                            value={selectedEventFilter}
                                            onChange={(e) => setSelectedEventFilter(e.target.value)}
                                            className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2.5 text-xs font-bold text-white focus:border-purple-500 outline-none"
                                        >
                                            <option value="">📁 All Gallery & Album Photos ({images.length})</option>
                                            {events.map(ev => {
                                                const evImageCount = images.filter(img => img.eventId === ev.id).length;
                                                return (
                                                    <option key={ev.id} value={ev.id}>
                                                        🎯 {ev.title} ({evImageCount} photos)
                                                    </option>
                                                );
                                            })}
                                        </select>
                                    </div>

                                    {/* Search Input */}
                                    <div className="relative">
                                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                        <input
                                            type="text"
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            placeholder="Search photo by title..."
                                            className="w-full bg-black/60 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-gray-500 focus:border-purple-500 outline-none"
                                        />
                                    </div>
                                </div>

                                {/* Album Pill Buttons */}
                                {events.length > 0 && (
                                    <div className="flex gap-2 overflow-x-auto custom-scrollbar pb-1 pt-1">
                                        <button
                                            onClick={() => setSelectedEventFilter('')}
                                            className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 transition-all ${
                                                !selectedEventFilter
                                                    ? 'bg-purple-600 text-white'
                                                    : 'bg-white/5 text-gray-400 hover:text-white hover:bg-white/10'
                                            }`}
                                        >
                                            All ({images.length})
                                        </button>
                                        {events.map(ev => {
                                            const evCount = images.filter(i => i.eventId === ev.id).length;
                                            const isSelected = selectedEventFilter === ev.id;
                                            return (
                                                <button
                                                    key={ev.id}
                                                    onClick={() => setSelectedEventFilter(ev.id)}
                                                    className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 transition-all ${
                                                        isSelected
                                                            ? 'bg-purple-600 text-white'
                                                            : 'bg-white/5 text-gray-400 hover:text-white hover:bg-white/10'
                                                    }`}
                                                >
                                                    {ev.title} ({evCount})
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}

                                {/* Image Gallery Grid */}
                                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3 max-h-64 overflow-y-auto custom-scrollbar p-2 bg-black/30 border border-white/10 rounded-xl">
                                    {filteredGalleryImages.length > 0 ? (
                                        filteredGalleryImages.map(img => {
                                            const isSelected = selectedImage?.id === img.id;
                                            return (
                                                <div
                                                    key={img.id}
                                                    onClick={() => handleSelectImageForDetection(img)}
                                                    className={`aspect-square rounded-lg overflow-hidden border-2 cursor-pointer transition-all relative ${
                                                        isSelected ? 'border-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.4)]' : 'border-white/10 hover:border-white/40'
                                                    }`}
                                                >
                                                    <img src={img.optimizedUrl || img.url} alt={img.title} className="w-full h-full object-cover" />
                                                    {isSelected && (
                                                        <div className="absolute inset-0 bg-purple-600/30 flex items-center justify-center">
                                                            <CheckCircle className="text-purple-400" size={24} />
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <div className="col-span-full py-8 text-center text-gray-500 text-xs">
                                            No photos found for this album/search.
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Step 2: Detect & Select Face (with Manual Bypass option) */}
                            {selectedImage && (
                                <div className="pt-4 border-t border-white/10 space-y-4">
                                    <div className="flex justify-between items-center">
                                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest">
                                            Step 2: Add Face Reference
                                        </label>

                                        {/* Bypass AI / Force Add Button */}
                                        <button
                                            onClick={() => handleAddFaceToRoster(`${selectedImage.id}_face_0`)}
                                            disabled={isSavingRef === `${selectedImage.id}_face_0`}
                                            className="bg-yellow-500 hover:bg-yellow-400 text-black font-bold text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all shadow-md"
                                            title="Bypass AI detection and register this entire photo as a face reference"
                                        >
                                            {isSavingRef === `${selectedImage.id}_face_0` ? (
                                                <Loader2 className="animate-spin" size={12} />
                                            ) : (
                                                <Check size={12} />
                                            )}
                                            Bypass AI &amp; Force Add Photo as Reference
                                        </button>
                                    </div>

                                    {isDetecting ? (
                                        <div className="flex items-center justify-center py-8 bg-white/5 rounded-xl border border-white/10 text-purple-400 gap-3 text-sm">
                                            <Loader2 className="animate-spin" size={20} />
                                            <span>Running AI Face Detection...</span>
                                        </div>
                                    ) : (
                                        <div className="bg-white/5 border border-white/10 p-4 rounded-xl space-y-3">
                                            {detectedFaces.length > 0 ? (
                                                <div>
                                                    <p className="text-xs text-gray-300 mb-2">
                                                        AI detected <strong>{detectedFaces.length}</strong> face{detectedFaces.length !== 1 ? 's' : ''}. Click a face below, or use the Force Add button above:
                                                    </p>

                                                    <div className="flex flex-wrap gap-4 pt-2">
                                                        {detectedFaces.map((face, index) => (
                                                            <div
                                                                key={face.embeddingId}
                                                                className="flex items-center gap-3 p-3 bg-black/60 border border-purple-500/40 hover:border-purple-500 rounded-xl transition-all"
                                                            >
                                                                <div className="w-12 h-12 rounded-lg bg-black overflow-hidden border border-white/20 relative">
                                                                    <img src={selectedImage.optimizedUrl || selectedImage.url} className="w-full h-full object-cover" />
                                                                </div>
                                                                <div>
                                                                    <p className="text-xs font-bold text-white">Face #{index + 1}</p>
                                                                    <button
                                                                        onClick={() => handleAddFaceToRoster(face.embeddingId)}
                                                                        disabled={isSavingRef === face.embeddingId}
                                                                        className="mt-1 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all disabled:opacity-50"
                                                                    >
                                                                        {isSavingRef === face.embeddingId ? (
                                                                            <Loader2 className="animate-spin" size={12} />
                                                                        ) : (
                                                                            <Check size={12} />
                                                                        )}
                                                                        Add to Roster
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="text-center py-4 text-gray-400 text-xs flex flex-col items-center gap-2">
                                                    <p>AI didn't auto-detect a face box on this photo.</p>
                                                    <button
                                                        onClick={() => handleAddFaceToRoster(`${selectedImage.id}_face_0`)}
                                                        disabled={isSavingRef === `${selectedImage.id}_face_0`}
                                                        className="bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs px-4 py-2 rounded-xl flex items-center gap-2"
                                                    >
                                                        {isSavingRef === `${selectedImage.id}_face_0` ? <Loader2 className="animate-spin" size={14} /> : <Check size={14} />}
                                                        Force Add Photo to Roster for {subject.name}
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
