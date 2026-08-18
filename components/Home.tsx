import React from 'react';
import { Hero } from './Hero';
import { Event, Interview, Subject, SiteSettings, Category } from '../types';
import { Globe, Video, ArrowRight, Play } from 'lucide-react';

interface HomeProps {
    events: Event[];
    interviews: Interview[];
    onEventClick: (event: Event) => void;
    onInterviewClick: (interview: Interview) => void;
    onSearch: (query: string) => void;
    onNavigate: (view: any, data?: any) => void;
    subjects?: Subject[];
    settings: SiteSettings | null;
    categories: Category[];
}

export const Home: React.FC<HomeProps> = ({
    events,
    interviews,
    onEventClick,
    onInterviewClick,
    onSearch,
    onNavigate,
    subjects,
    settings,
    categories
}) => {
    return (
        <div className="w-full animate-fade-in pb-20">
            <Hero
                onSearch={onSearch}
                settings={settings}
                subjects={subjects}
                onSubjectSelect={(sub) => onNavigate('subject-profile', sub)}
            />

            {/* Dynamic Categories Nav (Smooth Scroll Glass) */}
            <div className="sticky top-16 z-40 bg-black/60 backdrop-blur-xl border-b border-white/5 supports-[backdrop-filter]:bg-black/30">
                <div className="max-w-7xl mx-auto px-4 sm:px-8">
                    <div className="flex items-center justify-start sm:justify-center gap-4 py-4 overflow-x-auto no-scrollbar whitespace-nowrap mask-linear-fade scroll-smooth">
                        <button
                            onClick={() => onNavigate('gallery')}
                            className="text-xs font-bold px-5 py-2 rounded-full transition-all duration-300 bg-white text-black shadow-lg shadow-white/10 hover:scale-105 active:scale-95"
                        >
                            All Assets
                        </button>
                        {categories.sort((a, b) => (a.order || 0) - (b.order || 0)).map((cat) => (
                            <button
                                key={cat.id}
                                onClick={() => onSearch(cat.name)}
                                className="text-xs font-medium px-5 py-2 rounded-full transition-all duration-300 text-white/60 border border-white/5 hover:text-white hover:bg-white/5 hover:border-white/10 active:scale-95 text-[11px]"
                            >
                                {cat.name}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Featured Cards Section */}
            <section className="pt-12 px-4 sm:px-8 max-w-[1800px] mx-auto">
                <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-6 mb-16">

                    {/* Events Card */}
                    <div
                        onClick={() => onNavigate('events')}
                        className="group relative h-[400px] rounded-[32px] overflow-hidden cursor-pointer border border-[#00d26a]/20 shadow-[0_0_20px_rgba(0,210,106,0.1)] transition-all duration-500 hover:scale-[1.01] hover:border-[#00d26a]/50 hover:shadow-[0_0_30px_rgba(0,210,106,0.25)] backdrop-blur-xl"
                    >
                        <img
                            src={settings?.eventsImage || "/events-card.jpg"}
                            alt="Events"
                            loading="lazy"
                            width={800}
                            height={400}
                            sizes="(max-width: 768px) 100vw, 50vw"
                            className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 opacity-80"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                        <div className="absolute inset-0 p-8 md:p-12 flex flex-col justify-end items-start">
                            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/10 text-white/90 text-[10px] font-bold tracking-widest uppercase mb-4">
                                <Globe size={10} /> Global Coverage
                            </div>
                            <h3 className="text-4xl md:text-5xl font-bold text-white mb-2 tracking-tight">Events</h3>
                            <p className="text-white/60 text-lg mb-8 max-w-md font-light">High-resolution archives of significant moments.</p>
                            <button className="flex items-center gap-2 px-6 py-3 rounded-full bg-white/10 hover:bg-white/20 text-white text-sm font-medium backdrop-blur-xl border border-white/10 transition-all">
                                Explore <ArrowRight size={14} />
                            </button>
                        </div>
                    </div>

                    {/* Interviews Card */}
                    <div
                        onClick={() => onNavigate('interviews')}
                        className="group relative h-[400px] rounded-[32px] overflow-hidden cursor-pointer border border-[#00d26a]/20 shadow-[0_0_20px_rgba(0,210,106,0.1)] transition-all duration-500 hover:scale-[1.01] hover:border-[#00d26a]/50 hover:shadow-[0_0_30px_rgba(0,210,106,0.25)] backdrop-blur-xl"
                    >
                        <img
                            src={settings?.interviewsImage || "/interviews-card.jpg"}
                            alt="Interviews"
                            loading="lazy"
                            width={800}
                            height={400}
                            sizes="(max-width: 768px) 100vw, 50vw"
                            className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 opacity-80"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                        <div className="absolute inset-0 p-8 md:p-12 flex flex-col justify-end items-start">
                            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/10 text-white/90 text-[10px] font-bold tracking-widest uppercase mb-4">
                                <Video size={10} /> Exclusive Media
                            </div>
                            <h3 className="text-4xl md:text-5xl font-bold text-white mb-2 tracking-tight">Interviews</h3>
                            <p className="text-white/60 text-lg mb-8 max-w-md font-light">In-depth conversations with personalities.</p>
                            <button className="flex items-center gap-2 px-6 py-3 rounded-full bg-white text-black text-sm font-bold hover:bg-gray-200 transition-colors">
                                Watch Now <Play size={14} fill="black" />
                            </button>
                        </div>
                    </div>

                </div>

            </section>
        </div>
    );
};
