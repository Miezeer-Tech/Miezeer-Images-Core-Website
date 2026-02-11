import React from 'react';
import { X, ShieldCheck, UploadCloud, User as UserIcon, LogOut } from 'lucide-react';
import { GlassSearchBar } from './GlassSearchBar';
import { User as UserType } from '../types';

interface MobileMenuProps {
    user: UserType | null;
    cartCount: number;
    searchQuery: string;
    setSearchQuery: (query: string) => void;
    onSearch: () => void;
    onNavigate: (view: string) => void;
    onClose: () => void;
    onLogin: () => void;
    onLogout: () => void;
    onBuyCredits: () => void;
    getDisplayName: () => string;
}

const MobileMenu: React.FC<MobileMenuProps> = ({
    user,
    cartCount,
    searchQuery,
    setSearchQuery,
    onSearch,
    onNavigate,
    onClose,
    onLogin,
    onLogout,
    onBuyCredits,
    getDisplayName
}) => {
    return (
        <div className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-xl animate-fade-in flex flex-col p-6 lg:hidden">
            <div className="flex justify-between items-center mb-12">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-emerald-700 flex items-center justify-center shadow-lg shadow-primary/20">
                        <span className="font-bold text-white text-lg">M</span>
                    </div>
                    <div className="flex flex-col leading-none">
                        <span className="text-sm font-bold text-white tracking-wide">Miezeer</span>
                        <span className="text-[10px] font-medium text-white/50 tracking-widest uppercase">Images</span>
                    </div>
                </div>
                <button
                    onClick={onClose}
                    className="p-2 text-white/60 hover:text-white rounded-full hover:bg-white/10 transition-colors"
                    aria-label="Close Navigation Menu"
                >
                    <X size={24} />
                </button>
            </div>

            <div className="mb-8">
                <GlassSearchBar
                    value={searchQuery}
                    onChange={setSearchQuery}
                    onSearchClick={onSearch}
                    placeholder="Search assets..."
                    className="w-full"
                />
            </div>

            <nav className="flex flex-col gap-6 text-2xl font-bold text-white/80">
                <button onClick={() => { onNavigate('home'); onClose(); }} className="text-left hover:text-primary transition-colors">Home</button>
                <button onClick={() => { onNavigate('editorial'); onClose(); }} className="text-left hover:text-primary transition-colors">Editorial</button>
                <button onClick={() => { onNavigate('collections'); onClose(); }} className="text-left hover:text-primary transition-colors">Collections</button>
                <button onClick={() => { onNavigate('videos'); onClose(); }} className="text-left hover:text-primary transition-colors">Videos</button>
                <button onClick={() => { onNavigate('interviews'); onClose(); }} className="text-left hover:text-primary transition-colors">Interviews</button>
                <button onClick={() => { onNavigate('events'); onClose(); }} className="text-left hover:text-primary transition-colors">Events</button>
                <button onClick={() => { onNavigate('cart'); onClose(); }} className="text-left hover:text-primary transition-colors">Cart ({cartCount})</button>
            </nav>

            <div className="mt-auto flex flex-col gap-4">
                {user ? (
                    <div className="space-y-4">
                        {user.role === 'Admin' && (
                            <button
                                onClick={() => { onNavigate('admin'); onClose(); }}
                                className="w-full py-4 bg-primary/20 text-primary font-bold rounded-xl border border-primary/20 transition-colors flex items-center justify-center gap-2"
                            >
                                <ShieldCheck size={18} /> Admin Panel
                            </button>
                        )}
                        {user.role === 'Contributor' && (
                            <button
                                onClick={() => { onNavigate('contributor-dashboard'); onClose(); }}
                                className="w-full py-4 bg-blue-500/20 text-blue-400 font-bold rounded-xl border border-blue-500/20 transition-colors flex items-center justify-center gap-2"
                            >
                                <UploadCloud size={18} /> Contributor Portal
                            </button>
                        )}
                        <button
                            onClick={() => { onNavigate('user-dashboard'); onClose(); }}
                            className="flex items-center justify-between w-full px-4 py-3 bg-white/5 rounded-xl border border-white/5"
                        >
                            <span className="text-sm text-gray-400">Dashboard ({getDisplayName()})</span>
                            <UserIcon size={16} className="text-white" />
                        </button>
                        <button
                            onClick={() => { onBuyCredits(); onClose(); }}
                            className="w-full py-4 bg-primary/10 text-primary font-bold rounded-xl border border-primary/20 transition-colors"
                        >
                            Buy Credits ({user.credits})
                        </button>
                        <button
                            onClick={() => { onLogout(); onClose(); }}
                            className="w-full py-4 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-bold rounded-xl border border-red-500/20 transition-colors"
                        >
                            Sign Out
                        </button>
                    </div>
                ) : (
                    <button
                        onClick={() => { onLogin(); onClose(); }}
                        className="w-full py-4 bg-white hover:bg-gray-200 text-black font-bold rounded-xl transition-colors shadow-lg shadow-white/10"
                    >
                        Sign In
                    </button>
                )}
            </div>
        </div>
    );
};

export default MobileMenu;
