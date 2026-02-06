
import React, { useState, useEffect } from 'react';
import { User, GalleryImage, GalleryVideo, Subject } from '../types';
import { MasonryGrid } from './MasonryGrid';
import { Database, Heart, Download, Settings, LogOut, Loader2, UserCircle, ExternalLink, ShieldCheck, Edit3 } from 'lucide-react';
import { UserService } from '../services/userService';

interface UserDashboardProps {
    user: User;
    savedImages: GalleryImage[];
    claimedSubject: Subject | null; // Added to identify owned profile
    onImageClick: (image: GalleryImage, list?: GalleryImage[]) => void;
    onLogout: () => void;
    onBuyCredits: () => void;
    onUnsave: (image: GalleryImage) => void;
    onEditProfile: () => void; // Added handler to open edit modal
    onViewProfile: (subject: Subject) => void; // Added handler to navigate
    subjects?: Subject[];
}

export const UserDashboard: React.FC<UserDashboardProps> = ({ 
    user, 
    savedImages, 
    claimedSubject,
    onImageClick, 
    onLogout,
    onBuyCredits,
    onUnsave,
    onEditProfile,
    onViewProfile,
    subjects
}) => {
    const [activeTab, setActiveTab] = useState<'saved' | 'purchased'>('saved');
    const [purchasedAssets, setPurchasedAssets] = useState<(GalleryImage | GalleryVideo)[]>([]);
    const [loadingPurchases, setLoadingPurchases] = useState(false);

    useEffect(() => {
        if (activeTab === 'purchased' && user) {
            setLoadingPurchases(true);
            UserService.getPurchasedAssets(user.id)
                .then(data => setPurchasedAssets(data))
                .catch(err => console.error(err))
                .finally(() => setLoadingPurchases(false));
        }
    }, [activeTab, user]);

    return (
        <div className="min-h-screen bg-background pb-20 animate-fade-in">
            {/* Header Profile Section */}
            <div className="bg-gradient-to-b from-surface via-background to-background pt-12 pb-8 px-4 sm:px-8">
                <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center lg:items-start gap-10">
                    
                    {/* Avatar */}
                    <div className="w-32 h-32 rounded-[1.5rem] bg-gradient-to-tr from-primary to-emerald-600 flex items-center justify-center text-4xl font-bold text-white shadow-2xl border-4 border-white/5 flex-shrink-0">
                        {user.email[0].toUpperCase()}
                    </div>
                    
                    <div className="flex-1 text-center lg:text-left pt-2">
                        <h1 className="text-4xl font-bold text-white mb-2 tracking-tight">Welcome, {user.name || user.email.split('@')[0]}</h1>
                        <p className="text-gray-400 mb-6">{user.email} • {user.role}</p>
                        
                        <div className="flex flex-wrap justify-center lg:justify-start gap-4 mb-8">
                            <div className="flex items-center gap-4 bg-white/5 px-5 py-3 rounded-2xl border border-white/5 hover:border-white/10 transition-colors">
                                <div className="p-2 bg-primary/10 rounded-lg text-primary">
                                    <Database size={20} />
                                </div>
                                <div className="text-left">
                                    <span className="block text-xs text-gray-400 font-medium uppercase">Credits</span>
                                    <span className="block text-xl font-bold text-white leading-none">{user.credits}</span>
                                </div>
                                <button 
                                    onClick={onBuyCredits}
                                    className="ml-2 text-xs font-bold bg-primary text-black px-3 py-1.5 rounded-md hover:bg-green-400 transition-colors"
                                >
                                    + Add
                                </button>
                            </div>

                             <div className="flex items-center gap-4 bg-white/5 px-5 py-3 rounded-2xl border border-white/5 hover:border-white/10 transition-colors">
                                <div className="p-2 bg-red-500/10 rounded-lg text-red-400">
                                    <Heart size={20} />
                                </div>
                                <div className="text-left">
                                    <span className="block text-xs text-gray-400 font-medium uppercase">Saved</span>
                                    <span className="block text-xl font-bold text-white leading-none">{savedImages.length}</span>
                                </div>
                            </div>
                        </div>

                        {/* Claimed Profile Quick Access Card */}
                        {claimedSubject && (
                            <div className="bg-primary/5 border border-primary/20 rounded-3xl p-6 flex flex-col sm:flex-row items-center gap-6 animate-slide-up shadow-2xl shadow-primary/5 max-w-2xl">
                                <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-primary/30 flex-shrink-0">
                                    <img src={claimedSubject.avatar || 'https://placehold.co/100x100?text=Profile'} className="w-full h-full object-cover" />
                                </div>
                                <div className="flex-1 text-center sm:text-left">
                                    <div className="flex items-center justify-center sm:justify-start gap-2 mb-1">
                                        <h3 className="font-bold text-white text-lg">{claimedSubject.name}</h3>
                                        <ShieldCheck size={16} className="text-primary" />
                                    </div>
                                    <p className="text-primary/70 text-xs font-bold uppercase tracking-widest mb-3">Your Claimed Public Profile</p>
                                    <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                                        <button 
                                            onClick={() => onViewProfile(claimedSubject)}
                                            className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition-all border border-white/10"
                                        >
                                            View Public Page <ExternalLink size={12} />
                                        </button>
                                        <button 
                                            onClick={onEditProfile}
                                            className="flex items-center gap-2 px-4 py-2 bg-primary text-black rounded-xl text-xs font-bold transition-all hover:bg-green-400"
                                        >
                                            <Edit3 size={12} /> Edit Information
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex flex-col gap-3 min-w-[200px] mt-8 lg:mt-0">
                        <button className="flex items-center gap-3 px-5 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white transition-colors text-sm font-medium border border-white/5">
                            <Settings size={18} /> Account Settings
                        </button>
                        <button 
                            onClick={onLogout}
                            className="flex items-center gap-3 px-5 py-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors text-sm font-medium border border-red-500/10"
                        >
                            <LogOut size={18} /> Sign Out
                        </button>
                    </div>
                </div>
            </div>

            {/* Content Tabs */}
            <div className="max-w-7xl mx-auto px-4 sm:px-8 mt-12">
                <div className="flex gap-8 border-b border-white/10 mb-8">
                    <button 
                        onClick={() => setActiveTab('saved')}
                        className={`pb-4 px-2 text-sm font-bold uppercase tracking-wide transition-colors relative ${
                            activeTab === 'saved' ? 'text-white' : 'text-gray-500 hover:text-gray-300'
                        }`}
                    >
                        Saved Images
                        {activeTab === 'saved' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-t-full shadow-[0_0_10px_theme(colors.primary)]" />}
                    </button>
                    <button 
                        onClick={() => setActiveTab('purchased')}
                        className={`pb-4 px-2 text-sm font-bold uppercase tracking-wide transition-colors relative ${
                            activeTab === 'purchased' ? 'text-white' : 'text-gray-500 hover:text-gray-300'
                        }`}
                    >
                        Purchased Assets
                        {activeTab === 'purchased' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-t-full shadow-[0_0_10px_theme(colors.primary)]" />}
                    </button>
                </div>

                {/* Grid Content */}
                {activeTab === 'saved' && (
                    <div className="animate-slide-up">
                        {savedImages.length > 0 ? (
                            <MasonryGrid 
                                images={savedImages} 
                                onImageClick={(img) => onImageClick(img, savedImages)} 
                                savedIds={new Set(savedImages.map(i => i.id))}
                                onSave={(e, img) => {
                                    e.stopPropagation();
                                    onUnsave(img);
                                }}
                                subjects={subjects}
                            />
                        ) : (
                            <div className="flex flex-col items-center justify-center py-20 border-2 border-dashed border-white/10 rounded-2xl bg-white/5">
                                <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
                                     <Heart size={32} className="text-gray-600" />
                                </div>
                                <h3 className="text-xl font-bold text-white mb-2">No saved images yet</h3>
                                <p className="text-gray-500">Heart items while browsing to save them here.</p>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'purchased' && (
                    <div className="animate-slide-up">
                        {loadingPurchases ? (
                            <div className="flex flex-col items-center justify-center py-32">
                                <Loader2 size={32} className="animate-spin text-primary mb-4" />
                                <p className="text-gray-400">Loading your assets...</p>
                            </div>
                        ) : purchasedAssets.length > 0 ? (
                            <MasonryGrid 
                                images={purchasedAssets as GalleryImage[]} 
                                onImageClick={(img) => onImageClick(img, purchasedAssets as GalleryImage[])} 
                                subjects={subjects}
                            />
                        ) : (
                            <div className="flex flex-col items-center justify-center py-20 border-2 border-dashed border-white/10 rounded-2xl bg-white/5">
                                 <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
                                    <Download size={32} className="text-gray-600" />
                                 </div>
                                 <h3 className="text-xl font-bold text-white mb-2">No purchased assets</h3>
                                 <p className="text-gray-500">Your bought items will appear here for redownload.</p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};
