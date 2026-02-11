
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

import { DataService } from '../../services/dataService';
import { ClaimService } from '../../services/claimService';

interface AdminDashboardProps {
  onLogout: () => void;
  onNavigate: (view: string) => void;

  // Shared Public State (Passed from App.tsx)
  subjects: Subject[];
  setSubjects: React.Dispatch<React.SetStateAction<Subject[]>>;
  categories: Category[];
  setCategories: React.Dispatch<React.SetStateAction<Category[]>>;
  onViewSubject: (subject: Subject) => void;

  // Optional props for backward compatibility or linking (often unused in favor of internal fetch)
  images?: GalleryImage[];
  setImages?: React.Dispatch<React.SetStateAction<GalleryImage[]>>;

  settings: SiteSettings | null;
  onSaveSettings: (settings: SiteSettings) => Promise<void>;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = (props) => {
  const [activeTab, setActiveTab] = useState('overview');

  // Internal State for Full Admin Data
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [videos, setVideos] = useState<GalleryVideo[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  // Subjects & Categories are from props
  const [claims, setClaims] = useState<ProfileClaim[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // Fetch all data on mount
  React.useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const [imgs, vids, evts, ints, cols, camps, txs, usrs, clms] = await Promise.all([
          DataService.getAll<GalleryImage>('images'), // No limit
          DataService.getAll<GalleryVideo>('videos'),
          DataService.getAll<Event>('events'),
          DataService.getAll<Interview>('interviews'),
          DataService.getAll<Collection>('collections'),
          DataService.getAll<Campaign>('campaigns'),
          DataService.getAll<Transaction>('transactions'),
          DataService.getAll<User>('users'),
          ClaimService.getAllClaims()
        ]);

        setImages(imgs);
        setVideos(vids);
        setEvents(evts);
        setInterviews(ints);
        setCollections(cols);
        setCampaigns(camps);
        setTransactions(txs);
        setUsers(usrs);
        setClaims(clms);
      } catch (err) {
        console.error("Admin Dashboard Fetch Error:", err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const handleApproveClaim = async (id: string) => {
    const claim = claims.find(c => c.id === id);
    if (claim) {
      await ClaimService.updateStatus(id, 'Approved', claim.subjectId);
      setClaims(claims.map(c => c.id === id ? { ...c, status: 'Approved' } : c));
      // Update global subjects state via prop
      props.setSubjects(props.subjects.map(s => s.id === claim.subjectId ? { ...s, isClaimed: true, ownerId: claim.claimantId } : s));
    }
  };

  const handleRejectClaim = async (id: string) => {
    const claim = claims.find(c => c.id === id);
    if (claim) {
      await ClaimService.updateStatus(id, 'Rejected', claim.subjectId);
      setClaims(claims.map(c => c.id === id ? { ...c, status: 'Rejected' } : c));
      // Update global subjects state via prop
      props.setSubjects(props.subjects.map(s => s.id === claim.subjectId ? { ...s, isClaimed: false, ownerId: undefined } : s));
    }
  };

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

  const completedTransactions = transactions.filter(t => t.status === 'Completed');
  const totalRevenue = completedTransactions.reduce((acc, curr) => acc + Number(curr.amount), 0);
  const totalDownloads = completedTransactions.length;
  const pendingClaims = claims.filter(c => c.status === 'Pending').length;
  const totalUsers = users.length;
  const activeUsers = users.filter(u => u.status === 'Active').length;

  const downloadCounts: Record<string, number> = {};
  completedTransactions.forEach(t => {
    downloadCounts[t.itemId] = (downloadCounts[t.itemId] || 0) + 1;
  });

  const topDownloads = Object.entries(downloadCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([id, count]) => {
      const img = images.find(i => i.id === id);
      const vid = videos.find(v => v.id === id);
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
    totalImages: images.length + videos.length,
    totalEvents: events.length,
    totalInterviews: interviews.length,
    pendingClaims,
    totalDownloads,
    totalRevenue,
    totalUsers,
    activeUsers,
    totalSiteViews: props.settings?.totalSiteViews || 0
  };

  const renderContent = () => {
    if (loading) return <div className="flex items-center justify-center h-full"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div></div>;

    // Use local state wrappers for setters for internal state to maintain compatibility with child components
    // If child components expect specific prop types, we might need to adjust them or just pass local setters
    // Luckily useState setters are compatible with React.Dispatch<React.SetStateAction<T>>

    switch (activeTab) {
      case 'overview': return (
        <OverviewTab
          stats={stats}
          topDownloads={topDownloads}
          events={events}
          interviews={interviews}
          campaigns={campaigns}
        />
      );
      case 'assets': return (
        <AssetsTab
          images={images}
          setImages={setImages}
          videos={videos}
          setVideos={setVideos}
          subjects={props.subjects}
          collections={collections}
          events={events}
          categories={props.categories}
        />
      );
      case 'categories': return <CategoriesTab categories={props.categories} setCategories={props.setCategories} />;
      case 'collections': return <CollectionsTab collections={collections} setCollections={setCollections} images={images} setImages={setImages} />;
      case 'events': return <ManagementTabs tab="image-events" data={{
        images, events, interviews, videos, subjects: props.subjects, claims, users
      }} setters={{
        setImages, setEvents, setInterviews, setVideos, setSubjects: props.setSubjects, setAllUsers: setUsers,
        onViewSubject: props.onViewSubject, onApproveClaim: handleApproveClaim, onRejectClaim: handleRejectClaim
      }} />;
      case 'interviews': return <ManagementTabs tab="interview-events" data={{
        images, events, interviews, videos, subjects: props.subjects, claims, users
      }} setters={{
        setImages, setEvents, setInterviews, setVideos, setSubjects: props.setSubjects, setAllUsers: setUsers,
        onViewSubject: props.onViewSubject, onApproveClaim: handleApproveClaim, onRejectClaim: handleRejectClaim
      }} />;
      case 'profiles': return <ManagementTabs tab="profiles" data={{
        images, events, interviews, videos, subjects: props.subjects, claims, users
      }} setters={{
        setImages, setEvents, setInterviews, setVideos, setSubjects: props.setSubjects, setAllUsers: setUsers,
        onViewSubject: props.onViewSubject, onApproveClaim: handleApproveClaim, onRejectClaim: handleRejectClaim
      }} />;
      case 'users': return <ManagementTabs tab="users" data={{
        images, events, interviews, videos, subjects: props.subjects, claims, users
      }} setters={{
        setImages, setEvents, setInterviews, setVideos, setSubjects: props.setSubjects, setAllUsers: setUsers,
        onViewSubject: props.onViewSubject, onApproveClaim: handleApproveClaim, onRejectClaim: handleRejectClaim
      }} />;
      case 'claims': return <ManagementTabs tab="claims" data={{
        images, events, interviews, videos, subjects: props.subjects, claims, users
      }} setters={{
        setImages, setEvents, setInterviews, setVideos, setSubjects: props.setSubjects, setAllUsers: setUsers,
        onViewSubject: props.onViewSubject, onApproveClaim: handleApproveClaim, onRejectClaim: handleRejectClaim
      }} />;
      case 'ads': return <AdsTab campaigns={campaigns} setCampaigns={setCampaigns} collections={collections} events={events} images={images} />;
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
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${activeTab === item.id
                  ? 'bg-primary text-black shadow-lg shadow-primary/20'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
              >
                <Icon size={18} />
                {item.label}
                {item.id === 'claims' && pendingClaims > 0 && (
                  <span className="ml-auto bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">{pendingClaims}</span>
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
