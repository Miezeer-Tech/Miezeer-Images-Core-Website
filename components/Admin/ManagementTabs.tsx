import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Event, Interview, GalleryImage, GalleryVideo, Subject, ProfileClaim, User } from '../../types';
import { Search, Plus, Edit2, Trash2, X, Save, Upload, Link as LinkIcon, Loader2, CheckCircle, XCircle, ShieldCheck, User as UserIcon, Calendar, Video, ArrowLeft, FileVideo, ShieldAlert, Database, Tag, ScanFace, Sparkles } from 'lucide-react';
import { DataService } from '../../services/dataService';
import { getDb, uploadToFirebase } from '../../services/firebase';
import { compressImage } from '../../services/imageCompression';
import { doc, updateDoc, increment } from 'firebase/firestore';
import { AITagModal } from './AITagModal';
import { ReferenceFacesModal } from './ReferenceFacesModal';
import { LiveFaceDetectionModal } from '../LiveFaceDetectionModal';

interface ManagementTabsProps {
    tab: 'image-events' | 'interview-events' | 'profiles' | 'users' | 'claims';
    data: {
        events: Event[];
        interviews: Interview[];
        images: GalleryImage[];
        videos: GalleryVideo[];
        subjects: Subject[];
        claims: ProfileClaim[];
        users: User[]; // Use users from global state
    };
    setters: {
        setEvents: React.Dispatch<React.SetStateAction<Event[]>>;
        setInterviews: React.Dispatch<React.SetStateAction<Interview[]>>;
        setImages: React.Dispatch<React.SetStateAction<GalleryImage[]>>;
        setVideos: React.Dispatch<React.SetStateAction<GalleryVideo[]>>;
        setSubjects: React.Dispatch<React.SetStateAction<Subject[]>>;
        setAllUsers?: React.Dispatch<React.SetStateAction<User[]>>; // Optional setter for updates
        onViewSubject: (subject: Subject) => void;
        onApproveClaim: (id: string) => void;
        onRejectClaim: (id: string) => void;
    };
}
const generateSlug = (str: string) => {
    return (str || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '');
};

