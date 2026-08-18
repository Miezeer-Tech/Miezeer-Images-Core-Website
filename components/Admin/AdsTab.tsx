
import React, { useState, useRef } from 'react';
import { Campaign, Collection, Event, GalleryImage } from '../../types';
import { PlayCircle, PauseCircle, Plus, X, Save, Trash2, Edit2, Calendar, DollarSign, MousePointer, Eye, Link, Video, Image as ImageIcon, Youtube, Upload, MapPin, TrendingUp, AlertCircle, Loader2, Target, Search } from 'lucide-react';
import { DataService } from '../../services/dataService';
import { uploadToFirebase } from '../../services/firebase';
import { compressImage } from '../../services/imageCompression';

interface AdsTabProps {
    campaigns: Campaign[];
    setCampaigns: (campaigns: Campaign[]) => void;
    collections: Collection[];
    events: Event[];
    images: GalleryImage[];
}

export const AdsTab: React.FC<AdsTabProps> = ({ campaigns, setCampaigns, collections, events, images }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [isUploading, setIsUploading] = useState(false);

    // Search state for Image targeting and exclusions
    const [imageSearch, setImageSearch] = useState('');
    const [exclusionSearch, setExclusionSearch] = useState('');
    const [exclusionType, setExclusionType] = useState<'Event' | 'Collection' | 'Image'>('Event');

    // Form State
    const [formData, setFormData] = useState<Partial<Campaign>>({
        name: '',
        status: 'Draft',
        placementContext: 'Site',
        placementId: '',
        adType: 'Image',
        sourceType: 'Upload',
        mediaUrl: '',
        adCode: '',
        adTitle: '',
        adLink: '',
        adCTA: 'Learn More',
        duration: 10,
        budget: 1000,
        startDate: '',
        endDate: '',
        spent: 0,
        impressions: 0,
        clicks: 0,
        locationStats: {},
        excludedIds: []
    });

    const resetForm = () => {
        setFormData({
            name: '',
            status: 'Draft',
            placementContext: 'Site',
            placementId: '',
            adType: 'Image',
            sourceType: 'Upload',
            mediaUrl: '',
            adCode: '',
            adTitle: '',
            adLink: '',
            adCTA: 'Learn More',
            duration: 10,
            budget: 1000,
            startDate: '',
            endDate: '',
            locationStats: {},
            excludedIds: []
        });
        setEditingId(null);
        setSelectedFile(null);
        setImageSearch('');
        setExclusionSearch('');
    };

    const handleOpenModal = (campaign?: Campaign) => {
        if (campaign) {
            setEditingId(campaign.id);
            setFormData(campaign);
            setSelectedFile(null);

            // Pre-fill search if image targeting
            if (campaign.placementContext === 'Image' && campaign.placementId) {
                const img = images.find(i => i.id === campaign.placementId);
                if (img) setImageSearch(img.title);
            }
        } else {
            resetForm();
        }
        setIsModalOpen(true);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsUploading(true);

        try {
            let finalUrl = formData.mediaUrl || '';

            // 1. Upload file if selected
            if (selectedFile && formData.sourceType === 'Upload') {
                try {
                    const bucket = formData.adType === 'Video' ? 'videos' : 'images';

                    // TRANSFORM: Compress if Image
                    let fileToUpload = selectedFile;
                    if (bucket === 'images' && selectedFile.type.startsWith('image/')) {
                        const compressed = await compressImage(selectedFile, { maxWidth: 1200, outputFormat: 'image/webp' });
                        fileToUpload = compressed.file;
                    }

                    finalUrl = await uploadToFirebase(fileToUpload, bucket);
                } catch (err: any) {
                    console.error("Upload failed:", err);
                    alert("Failed to upload file. Please try again.");
                    setIsUploading(false);
                    return;
                }
            }

            const payload = {
                ...formData,
                mediaUrl: finalUrl
            };

            // 2. Save Data
            if (editingId) {
                await DataService.update('campaigns', editingId, payload);
                setCampaigns(campaigns.map(c => c.id === editingId ? { ...c, ...payload } as Campaign : c));
            } else {
                const created = await DataService.create('campaigns', payload);
                if (created) {
                    setCampaigns([created as Campaign, ...campaigns]);
                } else {
                    throw new Error("Failed to create campaign record.");
                }
            }
            setIsModalOpen(false);
            resetForm();
        } catch (error) {
            console.error("Failed to save campaign", error);
            alert("Failed to save. Check console for details.");
        } finally {
            setIsUploading(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (window.confirm("Are you sure you want to delete this campaign?")) {
            await DataService.delete('campaigns', id);
            setCampaigns(campaigns.filter(c => c.id !== id));
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // 300MB Limit
        if (file.size > 300 * 1024 * 1024) {
            alert(`File is too large. Max 300MB.`);
            return;
        }

        const objectUrl = URL.createObjectURL(file);
        setSelectedFile(file);
        setFormData({ ...formData, mediaUrl: objectUrl });
    };

    const toggleStatus = async (id: string) => {
        const campaign = campaigns.find(c => c.id === id);
        if (!campaign) return;

        let newStatus: Campaign['status'] = 'Active';
        if (campaign.status === 'Active') newStatus = 'Paused';

        await DataService.update('campaigns', id, { status: newStatus });
        setCampaigns(campaigns.map(c => c.id === id ? { ...c, status: newStatus } : c));
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'Active': return 'bg-green-500/10 text-green-400 border-green-500/20';
            case 'Draft': return 'bg-gray-500/10 text-gray-400 border-gray-500/20';
            case 'Paused': return 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20';
            case 'Completed': return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
            default: return 'bg-gray-500/10 text-gray-400';
        }
    };

    const getTargetName = (camp: Campaign) => {
        if (camp.placementContext === 'Site') return 'Entire Site';

        if (camp.placementContext === 'Collection') {
            const col = collections.find(c => c.id === camp.placementId);
            return col ? `Collection: ${col.title}` : 'Unknown Collection';
        }

        if (camp.placementContext === 'Event') {
            const evt = events.find(e => e.id === camp.placementId);
            return evt ? `Event: ${evt.title}` : 'Unknown Event';
        }

        if (camp.placementContext === 'Image') {
            const img = images.find(i => i.id === camp.placementId);
            return img ? `Image: ${img.title}` : 'Specific Image';
        }

        return 'Unknown Target';
    };

    const getYouTubeEmbedUrl = (url: string) => {
        try {
            let videoId = '';
            if (url.includes('youtube.com/watch?v=')) {
                videoId = url.split('v=')[1].split('&')[0];
            } else if (url.includes('youtu.be/')) {
                videoId = url.split('youtu.be/')[1];
            }
            if (videoId) {
                return `https://www.youtube.com/embed/${videoId}`;
            }
        } catch (e) { return ''; }
        return '';
    };

    const calculateCTR = (clicks: number, impressions: number) => {
        if (impressions === 0) return '0.00%';
        return ((clicks / impressions) * 100).toFixed(2) + '%';
    };

    const getTopLocation = (stats?: Record<string, number>) => {
        if (!stats || Object.keys(stats).length === 0) return 'N/A';
        return Object.entries(stats).reduce((a, b) => a[1] > b[1] ? a : b)[0];
    };

    const filteredImagesForTargeting = images.filter(img => img.title.toLowerCase().includes(imageSearch.toLowerCase())).slice(0, 5);

    return (
        <div className="space-y-6 animate-fade-in relative">
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="text-2xl font-bold text-white">Ad Campaigns</h3>
                    <p className="text-gray-400 text-sm">Manage video and display advertising across the platform.</p>
                </div>
                <button
                    onClick={() => handleOpenModal()}
                    className="bg-primary hover:bg-green-500 text-black font-bold px-6 py-2 rounded-xl flex items-center gap-2 transition-colors shadow-lg shadow-primary/20"
                >
                    <Plus size={18} /> New Campaign
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {campaigns.map(camp => (
                    <div key={camp.id} className="bg-surface border border-white/5 rounded-2xl p-6 hover:border-white/20 transition-all group relative overflow-hidden flex flex-col">
                        {/* Type Indicator */}
                        <div className="absolute top-0 right-0 p-3">
                            {camp.adType === 'Video' ? (
                                <div className="bg-red-500/20 text-red-400 p-2 rounded-lg"><Video size={16} /></div>
                            ) : (
                                <div className="bg-blue-500/20 text-blue-400 p-2 rounded-lg"><ImageIcon size={16} /></div>
                            )}
                        </div>

                        <div className="flex justify-between items-start mb-4">
                            <div className={`px-3 py-1 rounded-full text-xs font-bold border uppercase tracking-wider ${getStatusColor(camp.status)}`}>
                                {camp.status}
                            </div>
                        </div>

                        <h4 className="text-xl font-bold text-white mb-1 line-clamp-1">{camp.name}</h4>
                        <div className="flex flex-col gap-1 mb-6 border-b border-white/5 pb-4">
                            <p className="text-xs text-gray-400 flex items-center gap-1.5">
                                <Calendar size={12} /> {camp.startDate} — {camp.endDate}
                            </p>
                            <p className="text-xs text-primary flex items-center gap-1.5">
                                <Target size={12} /> Target: {getTargetName(camp)}
                            </p>
                        </div>

                        {/* Metrics Grid */}
                        <div className="grid grid-cols-4 gap-2 mb-6">
                            <div className="bg-white/5 p-3 rounded-lg text-center">
                                <span className="block text-gray-500 text-[10px] uppercase font-bold mb-1">Views</span>
                                <span className="text-white font-bold text-sm">{(camp.impressions || 0).toLocaleString()}</span>
                            </div>
                            <div className="bg-white/5 p-3 rounded-lg text-center">
                                <span className="block text-gray-500 text-[10px] uppercase font-bold mb-1">Clicks</span>
                                <span className="text-white font-bold text-sm">{(camp.clicks || 0).toLocaleString()}</span>
                            </div>
                            <div className="bg-white/5 p-3 rounded-lg text-center border border-white/5">
                                <span className="block text-gray-500 text-[10px] uppercase font-bold mb-1 flex items-center justify-center gap-1"><TrendingUp size={10} /> CTR</span>
                                <span className="text-green-400 font-bold text-sm">{calculateCTR(camp.clicks, camp.impressions)}</span>
                            </div>
                            <div className="bg-white/5 p-3 rounded-lg text-center border border-white/5">
                                <span className="block text-gray-500 text-[10px] uppercase font-bold mb-1 flex items-center justify-center gap-1"><MapPin size={10} /> Loc</span>
                                <span className="text-blue-400 font-bold text-sm">{getTopLocation(camp.locationStats)}</span>
                            </div>
                        </div>

                        <div className="mt-auto flex gap-2">
                            <button
                                onClick={() => handleOpenModal(camp)}
                                className="flex-1 bg-white/5 hover:bg-white/10 border border-white/10 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
                            >
                                <Edit2 size={14} /> Edit
                            </button>
                            <button
                                onClick={() => handleDelete(camp.id)}
                                className="px-4 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 rounded-xl transition-colors"
                                aria-label="Delete Campaign"
                            >
                                <Trash2 size={18} />
                            </button>
                            {camp.status === 'Active' ? (
                                <button
                                    onClick={() => toggleStatus(camp.id)}
                                    className="px-4 bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-500 border border-yellow-500/20 rounded-xl transition-colors"
                                    title="Pause Campaign"
                                    aria-label="Pause Campaign"
                                >
                                    <PauseCircle size={20} />
                                </button>
                            ) : (
                                <button
                                    onClick={() => toggleStatus(camp.id)}
                                    className="px-4 bg-green-500/10 hover:bg-green-500/20 text-green-500 border border-green-500/20 rounded-xl transition-colors"
                                    title="Activate Campaign"
                                    aria-label="Activate Campaign"
                                >
                                    <PlayCircle size={20} />
                                </button>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            {/* Edit/Create Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-center p-6 border-b border-white/10 bg-white/5 sticky top-0 z-10 backdrop-blur-md">
                            <h2 className="text-lg font-bold text-white">
                                {editingId ? 'Edit Campaign' : 'New Campaign'}
                            </h2>
                            <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-white" aria-label="Close modal">
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSave} className="p-6 space-y-6">
                            {/* Basics */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="col-span-2">
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Campaign Name</label>
                                    <input type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none" placeholder="e.g. Summer Sale" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Status</label>
                                    <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value as any })} className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none">
                                        <option value="Draft">Draft</option>
                                        <option value="Active">Active</option>
                                        <option value="Paused">Paused</option>
                                        <option value="Completed">Completed</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Targeting Type</label>
                                    <select
                                        value={formData.placementContext}
                                        onChange={(e) => {
                                            setFormData({
                                                ...formData,
                                                placementContext: e.target.value as any,
                                                placementId: '' // Reset ID on context change
                                            });
                                            setImageSearch('');
                                        }}
                                        className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none"
                                    >
                                        <option value="Site">Run of Site (All)</option>
                                        <option value="Collection">Specific Collection</option>
                                        <option value="Event">Specific Event</option>
                                        <option value="Image">Specific Image</option>
                                    </select>
                                </div>

                                {/* Dynamic Placement Selector */}
                                {formData.placementContext !== 'Site' && (
                                    <div className="col-span-2 bg-white/5 p-4 rounded-xl border border-white/10">
                                        <label className="block text-xs font-bold text-primary uppercase mb-2">
                                            Select {formData.placementContext}
                                        </label>

                                        {formData.placementContext === 'Collection' && (
                                            <select
                                                value={formData.placementId || ''}
                                                onChange={(e) => setFormData({ ...formData, placementId: e.target.value })}
                                                className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none"
                                            >
                                                <option value="">-- Choose Collection --</option>
                                                {collections.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                                            </select>
                                        )}

                                        {formData.placementContext === 'Event' && (
                                            <select
                                                value={formData.placementId || ''}
                                                onChange={(e) => setFormData({ ...formData, placementId: e.target.value })}
                                                className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none"
                                            >
                                                <option value="">-- Choose Event --</option>
                                                {events.map(e => <option key={e.id} value={e.id}>{e.title}</option>)}
                                            </select>
                                        )}

                                        {formData.placementContext === 'Image' && (
                                            <div className="relative">
                                                <div className="flex items-center gap-2 mb-2">
                                                    <Search size={16} className="text-gray-500" />
                                                    <input
                                                        type="text"
                                                        placeholder="Search image by title..."
                                                        value={imageSearch}
                                                        onChange={(e) => setImageSearch(e.target.value)}
                                                        className="flex-1 bg-black/40 border border-white/10 rounded-lg p-2 text-white focus:border-primary outline-none text-sm"
                                                    />
                                                </div>
                                                {imageSearch && !formData.placementId && (
                                                    <div className="absolute z-10 w-full bg-black border border-white/10 rounded-lg max-h-40 overflow-y-auto mt-1 shadow-xl">
                                                        {filteredImagesForTargeting.length > 0 ? filteredImagesForTargeting.map(img => (
                                                            <div
                                                                key={img.id}
                                                                onClick={() => {
                                                                    setFormData({ ...formData, placementId: img.id });
                                                                    setImageSearch(img.title);
                                                                }}
                                                                className="flex items-center gap-3 p-2 hover:bg-white/10 cursor-pointer"
                                                            >
                                                                <img src={img.optimizedUrl || img.url} className="w-8 h-8 object-cover rounded" />
                                                                <div className="truncate text-xs">{img.title}</div>
                                                            </div>
                                                        )) : (
                                                            <div className="p-2 text-xs text-gray-500">No matches found.</div>
                                                        )}
                                                    </div>
                                                )}
                                                {formData.placementId && (
                                                    <div className="flex items-center justify-between bg-primary/10 border border-primary/30 p-2 rounded-lg">
                                                        <span className="text-xs text-primary font-bold truncate flex-1">
                                                            ID: {formData.placementId}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setFormData({ ...formData, placementId: '' });
                                                                setImageSearch('');
                                                            }}
                                                            className="text-primary hover:text-white"
                                                            aria-label="Remove image targeting"
                                                        >
                                                            <X size={14} />
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Exclusions Section */}
                            <div className="p-4 bg-red-500/5 rounded-xl border border-red-500/10 space-y-4">
                                <div className="flex justify-between items-center">
                                    <label className="block text-xs font-bold text-red-400 uppercase">Exclusions</label>
                                    <span className="text-[10px] text-gray-500 uppercase font-medium">Exclude specific areas</span>
                                </div>

                                <div className="space-y-3">
                                    <div className="flex gap-2">
                                        <select
                                            value={exclusionType}
                                            onChange={(e) => setExclusionType(e.target.value as any)}
                                            className="bg-black/40 border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-red-500/50"
                                        >
                                            <option value="Event">Event</option>
                                            <option value="Collection">Collection</option>
                                            <option value="Image">Image</option>
                                        </select>
                                        <div className="relative flex-1">
                                            <Search size={14} className="absolute left-3 top-2.5 text-gray-500" />
                                            <input
                                                type="text"
                                                placeholder={`Search ${exclusionType.toLowerCase()} to exclude...`}
                                                value={exclusionSearch}
                                                onChange={(e) => setExclusionSearch(e.target.value)}
                                                className="w-full bg-black/40 border border-white/10 rounded-lg py-2 pl-9 pr-3 text-xs text-white outline-none focus:border-red-500/50"
                                            />

                                            {/* Exclusion Search Results */}
                                            {exclusionSearch && (
                                                <div className="absolute z-20 w-full bg-black border border-white/10 rounded-lg max-h-40 overflow-y-auto mt-1 shadow-2xl">
                                                    {exclusionType === 'Event' && events.filter(e => e.title.toLowerCase().includes(exclusionSearch.toLowerCase())).map(e => (
                                                        <div key={e.id} onClick={() => {
                                                            if (!formData.excludedIds?.includes(e.id)) {
                                                                setFormData({ ...formData, excludedIds: [...(formData.excludedIds || []), e.id] });
                                                            }
                                                            setExclusionSearch('');
                                                        }} className="p-2 hover:bg-white/10 cursor-pointer text-xs flex justify-between">
                                                            <span>{e.title}</span>
                                                            <span className="text-gray-500">Event</span>
                                                        </div>
                                                    ))}
                                                    {exclusionType === 'Collection' && collections.filter(c => c.title.toLowerCase().includes(exclusionSearch.toLowerCase())).map(c => (
                                                        <div key={c.id} onClick={() => {
                                                            if (!formData.excludedIds?.includes(c.id)) {
                                                                setFormData({ ...formData, excludedIds: [...(formData.excludedIds || []), c.id] });
                                                            }
                                                            setExclusionSearch('');
                                                        }} className="p-2 hover:bg-white/10 cursor-pointer text-xs flex justify-between">
                                                            <span>{c.title}</span>
                                                            <span className="text-gray-500">Coll</span>
                                                        </div>
                                                    ))}
                                                    {exclusionType === 'Image' && images.filter(i => i.title.toLowerCase().includes(exclusionSearch.toLowerCase())).map(i => (
                                                        <div key={i.id} onClick={() => {
                                                            if (!formData.excludedIds?.includes(i.id)) {
                                                                setFormData({ ...formData, excludedIds: [...(formData.excludedIds || []), i.id] });
                                                            }
                                                            setExclusionSearch('');
                                                        }} className="p-2 hover:bg-white/10 cursor-pointer text-xs flex items-center gap-2">
                                                            <img src={i.optimizedUrl || i.url} className="w-5 h-5 object-cover rounded" />
                                                            <span className="truncate flex-1">{i.title}</span>
                                                            <span className="text-gray-500">Img</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* List of active exclusions */}
                                    <div className="flex flex-wrap gap-2">
                                        {formData.excludedIds && formData.excludedIds.length > 0 ? formData.excludedIds.map(exId => {
                                            // Find what it is
                                            const evt = events.find(e => e.id === exId);
                                            const col = collections.find(c => c.id === exId);
                                            const img = images.find(i => i.id === exId);
                                            const label = evt?.title || col?.title || img?.title || exId;

                                            return (
                                                <div key={exId} className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 px-2 py-1 rounded text-[10px] text-red-400 font-bold">
                                                    <span>{label}</span>
                                                    <button type="button" onClick={() => setFormData({ ...formData, excludedIds: (formData.excludedIds || []).filter(id => id !== exId) })} className="hover:text-white">
                                                        <X size={10} />
                                                    </button>
                                                </div>
                                            );
                                        }) : (
                                            <div className="text-[10px] text-gray-500 italic">No exclusions set.</div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Creative Config */}
                            <div className="p-4 bg-white/5 rounded-xl border border-white/10 space-y-4">
                                <h4 className="font-bold text-white text-sm border-b border-white/10 pb-2 mb-2">Ad Creative</h4>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Ad Type</label>
                                        <div className="flex gap-2">
                                            <button type="button" onClick={() => setFormData({ ...formData, adType: 'Image' })} className={`flex-1 py-2 rounded-lg border text-sm font-medium ${formData.adType === 'Image' ? 'bg-primary text-black border-primary' : 'bg-transparent text-gray-400 border-white/10'}`}>Image</button>
                                            <button type="button" onClick={() => setFormData({ ...formData, adType: 'Video' })} className={`flex-1 py-2 rounded-lg border text-sm font-medium ${formData.adType === 'Video' ? 'bg-primary text-black border-primary' : 'bg-transparent text-gray-400 border-white/10'}`}>Video</button>
                                            <button type="button" onClick={() => setFormData({ ...formData, adType: 'Google' })} className={`flex-1 py-2 rounded-lg border text-sm font-medium ${formData.adType === 'Google' ? 'bg-primary text-black border-primary' : 'bg-transparent text-gray-400 border-white/10'}`}>Google</button>
                                        </div>
                                    </div>
                                    {formData.adType === 'Video' && (
                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Video Source</label>
                                            <div className="flex gap-2">
                                                <button type="button" onClick={() => setFormData({ ...formData, sourceType: 'Upload' })} className={`flex-1 py-2 rounded-lg border text-sm font-medium ${formData.sourceType === 'Upload' ? 'bg-white/20 text-white border-white/30' : 'bg-transparent text-gray-400 border-white/10'}`}>File Upload</button>
                                                <button type="button" onClick={() => setFormData({ ...formData, sourceType: 'YouTube' })} className={`flex-1 py-2 rounded-lg border text-sm font-medium ${formData.sourceType === 'YouTube' ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-transparent text-gray-400 border-white/10'}`}>YouTube</button>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">
                                        {formData.adType === 'Google' ? 'Google Ad Code' : formData.adType === 'Image' ? 'Image Source' : formData.sourceType === 'YouTube' ? 'YouTube Link' : 'Video File'}
                                    </label>

                                    {/* Upload Input for File based Image or Video */}
                                    {formData.adType === 'Google' ? (
                                        <div className="relative">
                                            <textarea
                                                required
                                                value={formData.adCode || ''}
                                                onChange={(e) => setFormData({ ...formData, adCode: e.target.value })}
                                                className="w-full h-32 bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none font-mono text-xs"
                                                placeholder="Paste Google AdSense HTML/JS snippet here..."
                                            />
                                        </div>
                                    ) : (formData.adType === 'Image' || formData.sourceType === 'Upload') && formData.sourceType !== 'YouTube' ? (
                                        <div className="border-2 border-dashed border-white/10 rounded-xl p-6 text-center hover:border-primary/50 transition-colors bg-white/5 cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                                            <input
                                                type="file"
                                                ref={fileInputRef}
                                                className="hidden"
                                                accept={formData.adType === 'Image' ? 'image/*' : 'video/*'}
                                                onChange={handleFileChange}
                                            />
                                            {formData.mediaUrl && formData.mediaUrl.startsWith('blob:') ? (
                                                <div className="flex items-center justify-center gap-2">
                                                    <div className="text-primary font-bold text-sm">File Selected</div>
                                                    <div className="text-xs text-gray-500">(Click to change)</div>
                                                </div>
                                            ) : (
                                                <div className="flex flex-col items-center">
                                                    <Upload className="text-gray-400 mb-2" size={24} />
                                                    <span className="text-sm text-gray-300">Click to upload {formData.adType}</span>
                                                    <span className="text-xs text-gray-500 mt-1">Max 300MB</span>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="relative">
                                            {formData.sourceType === 'YouTube' ? <Youtube size={18} className="absolute left-3 top-3 text-red-400" /> : <Link size={18} className="absolute left-3 top-3 text-gray-500" />}
                                            <input
                                                type="text"
                                                required
                                                value={formData.mediaUrl}
                                                onChange={(e) => setFormData({ ...formData, mediaUrl: e.target.value })}
                                                className="w-full bg-black/40 border border-white/10 rounded-lg py-3 pl-10 pr-3 text-white focus:border-primary outline-none"
                                                placeholder={formData.sourceType === 'YouTube' ? 'https://youtube.com/watch?v=...' : 'https://...'}
                                            />
                                        </div>
                                    )}

                                     {/* VISUAL PREVIEW AREA */}
                                     {formData.adType === 'Google' && formData.adCode ? (
                                         <div className="mt-4 w-full rounded-lg bg-white overflow-hidden border border-white/10 flex items-center justify-center relative min-h-[150px]">
                                             <div className="absolute top-2 right-2 bg-black/70 px-2 py-1 rounded text-xs text-white z-10">Preview</div>
                                             <iframe 
                                                 srcDoc={formData.adCode} 
                                                 style={{ width: '100%', height: '100%', minHeight: '150px', border: 'none' }} 
                                                 title="Ad Preview"
                                                 sandbox="allow-scripts allow-same-origin allow-popups"
                                             />
                                         </div>
                                     ) : formData.mediaUrl ? (
                                         <div className="mt-4 w-full rounded-lg bg-black/50 overflow-hidden border border-white/10 flex items-center justify-center relative">
                                             {formData.adType === 'Video' ? (
                                                formData.sourceType === 'YouTube' ? (
                                                    <div className="aspect-video w-full">
                                                        <iframe
                                                            width="100%"
                                                            height="100%"
                                                            src={getYouTubeEmbedUrl(formData.mediaUrl!)}
                                                            frameBorder="0"
                                                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                                            allowFullScreen
                                                        ></iframe>
                                                    </div>
                                                ) : (
                                                    <video src={formData.mediaUrl} className="h-48 w-full object-contain" controls />
                                                )
                                            ) : (
                                                <img src={formData.mediaUrl} alt="Preview" className="h-48 w-full object-contain" />
                                            )}
                                            <div className="absolute top-2 right-2 bg-black/70 px-2 py-1 rounded text-xs text-white">Preview</div>
                                        </div>
                                    ) : null}
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Headline</label>
                                        <input type="text" value={formData.adTitle} onChange={(e) => setFormData({ ...formData, adTitle: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none" placeholder="Big Sale!" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Click-through URL</label>
                                        <input type="text" value={formData.adLink} onChange={(e) => setFormData({ ...formData, adLink: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none" placeholder="https://mysite.com" />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">CTA Text</label>
                                        <input type="text" value={formData.adCTA} onChange={(e) => setFormData({ ...formData, adCTA: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none" placeholder="Shop Now" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Duration (Seconds)</label>
                                        <input type="number" min="5" value={formData.duration} onChange={(e) => setFormData({ ...formData, duration: parseInt(e.target.value) })} className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none" />
                                    </div>
                                </div>
                            </div>

                            {/* Schedule & Budget */}
                            <div className="grid grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Budget</label>
                                    <input type="number" value={formData.budget} onChange={(e) => setFormData({ ...formData, budget: parseInt(e.target.value) })} className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Start Date</label>
                                    <input type="date" value={formData.startDate} onChange={(e) => setFormData({ ...formData, startDate: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">End Date</label>
                                    <input type="date" value={formData.endDate} onChange={(e) => setFormData({ ...formData, endDate: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none" />
                                </div>
                            </div>

                            <div className="flex gap-3 pt-4 border-t border-white/10">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-3 rounded-xl font-medium text-gray-400 hover:text-white hover:bg-white/5 transition-colors">Cancel</button>
                                <button
                                    type="submit"
                                    disabled={isUploading}
                                    className="flex-1 bg-primary hover:bg-green-500 text-black font-bold py-3 rounded-xl transition-colors flex items-center justify-center gap-2"
                                >
                                    {isUploading ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                                    {isUploading ? 'Uploading...' : 'Save Campaign'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
