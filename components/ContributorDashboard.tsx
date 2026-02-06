
import React, { useState, useRef, useMemo } from 'react';
import { User, GalleryImage, Event, Collection, Transaction, Category } from '../types';
import { MasonryGrid } from './MasonryGrid';
import { Upload, DollarSign, Eye, Download, Image as ImageIcon, CheckCircle, Loader2, Calendar, Layers, Search, TrendingUp, AlertCircle, Edit2, X, Save } from 'lucide-react';
import { DataService } from '../services/dataService';
import { uploadToFirebase } from '../services/firebase';
import { compressImage } from '../services/imageCompression';

interface ContributorDashboardProps {
    user: User;
    images: GalleryImage[];
    events: Event[];
    collections: Collection[];
    transactions: Transaction[];
    onImageClick: (image: GalleryImage) => void;
    onUpdateData: (newImages: GalleryImage[]) => void;
    categories: Category[];
}

export const ContributorDashboard: React.FC<ContributorDashboardProps> = ({ 
    user, 
    images, 
    events, 
    collections, 
    transactions, 
    onImageClick,
    onUpdateData,
    categories
}) => {
    const [activeTab, setActiveTab] = useState<'portfolio' | 'upload' | 'earnings'>('portfolio');
    const [uploadContext, setUploadContext] = useState<'event' | 'collection'>('event');
    const [selectedContextId, setSelectedContextId] = useState<string>('');
    const [selectedCategory, setSelectedCategory] = useState<string>('Nature');
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Edit State
    const [editingAsset, setEditingAsset] = useState<GalleryImage | null>(null);
    const [isSavingEdit, setIsSavingEdit] = useState(false);

    // --- Statistics Logic ---
    const myImages = useMemo(() => images.filter(img => img.uploaderId === user.id), [images, user.id]);
    const myImageIds = useMemo(() => new Set(myImages.map(img => img.id)), [myImages]);
    const mySales = useMemo(() => transactions.filter(t => myImageIds.has(t.itemId) && t.status === 'Completed'), [transactions, myImageIds]);

    const stats = {
        totalViews: myImages.reduce((acc, img) => acc + (img.views || 0), 0),
        totalDownloads: myImages.reduce((acc, img) => acc + (img.downloads || 0), 0) + mySales.length,
        totalRevenue: mySales.reduce((acc, t) => acc + t.amount, 0),
        pendingPayout: mySales.reduce((acc, t) => acc + (t.amount * 0.70), 0)
    };

    // --- Upload Logic ---
    const handleBulkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files || !selectedContextId) {
            alert("Please select an Event or Collection first.");
            return;
        }
        
        const files: File[] = Array.from(e.target.files);
        if (files.length === 0) return;

        setIsUploading(true);
        setUploadProgress('Preparing upload...');

        const newUploadedImages: GalleryImage[] = [];
        let successCount = 0;

        try {
            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                setUploadProgress(`Uploading ${i + 1}/${files.length}: ${file.name}...`);

                const originalUrl = await uploadToFirebase(file, 'images', 'originals');
                let optimizedUrl = originalUrl;
                let width = 0, height = 0;
                
                try {
                    const compressed = await compressImage(file, { maxWidth: 1600, outputFormat: 'image/webp' });
                    optimizedUrl = await uploadToFirebase(compressed.file, 'webp');
                    width = compressed.width;
                    height = compressed.height;
                } catch (cErr) {
                    console.warn("Compression skipped:", cErr);
                }

                const payload: any = {
                    title: file.name.split('.')[0].replace(/[-_]/g, ' '),
                    url: originalUrl,
                    optimizedUrl: optimizedUrl,
                    width: width || 800,
                    height: height || 600,
                    isGenerated: false,
                    category: selectedCategory, // Use the UI-selected category
                    price: 5,
                    uploaderId: user.id,
                    createdAt: Date.now(),
                    views: 0,
                    downloads: 0,
                    taggedSubjects: []
                };

                if (uploadContext === 'event') {
                    payload.eventId = selectedContextId;
                } else {
                    payload.collectionId = selectedContextId;
                }

                const created = await DataService.create('images', payload);
                if (created) {
                    newUploadedImages.push(created as GalleryImage);
                    successCount++;
                }
            }

            onUpdateData([...newUploadedImages, ...images]);
            alert(`Successfully uploaded ${successCount} images.`);
            setActiveTab('portfolio');

        } catch (error: any) {
            console.error("Upload failed:", error);
            alert(`Upload failed: ${error.message}`);
        } finally {
            setIsUploading(false);
            setUploadProgress('');
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleUpdateAsset = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingAsset) return;

        setIsSavingEdit(true);
        try {
            const { id, title, category } = editingAsset;
            await DataService.update('images', id, { title, category });
            onUpdateData(images.map(img => img.id === id ? { ...img, title, category } : img));
            setEditingAsset(null);
        } catch (error) {
            console.error("Edit failed", error);
            alert("Failed to update asset.");
        } finally {
            setIsSavingEdit(false);
        }
    };

    return (
        <div className="min-h-screen bg-background pb-20 animate-fade-in">
            
            {/* Header - Blue Gradient */}
            <div className="relative pt-20 pb-12 px-4 sm:px-8 bg-gradient-to-b from-blue-900 via-background to-background overflow-hidden">
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
                <div className="relative z-10 max-w-7xl mx-auto flex flex-col md:flex-row items-center gap-8">
                    <div className="w-24 h-24 rounded-full bg-white/10 flex items-center justify-center text-4xl font-bold text-blue-200 border-4 border-blue-500/30 shadow-2xl backdrop-blur-md">
                        {user.name ? user.name[0] : user.email[0].toUpperCase()}
                    </div>
                    <div className="text-center md:text-left flex-1">
                        <div className="flex items-center justify-center md:justify-start gap-3 mb-2">
                            <h1 className="text-4xl font-bold text-white">{user.name || 'Contributor'}</h1>
                            <span className="bg-blue-500 text-white text-xs font-bold px-2 py-1 rounded-md">PRO</span>
                        </div>
                        <p className="text-blue-200/80 mb-6 max-w-xl">
                            Manage your portfolio, track sales, and upload new content to the marketplace.
                        </p>
                        <div className="flex gap-4 justify-center md:justify-start">
                            <button 
                                onClick={() => setActiveTab('upload')}
                                className="bg-white text-blue-900 font-bold px-6 py-2.5 rounded-xl shadow-lg hover:bg-gray-100 transition-colors flex items-center gap-2"
                            >
                                <Upload size={18} /> Upload Content
                            </button>
                            <div className="flex items-center gap-2 text-sm text-blue-300 bg-blue-900/30 px-4 py-2 rounded-xl border border-blue-500/20">
                                <CheckCircle size={16} /> Verified Contributor
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-8 -mt-8 relative z-20">
                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
                    <div className="bg-surface border border-white/10 rounded-2xl p-6 shadow-xl">
                        <div className="flex justify-between items-start mb-4">
                            <div className="p-3 bg-blue-500/10 rounded-xl text-blue-400">
                                <ImageIcon size={24} />
                            </div>
                            <span className="text-xs text-gray-500 font-bold bg-white/5 px-2 py-1 rounded">Total</span>
                        </div>
                        <h3 className="text-3xl font-bold text-white mb-1">{myImages.length}</h3>
                        <p className="text-gray-400 text-sm">Assets Uploaded</p>
                    </div>
                    <div className="bg-surface border border-white/10 rounded-2xl p-6 shadow-xl">
                        <div className="flex justify-between items-start mb-4">
                            <div className="p-3 bg-purple-500/10 rounded-xl text-purple-400">
                                <Eye size={24} />
                            </div>
                            <span className="text-xs text-green-400 flex items-center gap-1">+12% <TrendingUp size={10} /></span>
                        </div>
                        <h3 className="text-3xl font-bold text-white mb-1">{stats.totalViews.toLocaleString()}</h3>
                        <p className="text-gray-400 text-sm">Total Views</p>
                    </div>
                    <div className="bg-surface border border-white/10 rounded-2xl p-6 shadow-xl">
                        <div className="flex justify-between items-start mb-4">
                            <div className="p-3 bg-green-500/10 rounded-xl text-green-400">
                                <DollarSign size={24} />
                            </div>
                            <span className="text-xs text-gray-500 font-bold bg-white/5 px-2 py-1 rounded">Gross</span>
                        </div>
                        <h3 className="text-3xl font-bold text-white mb-1">${stats.totalRevenue.toFixed(2)}</h3>
                        <p className="text-gray-400 text-sm">Total Sales Volume</p>
                    </div>
                    <div className="bg-gradient-to-br from-surface to-blue-900/20 border border-blue-500/20 rounded-2xl p-6 shadow-xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-4 opacity-10"><DollarSign size={64} /></div>
                        <div className="relative z-10">
                            <p className="text-blue-300 font-bold text-sm uppercase tracking-wider mb-2">Payout Balance</p>
                            <h3 className="text-4xl font-bold text-white mb-4">${stats.pendingPayout.toFixed(2)}</h3>
                            <button className="text-xs bg-blue-500 hover:bg-blue-600 text-white font-bold px-3 py-1.5 rounded transition-colors">
                                Request Payout
                            </button>
                        </div>
                    </div>
                </div>

                {/* Tabs Navigation */}
                <div className="flex gap-8 border-b border-white/10 mb-8 overflow-x-auto">
                    <button 
                        onClick={() => setActiveTab('portfolio')}
                        className={`pb-4 px-2 text-sm font-bold uppercase tracking-wide transition-colors relative whitespace-nowrap ${activeTab === 'portfolio' ? 'text-white' : 'text-gray-500 hover:text-gray-300'}`}
                    >
                        My Portfolio
                        {activeTab === 'portfolio' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-blue-500 rounded-t-full shadow-[0_0_10px_theme(colors.blue.500)]" />}
                    </button>
                    <button 
                        onClick={() => setActiveTab('upload')}
                        className={`pb-4 px-2 text-sm font-bold uppercase tracking-wide transition-colors relative whitespace-nowrap ${activeTab === 'upload' ? 'text-white' : 'text-gray-500 hover:text-gray-300'}`}
                    >
                        Bulk Upload
                        {activeTab === 'upload' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-blue-500 rounded-t-full shadow-[0_0_10px_theme(colors.blue.500)]" />}
                    </button>
                    <button 
                        onClick={() => setActiveTab('earnings')}
                        className={`pb-4 px-2 text-sm font-bold uppercase tracking-wide transition-colors relative whitespace-nowrap ${activeTab === 'earnings' ? 'text-white' : 'text-gray-500 hover:text-gray-300'}`}
                    >
                        Sales & Earnings
                        {activeTab === 'earnings' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-blue-500 rounded-t-full shadow-[0_0_10px_theme(colors.blue.500)]" />}
                    </button>
                </div>

                {/* Tab Content */}
                <div className="min-h-[400px]">
                    
                    {/* PORTFOLIO TAB */}
                    {activeTab === 'portfolio' && (
                        <div>
                            {myImages.length > 0 ? (
                                <div className="relative">
                                    <div className="columns-1 sm:columns-2 md:columns-3 lg:columns-4 xl:columns-5 gap-6">
                                        {myImages.map((image) => (
                                            <div key={image.id} className="break-inside-avoid mb-6 relative group overflow-hidden rounded-xl border border-white/10">
                                                <img src={image.optimizedUrl || image.url} alt={image.title} className="w-full h-auto" />
                                                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-4">
                                                    <div className="flex justify-end">
                                                        <button 
                                                            onClick={() => setEditingAsset(image)}
                                                            className="p-2 bg-white/10 hover:bg-white/20 rounded-full text-white backdrop-blur-md border border-white/10 transition-colors"
                                                            title="Edit Details"
                                                        >
                                                            <Edit2 size={14} />
                                                        </button>
                                                    </div>
                                                    <div>
                                                        <h4 className="text-white font-bold text-sm truncate">{image.title}</h4>
                                                        <div className="flex justify-between items-center mt-1">
                                                            <span className="text-[10px] text-blue-400 font-bold uppercase px-1.5 py-0.5 bg-blue-400/10 rounded">{image.category}</span>
                                                            <span className="text-[10px] text-gray-400">{new Date(image.createdAt).toLocaleDateString()}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center py-20 border-2 border-dashed border-white/10 rounded-2xl bg-white/5">
                                    <ImageIcon size={48} className="text-gray-600 mb-4" />
                                    <h3 className="text-xl font-bold text-white mb-2">No uploads yet</h3>
                                    <p className="text-gray-500 mb-6">Start building your portfolio by uploading images.</p>
                                    <button onClick={() => setActiveTab('upload')} className="bg-blue-600 hover:bg-blue-500 text-white font-bold px-6 py-2 rounded-lg transition-colors">
                                        Go to Upload
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {/* UPLOAD TAB */}
                    {activeTab === 'upload' && (
                        <div className="max-w-2xl mx-auto">
                            <div className="bg-surface border border-white/10 rounded-2xl p-8 shadow-2xl">
                                <h3 className="text-2xl font-bold text-white mb-6">Upload New Assets</h3>
                                
                                <div className="space-y-6">
                                    {/* 1. Context Selector */}
                                    <div>
                                        <label className="block text-sm font-bold text-gray-400 mb-3 uppercase tracking-wider">1. Where do these belong?</label>
                                        <div className="flex gap-4 mb-4">
                                            <button 
                                                onClick={() => { setUploadContext('event'); setSelectedContextId(''); }}
                                                className={`flex-1 py-3 rounded-xl border font-bold transition-all ${uploadContext === 'event' ? 'bg-blue-500/20 border-blue-500 text-blue-400' : 'bg-white/5 border-white/10 text-gray-400'}`}
                                            >
                                                Specific Event
                                            </button>
                                            <button 
                                                onClick={() => { setUploadContext('collection'); setSelectedContextId(''); }}
                                                className={`flex-1 py-3 rounded-xl border font-bold transition-all ${uploadContext === 'collection' ? 'bg-blue-500/20 border-blue-500 text-blue-400' : 'bg-white/5 border-white/10 text-gray-400'}`}
                                            >
                                                Curated Collection
                                            </button>
                                        </div>

                                        <select 
                                            value={selectedContextId}
                                            onChange={(e) => setSelectedContextId(e.target.value)}
                                            className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-white focus:border-blue-500 outline-none transition-colors mb-4"
                                        >
                                            <option value="">-- Select {uploadContext === 'event' ? 'Event' : 'Collection'} --</option>
                                            {uploadContext === 'event' 
                                                ? events.map(e => <option key={e.id} value={e.id}>{e.title} ({e.date})</option>)
                                                : collections.map(c => <option key={c.id} value={c.id}>{c.title}</option>)
                                            }
                                        </select>
                                    </div>

                                    {/* 2. Category Selector */}
                                    <div>
                                        <label className="block text-sm font-bold text-gray-400 mb-3 uppercase tracking-wider">2. Asset Category</label>
                                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                            {categories.map(cat => (
                                                <button
                                                    key={cat.id}
                                                    type="button"
                                                    onClick={() => setSelectedCategory(cat.name)}
                                                    className={`px-3 py-2 text-xs font-bold rounded-lg border transition-all ${selectedCategory === cat.name ? 'bg-blue-500 text-white border-blue-500 shadow-lg' : 'bg-black/20 border-white/10 text-gray-400 hover:border-white/30'}`}
                                                >
                                                    {cat.name}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* 3. File Drop Zone */}
                                    <div>
                                        <label className="block text-sm font-bold text-gray-400 mb-3 uppercase tracking-wider">3. Select Files</label>
                                        <div 
                                            onClick={() => fileInputRef.current?.click()}
                                            className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all ${isUploading ? 'border-blue-500/50 bg-blue-500/5 cursor-wait' : 'border-white/10 hover:border-blue-500 hover:bg-white/5'}`}
                                        >
                                            <input 
                                                type="file" 
                                                multiple 
                                                accept="image/*" 
                                                className="hidden" 
                                                ref={fileInputRef}
                                                onChange={handleBulkUpload}
                                                disabled={!selectedContextId || isUploading}
                                            />
                                            
                                            {isUploading ? (
                                                <div className="flex flex-col items-center">
                                                    <Loader2 size={48} className="text-blue-500 animate-spin mb-4" />
                                                    <h4 className="text-xl font-bold text-white">Uploading...</h4>
                                                    <p className="text-blue-400 mt-2 font-mono text-sm">{uploadProgress}</p>
                                                </div>
                                            ) : (
                                                <div className="flex flex-col items-center">
                                                    <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4 text-gray-400 group-hover:text-white">
                                                        <Upload size={32} />
                                                    </div>
                                                    <h4 className="text-lg font-bold text-white mb-1">Click to Upload Images</h4>
                                                    <p className="text-gray-500 text-sm">JPG, PNG supported. Max 50MB per file.</p>
                                                    {!selectedContextId && (
                                                        <div className="mt-4 flex items-center gap-2 text-yellow-500 text-xs bg-yellow-500/10 px-3 py-1 rounded">
                                                            <AlertCircle size={12} /> Please select an Event or Collection first
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* EARNINGS TAB */}
                    {activeTab === 'earnings' && (
                        <div className="bg-surface border border-white/10 rounded-2xl overflow-hidden shadow-xl">
                            <div className="p-6 border-b border-white/10 bg-white/5 flex justify-between items-center">
                                <h3 className="text-xl font-bold text-white">Sales History</h3>
                                <button className="text-sm text-blue-400 hover:text-blue-300 font-medium">Download CSV</button>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead className="bg-black/20 text-gray-400 text-xs uppercase font-bold tracking-wider">
                                        <tr>
                                            <th className="p-4">Date</th>
                                            <th className="p-4">Item</th>
                                            <th className="p-4">Type</th>
                                            <th className="p-4">Gross</th>
                                            <th className="p-4">Net (70%)</th>
                                            <th className="p-4">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5 text-sm">
                                        {mySales.length > 0 ? mySales.map(tx => {
                                            const item = images.find(img => img.id === tx.itemId);
                                            return (
                                                <tr key={tx.id} className="hover:bg-white/5 transition-colors">
                                                    <td className="p-4 text-gray-400">{new Date(tx.createdAt).toLocaleDateString()}</td>
                                                    <td className="p-4 font-medium text-white">{item?.title || 'Unknown Item'}</td>
                                                    <td className="p-4"><span className="bg-white/10 px-2 py-1 rounded text-xs">{tx.itemType}</span></td>
                                                    <td className="p-4 text-white">${tx.amount.toFixed(2)}</td>
                                                    <td className="p-4 text-green-400 font-bold">+${(tx.amount * 0.7).toFixed(2)}</td>
                                                    <td className="p-4"><span className="text-blue-400 bg-blue-400/10 px-2 py-1 rounded text-xs">Cleared</span></td>
                                                </tr>
                                            );
                                        }) : (
                                            <tr>
                                                <td colSpan={6} className="p-8 text-center text-gray-500">No sales recorded yet.</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Asset Edit Modal */}
            {editingAsset && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-slide-up">
                        <div className="flex justify-between items-center p-6 border-b border-white/10 bg-white/5">
                            <h2 className="text-lg font-bold text-white flex items-center gap-2">
                                <Edit2 size={20} className="text-blue-400" />
                                Edit Asset
                            </h2>
                            <button onClick={() => setEditingAsset(null)} className="text-gray-400 hover:text-white transition-colors">
                                <X size={20} />
                            </button>
                        </div>
                        
                        <form onSubmit={handleUpdateAsset} className="p-6 space-y-6">
                            <div className="flex items-center gap-4 mb-4 p-4 bg-white/5 rounded-xl border border-white/5">
                                <div className="w-16 h-16 rounded-lg overflow-hidden flex-shrink-0">
                                    <img src={editingAsset.optimizedUrl || editingAsset.url} className="w-full h-full object-cover" />
                                </div>
                                <div className="text-xs text-gray-400">
                                    <p>Uploaded: {new Date(editingAsset.createdAt).toLocaleDateString()}</p>
                                    <p>Size: {editingAsset.width}x{editingAsset.height}</p>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Display Title</label>
                                <input 
                                    type="text" 
                                    required
                                    value={editingAsset.title}
                                    onChange={(e) => setEditingAsset({...editingAsset, title: e.target.value})}
                                    className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-blue-500 outline-none transition-colors"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Category</label>
                                <div className="grid grid-cols-2 gap-2">
                                    {categories.map(cat => (
                                        <button
                                            key={cat.id}
                                            type="button"
                                            onClick={() => setEditingAsset({...editingAsset, category: cat.name})}
                                            className={`px-3 py-2 text-xs font-bold rounded-lg border transition-all ${editingAsset.category === cat.name ? 'bg-blue-500 text-white border-blue-500 shadow-lg' : 'bg-black/20 border-white/10 text-gray-400 hover:border-white/30'}`}
                                        >
                                            {cat.name}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="flex gap-3 pt-4 border-t border-white/10">
                                <button 
                                    type="button" 
                                    onClick={() => setEditingAsset(null)}
                                    className="flex-1 py-3 rounded-xl font-medium text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="submit"
                                    disabled={isSavingEdit}
                                    className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-xl transition-colors flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20"
                                >
                                    {isSavingEdit ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                                    {isSavingEdit ? 'Saving...' : 'Save Changes'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