export const ManagementTabs: React.FC<ManagementTabsProps> = ({ tab, data, setters }) => {
    const [search, setSearch] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadingField, setUploadingField] = useState<string | null>(null);
    const [formData, setFormData] = useState<any>({});

    // --- Content Management State ---
    const [managedItem, setManagedItem] = useState<Event | Interview | null>(null);
    const [isLiveScanModalOpen, setIsLiveScanModalOpen] = useState(false);
    const [scanEventItem, setScanEventItem] = useState<Event | null>(null);
    const [isBulkUploading, setIsBulkUploading] = useState(false);
    const [bulkUploadProgress, setBulkUploadProgress] = useState('');
    const bulkInputRef = useRef<HTMLInputElement>(null);
    const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());
    const [tagFilter, setTagFilter] = useState<'all' | 'untagged' | 'tagged'>('all');
    const [isBulkTagModalOpen, setIsBulkTagModalOpen] = useState(false);
    const [bulkTagSubjectId, setBulkTagSubjectId] = useState('');
    const [isBulkTagging, setIsBulkTagging] = useState(false);

    // --- Asset Editing State ---
    const [editingAsset, setEditingAsset] = useState<any | null>(null);
    const [subjectSearch, setSubjectSearch] = useState('');

    // --- Subject Creation from Tagging State ---
    const [isCreateSubjectModalOpen, setIsCreateSubjectModalOpen] = useState(false);
    const [newSubjectFormData, setNewSubjectFormData] = useState<any>({});
    const [subjectCreationContext, setSubjectCreationContext] = useState<'single'|'bulk'|null>(null);

    // --- AI Auto-Tagging State ---
    const [isAITagModalOpen, setIsAITagModalOpen] = useState(false);
    const [actionAsset, setActionAsset] = useState<any | null>(null);
    const [aiTagSubjectId, setAiTagSubjectId] = useState('');
    const [isProcessingAI, setIsProcessingAI] = useState(false);
    const [aiResults, setAiResults] = useState<any>(null);
    const [refModalSubject, setRefModalSubject] = useState<Subject | null>(null);

    const resetForm = () => {
        setFormData({});
        setEditingId(null);
        setUploadingField(null);
    };

    const handleOpenModal = (item?: any) => {
        if (item) {
            setEditingId(item.id);
            setFormData({ ...item });
        } else {
            setEditingId(null);
            if (tab === 'profiles') {
                setFormData({ name: '', role: '', bio: '', avatar: '', coverImage: '', socials: { instagram: '', twitter: '', linkedin: '' } });
            } else if (tab === 'image-events' || tab === 'interview-events') {
                setFormData({ title: '', date: '', location: '', description: '', coverImage: '', slug: '' });
            } else if (tab === 'users') {
                setFormData({ name: '', email: '', role: 'Customer', credits: 5, status: 'Active' });
            }
        }
        setIsModalOpen(true);
    };

    const handleFileUpload = async (file: File, fieldName: string) => {
        if (!file) return;
        setUploadingField(fieldName);

        try {
            let fileToUpload = file;
            if (file.type.startsWith('image/')) {
                const compressed = await compressImage(file, { maxWidth: 1200, outputFormat: 'image/webp' });
                fileToUpload = compressed.file;
            }
            const url = await uploadToFirebase(fileToUpload, 'images');
            setFormData((prev: any) => ({ ...prev, [fieldName]: url }));
        } catch (error) {
            console.error("Upload failed", error);
            alert("Upload failed. Please try again.");
        } finally {
            setUploadingField(null);
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsUploading(true);

        try {
            if (tab === 'profiles') {
                const payload = {
                    name: formData.name,
                    role: formData.role,
                    bio: formData.bio,
                    avatar: formData.avatar,
                    coverImage: formData.coverImage,
                    socials: formData.socials,
                    slug: formData.slug || generateSlug(formData.name),
                    isClaimed: formData.isClaimed || false
                };

                if (editingId) {
                    await DataService.update('subjects', editingId, payload);
                    setters.setSubjects(data.subjects.map(s => s.id === editingId ? { ...s, ...payload, id: editingId } : s));
                } else {
                    const created = await DataService.create('subjects', payload);
                    setters.setSubjects([created as Subject, ...data.subjects]);
                }
            }
            else if (tab === 'image-events') {
                const payload = {
                    title: formData.title,
                    date: formData.date,
                    location: formData.location || '',
                    description: formData.description,
                    coverImage: formData.coverImage,
                    slug: formData.slug || generateSlug(formData.title),
                    imageCount: formData.imageCount || 0
                };
                if (editingId) {
                    await DataService.update('events', editingId, payload);
                    setters.setEvents(data.events.map(ev => ev.id === editingId ? { ...ev, ...payload, id: editingId } as Event : ev));
                } else {
                    const created = await DataService.create('events', payload);
                    setters.setEvents([created as Event, ...data.events]);
                }
            }
            else if (tab === 'interview-events') {
                const payload = {
                    title: formData.title,
                    date: formData.date,
                    description: formData.description,
                    coverImage: formData.coverImage,
                    slug: formData.slug || generateSlug(formData.title),
                    videoCount: formData.videoCount || 0
                };
                if (editingId) {
                    await DataService.update('interviews', editingId, payload);
                    setters.setInterviews(data.interviews.map(inv => inv.id === editingId ? { ...inv, ...payload, id: editingId } as Interview : inv));
                } else {
                    const created = await DataService.create('interviews', payload);
                    setters.setInterviews([created as Interview, ...data.interviews]);
                }
            }
            else if (tab === 'users') {
                const payload = {
                    name: formData.name,
                    role: formData.role,
                    credits: parseInt(String(formData.credits)),
                    status: formData.status || 'Active'
                };
                if (editingId) {
                    await DataService.update('users', editingId, payload);
                    if (setters.setAllUsers) {
                        setters.setAllUsers(prev => prev.map(u => u.id === editingId ? { ...u, ...payload } : u));
                    }
                } else {
                    // Create new user (DB Record only)
                    const newPayload = { ...payload, email: formData.email };
                    const created = await DataService.create('users', newPayload);
                    if (setters.setAllUsers && created) {
                        setters.setAllUsers(prev => [created as User, ...prev]);
                    }
                }
            }

            setIsModalOpen(false);
            resetForm();
        } catch (error) {
            console.error("Save failed", error);
            alert("Failed to save. Check console.");
        } finally {
            setIsUploading(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this item?")) return;
        try {
            if (tab === 'profiles') {
                await DataService.delete('subjects', id);
                setters.setSubjects(data.subjects.filter(s => s.id !== id));
            } else if (tab === 'image-events') {
                await DataService.delete('events', id);
                setters.setEvents(data.events.filter(e => e.id !== id));
            } else if (tab === 'interview-events') {
                await DataService.delete('interviews', id);
                setters.setInterviews(data.interviews.filter(i => i.id !== id));
            } else if (tab === 'users') {
                await DataService.delete('users', id);
                if (setters.setAllUsers) {
                    setters.setAllUsers(prev => prev.filter(u => u.id !== id));
                }
            }
        } catch (e) {
            console.error(e);
            alert("Failed to delete.");
        }
    };

    const handleRevokeProfile = async (id: string) => {
        if (!confirm("Revoke verification and owner access for this profile?")) return;
        try {
            await DataService.update('subjects', id, { isClaimed: false, ownerId: null });
            setters.setSubjects(data.subjects.map(s => s.id === id ? { ...s, isClaimed: false, ownerId: undefined } : s));
        } catch (e) {
            console.error(e);
            alert("Failed to revoke verification.");
        }
    };

    const handleBulkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files || !managedItem) return;

        const files = Array.from(e.target.files) as File[];
        if (files.length === 0) return;

        setIsBulkUploading(true);
        setBulkUploadProgress('Preparing...');

        const newItems: any[] = [];
        let successCount = 0;

        try {
            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                setBulkUploadProgress(`Uploading ${i + 1}/${files.length}: ${file.name}...`);

                // Check type based on tab
                const isVideo = tab === 'interview-events';
                if (isVideo && !file.type.startsWith('video/')) continue;
                if (!isVideo && !file.type.startsWith('image/')) continue;

                const bucket = isVideo ? 'videos' : 'images';
                let url = '', optimizedUrl = '';
                let width = 1920, height = 1080;

                // Upload Logic
                if (isVideo) {
                    url = await uploadToFirebase(file, 'videos');
                    optimizedUrl = url;
                } else {
                    url = await uploadToFirebase(file, 'images', 'originals');
                    try {
                        const compressed = await compressImage(file, { maxWidth: 1600, outputFormat: 'image/webp' });
                        optimizedUrl = await uploadToFirebase(compressed.file, 'webp');
                        width = compressed.width;
                        height = compressed.height;
                    } catch (e) {
                        optimizedUrl = url;
                    }
                }

                // DB Logic
                const payload: any = {
                    title: file.name.split('.')[0],
                    url: url,
                    optimizedUrl: optimizedUrl,
                    width, height,
                    category: isVideo ? 'Interview' : 'Event',
                    eventId: managedItem.id,
                    price: 5,
                    isGenerated: false,
                    taggedSubjects: []
                };

                if (isVideo) {
                    payload.thumbnail = url; // Placeholder
                    payload.duration = '0:00';
                    const created = await DataService.create('videos', payload);
                    if (created) newItems.push(created);
                } else {
                    const created = await DataService.create('images', payload);
                    if (created) newItems.push(created);
                }
                successCount++;
            }

            // Update local state
            if (tab === 'image-events') {
                setters.setImages([...newItems, ...data.images]);
                const newCount = ((managedItem as Event).imageCount || 0) + successCount;
                setManagedItem({ ...(managedItem as Event), imageCount: newCount });

                const db = getDb();
                if (db) {
                    await updateDoc(doc(db, 'events', managedItem.id), { imageCount: increment(successCount) });
                }
                setters.setEvents(data.events.map(e => e.id === managedItem.id ? { ...e, imageCount: newCount } : e));
            } else {
                setters.setVideos([...newItems, ...data.videos]);
                const newCount = ((managedItem as Interview).videoCount || 0) + successCount;
                setManagedItem({ ...(managedItem as Interview), videoCount: newCount });

                const db = getDb();
                if (db) {
                    await updateDoc(doc(db, 'interviews', managedItem.id), { videoCount: increment(successCount) });
                }
                setters.setInterviews(data.interviews.map(i => i.id === managedItem.id ? { ...i, videoCount: newCount } : i));
            }

            alert(`Successfully uploaded ${successCount} items.`);

        } catch (error) {
            console.error(error);
            alert("Bulk upload failed.");
        } finally {
            setIsBulkUploading(false);
            setBulkUploadProgress('');
            if (bulkInputRef.current) bulkInputRef.current.value = '';
        }
    };

    const handleRemoveContent = async (itemId: string) => {
        if (!confirm('Delete this item?')) return;
        const resource = tab === 'image-events' ? 'images' : 'videos';
        await DataService.delete(resource, itemId);

        if (tab === 'image-events') {
            setters.setImages(data.images.filter(img => img.id !== itemId));

            // Update Event Count
            if (managedItem) {
                const newCount = Math.max(0, ((managedItem as Event).imageCount || 0) - 1);
                setManagedItem({ ...(managedItem as Event), imageCount: newCount });
                setters.setEvents(data.events.map(e => e.id === managedItem.id ? { ...e, imageCount: newCount } : e));

                const db = getDb();
                if (db) {
                    await updateDoc(doc(db, 'events', managedItem.id), { imageCount: increment(-1) });
                }
            }
        } else {
            setters.setVideos(data.videos.filter(vid => vid.id !== itemId));
            // Update Interview Count
            if (managedItem) {
                const newCount = Math.max(0, ((managedItem as Interview).videoCount || 0) - 1);
                setManagedItem({ ...(managedItem as Interview), videoCount: newCount });
                setters.setInterviews(data.interviews.map(i => i.id === managedItem.id ? { ...i, videoCount: newCount } : i));

                const db = getDb();
                if (db) {
                    await updateDoc(doc(db, 'interviews', managedItem.id), { videoCount: increment(-1) });
                }
            }
        }
    };

    const handleAssetSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingAsset) return;

        try {
            const resource = tab === 'image-events' ? 'images' : 'videos';
            const payload = {
                title: editingAsset.title,
                taggedSubjects: editingAsset.taggedSubjects || []
            };

            await DataService.update(resource, editingAsset.id, payload);

            if (tab === 'image-events') {
                const updated = data.images.map(img => img.id === editingAsset.id ? editingAsset : img);
                setters.setImages(updated);
            } else {
                const updated = data.videos.map(vid => vid.id === editingAsset.id ? editingAsset : vid);
                setters.setVideos(updated);
            }
            setEditingAsset(null);
        } catch (error) {
            console.error("Failed to update asset", error);
            alert("Failed to update asset.");
        }
    };

    const toggleAssetTag = (subjectId: string) => {
        if (!editingAsset) return;
        const currentTags = editingAsset.taggedSubjects || [];
        if (currentTags.includes(subjectId)) {
            setEditingAsset({ ...editingAsset, taggedSubjects: currentTags.filter((id: string) => id !== subjectId) });
        } else {
            setEditingAsset({ ...editingAsset, taggedSubjects: [...currentTags, subjectId] });
        }
    };

    const openCreateSubjectModal = (context: 'single' | 'bulk') => {
        if (!subjectSearch.trim()) return;
        setNewSubjectFormData({
            name: subjectSearch.trim(),
            role: '',
            bio: '',
            avatar: '',
            coverImage: '',
            socials: { instagram: '', twitter: '', linkedin: '' }
        });
        setSubjectCreationContext(context);
        setIsCreateSubjectModalOpen(true);
    };

    const handleNewSubjectFileUpload = async (file: File, fieldName: string) => {
        if (!file) return;
        setUploadingField(fieldName);
        try {
            let fileToUpload = file;
            if (file.type.startsWith('image/')) {
                const compressed = await compressImage(file, { maxWidth: 1200, outputFormat: 'image/webp' });
                fileToUpload = compressed.file;
            }
            const url = await uploadToFirebase(fileToUpload, 'images');
            setNewSubjectFormData((prev: any) => ({ ...prev, [fieldName]: url }));
        } catch (error) {
            console.error("Upload failed", error);
            alert("Upload failed. Please try again.");
        } finally {
            setUploadingField(null);
        }
    };

    const handleSaveNewSubject = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsUploading(true);

        try {
            const payload = {
                ...newSubjectFormData,
                slug: newSubjectFormData.slug || generateSlug(newSubjectFormData.name),
                isClaimed: false,
                status: 'Active'
            };

            const created = await DataService.create('subjects', payload);
            if (created) {
                const typedCreated = created as Subject;
                setters.setSubjects(prev => [typedCreated, ...prev]);

                if (subjectCreationContext === 'single' && editingAsset) {
                    const currentTags = editingAsset.taggedSubjects || [];
                    setEditingAsset({
                        ...editingAsset,
                        taggedSubjects: [...currentTags, typedCreated.id]
                    });
                    setSubjectSearch('');
                    alert(`Created and tagged new subject: ${typedCreated.name}`);
                } else if (subjectCreationContext === 'bulk') {
                    setBulkTagSubjectId(typedCreated.id);
                    setSubjectSearch(typedCreated.name);
                }
                
                setIsCreateSubjectModalOpen(false);
            }
        } catch (error) {
            console.error("Failed to create subject", error);
            alert("Failed to create subject.");
        } finally {
            setIsUploading(false);
        }
    };

    const toggleItemSelection = (id: string) => {
        setSelectedItemIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const handleBulkTag = async () => {
        if (selectedItemIds.size === 0) return;

        setIsBulkTagging(true);
        try {
            let targetSubjectId = bulkTagSubjectId;

            if (!targetSubjectId) {
                alert("Please select a person to tag.");
                setIsBulkTagging(false);
                return;
            }

            // 2. Perform bulk update
            const resource = tab === 'image-events' ? 'images' : 'videos';
            const updates = Array.from(selectedItemIds).map(async (id) => {
                const item = (tab === 'image-events' ? data.images : data.videos).find(i => i.id === id);
                if (!item) return;

                const currentTags = item.taggedSubjects || [];
                if (currentTags.includes(targetSubjectId!)) return;

                return DataService.update(resource, id, {
                    taggedSubjects: [...currentTags, targetSubjectId!]
                });
            });

            await Promise.all(updates);

            // 3. Update local state
            if (tab === 'image-events') {
                const updated = data.images.map(img =>
                    selectedItemIds.has(img.id)
                        ? { ...img, taggedSubjects: Array.from(new Set([...(img.taggedSubjects || []), targetSubjectId!])) }
                        : img
                );
                setters.setImages(updated);
            } else {
                const updated = data.videos.map(vid =>
                    selectedItemIds.has(vid.id)
                        ? { ...vid, taggedSubjects: Array.from(new Set([...(vid.taggedSubjects || []), targetSubjectId!])) }
                        : vid
                );
                setters.setVideos(updated);
            }

            // 4. Cleanup
            setSelectedItemIds(new Set());
            setIsBulkTagModalOpen(false);
            setBulkTagSubjectId('');
            setSubjectSearch('');
            alert(`Tagged ${selectedItemIds.size} assets successfully.`);

        } catch (error) {
            console.error("Bulk tag failed", error);
            alert("Bulk tag failed. Please try again.");
        } finally {
            setIsBulkTagging(false);
        }
    };

    const filterData = (items: any[]) => {
        if (!search) return items;
        const lowerSearch = search.toLowerCase();
        return items.filter(item =>
            (item.title && item.title.toLowerCase().includes(lowerSearch)) ||
            (item.name && item.name.toLowerCase().includes(lowerSearch)) ||
            (item.email && item.email.toLowerCase().includes(lowerSearch))
        );
    };

    const filteredSubjects = useMemo(() => {
        return data.subjects.filter(s => s.name.toLowerCase().includes(subjectSearch.toLowerCase()));
    }, [data.subjects, subjectSearch]);

    // View: Managed Content
    if (managedItem) {
        const associatedItems = tab === 'image-events'
            ? data.images.filter(img => img.eventId === managedItem.id)
            : data.videos.filter(vid => vid.eventId === managedItem.id);

        const getTaggedCount = (item: any) => {
            if (Array.isArray(item.taggedSubjects)) return item.taggedSubjects.length;
            if (typeof item.taggedSubjects === 'string' && item.taggedSubjects.trim()) {
                return item.taggedSubjects.split(',').filter(Boolean).length;
            }
            return 0;
        };

        const totalItemsCount = associatedItems.length;
        const taggedItemsCount = associatedItems.filter((i: any) => getTaggedCount(i) > 0).length;
        const untaggedItemsCount = totalItemsCount - taggedItemsCount;

        const filteredItems = associatedItems.filter((i: any) => {
            const count = getTaggedCount(i);
            if (tagFilter === 'untagged') return count === 0;
            if (tagFilter === 'tagged') return count > 0;
            return true;
        });

        return (
            <div className="space-y-6 animate-fade-in">
                <div className="flex justify-between items-center mb-6 flex-wrap gap-4 border-b border-white/10 pb-6">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => {
                                setManagedItem(null);
                                setSelectedItemIds(new Set());
                                setTagFilter('all');
                            }}
                            className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
                        >
                            <ArrowLeft size={24} />
                        </button>
                        <div>
                            <h2 className="text-2xl font-bold text-white">Manage Content</h2>
                            <p className="text-gray-400 text-sm">{managedItem.title} ({totalItemsCount} items)</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 flex-wrap">
                        {/* Tag Filter Pills */}
                        <div className="flex items-center bg-black/60 border border-white/10 p-1 rounded-xl gap-1">
                            <button
                                onClick={() => setTagFilter('all')}
                                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${tagFilter === 'all' ? 'bg-primary text-black shadow-md' : 'text-gray-400 hover:text-white'}`}
                            >
                                All ({totalItemsCount})
                            </button>
                            <button
                                onClick={() => setTagFilter('untagged')}
                                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${tagFilter === 'untagged' ? 'bg-amber-500 text-black shadow-md' : 'text-amber-400/90 hover:text-amber-300'}`}
                                title="Show ONLY untagged photos"
                            >
                                <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
                                Untagged ({untaggedItemsCount})
                            </button>
                            <button
                                onClick={() => setTagFilter('tagged')}
                                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${tagFilter === 'tagged' ? 'bg-purple-600 text-white shadow-md' : 'text-purple-400/90 hover:text-purple-300'}`}
                                title="Show ONLY tagged photos"
                            >
                                <span className="w-2 h-2 rounded-full bg-purple-400 shadow-[0_0_6px_rgba(168,85,247,0.8)] inline-block" />
                                Tagged ({taggedItemsCount})
                            </button>
                        </div>

                        {/* Scan Event for Familiar Faces Button */}
                        <button
                            onClick={() => {
                                setScanEventItem(managedItem as Event);
                                setIsLiveScanModalOpen(true);
                            }}
                            className="bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/40 border border-emerald-500/30 px-4 py-2 rounded-xl flex items-center gap-2 font-bold text-sm transition-all shadow-lg shadow-emerald-500/10"
                        >
                            <Sparkles size={18} className="animate-pulse" />
                            Scan Event for Familiar Faces
                        </button>

                        {/* Find Faces & Auto-Tag Button */}
                        <button
                            onClick={() => setIsAITagModalOpen(true)}
                            className="bg-purple-600/20 text-purple-400 hover:bg-purple-600/40 border border-purple-500/30 px-4 py-2 rounded-xl flex items-center gap-2 font-bold text-sm transition-all shadow-lg"
                        >
                            <ScanFace size={18} />
                            Find Faces & Auto-Tag
                        </button>
                    </div>
                </div>

                {/* Bulk Actions Floating Bar */}
                {selectedItemIds.size > 0 && typeof document !== 'undefined' && createPortal(
                    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-surface/90 backdrop-blur-xl border border-primary/30 p-4 rounded-2xl shadow-2xl z-[90] flex items-center gap-6 animate-slide-up border-b-4 border-b-primary">
                        <div className="flex flex-col">
                            <span className="text-primary font-bold">{selectedItemIds.size} assets selected</span>
                            <span className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">Bulk Actions Available</span>
                        </div>

                        <div className="h-8 w-px bg-white/10" />

                        <div className="flex gap-2">
                            <button
                                onClick={() => {
                                    setBulkTagSubjectId('');
                                    setSubjectSearch('');
                                    setIsBulkTagModalOpen(true);
                                }}
                                className="bg-primary hover:bg-green-500 text-black font-bold px-4 py-2 rounded-xl flex items-center gap-2 transition-all shadow-lg text-sm"
                            >
                                <Tag size={16} /> Bulk Tag
                            </button>
                        </div>

                        <button
                            onClick={() => setSelectedItemIds(new Set())}
                            className="p-2 hover:bg-white/10 rounded-full text-gray-400 hover:text-white" 
                            title="Clear Selection"
                        >
                            <X size={20} />
                        </button>
                    </div>, document.body
                )}

                {isBulkUploading ? (
                    <div className="border-2 border-white/10 rounded-2xl p-12 flex flex-col items-center justify-center text-center bg-white/5 animate-pulse">
                        <Loader2 className="animate-spin text-primary mb-4" size={48} />
                        <h3 className="text-xl font-bold text-white mb-2">Uploading Assets...</h3>
                        <p className="text-gray-400 font-mono">{bulkUploadProgress}</p>
                    </div>
                ) : (
                    <div onClick={() => bulkInputRef.current?.click()} className="border-2 border-dashed border-white/10 rounded-2xl p-8 flex flex-col items-center justify-center text-center hover:border-primary/50 hover:bg-white/5 transition-all cursor-pointer group">
                        <input type="file" multiple ref={bulkInputRef} className="hidden" accept={tab === 'image-events' ? "image/*" : "video/*"} onChange={handleBulkUpload} />
                        <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center text-gray-400 group-hover:text-primary group-hover:bg-primary/10 mb-4 transition-colors">
                            <Upload size={32} />
                        </div>
                        <h3 className="text-lg font-bold text-white mb-1">Bulk Upload</h3>
                        <p className="text-gray-500 text-sm">Add {tab === 'image-events' ? 'images' : 'videos'} to this event.</p>
                    </div>
                )}

                {filteredItems.length === 0 ? (
                    <div className="py-16 text-center border border-dashed border-white/10 rounded-2xl bg-surface/30">
                        <ScanFace className="mx-auto text-amber-400 mb-3" size={40} />
                        <h4 className="text-lg font-bold text-white mb-1">
                            {tagFilter === 'untagged' ? '🎉 All images in this event are tagged!' : 'No images match this filter'}
                        </h4>
                        <p className="text-gray-400 text-sm">
                            {tagFilter === 'untagged' ? 'Great job! Every photo in this event has tagged people.' : 'Try switching back to "All" to view all photos.'}
                        </p>
                        <button
                            onClick={() => setTagFilter('all')}
                            className="mt-4 px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition-all"
                        >
                            Show All Photos
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                        {filteredItems.map((item: any) => {
                            const taggedCount = getTaggedCount(item);

                        return (
                            <div key={item.id} className="group relative aspect-square bg-surface border border-white/10 rounded-xl overflow-hidden">
                                {/* Selection Checkbox */}
                                <div
                                    className={`absolute top-2 left-2 z-30 transition-opacity ${selectedItemIds.has(item.id) ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    <input
                                        type="checkbox"
                                        className="w-5 h-5 rounded-lg border-2 border-white/20 bg-black/60 text-primary focus:ring-primary cursor-pointer"
                                        checked={selectedItemIds.has(item.id)}
                                        onChange={() => toggleItemSelection(item.id)}
                                    />
                                </div>

                                {/* Tagged Purple Dots Indicator */}
                                {taggedCount > 0 ? (
                                    <div
                                        className="absolute top-2 right-2 z-20 flex items-center gap-1 bg-black/80 backdrop-blur-md px-2 py-1 rounded-full border border-purple-500/50 shadow-[0_0_12px_rgba(168,85,247,0.6)]"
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
                                ) : (
                                    <div
                                        className="absolute top-2 right-2 z-20 opacity-0 group-hover:opacity-100 transition-opacity bg-black/70 backdrop-blur-md px-2 py-0.5 rounded-full border border-white/10 text-[10px] font-bold text-gray-400"
                                        title="Untagged photo"
                                    >
                                        Untagged
                                    </div>
                                )}

                                {tab === 'image-events' ? (
                                    <img src={item.optimizedUrl || item.url} alt={item.title} className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-full h-full bg-black flex items-center justify-center relative">
                                        <video src={item.url} className="w-full h-full object-cover opacity-60" />
                                        <FileVideo size={32} className="absolute text-white/50" />
                                    </div>
                                )}
                                <div className="absolute inset-0 bg-black/80 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                    <button
                                        onClick={(e) => { e.stopPropagation(); setActionAsset(item); }}
                                        className="p-2 bg-purple-500/20 hover:bg-purple-500/40 text-purple-400 rounded-full transition-colors backdrop-blur-md"
                                        title="Tag Asset"
                                    >
                                        <Tag size={18} />
                                    </button>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); setEditingAsset({ ...item, taggedSubjects: item.taggedSubjects || [] }); }}
                                        className="p-2 bg-white/20 hover:bg-white/40 text-white rounded-full transition-colors backdrop-blur-md"
                                        title="Edit Details"
                                    >
                                        <Edit2 size={18} />
                                    </button>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); handleRemoveContent(item.id); }}
                                        className="p-2 bg-red-500/20 text-red-400 rounded-full hover:bg-red-500/40 transition-colors backdrop-blur-md"
                                        title="Delete"
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

                {/* Bulk Tag Modal */}
                {isBulkTagModalOpen && (
                    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
                        <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-slide-up">
                            <div className="p-6 border-b border-white/10 flex justify-between items-center bg-white/5">
                                <h3 className="font-bold text-lg text-white flex items-center gap-2">
                                    <Tag className="text-primary" size={20} />
                                    Bulk Tag {selectedItemIds.size} Assets
                                </h3>
                                <button onClick={() => setIsBulkTagModalOpen(false)} className="text-gray-400 hover:text-white"><X size={20} /></button>
                            </div>
                            <div className="p-6 space-y-6">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-3 text-gray-400">Which person is in these photos?</label>

                                    <div className="space-y-4">
                                        {/* Existing Subject Search/Select */}
                                        <div className="relative">
                                            <Search className="absolute left-3 top-3 text-gray-500" size={18} />
                                            <input
                                                type="text"
                                                placeholder="Search or type new name..."
                                                className="w-full bg-black/40 border border-white/10 rounded-xl py-3 pl-10 pr-3 text-white focus:border-primary outline-none text-base"
                                                value={subjectSearch}
                                                onChange={(e) => {
                                                    setSubjectSearch(e.target.value);
                                                    setBulkTagSubjectId(''); // Clear selection if typing
                                                }}
                                            />
                                        </div>

                                        <div className="border border-white/10 rounded-xl max-h-48 overflow-y-auto bg-black/20 custom-scrollbar divide-y divide-white/5">
                                            {/* Create New Option */}
                                            {subjectSearch.trim() && !data.subjects.some(s => s.name.toLowerCase() === subjectSearch.toLowerCase().trim()) && (
                                                <div
                                                    onClick={() => openCreateSubjectModal('bulk')}
                                                    className="flex items-center gap-3 p-4 hover:bg-primary/10 cursor-pointer transition-colors group"
                                                >
                                                    <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-black transition-all">
                                                        <Plus size={20} />
                                                    </div>
                                                    <div className="text-left">
                                                        <p className="font-bold text-white text-sm">Create New: "{subjectSearch.trim()}"</p>
                                                        <p className="text-gray-500 text-xs">Add person to system and tag</p>
                                                    </div>
                                                </div>
                                            )}

                                            {/* Filtered List */}
                                            {data.subjects
                                                .filter(s => s.name.toLowerCase().includes(subjectSearch.toLowerCase()))
                                                .map(subject => (
                                                    <div
                                                        key={subject.id}
                                                        onClick={() => {
                                                            setBulkTagSubjectId(subject.id);
                                                            setSubjectSearch(subject.name);
                                                        }}
                                                        className={`flex items-center gap-3 p-3 hover:bg-white/5 cursor-pointer transition-colors ${bulkTagSubjectId === subject.id ? 'bg-primary/20' : ''}`}
                                                    >
                                                        {subject.avatar ? (
                                                            <img src={subject.avatar} className="w-10 h-10 rounded-full object-cover border border-white/10" />
                                                        ) : (
                                                            <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-gray-500">
                                                                <UserIcon size={20} />
                                                            </div>
                                                        )}
                                                        <div className="text-left">
                                                            <p className={`font-bold text-sm ${bulkTagSubjectId === subject.id ? 'text-primary' : 'text-white'}`}>{subject.name}</p>
                                                            <p className="text-gray-500 text-xs">{subject.role || 'Subject'}</p>
                                                        </div>
                                                    </div>
                                                ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setIsBulkTagModalOpen(false)}
                                        className="flex-1 py-3 rounded-xl font-medium text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={handleBulkTag}
                                        disabled={isBulkTagging || (!bulkTagSubjectId && !subjectSearch.trim())}
                                        className="flex-[1.5] bg-primary hover:bg-green-500 text-black font-bold py-3 rounded-xl transition-all shadow-lg shadow-primary/20 flex items-center justify-center gap-2 disabled:opacity-50"
                                    >
                                        {isBulkTagging ? <Loader2 className="animate-spin" size={18} /> : <CheckCircle size={18} />}
                                        {isBulkTagging ? 'Tagging...' : 'Perfect, Tag Assets'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {editingAsset && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
                        <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-md p-6 animate-slide-up shadow-2xl">
                            <div className="flex justify-between items-center mb-6 border-b border-white/10 pb-4">
                                <h3 className="text-lg font-bold text-white">Edit Asset Info</h3>
                                <button onClick={() => setEditingAsset(null)} className="text-gray-400 hover:text-white"><X size={20} /></button>
                            </div>
                            <form onSubmit={handleAssetSave} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Title</label>
                                    <input
                                        type="text"
                                        value={editingAsset.title}
                                        onChange={e => setEditingAsset({ ...editingAsset, title: e.target.value })}
                                        className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2 flex items-center justify-between">
                                        <span>Tag People</span>
                                        <span className="text-[10px] text-gray-400">{editingAsset.taggedSubjects?.length || 0} Selected</span>
                                    </label>

                                    {/* Dedicated Currently Tagged Section at the Very Top */}
                                    {editingAsset.taggedSubjects && editingAsset.taggedSubjects.length > 0 && (
                                        <div className="mb-3 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl space-y-2">
                                            <span className="text-[10px] font-extrabold text-emerald-400 uppercase tracking-widest block">
                                                Currently Tagged ({editingAsset.taggedSubjects.length})
                                            </span>
                                            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto custom-scrollbar">
                                                {editingAsset.taggedSubjects.map((subId: string) => {
                                                    const subObj = data.subjects.find(s => s.id === subId || s.slug === subId);
                                                    const name = subObj ? subObj.name : subId;
                                                    const avatar = subObj ? subObj.avatar : '';
                                                    return (
                                                        <button
                                                            key={subId}
                                                            type="button"
                                                            onClick={() => toggleAssetTag(subId)}
                                                            className="inline-flex items-center gap-1.5 bg-emerald-500/20 hover:bg-red-500/20 border border-emerald-500/40 hover:border-red-500/40 text-emerald-300 hover:text-red-300 text-xs px-2.5 py-1 rounded-lg font-medium transition-all group shadow-sm"
                                                            title="Click to remove tag"
                                                        >
                                                            {avatar && <img src={avatar} className="w-4 h-4 rounded-full object-cover" />}
                                                            <span>{name}</span>
                                                            <X size={12} className="opacity-70 group-hover:opacity-100" />
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}

                                    <div className="mb-2 relative flex gap-2">
                                        <div className="relative flex-1">
                                            <Search className="absolute left-3 top-2.5 text-gray-500" size={14} />
                                            <input
                                                type="text"
                                                placeholder="Search profiles to tag..."
                                                value={subjectSearch}
                                                onChange={(e) => setSubjectSearch(e.target.value)}
                                                className="w-full bg-black/20 border border-white/10 rounded-lg pl-9 pr-3 py-2 text-xs text-white focus:border-primary outline-none"
                                            />
                                        </div>
                                        {subjectSearch.trim() && !data.subjects.some(s => s.name.toLowerCase() === subjectSearch.toLowerCase().trim()) && (
                                            <button
                                                type="button"
                                                onClick={() => openCreateSubjectModal('single')}
                                                className="bg-primary/20 hover:bg-primary/40 text-primary text-[10px] font-bold px-3 py-2 rounded-lg border border-primary/20 transition-colors flex items-center gap-1 whitespace-nowrap"
                                            >
                                                <Plus size={12} /> Add New
                                            </button>
                                        )}
                                    </div>

                                    <div className="border border-white/10 rounded-lg p-2 max-h-40 overflow-y-auto bg-black/20 custom-scrollbar space-y-1">
                                        {filteredSubjects.length > 0 ? (
                                            [...filteredSubjects]
                                                .sort((a, b) => {
                                                    const aTagged = (editingAsset.taggedSubjects || []).includes(a.id);
                                                    const bTagged = (editingAsset.taggedSubjects || []).includes(b.id);
                                                    if (aTagged && !bTagged) return -1;
                                                    if (!aTagged && bTagged) return 1;
                                                    return 0;
                                                })
                                                .map((subject: Subject) => {
                                                    const isTagged = (editingAsset.taggedSubjects || []).includes(subject.id);
                                                    return (
                                                        <div
                                                            key={subject.id}
                                                            onClick={() => toggleAssetTag(subject.id)}
                                                            className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors ${isTagged ? 'bg-primary/20 border border-primary/20' : 'hover:bg-white/5 border border-transparent'}`}
                                                        >
                                                            <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${isTagged ? 'bg-primary border-primary' : 'border-gray-500'}`}>
                                                                {isTagged && <span className="text-black font-bold text-[10px]">✓</span>}
                                                            </div>
                                                            <div className="flex items-center gap-2 overflow-hidden">
                                                                {subject.avatar && <img src={subject.avatar} className="w-5 h-5 rounded-full object-cover" />}
                                                                <span className={`text-sm truncate ${isTagged ? 'text-primary font-medium' : 'text-gray-300'}`}>{subject.name}</span>
                                                            </div>
                                                        </div>
                                                    );
                                                })
                                        ) : (
                                            <div className="text-center text-gray-500 text-xs py-2">No subjects found.</div>
                                        )}
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    className="w-full bg-primary hover:bg-green-500 text-black font-bold py-3 rounded-xl transition-all shadow-lg flex items-center justify-center gap-2"
                                >
                                    <Save size={18} /> Save Asset
                                </button>
                            </form>
                        </div>
                    </div>
                )}
                
                {/* AI Tagging Modal */}
                {/* Image Action Modal */}
                {actionAsset && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-fade-in">
                        <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col">
                            <div className="p-6 border-b border-white/10 flex justify-between items-center bg-white/5">
                                <h3 className="text-xl font-bold text-white flex items-center gap-3">
                                    <Tag className="text-primary" />
                                    Tag Asset
                                </h3>
                                <button onClick={() => setActionAsset(null)} className="p-2 hover:bg-white/10 rounded-full text-gray-400 hover:text-white transition-colors">
                                    <X size={20} />
                                </button>
                            </div>
                            <div className="p-6">
                                <div className="mb-6 rounded-xl overflow-hidden aspect-video bg-black flex items-center justify-center border border-white/10">
                                    {actionAsset.url.includes('.mp4') ? (
                                        <video src={actionAsset.url} className="h-full object-contain" />
                                    ) : (
                                        <img src={actionAsset.optimizedUrl || actionAsset.url} className="h-full object-contain" />
                                    )}
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <button
                                        onClick={() => {
                                            setSelectedItemIds(new Set([actionAsset.id]));
                                            setIsBulkTagModalOpen(true);
                                            setActionAsset(null);
                                        }}
                                        className="bg-primary/20 text-primary hover:bg-primary/30 border border-primary/30 p-4 rounded-xl flex flex-col items-center justify-center gap-2 font-bold transition-all"
                                    >
                                        <Tag size={24} />
                                        Manual Tag
                                    </button>
                                    <button
                                        onClick={() => {
                                            setIsAITagModalOpen(true);
                                        }}
                                        className="bg-purple-600/20 text-purple-400 hover:bg-purple-600/30 border border-purple-500/30 p-4 rounded-xl flex flex-col items-center justify-center gap-2 font-bold transition-all"
                                    >
                                        <ScanFace size={24} />
                                        AI Face Detection
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                <AITagModal 
                    isOpen={isAITagModalOpen} 
                    onClose={() => { setIsAITagModalOpen(false); setActionAsset(null); }} 
                    eventId={managedItem.id}
                    subjects={data.subjects}
                    images={associatedItems as GalleryImage[]}
                    seedImage={actionAsset}
                />

            {isCreateSubjectModalOpen && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-center p-6 border-b border-white/10 bg-white/5 sticky top-0 backdrop-blur-md z-10">
                            <h2 className="text-lg font-bold text-white">Create New Person</h2>
                            <button onClick={() => setIsCreateSubjectModalOpen(false)} className="text-gray-400 hover:text-white"><X size={20} /></button>
                        </div>

                        <form onSubmit={handleSaveNewSubject} className="p-6 space-y-4">
                            <div className="flex items-center gap-4 mb-4">
                                <div className="w-20 h-20 rounded-full bg-white/5 border border-white/10 overflow-hidden relative group cursor-pointer">
                                    {newSubjectFormData.avatar ? <img src={newSubjectFormData.avatar} className="w-full h-full object-cover" /> : <div className="flex items-center justify-center w-full h-full text-gray-500"><UserIcon /></div>}
                                    <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => handleNewSubjectFileUpload(e.target.files![0], 'avatar')} />
                                </div>
                                <div className="flex-1">
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Name</label>
                                    <input required type="text" value={newSubjectFormData.name || ''} onChange={(e) => setNewSubjectFormData({ ...newSubjectFormData, name: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary mb-3" />
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Custom Profile URL (Slug)</label>
                                    <input type="text" value={newSubjectFormData.slug || ''} onChange={(e) => setNewSubjectFormData({ ...newSubjectFormData, slug: e.target.value.toLowerCase().replace(/\s+/g, '-') })} placeholder="e.g. dina-sujyan" className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Role (Optional)</label>
                                <input type="text" value={newSubjectFormData.role || ''} onChange={(e) => setNewSubjectFormData({ ...newSubjectFormData, role: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary" placeholder="Leave blank normally" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Bio</label>
                                <textarea value={newSubjectFormData.bio || ''} onChange={(e) => setNewSubjectFormData({ ...newSubjectFormData, bio: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary h-24 resize-none" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Instagram</label>
                                    <input type="text" value={newSubjectFormData.socials?.instagram || ''} onChange={(e) => setNewSubjectFormData({ ...newSubjectFormData, socials: { ...newSubjectFormData.socials, instagram: e.target.value } })} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary" placeholder="@handle" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Twitter</label>
                                    <input type="text" value={newSubjectFormData.socials?.twitter || ''} onChange={(e) => setNewSubjectFormData({ ...newSubjectFormData, socials: { ...newSubjectFormData.socials, twitter: e.target.value } })} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary" placeholder="@handle" />
                                </div>
                            </div>

                            <div className="flex gap-3 pt-4 border-t border-white/10">
                                <button type="button" onClick={() => setIsCreateSubjectModalOpen(false)} className="flex-1 py-3 rounded-xl font-medium text-gray-400 hover:text-white hover:bg-white/5 transition-colors">Cancel</button>
                                <button type="submit" disabled={isUploading || !!uploadingField} className="flex-1 bg-primary hover:bg-green-500 text-black font-bold py-3 rounded-xl transition-colors flex items-center justify-center gap-2">
                                    {isUploading ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />} 
                                    {isUploading ? 'Creating...' : 'Create Person'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            </div>
        );
    }

    const displayData = filterData(tab === 'profiles' ? data.subjects : tab === 'image-events' ? data.events : tab === 'interview-events' ? data.interviews : tab === 'users' ? data.users : data.claims);

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex justify-between items-center">
                <div className="relative flex-1 max-w-md">
                    <div className="relative">
                        <Search className="absolute left-3 top-2.5 text-gray-500 z-10" size={18} />
                        <input
                            type="text"
                            placeholder="Search records..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full bg-surface border border-white/10 rounded-xl pl-10 pr-4 py-2 text-white focus:outline-none focus:border-primary relative z-0"
                        />
                    </div>
                </div>
                {(tab !== 'claims') && (
                    <button
                        onClick={() => handleOpenModal()}
                        className="bg-primary hover:bg-green-500 text-black font-bold px-6 py-2 rounded-xl flex items-center gap-2 transition-colors shadow-lg shadow-primary/20 ml-4"
                    >
                        <Plus size={18} /> New Item
                    </button>
                )}
            </div>

            <div className="bg-surface border border-white/5 rounded-2xl overflow-hidden">
                <table className="w-full text-left">
                    <thead className="bg-white/5 text-gray-400 text-xs uppercase tracking-wider">
                        <tr>
                            {tab === 'profiles' && <><th className="p-4">Profile</th><th className="p-4">Role</th><th className="p-4">Status</th><th className="p-4">Known Faces</th></>}
                            {(tab === 'image-events' || tab === 'interview-events') && <><th className="p-4">Cover</th><th className="p-4">Title</th><th className="p-4">Date</th></>}
                            {tab === 'users' && <><th className="p-4">User</th><th className="p-4">Role</th><th className="p-4">Credits</th><th className="p-4">Status</th></>}
                            {tab === 'claims' && <><th className="p-4">Profile</th><th className="p-4">Claimant</th><th className="p-4">Proof</th><th className="p-4">Status</th></>}
                            <th className="p-4 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {displayData.map((item: any) => {
                            if (tab === 'profiles') return (
                                <tr key={item.id} className="hover:bg-white/5 transition-colors group">
                                    <td className="p-4"><div className="flex items-center gap-3"><div className="w-10 h-10 rounded-full bg-white/10 overflow-hidden">{item.avatar && <img src={item.avatar} className="w-full h-full object-cover" />}</div><span className="font-bold text-white">{item.name}</span></div></td>
                                    <td className="p-4 text-gray-400">{item.role}</td>
                                    <td className="p-4">
                                        {item.isClaimed ? (
                                            <div className="flex items-center gap-2">
                                                <span className="text-green-400 text-xs font-bold uppercase tracking-widest">Verified</span>
                                                <button
                                                    onClick={() => handleRevokeProfile(item.id)}
                                                    className="p-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors border border-red-500/20 opacity-0 group-hover:opacity-100"
                                                    title="Revoke Verification"
                                                >
                                                    <ShieldAlert size={14} />
                                                </button>
                                            </div>
                                        ) : (
                                            <span className="text-gray-500 text-xs">Unclaimed</span>
                                        )}
                                    </td>
                                    {/* Known Faces Roster column */}
                                    <td className="p-4">
                                        <button
                                            onClick={() => setRefModalSubject(item)}
                                            className={`text-xs font-bold flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-all ${
                                                (item.referenceEmbeddingIds?.length ?? 0) > 0
                                                    ? 'bg-purple-500/15 text-purple-300 border-purple-500/30 hover:bg-purple-500/25 shadow-sm'
                                                    : 'bg-white/5 text-gray-400 border-white/10 hover:bg-white/10 hover:text-white'
                                            }`}
                                            title="View & Manage Face References"
                                        >
                                            <ScanFace size={13} className={(item.referenceEmbeddingIds?.length ?? 0) > 0 ? 'text-purple-400' : 'text-gray-500'} />
                                            {(item.referenceEmbeddingIds?.length ?? 0) > 0 ? (
                                                <span>{item.referenceEmbeddingIds.length} ref{item.referenceEmbeddingIds.length !== 1 ? 's' : ''} (View/Manage)</span>
                                            ) : (
                                                <span>+ Add Ref</span>
                                            )}
                                        </button>
                                    </td>
                                    <td className="p-4 text-right"><div className="flex items-center justify-end gap-2"><button onClick={() => setters.onViewSubject(item)} className="p-2 hover:bg-white/10 rounded-lg text-primary" aria-label="View Profile"><UserIcon size={16} /></button><button onClick={() => handleOpenModal(item)} className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white" aria-label="Edit Subject"><Edit2 size={16} /></button><button onClick={() => handleDelete(item.id)} className="p-2 hover:bg-red-500/10 rounded-lg text-red-400" aria-label="Delete Subject"><Trash2 size={16} /></button></div></td>
                                </tr>
                            );
                            if (tab === 'image-events' || tab === 'interview-events') return (
                                <tr key={item.id} className="hover:bg-white/5 transition-colors">
                                    <td className="p-4"><div className="w-16 h-10 rounded bg-white/10 overflow-hidden">{item.coverImage && <img src={item.coverImage} className="w-full h-full object-cover" />}</div></td>
                                    <td className="p-4 font-bold text-white">{item.title}</td>
                                    <td className="p-4 text-gray-400 text-sm">{item.date}</td>
                                    <td className="p-4 text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            <button
                                                onClick={() => {
                                                    setScanEventItem(item);
                                                    setIsLiveScanModalOpen(true);
                                                }}
                                                className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-lg text-xs font-bold text-emerald-400 transition-colors flex items-center gap-1 shadow-sm"
                                                title="Scan Event for Familiar Faces"
                                            >
                                                <Sparkles size={14} className="animate-pulse" />
                                                Scan Faces
                                            </button>
                                            <button onClick={() => setManagedItem(item)} className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs font-bold text-primary transition-colors">Manage Content</button>
                                            <button onClick={() => handleOpenModal(item)} className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white" aria-label="Edit Event"><Edit2 size={16} /></button>
                                            <button onClick={() => handleDelete(item.id)} className="p-2 hover:bg-red-500/10 rounded-lg text-gray-400 hover:text-red-400" aria-label="Delete Event"><Trash2 size={16} /></button>
                                        </div>
                                    </td>
                                </tr>
                            );
                            if (tab === 'users') return (
                                <tr key={item.id} className="hover:bg-white/5 transition-colors group">
                                    <td className="p-4">
                                        <div className="flex flex-col">
                                            <span className="font-bold text-white">{item.email}</span>
                                            <span className="text-xs text-gray-500">{item.name || item.email.split('@')[0]}</span>
                                        </div>
                                    </td>
                                    <td className="p-4">
                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest ${item.role === 'Admin' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                                            item.role === 'Contributor' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' :
                                                'bg-white/10 text-gray-400 border border-white/10'
                                            }`}>
                                            {item.role}
                                        </span>
                                    </td>
                                    <td className="p-4">
                                        <div className="flex items-center gap-1.5 text-primary font-bold">
                                            <Database size={12} /> {item.credits}
                                        </div>
                                    </td>
                                    <td className="p-4 text-gray-500 text-xs">{item.status || 'Active'}</td>
                                    <td className="p-4 text-right">
                                        <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button onClick={() => handleOpenModal(item)} className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white" title="Edit User" aria-label="Edit User"><Edit2 size={16} /></button>
                                            <button onClick={() => handleDelete(item.id)} className="p-2 hover:bg-red-500/10 rounded-lg text-red-400" title="Delete Account" aria-label="Delete User"><Trash2 size={16} /></button>
                                        </div>
                                    </td>
                                </tr>
                            );
                            if (tab === 'claims') return (
                                <tr key={item.id} className="hover:bg-white/5 transition-colors">
                                    <td className="p-4"><div className="flex flex-col"><span className="font-bold text-white">{item.profileName}</span><span className="text-xs text-gray-500">Subject ID: {item.subjectId}</span></div></td>
                                    <td className="p-4"><div className="flex flex-col"><span className="text-white">{item.claimantName}</span><span className="text-xs text-gray-400">{item.claimantEmail}</span></div></td>
                                    <td className="p-4">{item.proofUrl ? <a href={item.proofUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline flex items-center gap-1 text-sm"><LinkIcon size={12} /> View Proof</a> : <span className="text-gray-500 text-xs">No Proof</span>}</td>
                                    <td className="p-4"><span className={`px-2 py-1 rounded text-xs font-bold ${item.status === 'Approved' ? 'bg-green-500/10 text-green-400' : item.status === 'Rejected' ? 'bg-red-500/10 text-red-400' : 'bg-yellow-500/10 text-yellow-400'}`}>{item.status}</span></td>
                                    <td className="p-4 text-right">
                                        {item.status === 'Pending' ? (
                                            <div className="flex items-center justify-end gap-2">
                                                <button onClick={() => setters.onApproveClaim(item.id)} className="p-2 hover:bg-green-500/10 rounded-lg text-green-400" title="Approve"><CheckCircle size={18} /></button>
                                                <button onClick={() => setters.onRejectClaim(item.id)} className="p-2 hover:bg-red-500/10 rounded-lg text-red-400" title="Reject"><XCircle size={18} /></button>
                                            </div>
                                        ) : item.status === 'Approved' ? (
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    onClick={() => setters.onRejectClaim(item.id)}
                                                    className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-lg text-xs font-bold transition-all"
                                                    title="Revoke Verification"
                                                >
                                                    Revoke
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    onClick={() => setters.onApproveClaim(item.id)}
                                                    className="px-3 py-1.5 bg-green-500/10 hover:bg-green-500/20 text-green-400 border border-green-500/20 rounded-lg text-xs font-bold transition-all flex items-center gap-1"
                                                    title="Approve Claim"
                                                >
                                                    <CheckCircle size={14} /> Approve
                                                </button>
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            );
                            return null;
                        })}
                    </tbody>
                </table>
                {displayData.length === 0 && <div className="p-8 text-center text-gray-500">No records found.</div>}
            </div>

            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-center p-6 border-b border-white/10 bg-white/5 sticky top-0 backdrop-blur-md z-10">
                            <h2 className="text-lg font-bold text-white">{editingId ? 'Edit' : 'New'} Item</h2>
                            <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-white"><X size={20} /></button>
                        </div>

                        <form onSubmit={handleSave} className="p-6 space-y-4">
                            {tab === 'profiles' && (
                                <>
                                    <div className="flex items-center gap-4 mb-4">
                                        <div className="w-20 h-20 rounded-full bg-white/5 border border-white/10 overflow-hidden relative group cursor-pointer">
                                            {formData.avatar ? <img src={formData.avatar} className="w-full h-full object-cover" /> : <div className="flex items-center justify-center w-full h-full text-gray-500"><UserIcon /></div>}
                                            <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => handleFileUpload(e.target.files![0], 'avatar')} />
                                        </div>
                                        <div className="flex-1">
                                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Name</label>
                                            <input required type="text" value={formData.name || ''} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary mb-3" />
                                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Custom Profile URL (Slug)</label>
                                            <input type="text" value={formData.slug || ''} onChange={(e) => setFormData({ ...formData, slug: e.target.value.toLowerCase().replace(/\s+/g, '-') })} placeholder="Leave blank to auto-generate" className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary" />
                                        </div>
                                    </div>
                                    <div><label className="block text-xs font-bold text-gray-500 uppercase mb-1">Role</label><input type="text" value={formData.role} onChange={(e) => setFormData({ ...formData, role: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary" /></div>
                                    <div><label className="block text-xs font-bold text-gray-500 uppercase mb-1">Bio</label><textarea value={formData.bio} onChange={(e) => setFormData({ ...formData, bio: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary h-24 resize-none" /></div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div><label className="block text-xs font-bold text-gray-500 uppercase mb-1">Instagram</label><input type="text" value={formData.socials?.instagram} onChange={(e) => setFormData({ ...formData, socials: { ...formData.socials, instagram: e.target.value } })} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary" /></div>
                                        <div><label className="block text-xs font-bold text-gray-500 uppercase mb-1">Twitter</label><input type="text" value={formData.socials?.twitter} onChange={(e) => setFormData({ ...formData, socials: { ...formData.socials, twitter: e.target.value } })} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary" /></div>
                                    </div>
                                </>
                            )}
                            {(tab === 'image-events' || tab === 'interview-events') && (
                                <>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Cover Image</label>
                                        <div className="relative h-32 w-full rounded-lg border border-white/10 bg-black/20 overflow-hidden group cursor-pointer">
                                            {formData.coverImage ? <img src={formData.coverImage} className="w-full h-full object-cover" /> : <div className="flex items-center justify-center h-full text-gray-500"><Upload className="mr-2" /> Upload Cover</div>}
                                            <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => handleFileUpload(e.target.files![0], 'coverImage')} />
                                        </div>
                                    </div>
                                    <div><label className="block text-xs font-bold text-gray-500 uppercase mb-1">Title</label><input required type="text" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary" /></div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Date</label>
                                            <input
                                                type="date"
                                                value={formData.date}
                                                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                                className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary [color-scheme:dark]"
                                            />
                                        </div>
                                        {tab === 'image-events' && <div><label className="block text-xs font-bold text-gray-500 uppercase mb-1">Location</label><input type="text" value={formData.location} onChange={(e) => setFormData({ ...formData, location: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary" /></div>}
                                    </div>
                                    <div><label className="block text-xs font-bold text-gray-500 uppercase mb-1">Description</label><textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary h-24 resize-none" /></div>
                                </>
                            )}
                            {tab === 'users' && (
                                <div className="space-y-6">
                                    <div className="p-4 bg-white/5 rounded-xl border border-white/5">
                                        <label className="block text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">Email {editingId ? '(Read Only)' : ''}</label>
                                        {editingId ? (
                                            <div className="text-white font-bold">{formData.email}</div>
                                        ) : (
                                            <input
                                                type="email"
                                                required
                                                value={formData.email}
                                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                                className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary"
                                                placeholder="user@example.com"
                                            />
                                        )}
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Display Name</label>
                                        <input type="text" value={formData.name || ''} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none" />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Account Role</label>
                                            <select value={formData.role} onChange={(e) => setFormData({ ...formData, role: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none">
                                                <option value="Customer">Customer</option>
                                                <option value="Contributor">Contributor</option>
                                                <option value="Admin">Admin</option>
                                                <option value="Subject">Subject</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Credit Balance</label>
                                            <div className="relative">
                                                <Database className="absolute left-3 top-3.5 text-gray-500" size={16} />
                                                <input type="number" value={formData.credits} onChange={(e) => setFormData({ ...formData, credits: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg py-3 pl-10 pr-3 text-white focus:border-primary outline-none" />
                                            </div>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Account Status</label>
                                        <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none">
                                            <option value="Active">Active</option>
                                            <option value="Pending">Pending</option>
                                            <option value="Suspended">Suspended</option>
                                            <option value="Banned">Banned</option>
                                        </select>
                                    </div>
                                </div>
                            )}

                            <div className="flex gap-3 pt-4 border-t border-white/10">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-3 rounded-xl font-medium text-gray-400 hover:text-white hover:bg-white/5 transition-colors">Cancel</button>
                                <button type="submit" disabled={isUploading || !!uploadingField} className="flex-1 bg-primary hover:bg-green-500 text-black font-bold py-3 rounded-xl transition-colors flex items-center justify-center gap-2">{isUploading ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />} {isUploading ? 'Saving...' : 'Save Changes'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {isCreateSubjectModalOpen && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-center p-6 border-b border-white/10 bg-white/5 sticky top-0 backdrop-blur-md z-10">
                            <h2 className="text-lg font-bold text-white">Create New Person</h2>
                            <button onClick={() => setIsCreateSubjectModalOpen(false)} className="text-gray-400 hover:text-white"><X size={20} /></button>
                        </div>

                        <form onSubmit={handleSaveNewSubject} className="p-6 space-y-4">
                            <div className="flex items-center gap-4 mb-4">
                                <div className="w-20 h-20 rounded-full bg-white/5 border border-white/10 overflow-hidden relative group cursor-pointer">
                                    {newSubjectFormData.avatar ? <img src={newSubjectFormData.avatar} className="w-full h-full object-cover" /> : <div className="flex items-center justify-center w-full h-full text-gray-500"><UserIcon /></div>}
                                    <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => handleNewSubjectFileUpload(e.target.files![0], 'avatar')} />
                                </div>
                                <div className="flex-1">
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Name</label>
                                    <input required type="text" value={newSubjectFormData.name || ''} onChange={(e) => setNewSubjectFormData({ ...newSubjectFormData, name: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Role (Optional)</label>
                                <input type="text" value={newSubjectFormData.role || ''} onChange={(e) => setNewSubjectFormData({ ...newSubjectFormData, role: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary" placeholder="Leave blank normally" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Bio</label>
                                <textarea value={newSubjectFormData.bio || ''} onChange={(e) => setNewSubjectFormData({ ...newSubjectFormData, bio: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary h-24 resize-none" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Instagram</label>
                                    <input type="text" value={newSubjectFormData.socials?.instagram || ''} onChange={(e) => setNewSubjectFormData({ ...newSubjectFormData, socials: { ...newSubjectFormData.socials, instagram: e.target.value } })} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary" placeholder="@handle" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Twitter</label>
                                    <input type="text" value={newSubjectFormData.socials?.twitter || ''} onChange={(e) => setNewSubjectFormData({ ...newSubjectFormData, socials: { ...newSubjectFormData.socials, twitter: e.target.value } })} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white outline-none focus:border-primary" placeholder="@handle" />
                                </div>
                            </div>

                            <div className="flex gap-3 pt-4 border-t border-white/10">
                                <button type="button" onClick={() => setIsCreateSubjectModalOpen(false)} className="flex-1 py-3 rounded-xl font-medium text-gray-400 hover:text-white hover:bg-white/5 transition-colors">Cancel</button>
                                <button type="submit" disabled={isUploading || !!uploadingField} className="flex-1 bg-primary hover:bg-green-500 text-black font-bold py-3 rounded-xl transition-colors flex items-center justify-center gap-2">
                                    {isUploading ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />} 
                                    {isUploading ? 'Creating...' : 'Create Person'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {refModalSubject && (
                <ReferenceFacesModal
                    isOpen={!!refModalSubject}
                    onClose={() => setRefModalSubject(null)}
                    subject={refModalSubject}
                    onUpdateSubject={(updatedSubject) => {
                        setRefModalSubject(updatedSubject);
                        setters.setSubjects(prev => prev.map(s => s.id === updatedSubject.id ? updatedSubject : s));
                    }}
                    images={data.images}
                    events={data.events}
                />
            )}

            {isLiveScanModalOpen && (
                <LiveFaceDetectionModal
                    isOpen={isLiveScanModalOpen}
                    event={scanEventItem || (managedItem as Event)}
                    images={data.images}
                    subjects={data.subjects}
                    onClose={() => {
                        setIsLiveScanModalOpen(false);
                        setScanEventItem(null);
                    }}
                />
            )}
        </div>
    );
};
