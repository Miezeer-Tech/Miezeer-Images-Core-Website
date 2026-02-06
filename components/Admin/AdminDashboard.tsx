
import React, { useState } from 'react';
import { LayoutDashboard, Image, Layers, Calendar, Video, Users, Megaphone, Settings, Database, LogOut, Home, UserCheck, Tag } from 'lucide-react';
import { OverviewTab } from './OverviewTab';
import { AssetsTab } from './AssetsTab';
import { CollectionsTab } from './CollectionsTab';
import { AdsTab } from './AdsTab';
import { SettingsTab } from './SettingsTab';
import { ManagementTabs } from './ManagementTabs';
import { CategoriesTab } from './CategoriesTab';
import { GalleryImage, GalleryVideo, Event, Interview, Collection, Campaign, Subject, ProfileClaim, SiteSettings, Transaction, User, Category } from '../../types';

interface AdminDashboardProps {
  onLogout: () => void;
  onNavigate: (view: string) => void;
  images: GalleryImage[];
  setImages: React.Dispatch<React.SetStateAction<GalleryImage[]>>;
  events: Event[];
  setEvents: React.Dispatch<React.SetStateAction<Event[]>>;
  interviews: Interview[];
  setInterviews: React.Dispatch<React.SetStateAction<Interview[]>>;
  videos: GalleryVideo[];
  setVideos: React.Dispatch<React.SetStateAction<GalleryVideo[]>>;
  collections: Collection[];
  setCollections: React.Dispatch<React.SetStateAction<Collection[]>>;
  campaigns: Campaign[];
  setCampaigns: React.Dispatch<React.SetStateAction<Campaign[]>>;
  subjects: Subject[];
  setSubjects: React.Dispatch<React.SetStateAction<Subject[]>>;
  categories: Category[];
  setCategories: React.Dispatch<React.SetStateAction<Category[]>>;
  claims: ProfileClaim[];
  transactions: Transaction[];
  users: User[]; 
  setAllUsers: React.Dispatch<React.SetStateAction<User[]>>;
  onApproveClaim: (id: string) => void;
  onRejectClaim: (id: string) => void;
  onViewSubject: (subject: Subject) => void;
  settings: SiteSettings | null;
  onSaveSettings: (settings: SiteSettings) => Promise<void>;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = (props) => {
  const [activeTab, setActiveTab] = useState('overview');

  const menuItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'assets', label: 'Assets', icon: Image },
    { id: 'categories', label: 'Categories', icon: Tag },
    { id: 'collections', label: 'Collections', icon: Layers },
    { id: 'events', label: 'Events', icon: Calendar },
    { id: 'interviews', label: 'Interviews', icon: Video },
    { id: 'profiles', label: 'Profiles', icon: Users },
    { id: 'claims', label: 'Claims', icon: UserCheck },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'ads', label: 'Campaigns', icon: Megaphone },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const completedTransactions = props.transactions.filter(t => t.status === 'Completed');
  const totalRevenue = completedTransactions.reduce((acc, curr) => acc + Number(curr.amount), 0);
  const totalDownloads = completedTransactions.length;
  const pendingClaims = props.claims.filter(c => c.status === 'Pending').length;
  const totalUsers = props.users.length;
  const activeUsers = props.users.filter(u => u.status === 'Active').length;

  const downloadCounts: Record<string, number> = {};
  completedTransactions.forEach(t => {
      downloadCounts[t.itemId] = (downloadCounts[t.itemId] || 0) + 1;
  });

  const topDownloads = Object.entries(downloadCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5) 
      .map(([id, count]) => {
          const img = props.images.find(i => i.id === id);
          const vid = props.videos.find(v => v.id === id);
          if (!img && !vid) return null;
          
          return {
              id,
              title: img?.title || vid?.title || 'Unknown Asset',
              thumbnail: img?.optimizedUrl || img?.url || vid?.thumbnail || '',
              type: img ? 'Image' : 'Video',
              count
          };
      })
      .filter(item => item !== null) as any[];

  const stats = {
    totalImages: props.images.length + props.videos.length, 
    totalEvents: props.events.length,
    totalInterviews: props.interviews.length,
    pendingClaims,
    totalDownloads,
    totalRevenue,
    totalUsers,
    activeUsers,
    totalSiteViews: props.settings?.totalSiteViews || 0
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'overview': return (
        <OverviewTab 
            stats={stats} 
            topDownloads={topDownloads} 
            events={props.events} 
            interviews={props.interviews} 
            campaigns={props.campaigns} 
        />
      );
      case 'assets': return (
        <AssetsTab 
            images={props.images} 
            setImages={props.setImages} 
            videos={props.videos} 
            setVideos={props.setVideos} 
            subjects={props.subjects} 
            collections={props.collections} 
            events={props.events} 
            categories={props.categories} 
        />
      );
      case 'categories': return <CategoriesTab categories={props.categories} setCategories={props.setCategories} />;
      case 'collections': return <CollectionsTab collections={props.collections} setCollections={props.setCollections} images={props.images} setImages={props.setImages} />;
      case 'events': return <ManagementTabs tab="image-events" data={{...props, claims: props.claims}} setters={props} />;
      case 'interviews': return <ManagementTabs tab="interview-events" data={{...props, claims: props.claims}} setters={props} />;
      case 'profiles': return <ManagementTabs tab="profiles" data={{...props, claims: props.claims}} setters={props} />;
      case 'users': return <ManagementTabs tab="users" data={{...props, claims: props.claims}} setters={props} />;
      case 'claims': return <ManagementTabs tab="claims" data={{...props, claims: props.claims}} setters={props} />;
      case 'ads': return <AdsTab campaigns={props.campaigns} setCampaigns={props.setCampaigns} collections={props.collections} events={props.events} images={props.images} />;
      case 'settings': return <SettingsTab settings={props.settings} onSave={props.onSaveSettings} />;
      default: return null;
    }
  };

  return (
    <div className="flex h-screen bg-black text-white overflow-hidden font-sans">
      <aside className="w-64 border-r border-white/10 flex flex-col bg-surface/50 backdrop-blur-xl">
        <div className="p-6 border-b border-white/10 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-emerald-700 flex items-center justify-center shadow-lg shadow-primary/20">
             <span className="font-bold text-white text-lg">M</span>
          </div>
          <span className="font-bold text-lg tracking-wide">Admin</span>
        </div>
        
        <nav className="flex-1 overflow-y-auto p-4 space-y-1 custom-scrollbar">
          {menuItems.map(item => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                  activeTab === item.id 
                    ? 'bg-primary text-black shadow-lg shadow-primary/20' 
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon size={18} />
                {item.label}
                {item.id === 'claims' && stats.pendingClaims > 0 && (
                  <span className="ml-auto bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">{stats.pendingClaims}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2">
           <button 
            onClick={() => props.onNavigate('home')}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-gray-400 hover:text-white hover:bg-white/5 transition-all"
          >
            <Home size={18} /> Public Site
          </button>
          <button 
            onClick={props.onLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-400 hover:bg-red-500/10 transition-all"
          >
            <LogOut size={18} /> Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto bg-background p-8 custom-scrollbar">
        {renderContent()}
      </main>
    </div>
  );
};
