
import React, { useState, useEffect, useMemo } from 'react';
import { X, Save, Upload, User, Instagram, Twitter, Linkedin, Check, Loader2, Image as ImageIcon, Eye, EyeOff, ArrowUp, ArrowDown } from 'lucide-react';
import { Subject, GalleryImage, GalleryVideo } from '../types';
import { DataService } from '../services/dataService';
import { uploadToFirebase } from '../services/firebase';
import { compressImage } from '../services/imageCompression';

interface EditSubjectModalProps {
    isOpen: boolean;
    subject: Subject | null;
    subjectImages?: GalleryImage[]; // Pass images for management
    onClose: () => void;
    onUpdate: (updatedSubject: Subject) => void;
}

export const EditSubjectModal: React.FC<EditSubjectModalProps> = ({ isOpen, subject, subjectImages = [], onClose, onUpdate }) => {
    const [formData, setFormData] = useState<Subject | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [activeTab, setActiveTab] = useState<'details' | 'media' | 'gallery'>('details');

    // Local media config for reordering/hiding
    const [localMediaConfig, setLocalMediaConfig] = useState<NonNullable<Subject['mediaConfig']>>({});

    const [fetchedAssets, setFetchedAssets] = useState<(GalleryImage | GalleryVideo)[]>([]);
    const [isLoadingImages, setIsLoadingImages] = useState(false);

    useEffect(() => {
        if (subject) {
            setFormData({ ...subject });
            setLocalMediaConfig(subject.mediaConfig || {});

            // Fetch comprehensive list of assets (images and videos) for this subject
            const loadAssets = async () => {
                setIsLoadingImages(true);
                try {
                    // 1. Fetch Images (Direct + Tagged)
                    const directImages = await DataService.getByField<GalleryImage>('images', 'subjectId', subject.id);
                    const taggedImages = await DataService.getByField<GalleryImage>('images', 'taggedSubjects', subject.id, 'array-contains');

                    // 2. Fetch Videos (Direct + Tagged)
                    const directVideos = await DataService.getByField<GalleryVideo>('videos', 'subjectId', subject.id);
                    const taggedVideos = await DataService.getByField<GalleryVideo>('videos', 'taggedSubjects', subject.id, 'array-contains');

                    // 3. Deduplicate and Merge
                    const map = new Map<string, GalleryImage | GalleryVideo>();

                    // Add props first (if any)
                    subjectImages.forEach(img => map.set(img.id, img));

                    // Add fetched items
                    directImages.forEach(img => map.set(img.id, img));
                    taggedImages.forEach(img => map.set(img.id, img));
                    directVideos.forEach(v => map.set(v.id, v));
                    taggedVideos.forEach(v => map.set(v.id, v));

                    setFetchedAssets(Array.from(map.values()));
                } catch (error) {
                    console.error("Failed to load subject assets for editor", error);
                } finally {
                    setIsLoadingImages(false);
                }
            };
            loadAssets();
        }
    }, [subject, isOpen]); // Re-run when subject/open changes (subjectImages is treated as initial/fallback)

    const managedAssets = useMemo(() => {
        // Use fetchedAssets which now contains merged result
        return [...fetchedAssets].sort((a, b) => {
            const orderA = localMediaConfig[a.id]?.order ?? 99999;
            const orderB = localMediaConfig[b.id]?.order ?? 99999;

            if (orderA !== orderB) return orderA - orderB;
            return b.createdAt - a.createdAt;
        });
    }, [fetchedAssets, localMediaConfig]);

    const toggleVisibility = (imageId: string) => {
        setLocalMediaConfig(prev => ({
            ...prev,
            [imageId]: {
                ...prev[imageId],
                isHidden: !prev[imageId]?.isHidden
            }
        }));
    };

    const moveImage = (index: number, direction: 'up' | 'down') => {
        if (index < 0 || index >= managedAssets.length) return;
        if (direction === 'up' && index === 0) return;
        if (direction === 'down' && index === managedAssets.length - 1) return;

        const newIndex = direction === 'up' ? index - 1 : index + 1;

        const itemA = managedAssets[index];
        const itemB = managedAssets[newIndex];

        setLocalMediaConfig(prev => ({
            ...prev,
            [itemA.id]: { ...prev[itemA.id], order: newIndex },
            [itemB.id]: { ...prev[itemB.id], order: index }
        }));
    };

    if (!isOpen || !formData) return null;

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);

        const finalData = {
            ...formData,
            mediaConfig: localMediaConfig
        };

        try {
            await DataService.update('subjects', finalData.id, finalData);
            onUpdate(finalData);
            onClose();
        } catch (error) {
            console.error("Update failed", error);
            alert("Failed to update profile.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, field: 'avatar' | 'coverImage') => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Optimistic UI preview
        const tempUrl = URL.createObjectURL(file);
        setFormData(prev => prev ? ({ ...prev, [field]: tempUrl }) : null);

        try {
            const compressed = await compressImage(file, { maxWidth: 1600 });
            const url = await uploadToFirebase(compressed.file, 'images');
            setFormData(prev => prev ? ({ ...prev, [field]: url }) : null);
        } catch (error) {
            console.error("Upload error", error);
            alert("Upload failed. Please try again.");
        }
    };

    // Preview data based on local changes
    const previewAssets = managedAssets.filter(asset => !localMediaConfig[asset.id]?.isHidden);

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 backdrop-blur-md p-2 sm:p-4 animate-fade-in">
            <div className="flex flex-col lg:flex-row w-full max-w-7xl h-[95vh] sm:h-[85vh] bg-surface border border-white/10 rounded-3xl overflow-hidden shadow-2xl relative">

                {/* CLOSE BUTTON */}
                <button onClick={onClose} className="absolute top-4 right-4 z-50 p-2 bg-black/50 hover:bg-white/10 text-white rounded-full transition-colors border border-white/10 backdrop-blur-md" aria-label="Close modal">
                    <X size={20} />
                </button>

                {/* LEFT COLUMN: EDITOR */}
                <div className="w-full lg:w-5/12 bg-black/20 border-r border-white/5 flex flex-col h-full overflow-hidden">
                    <div className="p-6 sm:p-8 border-b border-white/5">
                        <h2 className="text-2xl font-black text-white tracking-tighter">Profile Management</h2>
                        <div className="flex gap-4 mt-6 text-xs font-bold uppercase tracking-widest">
                            <button
                                onClick={() => setActiveTab('details')}
                                className={`pb-2 border-b-2 transition-colors ${activeTab === 'details' ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
                            >
                                Description
                            </button>
                            <button
                                onClick={() => setActiveTab('media')}
                                className={`pb-2 border-b-2 transition-colors ${activeTab === 'media' ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
                            >
                                Branding
                            </button>
                            <button
                                onClick={() => setActiveTab('gallery')}
                                className={`pb-2 border-b-2 transition-colors ${activeTab === 'gallery' ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
                            >
                                Gallery Order
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-6 sm:p-8 custom-scrollbar bg-black/40">
                        <form id="edit-profile-form" onSubmit={handleSave} className="space-y-8">
                            {activeTab === 'details' && (
                                <div className="space-y-6 animate-fade-in">
                                    <div>
                                        <label className="block text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] mb-2">Display Name</label>
                                        <input id="subject-name" name="name" type="text" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-white focus:border-primary outline-none transition-colors shadow-inner" placeholder="Your Name" />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] mb-2">Professional Role</label>
                                        <input id="subject-role" name="role" type="text" value={formData.role} onChange={e => setFormData({ ...formData, role: e.target.value })} className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-white focus:border-primary outline-none transition-colors shadow-inner" placeholder="e.g. Creator, Journalist, Subject" />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] mb-2">Biography</label>
                                        <textarea id="subject-bio" name="bio" value={formData.bio} onChange={e => setFormData({ ...formData, bio: e.target.value })} className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-white focus:border-primary outline-none h-32 resize-none transition-colors shadow-inner" placeholder="Tell your story..." />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] mb-4">Social Handles</label>
                                        <div className="space-y-3">
                                            <div className="flex items-center gap-4 bg-white/5 p-1 pr-4 rounded-xl border border-white/5 group focus-within:border-primary/50 transition-colors">
                                                <div className="w-10 h-10 rounded-lg bg-gradient-to-tr from-purple-500 to-pink-500 flex items-center justify-center text-white"><Instagram size={20} /></div>
                                                <input id="social-insta" name="instagram" type="text" placeholder="Instagram handle" value={formData.socials.instagram || ''} onChange={e => setFormData({ ...formData, socials: { ...formData.socials, instagram: e.target.value } })} className="flex-1 bg-transparent border-none text-sm text-white focus:ring-0 outline-none" />
                                            </div>
                                            <div className="flex items-center gap-4 bg-white/5 p-1 pr-4 rounded-xl border border-white/5 focus-within:border-blue-400/50 transition-colors">
                                                <div className="w-10 h-10 rounded-lg bg-black flex items-center justify-center text-white font-bold border border-white/10">𝕏</div>
                                                <input id="social-twitter" name="twitter" type="text" placeholder="Twitter/X handle" value={formData.socials.twitter || ''} onChange={e => setFormData({ ...formData, socials: { ...formData.socials, twitter: e.target.value } })} className="flex-1 bg-transparent border-none text-sm text-white focus:ring-0 outline-none" />
                                            </div>
                                            <div className="flex items-center gap-4 bg-white/5 p-1 pr-4 rounded-xl border border-white/5 focus-within:border-blue-600/50 transition-colors">
                                                <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center text-white"><Linkedin size={20} /></div>
                                                <input id="social-linkedin" name="linkedin" type="text" placeholder="LinkedIn URL" value={formData.socials.linkedin || ''} onChange={e => setFormData({ ...formData, socials: { ...formData.socials, linkedin: e.target.value } })} className="flex-1 bg-transparent border-none text-sm text-white focus:ring-0 outline-none" />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'media' && (
                                <div className="space-y-10 animate-fade-in">
                                    <div>
                                        <label className="block text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] mb-4">Profile Avatar</label>
                                        <div className="flex items-center gap-6">
                                            <div className="w-24 h-24 rounded-3xl bg-white/5 border border-white/10 overflow-hidden relative group shadow-2xl">
                                                {formData.avatar ? <img src={formData.avatar} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-gray-500"><User size={32} /></div>}
                                            </div>
                                            <label className="flex-1 bg-primary hover:bg-green-500 text-black px-6 py-3 rounded-xl cursor-pointer transition-all text-sm font-black flex items-center justify-center gap-2 shadow-lg shadow-primary/20 uppercase tracking-widest">
                                                <Upload size={16} /> Choose Image
                                                <input type="file" className="hidden" accept="image/*" onChange={e => handleFileUpload(e, 'avatar')} />
                                            </label>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] mb-4">Header Background</label>
                                        <div className="relative w-full h-48 rounded-3xl bg-white/5 overflow-hidden border border-white/10 group shadow-inner">
                                            {formData.coverImage && <img src={formData.coverImage} className="w-full h-full object-cover opacity-60" />}
                                            <label className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer backdrop-blur-sm">
                                                <div className="bg-white/10 p-4 rounded-full mb-2"><ImageIcon size={32} className="text-white" /></div>
                                                <span className="text-white text-xs font-black uppercase tracking-widest">Update Background</span>
                                                <input type="file" className="hidden" accept="image/*" onChange={e => handleFileUpload(e, 'coverImage')} />
                                            </label>
                                        </div>
                                        <p className="mt-3 text-[10px] text-gray-500 italic">High-resolution landscape images work best for profile headers.</p>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'gallery' && (
                                <div className="space-y-4 animate-fade-in">
                                    <div className="p-4 bg-primary/10 border border-primary/20 rounded-xl mb-6">
                                        <p className="text-primary text-[10px] font-black uppercase tracking-widest flex items-center gap-2"><ImageIcon size={14} /> Organization Tip</p>
                                        <p className="text-gray-300 text-xs mt-1">Use the arrows to reorder how images appear. Use the eye to hide assets without deleting them.</p>
                                    </div>

                                    {managedAssets.length === 0 ? (
                                        <div className="text-center py-20 text-gray-500 bg-white/5 rounded-2xl border border-dashed border-white/10">
                                            <ImageIcon size={48} className="mx-auto opacity-10 mb-4" />
                                            <p className="text-sm">No assets are tagged with your profile yet.</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            {managedAssets.map((asset, index) => {
                                                const isHidden = localMediaConfig[asset.id]?.isHidden;
                                                const isVideo = 'duration' in asset;
                                                return (
                                                    <div key={asset.id} className={`flex items-center gap-4 p-4 rounded-2xl border transition-all ${isHidden ? 'bg-white/5 border-white/5 opacity-50 grayscale' : 'bg-white/5 border-white/10 hover:border-primary/30'}`}>
                                                        <div className="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 bg-black border border-white/10 shadow-lg relative">
                                                            {isVideo ? (
                                                                <>
                                                                    <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                                                                        <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm">
                                                                            <div className="w-0 h-0 border-t-[4px] border-t-transparent border-l-[6px] border-l-white border-b-[4px] border-b-transparent ml-0.5"></div>
                                                                        </div>
                                                                    </div>
                                                                    <video src={asset.url} className="w-full h-full object-cover" muted loop playsInline />
                                                                </>
                                                            ) : (
                                                                <img src={asset.optimizedUrl || asset.url} className="w-full h-full object-cover" />
                                                            )}
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-center gap-2">
                                                                <div className="text-sm font-bold text-white truncate">{asset.title}</div>
                                                                {isVideo && <span className="text-[9px] font-black bg-purple-500 text-black px-1.5 py-0.5 rounded uppercase tracking-wider">Video</span>}
                                                            </div>
                                                            <div className="text-[10px] text-gray-500 font-mono mt-0.5">
                                                                {isVideo ? (asset as GalleryVideo).duration : `${asset.width}x${asset.height}`}
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <div className="flex flex-col">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => moveImage(index, 'up')}
                                                                    disabled={index === 0}
                                                                    className="p-1 hover:bg-white/10 rounded-md text-gray-400 hover:text-white disabled:opacity-0 transition-colors"
                                                                    aria-label="Move asset up"
                                                                >
                                                                    <ArrowUp size={16} />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => moveImage(index, 'down')}
                                                                    disabled={index === managedAssets.length - 1}
                                                                    className="p-1 hover:bg-white/10 rounded-md text-gray-400 hover:text-white disabled:opacity-0 transition-colors"
                                                                    aria-label="Move asset down"
                                                                >
                                                                    <ArrowDown size={16} />
                                                                </button>
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => toggleVisibility(asset.id)}
                                                                className={`p-3 rounded-xl transition-all ${isHidden ? 'bg-red-500 text-white shadow-lg shadow-red-500/20' : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'}`}
                                                                aria-label={isHidden ? "Show on public profile" : "Hide from public profile"}
                                                                title={isHidden ? "Show on public profile" : "Hide from public profile"}
                                                            >
                                                                {isHidden ? <EyeOff size={18} /> : <Eye size={18} />}
                                                            </button>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            )}
                        </form>
                    </div>

                    <div className="p-6 sm:p-8 border-t border-white/5 bg-black/60 backdrop-blur-xl">
                        <button
                            type="submit"
                            form="edit-profile-form"
                            disabled={isSaving}
                            className="w-full bg-primary hover:bg-green-500 text-black font-black py-4 rounded-2xl transition-all shadow-xl shadow-primary/20 flex items-center justify-center gap-3 uppercase tracking-[0.2em] text-xs"
                        >
                            {isSaving ? <Loader2 className="animate-spin" size={18} /> : <Check size={18} />}
                            {isSaving ? 'Updating Profile...' : 'Sync Changes'}
                        </button>
                    </div>
                </div>

                {/* RIGHT COLUMN: LIVE PREVIEW (IMMERSIVE) */}
                <div className="hidden lg:flex w-7/12 bg-[#050505] relative overflow-hidden flex-col border-l border-white/5">
                    <div className="absolute top-6 left-6 z-50">
                        <div className="bg-black/80 backdrop-blur-2xl border border-white/10 text-white text-[10px] font-black px-4 py-2 rounded-full uppercase tracking-widest shadow-2xl flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                            Real-time Public Preview
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto custom-scrollbar relative">
                        {/* Background Branding */}
                        <div className="h-[400px] w-full relative">
                            {formData.coverImage ? (
                                <>
                                    <img src={formData.coverImage} className="w-full h-full object-cover transition-opacity duration-1000" />
                                    <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/40 to-background"></div>
                                </>
                            ) : (
                                <div className="w-full h-full bg-gradient-to-b from-[#1a1a1a] to-background" />
                            )}
                        </div>

                        <div className="px-12 -mt-24 relative z-10 pb-32">
                            <div className="w-44 h-44 rounded-[3rem] bg-surface shadow-[0_20px_50px_rgba(0,0,0,0.5)] border-4 border-white/5 overflow-hidden mb-8 transform transition-transform duration-500 hover:scale-105">
                                {formData.avatar ? (
                                    <img src={formData.avatar} className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center bg-white/5 text-5xl font-black text-white/20">{formData.name?.[0] || 'P'}</div>
                                )}
                            </div>

                            <h1 className="text-6xl font-black text-white mb-3 tracking-tighter leading-tight drop-shadow-2xl">{formData.name || 'Your Profile Name'}</h1>
                            <div className="flex items-center gap-4 mb-8">
                                <span className="bg-primary/10 text-primary border border-primary/20 px-5 py-2 rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg">
                                    {formData.role || 'Professional Role'}
                                </span>
                                {formData.isClaimed && (
                                    <span className="flex items-center gap-2 text-green-400 text-[10px] font-black uppercase tracking-widest">
                                        <Check size={14} /> Verified
                                    </span>
                                )}
                            </div>

                            <p className="text-gray-400 text-xl leading-relaxed max-w-2xl font-light mb-10 drop-shadow-lg italic">
                                {formData.bio || 'Enter your biography in the editor to see it here...'}
                            </p>

                            <div className="flex gap-6 opacity-60 mb-16 grayscale hover:grayscale-0 transition-all duration-500">
                                {formData.socials.instagram && <div className="flex items-center gap-2 text-sm text-white font-bold"><Instagram size={18} /> {formData.socials.instagram}</div>}
                                {formData.socials.twitter && <div className="flex items-center gap-2 text-sm text-white font-bold">𝕏 {formData.socials.twitter}</div>}
                            </div>

                            {/* Preview Content Grid */}
                            <div className="border-t border-white/10 pt-12">
                                <h3 className="text-white font-black text-sm uppercase tracking-[0.2em] mb-8 flex items-center gap-3">
                                    <ImageIcon size={20} className="text-primary" /> Curated Assets ({previewAssets.length})
                                </h3>
                                <div className="columns-2 sm:columns-3 gap-6">
                                    {previewAssets.length > 0 ? previewAssets.map(asset => {
                                        const isVideo = 'duration' in asset;
                                        return (
                                            <div key={asset.id} className="break-inside-avoid mb-6 rounded-2xl overflow-hidden bg-white/5 border border-white/5 shadow-2xl transition-transform duration-500 hover:scale-[1.02] cursor-default relative">
                                                {isVideo ? (
                                                    <>
                                                        <div className="absolute inset-0 flex items-center justify-center bg-black/40 z-10">
                                                            <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm">
                                                                <div className="w-0 h-0 border-t-[5px] border-t-transparent border-l-[8px] border-l-white border-b-[5px] border-b-transparent ml-0.5"></div>
                                                            </div>
                                                        </div>
                                                        <video src={asset.url} className="w-full h-auto" muted loop playsInline />
                                                    </>
                                                ) : (
                                                    <img src={asset.optimizedUrl || asset.url} className="w-full h-auto" loading="lazy" />
                                                )}
                                            </div>
                                        );
                                    }) : (
                                        <div className="col-span-full py-12 text-center text-gray-700 italic text-sm">
                                            Gallery is currently hidden or empty.
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
};
