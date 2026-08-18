
import React, { useState } from 'react';
import { LayoutDashboard, Image, Layers, Calendar, Video, Users, Megaphone, Settings, Database, LogOut, Home, UserCheck, Tag, ScanFace, Camera } from 'lucide-react';
import { OverviewTab } from './OverviewTab';
import { AssetsTab } from './AssetsTab';
import { CollectionsTab } from './CollectionsTab';
import { AdsTab } from './AdsTab';
import { SettingsTab } from './SettingsTab';
import { ManagementTabs } from './ManagementTabs';
import { CategoriesTab } from './CategoriesTab';
import { SubmissionsTab } from './SubmissionsTab';
import { GalleryImage, GalleryVideo, Event, Interview, Collection, Campaign, Subject, ProfileClaim, SiteSettings, Transaction, User, Category, DownloadLog, EventSubmission } from '../../types';

import { DataService } from '../../services/dataService';
import { ClaimService } from '../../services/claimService';
import { doc, updateDoc, writeBatch, collection, getDocs, query, where } from 'firebase/firestore';
import { getDb } from '../../services/firebase';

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
  const [downloadLogs, setDownloadLogs] = useState<DownloadLog[]>([]);
  const [trafficLogs, setTrafficLogs] = useState<any[]>([]);
  const [pendingTagsCount, setPendingTagsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  // Subscribe to all data on mount
  React.useEffect(() => {
    setLoading(true);
    const unsubscribers: (() => void)[] = [];

    try {
      unsubscribers.push(DataService.subscribe('images', (data) => setImages(data)));
      unsubscribers.push(DataService.subscribe('videos', (data) => setVideos(data)));
      unsubscribers.push(DataService.subscribe('events', (data) => setEvents(data)));
      unsubscribers.push(DataService.subscribe('interviews', (data) => setInterviews(data)));
      unsubscribers.push(DataService.subscribe('collections', (data) => setCollections(data)));
      unsubscribers.push(DataService.subscribe('campaigns', (data) => setCampaigns(data)));
      unsubscribers.push(DataService.subscribe('transactions', (data) => setTransactions(data)));
      unsubscribers.push(DataService.subscribe('users', (data) => setUsers(data)));
      unsubscribers.push(DataService.subscribe('claims', (data) => setClaims(data)));
      unsubscribers.push(DataService.subscribe('downloads_log', (data) => setDownloadLogs(data)));
      unsubscribers.push(DataService.subscribe('traffic_log', (data) => setTrafficLogs(data)));
      // Pending face tags from Known Faces auto-matching
      unsubscribers.push(DataService.subscribe('pending_tags', (data) =>
        setPendingTagsCount(data.filter((t: any) => t.status === 'Pending').length)
      ));

      setLoading(false);
    } catch (err) {
      console.error("Admin Dashboard Listener Error:", err);
      setLoading(false);
    }

    return () => {
      unsubscribers.forEach(unsub => unsub());
    };
  }, []);

  const handleApproveClaim = async (id: string) => {
    const claim = claims.find(c => c.id === id);
    if (claim) {
      const createdUser = await ClaimService.updateStatus(id, 'Approved', claim.subjectId);
      setClaims(claims.map(c => c.id === id ? { ...c, status: 'Approved' } : c));

      // Add or update the claimant in the local users list so they appear in the Users tab immediately
      if (createdUser) {
        setUsers(prev => {
          const exists = prev.some(u => u.id === createdUser.id);
          if (exists) {
            return prev.map(u => u.id === createdUser.id ? { ...u, role: 'Subject' } as User : u);
          }
          return [createdUser as User, ...prev];
        });
      }

      // Update global subjects state via prop
      const ownerId = createdUser?.id || claim.claimantId;
      props.setSubjects(props.subjects.map(s => s.id === claim.subjectId ? { ...s, isClaimed: true, ownerId } : s));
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

  const handleSyncAllCounts = async () => {
    const db = getDb();
    if (!db || isSyncing) return;

    if (!confirm("This will recalculate all image and video counts for events, interviews, and collections. Proceed?")) return;

    setIsSyncing(true);
    try {
      const batch = writeBatch(db);
      let updates = 0;

      // 1. Sync Event Image Counts
      for (const event of events) {
        const imageCount = images.filter(img => img.eventId === event.id).length;
        if (event.imageCount !== imageCount) {
          batch.update(doc(db, 'events', event.id), { imageCount });
          updates++;
        }
      }

      // 2. Sync Interview Video Counts
      for (const interview of interviews) {
        const videoCount = videos.filter(vid => vid.eventId === interview.id).length;
        if (interview.videoCount !== videoCount) {
          batch.update(doc(db, 'interviews', interview.id), { videoCount });
          updates++;
        }
      }

      // 3. Sync Collection Counts (Images + Videos)
      for (const collection of collections) {
        const imageCount = images.filter(img => img.collectionId === collection.id).length;
        const videoCount = videos.filter(vid => vid.collectionId === collection.id).length;
        const totalCount = imageCount + videoCount;
        if (collection.count !== totalCount) {
          batch.update(doc(db, 'collections', collection.id), { count: totalCount });
          updates++;
        }
      }

      if (updates > 0) {
        await batch.commit();
        alert(`Successfully synced ${updates} items.`);
      } else {
        alert("Everything is already in sync!");
      }
    } catch (err) {
      console.error("Sync failed", err);
      alert("Failed to sync counts.");
    } finally {
      setIsSyncing(false);
    }
  };

  const menuItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'assets', label: 'Assets', icon: Image, badge: pendingTagsCount > 0 ? pendingTagsCount : undefined },
    { id: 'categories', label: 'Categories', icon: Tag },
    { id: 'collections', label: 'Collections', icon: Layers },
    { id: 'events', label: 'Events', icon: Calendar },
    { id: 'interviews', label: 'Interviews', icon: Video },
    { id: 'profiles', label: 'Profiles', icon: Users },
    { id: 'submissions', label: 'Event Submissions', icon: Camera },
    { id: 'claims', label: 'Claims', icon: UserCheck },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'ads', label: 'Campaigns', icon: Megaphone },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const completedTransactions = transactions.filter(t => t.status === 'Completed');
  const totalRevenue = completedTransactions.reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
  const totalDownloads = images.reduce((acc, img) => acc + (img.downloads || 0), 0) +
    videos.reduce((acc, vid) => acc + (vid.downloads || 0), 0);
  const pendingClaims = claims.filter(c => c.status === 'Pending').length;
  const totalUsers = users.length;
  const activeUsers = users.filter(u => u.status === 'Active').length;

  const topDownloads = [...images, ...videos]
    .filter(item => (item.downloads || 0) > 0)
    .sort((a, b) => (b.downloads || 0) - (a.downloads || 0))
    .slice(0, 5)
    .map(item => {
      const isImg = 'optimizedUrl' in item || !item.url.includes('.mp4');
      return {
        id: item.id,
        title: item.title,
        thumbnail: isImg ? (item as GalleryImage).optimizedUrl || item.url : (item as any).thumbnail || '',
        type: isImg ? 'Image' : 'Video',
        count: item.downloads || 0
      };
    }) as any[];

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
          downloadLogs={downloadLogs}
          trafficLogs={trafficLogs}
          onSyncCounts={handleSyncAllCounts}
          isSyncing={isSyncing}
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
          interviews={interviews}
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
      case 'submissions': return <SubmissionsTab subjects={props.subjects} setSubjects={props.setSubjects} events={events} onViewSubject={props.onViewSubject} />;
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
                {(item as any).badge && item.id !== 'claims' && (
                  <span className="ml-auto bg-purple-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                    <ScanFace size={8} />{(item as any).badge}
                  </span>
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
