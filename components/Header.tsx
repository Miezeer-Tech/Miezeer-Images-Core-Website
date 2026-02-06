
import React, { useState, useEffect } from 'react';
import { Menu, ShoppingBag, Database, Zap, X, User as UserIcon, LogOut, LayoutDashboard, ShieldCheck, UploadCloud } from 'lucide-react';
import { User as UserType } from '../types';

interface HeaderProps {
  user: UserType | null;
  cartCount: number;
  onOpenGenerator: () => void;
  onNavigate: (view: any) => void;
  onSearchClick: () => void;
  onLoginClick: () => void;
  onLogoutClick: () => void;
  onBuyCredits: () => void;
}

export const Header: React.FC<HeaderProps> = ({ 
    user, 
    cartCount,
    onOpenGenerator, 
    onNavigate, 
    onSearchClick,
    onLoginClick,
    onLogoutClick,
    onBuyCredits
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const NavLink = ({ label, view }: { label: string, view: string }) => (
    <button 
      onClick={() => onNavigate(view)} 
      className="text-sm font-medium text-white/70 hover:text-white transition-colors tracking-wide"
    >
      {label}
    </button>
  );

  // Helper to get display name
  const getDisplayName = () => {
    if (!user) return '';
    return user.name || user.email.split('@')[0];
  };

  return (
    <>
    <header 
      className={`sticky top-0 z-50 w-full transition-all duration-500 ease-in-out ${
        scrolled 
          ? 'bg-black/60 backdrop-blur-xl border-b border-white/10 shadow-lg supports-[backdrop-filter]:bg-black/40' 
          : 'bg-transparent border-b border-transparent'
      }`}
    >
      <div className="w-full px-6">
        <div className="flex justify-between items-center h-16">
          
          <div className="flex items-center gap-12">
            {/* Logo */}
            <div 
              className="flex items-center cursor-pointer select-none gap-2" 
              onClick={() => onNavigate('home')}
            >
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-emerald-700 flex items-center justify-center shadow-lg shadow-primary/20">
                 <span className="font-bold text-white text-lg">M</span>
              </div>
              <div className="flex flex-col leading-none">
                 <span className="text-sm font-bold text-white tracking-wide">Miezeer</span>
                 <span className="text-[10px] font-medium text-white/50 tracking-widest uppercase">Images</span>
              </div>
            </div>
            
            {/* Navigation Links (Desktop) */}
            <nav className="hidden lg:flex items-center space-x-1 px-4 py-1.5 rounded-full bg-white/5 border border-white/5 backdrop-blur-md">
              <div className="px-4"><NavLink label="Home" view="home" /></div>
              <div className="w-px h-3 bg-white/10"></div>
              <div className="px-4"><NavLink label="Editorial" view="editorial" /></div>
              <div className="w-px h-3 bg-white/10"></div>
              <div className="px-4"><NavLink label="Collections" view="collections" /></div>
              <div className="w-px h-3 bg-white/10"></div>
              <div className="px-4"><NavLink label="Videos" view="videos" /></div>
              <div className="w-px h-3 bg-white/10"></div>
              <div className="px-4"><NavLink label="Interviews" view="interviews" /></div>
              <div className="w-px h-3 bg-white/10"></div>
              <div className="px-4"><NavLink label="Events" view="events" /></div>
            </nav>
          </div>

          {/* Right Action Area */}
          <div className="flex items-center gap-4">
             
             {/* Credits */}
             {user && (
                 <button 
                    onClick={onBuyCredits}
                    className="hidden sm:flex items-center gap-2 text-white/60 text-xs font-medium bg-white/5 px-3 py-1.5 rounded-full border border-white/5 hover:bg-white/10 hover:text-white transition-colors"
                 >
                    <Database size={12} className="text-primary" />
                    <span>{user.credits} Credits</span>
                    <span className="ml-1 text-primary text-[10px] uppercase font-bold">+ Buy</span>
                 </button>
             )}

             {/* Cart */}
             <button 
                onClick={() => onNavigate('cart')}
                className="relative text-white/70 hover:text-white transition-colors p-2 hover:bg-white/10 rounded-full"
             >
                <ShoppingBag size={18} />
                {cartCount > 0 && (
                    <span className="absolute top-0 right-0 w-4 h-4 bg-primary text-[10px] font-bold text-black flex items-center justify-center rounded-full animate-blob">
                        {cartCount}
                    </span>
                )}
             </button>

             {/* Login / User Menu */}
             {user ? (
                 <div className="relative">
                     <button 
                        onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                        className="hidden sm:flex items-center gap-2 p-1 pr-3 rounded-full hover:bg-white/5 border border-transparent hover:border-white/10 transition-all"
                     >
                         <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-blue-500 to-purple-500 flex items-center justify-center text-xs font-bold text-white">
                            {getDisplayName()[0].toUpperCase()}
                         </div>
                         <span className="text-xs text-white/80 font-medium">{getDisplayName()}</span>
                     </button>

                     {isUserMenuOpen && (
                         <div className="absolute right-0 top-full mt-2 w-48 bg-surface border border-white/10 rounded-xl shadow-2xl py-2 animate-fade-in flex flex-col z-50">
                             {user.role === 'Admin' && (
                                <button 
                                    onClick={() => { onNavigate('admin'); setIsUserMenuOpen(false); }}
                                    className="px-4 py-3 text-sm text-primary hover:bg-white/5 text-left flex items-center gap-2 border-b border-white/5 font-bold"
                                >
                                    <ShieldCheck size={16} /> Admin Panel
                                </button>
                             )}
                             {user.role === 'Contributor' && (
                                <button 
                                    onClick={() => { onNavigate('contributor-dashboard'); setIsUserMenuOpen(false); }}
                                    className="px-4 py-3 text-sm text-blue-400 hover:bg-white/5 text-left flex items-center gap-2 border-b border-white/5 font-bold"
                                >
                                    <UploadCloud size={16} /> Contributor Portal
                                </button>
                             )}
                             <button 
                                onClick={() => { onNavigate('user-dashboard'); setIsUserMenuOpen(false); }}
                                className="px-4 py-3 text-sm text-white/80 hover:text-white hover:bg-white/5 text-left flex items-center gap-2"
                             >
                                <LayoutDashboard size={16} /> My Dashboard
                             </button>
                             <button 
                                onClick={() => { onBuyCredits(); setIsUserMenuOpen(false); }}
                                className="px-4 py-3 text-sm text-white/80 hover:text-white hover:bg-white/5 text-left flex items-center gap-2"
                             >
                                <Database size={16} /> Buy Credits
                             </button>
                             <div className="h-px bg-white/10 my-1"></div>
                             <button 
                                onClick={() => { onLogoutClick(); setIsUserMenuOpen(false); }}
                                className="px-4 py-3 text-sm text-red-400 hover:bg-red-500/10 text-left flex items-center gap-2"
                             >
                                <LogOut size={16} /> Log Out
                             </button>
                         </div>
                     )}
                 </div>
             ) : (
                <button 
                    onClick={onLoginClick}
                    className="hidden sm:block text-xs font-bold bg-white text-black px-4 py-2 rounded-full hover:bg-gray-200 transition-colors shadow-lg shadow-white/10"
                >
                    Sign In
                </button>
             )}

             {/* Mobile Menu Button */}
             <button 
                className="lg:hidden text-white/80 p-2 hover:text-white transition-colors"
                onClick={() => setIsMobileMenuOpen(true)}
             >
                <Menu size={20} />
             </button>
          </div>
        </div>
      </div>
    </header>

    {/* Mobile Menu Overlay */}
    {isMobileMenuOpen && (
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
                    onClick={() => setIsMobileMenuOpen(false)} 
                    className="p-2 text-white/60 hover:text-white rounded-full hover:bg-white/10 transition-colors"
                >
                    <X size={24} />
                </button>
            </div>
            
            <nav className="flex flex-col gap-6 text-2xl font-bold text-white/80">
                <button onClick={() => { onNavigate('home'); setIsMobileMenuOpen(false); }} className="text-left hover:text-primary transition-colors">Home</button>
                <button onClick={() => { onNavigate('editorial'); setIsMobileMenuOpen(false); }} className="text-left hover:text-primary transition-colors">Editorial</button>
                <button onClick={() => { onNavigate('collections'); setIsMobileMenuOpen(false); }} className="text-left hover:text-primary transition-colors">Collections</button>
                <button onClick={() => { onNavigate('videos'); setIsMobileMenuOpen(false); }} className="text-left hover:text-primary transition-colors">Videos</button>
                <button onClick={() => { onNavigate('interviews'); setIsMobileMenuOpen(false); }} className="text-left hover:text-primary transition-colors">Interviews</button>
                <button onClick={() => { onNavigate('events'); setIsMobileMenuOpen(false); }} className="text-left hover:text-primary transition-colors">Events</button>
                <button onClick={() => { onNavigate('cart'); setIsMobileMenuOpen(false); }} className="text-left hover:text-primary transition-colors">Cart ({cartCount})</button>
            </nav>
            
            <div className="mt-auto flex flex-col gap-4">
                {user ? (
                    <div className="space-y-4">
                        {user.role === 'Admin' && (
                            <button 
                                onClick={() => { onNavigate('admin'); setIsMobileMenuOpen(false); }}
                                className="w-full py-4 bg-primary/20 text-primary font-bold rounded-xl border border-primary/20 transition-colors flex items-center justify-center gap-2"
                            >
                                <ShieldCheck size={18} /> Admin Panel
                            </button>
                        )}
                        {user.role === 'Contributor' && (
                            <button 
                                onClick={() => { onNavigate('contributor-dashboard'); setIsMobileMenuOpen(false); }}
                                className="w-full py-4 bg-blue-500/20 text-blue-400 font-bold rounded-xl border border-blue-500/20 transition-colors flex items-center justify-center gap-2"
                            >
                                <UploadCloud size={18} /> Contributor Portal
                            </button>
                        )}
                        <button 
                             onClick={() => { onNavigate('user-dashboard'); setIsMobileMenuOpen(false); }}
                            className="flex items-center justify-between w-full px-4 py-3 bg-white/5 rounded-xl border border-white/5"
                        >
                            <span className="text-sm text-gray-400">Dashboard ({getDisplayName()})</span>
                            <UserIcon size={16} className="text-white" />
                        </button>
                         <button 
                            onClick={() => { onBuyCredits(); setIsMobileMenuOpen(false); }}
                            className="w-full py-4 bg-primary/10 text-primary font-bold rounded-xl border border-primary/20 transition-colors"
                        >
                            Buy Credits ({user.credits})
                        </button>
                        <button 
                            onClick={() => { onLogoutClick(); setIsMobileMenuOpen(false); }}
                            className="w-full py-4 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-bold rounded-xl border border-red-500/20 transition-colors"
                        >
                            Sign Out
                        </button>
                    </div>
                ) : (
                    <button 
                        onClick={() => { onLoginClick(); setIsMobileMenuOpen(false); }}
                        className="w-full py-4 bg-white hover:bg-gray-200 text-black font-bold rounded-xl transition-colors shadow-lg shadow-white/10"
                    >
                        Sign In
                    </button>
                )}
            </div>
        </div>
    )}
    </>
  );
};
