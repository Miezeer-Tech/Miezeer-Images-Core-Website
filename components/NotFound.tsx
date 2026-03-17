import React from 'react';
import { Helmet } from 'react-helmet-async';
import { Home, ArrowLeft, Search } from 'lucide-react';

interface NotFoundProps {
    onNavigate: (view: string, data?: any) => void;
}

export const NotFound: React.FC<NotFoundProps> = ({ onNavigate }) => {
    return (
        <div className="min-h-[70vh] flex flex-col items-center justify-center px-4 py-20 text-center relative overflow-hidden">
            <Helmet>
                <title>Page Not Found | Miezeer Images</title>
                <meta name="robots" content="noindex, nofollow" />
            </Helmet>

            {/* Luxury Background Glow */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[120px] pointer-events-none -z-10 animate-pulse-slow"></div>

            {/* Main Content */}
            <div className="max-w-2xl mx-auto space-y-8 animate-fade-in-up">
                {/* Large 404 Label */}
                <div className="relative inline-block">
                    <h1 className="text-[12rem] md:text-[15rem] font-black leading-none tracking-tighter text-white/5 select-none hover:text-white/10 transition-colors duration-700">
                        404
                    </h1>
                    <div className="absolute inset-0 flex items-center justify-center mt-8">
                        <span className="text-primary text-xs font-black uppercase tracking-[1em] drop-shadow-[0_0_15px_rgba(255,255,255,0.3)]">
                            Sight Lost
                        </span>
                    </div>
                </div>

                <div className="space-y-4">
                    <h2 className="text-4xl md:text-5xl font-black text-white tracking-tight uppercase leading-none italic">
                        Visual Unknown.
                    </h2>
                    <p className="text-zinc-500 text-lg md:text-xl font-medium max-w-md mx-auto leading-relaxed">
                        The perspective you're looking for doesn't exist or has moved beyond the lens.
                    </p>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-8">
                    <button
                        onClick={() => onNavigate('home')}
                        className="w-full sm:w-auto flex items-center justify-center gap-3 bg-white text-black px-10 py-5 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-zinc-200 transition-all shadow-[0_20px_40px_-10px_rgba(255,255,255,0.2)] hover:scale-105 active:scale-95 group"
                    >
                        <Home size={18} />
                        Back to Vision
                    </button>

                    <button
                        onClick={() => {
                            if (window.history.length > 1) {
                                window.history.back();
                            } else {
                                onNavigate('home');
                            }
                        }}
                        className="w-full sm:w-auto flex items-center justify-center gap-3 bg-zinc-800/40 backdrop-blur-xl border border-white/10 text-white px-10 py-5 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-zinc-800/60 transition-all hover:scale-105 active:scale-95"
                    >
                        <ArrowLeft size={18} />
                        Go Back
                    </button>
                </div>

                {/* Suggestion Section */}
                <div className="pt-12 border-t border-white/5 opacity-50 hover:opacity-100 transition-opacity">
                    <p className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.3em] mb-4">
                        Try searching for something else
                    </p>
                    <div
                        onClick={() => onNavigate('search', '')}
                        className="flex items-center justify-center gap-2 text-primary cursor-pointer hover:underline text-xs font-bold"
                    >
                        <Search size={14} /> Browse all assets
                    </div>
                </div>
            </div>
        </div>
    );
};
