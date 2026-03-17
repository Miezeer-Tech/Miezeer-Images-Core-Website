import React, { useState, useRef } from 'react';
import { Collection, GalleryImage } from '../../types';
import { Search, Plus, Edit2, Trash2, X, Save, Layers, Upload, Link as LinkIcon, Loader2, ImageOff, ArrowLeft, Image as ImageIcon } from 'lucide-react';
import { DataService } from '../../services/dataService';
import { getDb, uploadToFirebase } from '../../services/firebase';
import { compressImage } from '../../services/imageCompression';
import { doc, updateDoc, increment } from 'firebase/firestore';

interface CollectionsTabProps {
    collections: Collection[];
    setCollections: React.Dispatch<React.SetStateAction<Collection[]>>;
    images: GalleryImage[];
    setImages: React.Dispatch<React.SetStateAction<GalleryImage[]>>;
}

export const CollectionsTab: React.FC<CollectionsTabProps> = ({ collections, setCollections, images, setImages }) => {
    const [search, setSearch] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [managedCollection, setManagedCollection] = useState<Collection | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [uploadMode, setUploadMode] = useState<'file' | 'url'>('file');
    const [isSaving, setIsSaving] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const bulkInputRef = useRef<HTMLInputElement>(null);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [isBulkUploading, setIsBulkUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState('');

    // Form State
    const [formData, setFormData] = useState<Partial<Collection>>({
        title: '',
        image: '',
        description: '',
        count: 0
    });

    const resetForm = () => {
        setFormData({
            title: '',
            image: '',
            description: '',
            count: 0
        });
        setEditingId(null);
        setUploadMode('file');
        setIsSaving(false);
        setSelectedFile(null);
    };

    const handleOpenModal = (collection?: Collection) => {
        if (collection) {
            setEditingId(collection.id);
            setFormData(collection);
            setUploadMode('url');
            setSelectedFile(null);
        } else {
            resetForm();
        }
        setIsModalOpen(true);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 300 * 1024 * 1024) { alert('File is too large. Max 300MB.'); return; }
        const objectUrl = URL.createObjectURL(file);
        setSelectedFile(file);
        setFormData({ ...formData, image: objectUrl });
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            let finalImageUrl = formData.image || '';
            if (uploadMode === 'file' && selectedFile) {
                try {
                    const compressed = await compressImage(selectedFile, { maxWidth: 1600, quality: 0.85, outputFormat: 'image/webp' });
                    finalImageUrl = await uploadToFirebase(compressed.file, 'images');
                } catch (uploadError: any) {
                    alert(`Failed to upload image: ${uploadError.message}`);
                    setIsSaving(false);
                    return;
                }
            }

            // Auto-calculate count based on actual images with collectionId
            const collectionId = editingId || '';
            const calculatedCount = images.filter(img => img.collectionId === collectionId).length;

            const payload = {
                title: formData.title,
                image: finalImageUrl,
                description: formData.description,
                count: calculatedCount > 0 ? calculatedCount : parseInt(String(formData.count || 0), 10)
            };
            if (editingId) {
                await DataService.update('collections', editingId, payload);
                setCollections(collections.map(c => c.id === editingId ? { ...c, ...payload } as Collection : c));
            } else {
                const created = await DataService.create('collections', payload);
                if (created) setCollections([{ ...created, image: finalImageUrl } as Collection, ...collections]);
            }
            setIsModalOpen(false);
            resetForm();
        } catch (error: any) {
            alert(`Error saving collection: ${error.message || 'Unknown error'}`);
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (confirm('Are you sure you want to delete this collection?')) {
            try {
                await DataService.delete('collections', id);
                setCollections(collections.filter(c => c.id !== id));
            } catch (error) {
                alert("Failed to delete collection.");
            }
        }
    };

    const handleBulkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files || !managedCollection) return;
        const files = Array.from(e.target.files) as File[];
        if (files.length === 0) return;

        setIsBulkUploading(true);
        setUploadProgress(`Starting upload of ${files.length} items...`);

        const newImages: GalleryImage[] = [];
        let successCount = 0;

        try {
            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                setUploadProgress(`Uploading ${i + 1}/${files.length}: ${file.name}...`);

                try {
                    // 1. Original
                    const originalUrl = await uploadToFirebase(file, 'images', 'originals');

                    // 2. Optimized
                    const compressed = await compressImage(file, { maxWidth: 1600, outputFormat: 'image/webp' });
                    const optimizedUrl = await uploadToFirebase(compressed.file, 'webp');

                    const payload = {
                        url: originalUrl,
                        optimizedUrl: optimizedUrl,
                        title: file.name.split('.')[0].replace(/[-_]/g, ' '),
                        description: '',
                        width: compressed.width,
                        height: compressed.height,
                        isGenerated: false,
                        category: 'Upload',
                        collectionId: managedCollection.id,
                        price: 5,
                        taggedSubjects: []
                    };

                    const created = await DataService.create('images', payload);
                    if (created) {
                        newImages.push(created as GalleryImage);
                        successCount++;
                    }
                } catch (err) {
                    console.error(`Failed to upload ${file.name}`, err);
                }
            }

            // Update local state
            setImages([...newImages, ...images]);

            // Update collection count
            const newCount = (managedCollection.count || 0) + successCount;
            const updatedCollection = { ...managedCollection, count: newCount };

            const db = getDb();
            if (db) {
                await updateDoc(doc(db, 'collections', managedCollection.id), { count: increment(successCount) });
            }
            setCollections(collections.map(c => c.id === managedCollection.id ? updatedCollection : c));
            setManagedCollection(updatedCollection);

            alert(`Successfully uploaded ${successCount} images.`);

        } catch (error) {
            console.error("Bulk upload error", error);
            alert("Bulk upload encountered errors.");
        } finally {
            setIsBulkUploading(false);
            setUploadProgress('');
            if (bulkInputRef.current) bulkInputRef.current.value = '';
        }
    };

    const handleRemoveFromCollection = async (imageId: string) => {
        if (!confirm("Remove this image from the collection?")) return;
        try {
            // Update image to remove collectionId
            await DataService.update('images', imageId, { collectionId: null });

            // Update local state
            setImages(images.map(img => img.id === imageId ? { ...img, collectionId: undefined } : img));

            // Update collection count
            if (managedCollection) {
                const newCount = Math.max(0, (managedCollection.count || 0) - 1);
                const updatedCollection = { ...managedCollection, count: newCount };

                const db = getDb();
                if (db) {
                    await updateDoc(doc(db, 'collections', managedCollection.id), { count: increment(-1) });
                }
                setCollections(collections.map(c => c.id === managedCollection.id ? updatedCollection : c));
                setManagedCollection(updatedCollection);
            }
        } catch (error) {
            console.error("Remove failed", error);
        }
    };

    const filteredCollections = collections.filter(c => c.title.toLowerCase().includes(search.toLowerCase()));

    const handleSyncAllCounts = async () => {
        if (!confirm('This will recalculate counts for all collections based on images with matching collectionId. Continue?')) return;

        try {
            const updatedCollections = await Promise.all(
                collections.map(async (col) => {
                    const count = images.filter(img => img.collectionId === col.id).length;
                    await DataService.update('collections', col.id, { count });
                    return { ...col, count };
                })
            );
            setCollections(updatedCollections);
            alert(`Successfully synced ${updatedCollections.length} collections!`);
        } catch (error) {
            console.error("Sync failed:", error);
            alert("Failed to sync collection counts");
        }
    };

    // View: Managed Collection Content
    if (managedCollection) {
        const collectionImages = images.filter(img => img.collectionId === managedCollection.id);

        return (
            <div className="space-y-6 animate-fade-in">
                <div className="flex items-center gap-4 border-b border-white/10 pb-6">
                    <button onClick={() => setManagedCollection(null)} className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors" aria-label="Back to collections list">
                        <ArrowLeft size={24} />
                    </button>
                    <div>
                        <h2 className="text-2xl font-bold text-white">Manage Collection</h2>
                        <p className="text-gray-400 text-sm">{managedCollection.title} ({collectionImages.length} items)</p>
                    </div>
                </div>

                {isBulkUploading ? (
                    <div className="border-2 border-white/10 rounded-2xl p-12 flex flex-col items-center justify-center text-center bg-white/5 animate-pulse">
                        <Loader2 className="animate-spin text-primary mb-4" size={48} />
                        <h3 className="text-xl font-bold text-white mb-2">Uploading Assets...</h3>
                        <p className="text-gray-400 font-mono">{uploadProgress}</p>
                    </div>
                ) : (
                    <div onClick={() => bulkInputRef.current?.click()} className="border-2 border-dashed border-white/10 rounded-2xl p-8 flex flex-col items-center justify-center text-center hover:border-primary/50 hover:bg-white/5 transition-all cursor-pointer group">
                        <input type="file" multiple ref={bulkInputRef} className="hidden" accept="image/*" onChange={handleBulkUpload} />
                        <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center text-gray-400 group-hover:text-primary group-hover:bg-primary/10 mb-4 transition-colors">
                            <Upload size={32} />
                        </div>
                        <h3 className="text-lg font-bold text-white mb-1">Bulk Upload Images</h3>
                        <p className="text-gray-500 text-sm">Drag and drop or click to add images to this collection.</p>
                    </div>
                )}

                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                    {collectionImages.map(img => (
                        <div key={img.id} className="group relative aspect-square bg-surface border border-white/10 rounded-xl overflow-hidden">
                            <img src={img.optimizedUrl || img.url} alt={img.title} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/80 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <button
                                    onClick={() => handleRemoveFromCollection(img.id)}
                                    className="p-2 bg-red-500/20 text-red-400 rounded-full hover:bg-red-500/40 transition-colors"
                                    title="Remove from collection"
                                    aria-label="Remove from collection"
                                >
                                    <Trash2 size={20} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    // View: List Collections
    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex justify-between items-center">
                <div className="relative flex-1 max-w-md group">
                    <div className="absolute -inset-0.5 bg-gradient-to-r from-primary/30 to-blue-500/30 rounded-xl blur opacity-0 group-hover:opacity-100 transition duration-500"></div>
                    <div className="relative">
                        <Search className="absolute left-3 top-2.5 text-gray-500 z-10" size={18} />
                        <input type="text" placeholder="Search collections..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full bg-surface border border-white/10 rounded-xl pl-10 pr-4 py-2 text-white focus:outline-none focus:border-primary relative z-0 text-base" />
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={handleSyncAllCounts}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-4 py-2 rounded-xl flex items-center gap-2 transition-colors shadow-lg shadow-blue-500/20"
                    >
                        <Layers size={18} /> Sync Counts
                    </button>
                    <button onClick={() => handleOpenModal()} className="bg-primary hover:bg-green-500 text-black font-bold px-6 py-2 rounded-xl flex items-center gap-2 transition-colors shadow-lg shadow-primary/20">
                        <Plus size={18} /> New Collection
                    </button>
                </div>
            </div>

            <div className="bg-surface border border-white/5 rounded-2xl overflow-hidden">
                <table className="w-full text-left">
                    <thead className="bg-white/5 text-gray-400 text-xs uppercase tracking-wider">
                        <tr>
                            <th className="p-4">Cover</th>
                            <th className="p-4">Title</th>
                            <th className="p-4">Description</th>
                            <th className="p-4">Items</th>
                            <th className="p-4 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {filteredCollections.map((col) => (
                            <tr key={col.id} className="hover:bg-white/5 transition-colors group">
                                <td className="p-4">
                                    <div className="w-16 h-12 rounded-lg overflow-hidden bg-black border border-white/10">
                                        <img src={col.image} alt={col.title} className="w-full h-full object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />
                                    </div>
                                </td>
                                <td className="p-4 font-bold text-white">{col.title}</td>
                                <td className="p-4 text-gray-400 text-sm max-w-xs truncate">{col.description}</td>
                                <td className="p-4 text-gray-400 text-sm">{col.count}</td>
                                <td className="p-4 text-right">
                                    <div className="flex items-center justify-end gap-2">
                                        <button
                                            onClick={() => setManagedCollection(col)}
                                            className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs font-bold text-primary transition-colors"
                                        >
                                            Manage Content
                                        </button>
                                        <button onClick={() => handleOpenModal(col)} className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white" aria-label="Edit Collection"><Edit2 size={16} /></button>
                                        <button onClick={() => handleDelete(col.id)} className="p-2 hover:bg-red-500/10 rounded-lg text-gray-400 hover:text-red-400" aria-label="Delete Collection"><Trash2 size={16} /></button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {filteredCollections.length === 0 && <div className="p-12 text-center text-gray-500">No collections found.</div>}
            </div>

            {/* Create/Edit Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-slide-up">
                        <div className="flex justify-between items-center p-6 border-b border-white/10 bg-white/5">
                            <h2 className="text-lg font-bold text-white flex items-center gap-2">
                                <Layers size={20} className="text-primary" />
                                {editingId ? 'Edit Collection' : 'New Collection'}
                            </h2>
                            <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-white" aria-label="Close modal"><X size={20} /></button>
                        </div>
                        <form onSubmit={handleSave} className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Cover Image</label>
                                <div className="flex gap-2 p-1 bg-white/5 rounded-xl border border-white/5 mb-3">
                                    <button type="button" onClick={() => setUploadMode('file')} className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${uploadMode === 'file' ? 'bg-primary text-black shadow-lg' : 'text-gray-400 hover:text-white'}`}>File Upload</button>
                                    <button type="button" onClick={() => setUploadMode('url')} className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${uploadMode === 'url' ? 'bg-primary text-black shadow-lg' : 'text-gray-400 hover:text-white'}`}>External URL</button>
                                </div>
                                {uploadMode === 'file' ? (
                                    <div className="border-2 border-dashed border-white/10 rounded-xl p-6 text-center hover:border-primary/50 transition-colors bg-white/5 cursor-pointer group" onClick={() => fileInputRef.current?.click()}>
                                        <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
                                        {formData.image && formData.image.startsWith('blob:') ? (
                                            <div className="relative h-40 w-full rounded-lg overflow-hidden border border-white/10">
                                                <img src={formData.image} alt="Preview" className="w-full h-full object-cover" />
                                                <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><span className="text-white text-xs font-bold bg-black/50 px-3 py-1.5 rounded-full backdrop-blur-md flex items-center gap-2"><Upload size={14} /> Change Image</span></div>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center justify-center h-40"><div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-3 text-primary group-hover:scale-110 transition-transform"><Upload size={24} /></div><span className="text-sm text-gray-300 font-medium">Click to upload image</span></div>
                                        )}
                                    </div>
                                ) : (
                                    <div>
                                        <div className="relative"><LinkIcon size={18} className="absolute left-3 top-3 text-gray-500" /><input type="url" required={uploadMode === 'url'} value={formData.image} onChange={(e) => setFormData({ ...formData, image: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg py-3 pl-10 pr-3 text-white focus:border-primary outline-none" placeholder="https://..." /></div>
                                        {formData.image && <div className="mt-2 h-32 w-full rounded-lg bg-black/50 overflow-hidden border border-white/10"><img src={formData.image} alt="Preview" className="w-full h-full object-cover" onError={(e) => (e.currentTarget.src = 'https://placehold.co/600x400?text=Invalid+URL')} /></div>}
                                    </div>
                                )}
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Collection Title</label>
                                <input type="text" required value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none" placeholder="e.g. Urban Architecture" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Description</label>
                                <textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none h-24 resize-none" placeholder="Describe this collection..." />
                            </div>
                            <div className="flex gap-3 pt-4">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-3 rounded-xl font-medium text-gray-400 hover:text-white hover:bg-white/5 transition-colors">Cancel</button>
                                <button type="submit" disabled={isSaving} className="flex-1 bg-primary hover:bg-green-500 text-black font-bold py-3 rounded-xl transition-colors flex items-center justify-center gap-2">{isSaving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />} {isSaving ? 'Saving...' : (editingId ? 'Save Collection' : 'Create Collection')}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};