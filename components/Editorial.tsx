
import React, { useState, useMemo, useEffect } from 'react';
import { GalleryImage, Subject, Category } from '../types';
import { MasonryGrid } from './MasonryGrid';
import { GlassSearchBar } from './GlassSearchBar';

interface EditorialProps {
    images: GalleryImage[];
    onImageClick: (image: GalleryImage, list?: any[]) => void;
    onSave: (e: React.MouseEvent, image: GalleryImage) => void;
    savedIds: Set<string>;
    subjects?: Subject[];
    categories: Category[];
}

export const Editorial: React.FC<EditorialProps> = ({ images, onImageClick, onSave, savedIds, subjects, categories }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [activeCategory, setActiveCategory] = useState('All');
    const [orientation, setOrientation] = useState('Any');
    const [license, setLicense] = useState('Any');

    // Local state for fetched editorial images (if global state is insufficient)
    const [fetchedImages, setFetchedImages] = useState<GalleryImage[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    // Combine global images with locally fetched ones, removing duplicates
    const allImages = useMemo(() => {
        // Explicitly exclude 'Event' category from Editorial section
        const globalEditorial = images.filter(i => i.category !== 'Event');
        const map = new Map();
        globalEditorial.forEach(img => map.set(img.id, img));
        fetchedImages.forEach(img => map.set(img.id, img));
        return Array.from(map.values());
    }, [images, fetchedImages]);

    // Fetch editorial images on mount if global state seems empty or we want to ensure we have them all
    useEffect(() => {
        const loadEditorial = async () => {
            setIsLoading(true);
            try {
                const { DataService } = await import('../services/dataService');
                // Fetch categories that actually have data, EXCLUDING 'Event'
                // 'Upload', 'People', 'Model', 'Technology'
                const [uploadImgs, peopleImgs, modelImgs] = await Promise.all([
                    DataService.getByField<GalleryImage>('images', 'category', 'Upload'),
                    DataService.getByField<GalleryImage>('images', 'category', 'People'),
                    DataService.getByField<GalleryImage>('images', 'category', 'Model')
                ]);

                if (uploadImgs.length > 0 || peopleImgs.length > 0) {
                    setFetchedImages([...uploadImgs, ...peopleImgs, ...modelImgs]);
                }
            } catch (e) {
                console.error("Failed to load editorial images", e);
            } finally {
                setIsLoading(false);
            }
        };

        // Always fetch to ensure we have data for these specific categories
        if (allImages.length < 100) {
            loadEditorial();
        }
    }, []); // Run once on mount

    const filteredImages = useMemo(() => {
        let result = allImages;

        if (activeCategory !== 'All') {
            result = result.filter(img => img.category === activeCategory);
        }

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            result = result.filter(img =>
                img.title.toLowerCase().includes(q) ||
                (img.description && img.description.toLowerCase().includes(q))
            );
        }

        if (orientation !== 'Any') {
            result = result.filter(img => {
                if (orientation === 'Horizontal') return img.width > img.height;
                if (orientation === 'Vertical') return img.height > img.width;
                if (orientation === 'Square') return Math.abs(img.width - img.height) < 10;
                return true;
            });
        }

        return result;
    }, [allImages, activeCategory, searchQuery, orientation]);

    return (
        <div className="w-full min-h-screen bg-background animate-fade-in pb-20">
            <div className="max-w-[1800px] mx-auto px-6 pt-12">

                <div className="mb-12">
                    <span className="text-primary font-bold text-xs tracking-widest uppercase mb-3 block">Editorial Collection</span>
                    <h1 className="text-5xl font-bold text-white mb-4 tracking-tight">Stock Images</h1>
                    <p className="text-gray-400 max-w-2xl text-lg mb-8 leading-relaxed">
                        High-quality editorial and stock photography for your creative projects.
                    </p>

                    <div className="max-w-2xl">
                        <GlassSearchBar
                            value={searchQuery}
                            onChange={setSearchQuery}
                            placeholder="Search editorial images..."
                            showButton={true}
                        />
                    </div>
                </div>

                <div className="border-b border-white/10 mb-8 overflow-x-auto no-scrollbar">
                    <div className="flex gap-4 pb-6 min-w-max">
                        <button
                            onClick={() => setActiveCategory('All')}
                            className={`text-sm font-medium transition-all px-6 py-2 rounded-full border ${activeCategory === 'All' ? 'text-primary bg-primary/10 border-primary/20 shadow-lg' : 'text-gray-400 border-transparent hover:text-white hover:bg-white/5'}`}
                        >
                            All Assets
                        </button>
                        {categories.sort((a, b) => (a.order || 0) - (b.order || 0)).map(cat => (
                            <button
                                key={cat.id}
                                onClick={() => setActiveCategory(cat.name)}
                                className={`text-sm font-medium transition-all px-6 py-2 rounded-full border ${activeCategory === cat.name ? 'text-primary bg-primary/10 border-primary/20 shadow-lg' : 'text-gray-400 border-transparent hover:text-white hover:bg-white/5'}`}
                            >
                                {cat.name}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex flex-col lg:flex-row gap-10">
                    <div className="w-full lg:w-64 flex-shrink-0 space-y-6">
                        <div className="bg-surface border border-white/10 rounded-xl p-5 sticky top-24">
                            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
                                <h3 className="font-bold text-white">Filters</h3>
                                <button className="text-xs text-primary hover:text-green-400 font-medium" onClick={() => { setOrientation('Any'); setActiveCategory('All'); setSearchQuery(''); }}>Reset</button>
                            </div>

                            <div className="mb-8">
                                <h4 className="text-[10px] font-bold text-gray-500 uppercase mb-4 tracking-widest">Orientation</h4>
                                <div className="space-y-3">
                                    {['Any', 'Horizontal', 'Vertical', 'Square'].map(opt => (
                                        <label key={opt} className="flex items-center gap-3 cursor-pointer group">
                                            <div className={`w-4 h-4 rounded-full border flex items-center justify-center transition-all ${orientation === opt ? 'border-primary' : 'border-white/20'}`}>
                                                {orientation === opt && <div className="w-2 h-2 rounded-full bg-primary" />}
                                            </div>
                                            <span className={`text-sm transition-colors ${orientation === opt ? 'text-white' : 'text-gray-400'}`}>{opt}</span>
                                            <input type="radio" name="orientation" className="hidden" checked={orientation === opt} onChange={() => setOrientation(opt)} />
                                        </label>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex-1">
                        <MasonryGrid media={filteredImages} onImageClick={onImageClick} onSave={onSave} savedIds={savedIds} subjects={subjects} />
                    </div>
                </div>
            </div>
        </div>
    );
};
