import React, { useState, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { GalleryImage, GalleryVideo, Subject, Collection, Event, Category, Interview } from '../../types';
import { Search, Plus, Edit2, Trash2, X, Save, Image as ImageIcon, Upload, Link as LinkIcon, FileVideo, User, Loader2, Layers, Calendar, Zap, AlertTriangle, CheckCircle, LayoutList, Grid, Tag, Files } from 'lucide-react';
import { getDb, uploadToFirebase } from '../../services/firebase';
import { DataService } from '../../services/dataService';
import { compressImage } from '../../services/imageCompression';
import { doc, updateDoc, increment } from 'firebase/firestore';


interface AssetsTabProps {
    images: GalleryImage[];
    videos: GalleryVideo[];
    subjects: Subject[] | undefined;
    collections: Collection[] | undefined;
    events: Event[] | undefined;
    interviews: Interview[] | undefined;
    categories: Category[];
    setImages: React.Dispatch<React.SetStateAction<GalleryImage[]>>;
    setVideos: React.Dispatch<React.SetStateAction<GalleryVideo[]>>;
}

export const AssetsTab: React.FC<AssetsTabProps> = ({ images, videos, subjects = [], collections = [], events = [], interviews = [], categories = [], setImages, setVideos }) => {
    const [assetType, setAssetType] = useState<'image' | 'video'>('image');
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('All');
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [uploadMode, setUploadMode] = useState<'single' | 'bulk'>('single');
    const [isUploading, setIsUploading] = useState(false);
    const [uploadStatus, setUploadStatus] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);
    const bulkInputRef = useRef<HTMLInputElement>(null);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

    // Selection state for bulk actions
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

    // State for subject filtering inside the modal
    const [subjectSearch, setSubjectSearch] = useState('');

    // Form State - Unified type for simple editing
    const [formData, setFormData] = useState<Partial<GalleryImage & GalleryVideo>>({
        title: '',
        category: 'All',
        url: '',
        optimizedUrl: '',
        description: '',
        width: 0,
        height: 0,
        taggedSubjects: [],
        collectionId: '',
        eventId: ''
    });

    // --- Count Management Helpers ---
    const updateTargetCount = async (targetId: string, amount: number) => {
        const db = getDb();
        if (!db || !targetId) return;

        // Determine if target is Event, Interview, or Collection
        let collectionName = '';
        let fieldName = 'imageCount';

        if (events.some(e => e.id === targetId)) {
            collectionName = 'events';
            fieldName = 'imageCount';
        } else if (interviews.some(i => i.id === targetId)) {
            collectionName = 'interviews';
            fieldName = 'videoCount';
        } else if (collections.some(c => c.id === targetId)) {
            collectionName = 'collections';
            fieldName = 'count';
        }

        if (collectionName) {
            try {
                const ref = doc(db, collectionName, targetId);
                await updateDoc(ref, { [fieldName]: increment(amount) });
                console.log(`[Sync] Updated ${collectionName}/${targetId} ${fieldName} by ${amount}`);
            } catch (err) {
                console.error(`[Sync] Failed to update count for ${targetId}`, err);
            }
        }
    };

    const resetForm = () => {
        setFormData({
            title: '',
            category: categories[0]?.name || 'Nature',
            url: '',
            optimizedUrl: '',
            description: '',
            width: 0,
            height: 0,
            taggedSubjects: [],
            collectionId: '',
            eventId: ''
        });
        setEditingId(null);
        setUploadMode('single');
        setSelectedFile(null);
        setSelectedFiles([]);
        setSubjectSearch('');
        setUploadStatus('');
    };

    const handleOpenModal = (item?: GalleryImage | GalleryVideo) => {
        if (item) {
            setEditingId(item.id);

            // Auto-detect type based on properties to set context correctly
            const isVideo = 'duration' in item || (item.url && item.url.includes('videos'));
            setAssetType(isVideo ? 'video' : 'image');

            setFormData({
                ...item,
                taggedSubjects: item.taggedSubjects || [],
                collectionId: item.collectionId || '',
                eventId: item.eventId || '',
                category: item.category || categories[0]?.name
            });
            setUploadMode('single');
            setSelectedFile(null);
        } else {
            resetForm();
        }
        setIsModalOpen(true);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const objectUrl = URL.createObjectURL(file);
        const isVideoFile = file.type.startsWith('video');

        if (!isVideoFile) {
            const img = new Image();
            img.onload = () => {
                setFormData(prev => ({
                    ...prev,
                    width: img.width,
                    height: img.height
                }));
            };
            img.src = objectUrl;
        }

        setSelectedFile(file);
        setFormData(prev => ({
            ...prev,
            url: objectUrl,
            title: file.name.split('.')[0].replace(/[-_]/g, ' '),
        }));
    };

    const handleBulkFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files) return;
        setSelectedFiles(Array.from(e.target.files));
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsUploading(true);

        if (uploadMode === 'bulk' && selectedFiles.length > 0) {
            await handleBulkUpload();
        } else {
            await handleSingleUpload();
        }

        setIsUploading(false);
    };

    const handleSingleUpload = async () => {
        setUploadStatus(editingId ? 'Saving Changes...' : 'Initializing...');
        try {
            let finalUrl = formData.url;
            let finalOptimizedUrl = formData.optimizedUrl || '';
            let finalWidth = formData.width;
            let finalHeight = formData.height;

            // Determine if processing as video based on file type or current mode
            // If editing, use existing type logic unless new file overrides
            const isVideo = selectedFile
                ? selectedFile.type.startsWith('video')
                : assetType === 'video';

            // Only upload if a new file is selected
            if (selectedFile) {
                if (isVideo) {
                    setUploadStatus('Uploading Video...');
                    finalUrl = await uploadToFirebase(selectedFile, 'videos');
                    finalOptimizedUrl = finalUrl;
                    // Default dims for video if not detected
                    if (!finalWidth) finalWidth = 1920;
                    if (!finalHeight) finalHeight = 1080;
                } else {
                    setUploadStatus('Uploading Original...');
                    finalUrl = await uploadToFirebase(selectedFile, 'images', 'originals');
                    setUploadStatus('Optimizing...');
                    const result = await compressImage(selectedFile, { maxWidth: 1600, outputFormat: 'image/webp' });
                    finalWidth = result.width;
                    finalHeight = result.height;
                    finalOptimizedUrl = await uploadToFirebase(result.file, 'webp');
                }
            }

            const payload: any = {
                ...formData,
                url: finalUrl,
                optimizedUrl: finalOptimizedUrl,
                width: finalWidth || (isVideo ? 1920 : 800),
                height: finalHeight || (isVideo ? 1080 : 600),
                isGenerated: false,
                price: 5,
                collectionId: formData.collectionId || null,
                eventId: formData.eventId || null
            };

            if (isVideo) {
                // Keep existing thumbnail if editing and not changing file
                if (!payload.thumbnail || selectedFile) {
                    payload.thumbnail = "";
                }
                if (!payload.duration) payload.duration = "0:00";
            }

            const collectionName = isVideo ? 'videos' : 'images';

            if (editingId) {
                await DataService.update(collectionName, editingId, payload);
                if (isVideo) {
                    setVideos(videos.map(v => v.id === editingId ? { ...v, ...payload } as GalleryVideo : v));
                } else {
                    setImages(images.map(img => img.id === editingId ? { ...img, ...payload } as GalleryImage : img));
                }
            } else {
                const created = await DataService.create(collectionName, payload);
                if (created) {
                    if (isVideo) {
                        setVideos([created as GalleryVideo, ...videos]);
                    } else {
                        setImages([created as GalleryImage, ...images]);
                    }
                    // NEW: Increment new association
                    const newTargetId = payload.eventId || payload.collectionId;
                    if (newTargetId) await updateTargetCount(newTargetId, 1);
                }
            }

            // Handle association changes during edit
            if (editingId) {
                const oldTargetId = (formData as any).eventId || (formData as any).collectionId;
                const newTargetId = payload.eventId || payload.collectionId;

                if (oldTargetId !== newTargetId) {
                    if (oldTargetId) await updateTargetCount(oldTargetId, -1);
                    if (newTargetId) await updateTargetCount(newTargetId, 1);
                }
            }
            setIsModalOpen(false);
        } catch (err) {
            console.error(err);
            alert("Save failed. Please check console.");
        }
    };

    const handleBulkUpload = async () => {
        let success = 0;
        const newImages: GalleryImage[] = [];
        const newVideos: GalleryVideo[] = [];

        for (let i = 0; i < selectedFiles.length; i++) {
            const file = selectedFiles[i];
            setUploadStatus(`Processing ${i + 1}/${selectedFiles.length}: ${file.name}`);

            try {
                const isVideo = file.type.startsWith('video');
                let url = '', optimizedUrl = '', width = 1920, height = 1080;

                if (isVideo) {
                    url = await uploadToFirebase(file, 'videos');
                    optimizedUrl = url;
                } else {
                    url = await uploadToFirebase(file, 'images', 'originals');
                    try {
                        const comp = await compressImage(file, { maxWidth: 1600, outputFormat: 'image/webp' });
                        width = comp.width;
                        height = comp.height;
                        optimizedUrl = await uploadToFirebase(comp.file, 'webp');
                    } catch (e) {
                        optimizedUrl = url;
                    }
                }

                const payload: any = {
                    title: file.name.split('.')[0].replace(/[-_]/g, ' '),
                    url,
                    optimizedUrl,
                    width, height,
                    category: formData.category,
                    eventId: formData.eventId || null,
                    collectionId: formData.collectionId || null,
                    isGenerated: false,
                    price: 5,
                    createdAt: Date.now(),
                    taggedSubjects: []
                };

                if (isVideo) {
                    payload.thumbnail = "";
                    payload.duration = "0:00";
                }

                const collectionName = isVideo ? 'videos' : 'images';
                const created = await DataService.create(collectionName, payload);
                if (created) {
                    if (isVideo) newVideos.push(created as GalleryVideo);
                    else newImages.push(created as GalleryImage);

                    // NEW: Increment new association for each bulk item
                    const newTargetId = payload.eventId || payload.collectionId;
                    if (newTargetId) await updateTargetCount(newTargetId, 1);
                }
                success++;
            } catch (err) {
                console.error(`Failed: ${file.name}`, err);
            }
        }

        if (newImages.length > 0) setImages(prev => [...newImages, ...prev]);
        if (newVideos.length > 0) setVideos(prev => [...newVideos, ...prev]);

        setIsModalOpen(false);
        alert(`Successfully uploaded ${success} assets.`);
    };

    const toggleSelect = (id: string) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const handleBulkDelete = async () => {
        if (selectedIds.size === 0) return;
        if (!window.confirm(`Are you sure you want to delete ${selectedIds.size} assets? This cannot be undone.`)) return;

        setIsUploading(true);
        setUploadStatus(`Deleting ${selectedIds.size} items...`);

        try {
            const collectionName = assetType === 'video' ? 'videos' : 'images';
            const idsToDelete = Array.from(selectedIds);

            // Delete one by one (or use batch if DataService supported it)
            for (const id of idsToDelete) {
                await DataService.delete(collectionName, id);

                // Update local counts
                const item = (assetType === 'video' ? videos : images).find(i => i.id === id);
                const targetId = item?.eventId || item?.collectionId;
                if (targetId) await updateTargetCount(targetId, -1);
            }

            // Update local state
            if (assetType === 'video') {
                setVideos(prev => prev.filter(v => !selectedIds.has(v.id)));
            } else {
                setImages(prev => prev.filter(img => !selectedIds.has(img.id)));
            }

            setSelectedIds(new Set());
            alert(`Deleted ${idsToDelete.length} assets.`);
        } catch (err) {
            console.error(err);
            alert("Bulk delete partially failed. Please check your data.");
        } finally {
            setIsUploading(false);
        }
    };

    const handleDelete = async (e: React.MouseEvent, id: string) => {
        // Just stop propagation to prevent bubbling to the image container
        e.stopPropagation();

        if (!window.confirm('Are you sure you want to delete this asset? This cannot be undone.')) return;

        const collectionName = assetType === 'video' ? 'videos' : 'images';

        try {
            await DataService.delete(collectionName, id);

            // Optimistic update
            // Optimistic update
            if (assetType === 'video') {
                const vid = videos.find(v => v.id === id);
                const targetId = vid?.eventId || vid?.collectionId;
                if (targetId) await updateTargetCount(targetId, -1);
                setVideos(prev => prev.filter(v => v.id !== id));
            } else {
                const img = images.find(i => i.id === id);
                const targetId = img?.eventId || img?.collectionId;
                if (targetId) await updateTargetCount(targetId, -1);
                setImages(prev => prev.filter(i => i.id !== id));
            }
        } catch (e) {
            console.error(e);
            alert("Delete failed. Please check your permissions or network connection.");
        }
    };

    const filteredItems = (assetType === 'video' ? videos : images).filter(item =>
        (filter === 'All' || item.category === filter) &&
        item.title.toLowerCase().includes(search.toLowerCase())
    );

    // Calculate if save is enabled
    const canSubmit = useMemo(() => {
        if (isUploading) return false;
        // Edit mode: Valid if editingId exists
        if (editingId) return true;
        // Create mode: Needs file
        if (uploadMode === 'single') return !!selectedFile;
        return selectedFiles.length > 0;
    }, [isUploading, editingId, uploadMode, selectedFile, selectedFiles]);

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Toolbar */}
            <div className="flex flex-col md:flex-row justify-between gap-4">
                <div className="flex items-center gap-4 flex-1">
                    {/* Asset Type Toggle */}
                    <div className="bg-surface p-1 rounded-xl border border-white/10 flex">
                        <button
                            onClick={() => { setAssetType('image'); setSearch(''); }}
                            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${assetType === 'image' ? 'bg-primary text-black' : 'text-gray-400 hover:text-white'}`}
                        >
                            <ImageIcon size={16} /> Images
                        </button>
                        <button
                            onClick={() => { setAssetType('video'); setSearch(''); }}
                            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${assetType === 'video' ? 'bg-primary text-black' : 'text-gray-400 hover:text-white'}`}
                        >
                            <FileVideo size={16} /> Videos
                        </button>
                    </div>

                    <div className="relative flex-1 max-w-md">
                        <div className="relative">
                            <Search className="absolute left-3 top-2.5 text-gray-500 z-10" size={18} />
                            <input
                                id="asset-search"
                                name="search"
                                type="text"
                                placeholder={`Search ${assetType}s...`}
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="w-full bg-surface border border-white/10 rounded-xl pl-10 pr-4 py-2 text-white focus:outline-none focus:border-primary text-base"
                            />
                        </div>
                    </div>

                    <select
                        id="category-filter"
                        name="categoryFilter"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                        className="bg-surface border border-white/10 rounded-xl px-4 py-2 text-white outline-none text-base"
                    >
                        <option value="All">All Categories</option>
                        {categories.map(cat => (
                            <option key={cat.id} value={cat.name}>{cat.name}</option>
                        ))}
                    </select>

                    <div className="flex bg-surface p-1 rounded-xl border border-white/10">
                        <button onClick={() => setViewMode('grid')} className={`p-2 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-white/10 text-white' : 'text-gray-400 hover:text-white'}`} aria-label="Grid View"><Grid size={18} /></button>
                        <button onClick={() => setViewMode('list')} className={`p-2 rounded-lg transition-all ${viewMode === 'list' ? 'bg-white/10 text-white' : 'text-gray-400 hover:text-white'}`} aria-label="List View"><LayoutList size={18} /></button>
                    </div>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => handleOpenModal()}
                        className="bg-primary hover:bg-green-500 text-black font-bold px-6 py-2 rounded-xl flex items-center gap-2 transition-colors shadow-lg"
                    >
                        <Plus size={18} /> Upload {assetType === 'video' ? 'Video' : 'Image'}
                    </button>
                    <button
                        onClick={() => { resetForm(); setUploadMode('bulk'); setIsModalOpen(true); }}
                        className="bg-white/10 hover:bg-white/20 text-white font-bold px-6 py-2 rounded-xl flex items-center gap-2 border border-white/10 transition-colors"
                    >
                        <Files size={18} /> Bulk Upload
                    </button>
                </div>
            </div>

            {/* List/Grid Views */}
            {viewMode === 'list' ? (
                <div className="bg-surface border border-white/5 rounded-2xl overflow-hidden">
                    <table className="w-full text-left">
                        <thead className="bg-white/5 text-gray-400 text-xs uppercase tracking-wider">
                            <tr>
                                <th className="p-4 w-10">
                                    <input
                                        type="checkbox"
                                        className="rounded border-white/20 bg-white/5 text-primary focus:ring-primary"
                                        checked={selectedIds.size === filteredItems.length && filteredItems.length > 0}
                                        onChange={(e) => {
                                            if (e.target.checked) setSelectedIds(new Set(filteredItems.map(i => i.id)));
                                            else setSelectedIds(new Set());
                                        }}
                                    />
                                </th>
                                <th className="p-4">Preview</th><th className="p-4">Title</th><th className="p-4">Category</th><th className="p-4">Association</th><th className="p-4 text-right">Actions</th></tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {filteredItems.map((item) => (
                                <tr key={item.id} className={`hover:bg-white/5 transition-colors group ${selectedIds.has(item.id) ? 'bg-primary/5' : ''}`}>
                                    <td className="p-4">
                                        <input
                                            type="checkbox"
                                            className="rounded border-white/20 bg-white/5 text-primary focus:ring-primary"
                                            checked={selectedIds.has(item.id)}
                                            onChange={() => toggleSelect(item.id)}
                                        />
                                    </td>
                                    <td className="p-4">
                                        <div className="w-16 h-12 rounded-lg overflow-hidden bg-black border border-white/10 relative">
                                            {assetType === 'video' ? (
                                                <video src={item.url} className="w-full h-full object-cover opacity-60" />
                                            ) : (
                                                <img src={(item as GalleryImage).optimizedUrl || item.url} className="w-full h-full object-cover" />
                                            )}
                                            {assetType === 'video' && <div className="absolute inset-0 flex items-center justify-center"><FileVideo size={16} className="text-white/80" /></div>}
                                        </div>
                                    </td>
                                    <td className="p-4 font-medium text-white">{item.title}</td>
                                    <td className="p-4"><span className="text-xs px-2 py-1 rounded bg-white/5 border border-white/10">{item.category}</span></td>
                                    <td className="p-4 text-sm text-gray-500">
                                        {item.eventId ? 'Event' : item.collectionId ? 'Collection' : 'None'}
                                    </td>
                                    <td className="p-4 text-right">
                                        <div className="flex justify-end gap-2">
                                            <button onClick={() => handleOpenModal(item)} className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white" aria-label="Edit Asset"><Edit2 size={16} /></button>
                                            <button onClick={(e) => handleDelete(e, item.id)} className="p-2 hover:bg-red-500/10 rounded-lg text-red-400" aria-label="Delete Asset"><Trash2 size={16} /></button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                /* Masonry Layout for Grid View to show Full Images */
                <div className="columns-2 md:columns-3 lg:columns-4 xl:columns-5 gap-4 space-y-4">
                    {filteredItems.map((item) => (
                        <div
                            key={item.id}
                            className="break-inside-avoid relative group rounded-xl overflow-hidden bg-surface border border-white/10 mb-4"
                        >
                            {/* Selection Checkbox */}
                            <div
                                className={`absolute top-3 left-3 z-30 transition-opacity ${selectedIds.has(item.id) ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                                onClick={(e) => e.stopPropagation()}
                            >
                                <input
                                    type="checkbox"
                                    className="w-5 h-5 rounded-lg border-2 border-white/20 bg-black/60 text-primary focus:ring-primary cursor-pointer"
                                    checked={selectedIds.has(item.id)}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={() => toggleSelect(item.id)}
                                />
                            </div>

                            {/* Tagged Purple Dots Indicator */}
                            {(() => {
                                const rawTags = (item as any).taggedSubjects;
                                const taggedCount = Array.isArray(rawTags)
                                    ? rawTags.length
                                    : (typeof rawTags === 'string' && rawTags.trim() ? rawTags.split(',').filter(Boolean).length : 0);
                                if (taggedCount > 0) {
                                    return (
                                        <div
                                            className="absolute top-3 right-3 z-20 flex items-center gap-1 bg-black/80 backdrop-blur-md px-2 py-1 rounded-full border border-purple-500/50 shadow-[0_0_12px_rgba(168,85,247,0.6)]"
                                            title={`Tagged: ${taggedCount} person${taggedCount > 1 ? 's' : ''}`}
                                        >
                                            {Array.from({ length: Math.min(taggedCount, 4) }).map((_, idx) => (
                                                <span
                                                    key={idx}
                                                    className="w-2.5 h-2.5 rounded-full bg-purple-500 border border-purple-300 shadow-[0_0_8px_rgba(168,85,247,0.9)] inline-block"
                                                />
                                            ))}
                                            {taggedCount > 4 && (
                                                <span className="text-[10px] font-bold text-purple-300 ml-0.5">+{taggedCount - 4}</span>
                                            )}
                                        </div>
                                    );
                                }
                                return (
                                    <div
                                        className="absolute top-3 right-3 z-20 opacity-0 group-hover:opacity-100 transition-opacity bg-black/70 backdrop-blur-md px-2 py-0.5 rounded-full border border-white/10 text-[10px] font-bold text-gray-400"
                                        title="Untagged photo"
                                    >
                                        Untagged
                                    </div>
                                );
                            })()}

                            {/* Click Area for Edit */}
                            <div
                                className="relative w-full bg-black/20 cursor-pointer z-10"
                                onClick={(e) => {
                                    if (e.metaKey || e.ctrlKey) {
                                        toggleSelect(item.id);
                                    } else {
                                        handleOpenModal(item);
                                    }
                                }}
                            >
                                {assetType === 'video' ? (
                                    <div className="relative w-full aspect-video">
                                        <video src={item.url} className="w-full h-full object-cover opacity-80" />
                                        <div className="absolute inset-0 flex items-center justify-center"><FileVideo size={32} className="text-white/50" /></div>
                                    </div>
                                ) : (
                                    <img
                                        src={(item as GalleryImage).optimizedUrl || item.url}
                                        alt={item.title}
                                        className="w-full h-auto block"
                                        loading="lazy"
                                    />
                                )}
                            </div>

                            {/* Overlay for Actions - Pointer Events Logic Fixed */}
                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-3 z-10 pointer-events-none">
                                <div className="flex justify-end gap-2 pointer-events-auto">
                                    <button
                                        onClick={() => handleOpenModal(item)}
                                        className="p-2 bg-white/20 hover:bg-white/40 rounded-full text-white backdrop-blur-md transition-colors shadow-lg pointer-events-auto"
                                        title="Edit"
                                        aria-label="Edit Asset"
                                    >
                                        <Edit2 size={14} />
                                    </button>
                                    <button
                                        onClick={(e) => handleDelete(e, item.id)}
                                        className="p-2 bg-red-500/20 hover:bg-red-500/40 rounded-full text-red-400 backdrop-blur-md transition-colors shadow-lg pointer-events-auto"
                                        title="Delete"
                                        aria-label="Delete Asset"
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                                <div className="pointer-events-none">
                                    <h4 className="text-white font-bold text-sm truncate">{item.title}</h4>
                                    <span className="text-[10px] text-primary uppercase font-bold">{item.category}</span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Selection Action Bar */}
            {selectedIds.size > 0 && typeof document !== 'undefined' && createPortal(
                <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-surface/90 backdrop-blur-xl border border-primary/30 p-4 rounded-2xl shadow-2xl z-[90] flex items-center gap-6 animate-slide-up border-b-4 border-b-primary">
                    <div className="flex flex-col">
                        <span className="text-primary font-bold">{selectedIds.size} assets selected</span>
                        <span className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">Bulk Actions Available</span>
                    </div>

                    <div className="h-8 w-px bg-white/10" />

                    <div className="flex gap-2">
                        <button
                            onClick={handleBulkDelete}
                            className="bg-red-500/20 hover:bg-red-500/40 text-red-400 font-bold px-4 py-2 rounded-xl flex items-center gap-2 transition-all border border-red-500/20 text-sm"
                        >
                            <Trash2 size={16} /> Delete
                        </button>
                    </div>

                    <button
                        onClick={() => setSelectedIds(new Set())}
                        className="p-2 hover:bg-white/10 rounded-full text-gray-400 hover:text-white" title="Clear Selection"
                    >
                        <X size={20} />
                    </button>
                </div>, document.body
            )}

            {/* Asset Upload Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-center p-6 border-b border-white/10 bg-white/5 sticky top-0 z-10 backdrop-blur-md">
                            <h2 className="text-lg font-bold text-white flex items-center gap-2">
                                {uploadMode === 'bulk' ? <Files className="text-primary" /> : assetType === 'video' ? <FileVideo className="text-primary" /> : <ImageIcon className="text-primary" />}
                                {editingId ? `Edit ${assetType === 'video' ? 'Video' : 'Image'}` : uploadMode === 'bulk' ? `Bulk Upload` : `Upload ${assetType === 'video' ? 'Video' : 'Image'}`}
                            </h2>
                            <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-white" aria-label="Close modal"><X size={20} /></button>
                        </div>

                        <form onSubmit={handleSave} className="p-6 space-y-6">
                            {/* Mode Toggle (only for new uploads) */}
                            {!editingId && (
                                <div className="flex gap-2 p-1 bg-white/5 rounded-xl border border-white/5">
                                    <button type="button" onClick={() => setUploadMode('single')} className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${uploadMode === 'single' ? 'bg-primary text-black shadow-lg' : 'text-gray-400 hover:text-white'}`}>Single Asset</button>
                                    <button type="button" onClick={() => setUploadMode('bulk')} className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${uploadMode === 'bulk' ? 'bg-primary text-black shadow-lg' : 'text-gray-400 hover:text-white'}`}>Bulk Batch</button>
                                </div>
                            )}

                            {/* File Inputs */}
                            {uploadMode === 'single' ? (
                                <div className="border-2 border-dashed border-white/10 rounded-xl p-8 text-center bg-white/5 cursor-pointer hover:border-primary/50" onClick={() => fileInputRef.current?.click()}>
                                    <input id="single-file-upload" name="file" type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept={assetType === 'video' ? "video/*" : "image/*"} />
                                    {selectedFile || editingId ? (
                                        <div className="flex flex-col items-center">
                                            <div className="h-40 w-full rounded-lg bg-black/50 mb-4 overflow-hidden border border-white/10 flex items-center justify-center">
                                                {assetType === 'video' ? (
                                                    <video src={formData.url} className="h-full w-full object-contain" />
                                                ) : (
                                                    <img src={formData.url} className="h-full w-full object-contain" />
                                                )}
                                            </div>
                                            {selectedFile && <p className="text-xs text-primary mb-2">New: {selectedFile.name}</p>}
                                            {editingId && !selectedFile && <p className="text-xs text-gray-400">Click to replace file</p>}
                                        </div>
                                    ) : (
                                        <>
                                            <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto mb-4"><Upload size={24} /></div>
                                            <p className="text-white font-medium">Click to upload {assetType}</p>
                                        </>
                                    )}
                                </div>
                            ) : (
                                <div className="border-2 border-dashed border-white/10 rounded-xl p-8 text-center bg-white/5 cursor-pointer hover:border-primary/50" onClick={() => bulkInputRef.current?.click()}>
                                    <input id="bulk-file-upload" name="files" type="file" multiple ref={bulkInputRef} onChange={handleBulkFileChange} className="hidden" accept={assetType === 'video' ? "video/*" : "image/*"} />
                                    {selectedFiles.length > 0 ? (
                                        <div className="space-y-2">
                                            <div className="w-12 h-12 bg-primary/10 rounded-xl text-primary flex items-center justify-center mx-auto"><Files size={24} /></div>
                                            <p className="text-primary font-bold">{selectedFiles.length} files selected</p>
                                            <div className="text-[10px] text-gray-500 max-h-20 overflow-y-auto custom-scrollbar px-4">
                                                {selectedFiles.map(f => f.name).join(', ')}
                                            </div>
                                        </div>
                                    ) : (
                                        <>
                                            <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto mb-4"><Upload size={24} /></div>
                                            <p className="text-white font-medium">Click to select multiple {assetType}s</p>
                                        </>
                                    )}
                                </div>
                            )}

                            {uploadMode === 'single' && (
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Display Title</label>
                                    <input id="asset-title" name="title" type="text" required value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none" />
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Category</label>
                                    <select id="asset-category" name="category" value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none">
                                        {categories.map(cat => <option key={cat.id} value={cat.name}>{cat.name}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Association</label>
                                    <select id="asset-association" name="association" value={formData.eventId || formData.collectionId || ''} onChange={(e) => {
                                        const id = e.target.value;
                                        if (events.some(ev => ev.id === id)) {
                                            setFormData({ ...formData, eventId: id, collectionId: '', category: 'Event' });
                                        } else if (interviews.some(i => i.id === id)) {
                                            setFormData({ ...formData, eventId: id, collectionId: '', category: 'Interview' });
                                        } else {
                                            setFormData({ ...formData, collectionId: id, eventId: '', category: 'All' });
                                        }
                                    }} className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none">
                                        <option value="">None</option>
                                        <optgroup label="Interviews">
                                            {interviews.map(i => <option key={i.id} value={i.id}>{i.title}</option>)}
                                        </optgroup>
                                        <optgroup label="Events">
                                            {events.map(ev => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
                                        </optgroup>
                                        <optgroup label="Collections">
                                            {collections.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                                        </optgroup>
                                    </select>
                                </div>
                            </div>

                            <div className="flex gap-3 pt-4 border-t border-white/10">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-3 text-gray-400 font-medium">Cancel</button>
                                <button
                                    type="submit"
                                    disabled={!canSubmit}
                                    className="flex-1 bg-primary hover:bg-green-500 text-black font-bold py-3 rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {isUploading ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                                    {isUploading ? uploadStatus : editingId ? 'Save Changes' : uploadMode === 'bulk' ? `Start Uploading` : 'Start Upload'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
