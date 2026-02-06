import React, { useState, useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { Routes, Route, useNavigate, useLocation, useParams } from 'react-router-dom';
import { Header } from './components/Header';
import { Home } from './components/Home';
import { Editorial } from './components/Editorial';
import { VideoGallery } from './components/VideoGallery';
import { Collections } from './components/Collections';
import { CollectionDetails } from './components/CollectionDetails';
import { EventsGrid } from './components/EventsGrid';
import { EventDetails } from './components/EventDetails';
import { InterviewsGallery } from './components/InterviewsGallery';
import { InterviewDetails } from './components/InterviewDetails';
import { SubjectProfile } from './components/SubjectProfile';
import { SearchResults } from './components/SearchResults';
import { CartView } from './components/CartView';
import { UserDashboard } from './components/UserDashboard';
import { AdminDashboard } from './components/Admin/AdminDashboard';
import { ContributorDashboard } from './components/ContributorDashboard';
import { Lightbox } from './components/Lightbox';
import { GeneratorModal } from './components/GeneratorModal';
import { AuthModal } from './components/AuthModal';
import { CreditPurchaseModal } from './components/CreditPurchaseModal';
import { GuestCheckoutModal } from './components/GuestCheckoutModal';
import { ClaimProfileModal } from './components/ClaimProfileModal';
import { EditSubjectModal } from './components/EditSubjectModal';
import { BookingPage } from './components/BookingPage';
import { LicensingPage } from './components/LicensingPage';
import { Gallery } from './components/Gallery';
import { Footer } from './components/Footer';

import { DataService } from './services/dataService';
import { UserService } from './services/userService';
import { ClaimService } from './services/claimService';
import { AnalyticsService } from './services/analyticsService';
import { generateImage } from './services/geminiService';
import { auth, db, onAuthStateChanged } from './services/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

import { User, GalleryImage, GalleryVideo, Event, Interview, Collection, Subject, Campaign, ProfileClaim, SiteSettings, AspectRatio, Transaction, Category } from './types';

// --- Scroll To Top Component for MPA feel ---
const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

// --- Route Wrappers for ID Lookup ---
const EventDetailsWrapper = ({ events, images, onImageClick, subjects, navigate }: any) => {
    const { id } = useParams();
    const event = events.find((e: Event) => e.id === id || e.slug === id);
    if (!event) return <div className="text-center py-20 text-gray-500">Event loading or not found...</div>;
    return <EventDetails event={event} images={images.filter((i: GalleryImage) => i.eventId === event.id)} onBack={() => navigate(-1)} onImageClick={onImageClick} subjects={subjects} />;
};

const InterviewDetailsWrapper = ({ interviews, videos, onVideoClick, navigate }: any) => {
    const { id } = useParams();
    const interview = interviews.find((i: Interview) => i.id === id || i.slug === id);
    if (!interview) return <div className="text-center py-20 text-gray-500">Interview loading or not found...</div>;
    return <InterviewDetails interview={interview} videos={videos.filter((v: GalleryVideo) => v.eventId === interview.id)} onBack={() => navigate(-1)} onVideoClick={onVideoClick} />;
};

const CollectionDetailsWrapper = ({ collections, images, onImageClick, subjects, navigate }: any) => {
    const { id } = useParams();
    const collection = collections.find((c: Collection) => c.id === id);
    if (!collection) return <div className="text-center py-20 text-gray-500">Collection loading or not found...</div>;
    return <CollectionDetails collection={collection} images={images.filter((i: GalleryImage) => i.collectionId === collection.id)} onBack={() => navigate(-1)} onImageClick={onImageClick} subjects={subjects} />;
};

const SubjectProfileWrapper = ({ subjects, images, videos, onImageClick, onVideoClick, onClaim, onEdit, user, navigate }: any) => {
    const { id } = useParams();
    const subject = subjects.find((s: Subject) => s.id === id);
    if (!subject) return <div className="text-center py-20 text-gray-500">Profile loading or not found...</div>;
    
    // Pass a wrapper to onClaim/onEdit that knows the current subject
    const handleClaim = () => onClaim(subject);
    const handleEdit = () => onEdit(subject);

    return <SubjectProfile subject={subject} images={images.filter((i: GalleryImage) => i.taggedSubjects?.includes(subject.id))} videos={videos.filter((v: GalleryVideo) => v.taggedSubjects?.includes(subject.id))} onImageClick={onImageClick} onVideoClick={onVideoClick} onBack={() => navigate(-1)} onClaim={handleClaim} onEdit={handleEdit} user={user} subjects={subjects} />;
};

const SearchWrapper = ({ images, subjects, onImageClick, onSubjectClick }: any) => {
    const location = useLocation();
    const query = new URLSearchParams(location.search).get('q') || '';
    
    const filteredImages = images.filter((i: GalleryImage) => 
        i.title.toLowerCase().includes(query.toLowerCase()) || 
        i.category?.toLowerCase().includes(query.toLowerCase())
    );
    const filteredSubjects = subjects.filter((s: Subject) => 
        s.name.toLowerCase().includes(query.toLowerCase())
    );

    return <SearchResults query={query} images={filteredImages} foundSubjects={filteredSubjects} onImageClick={onImageClick} onSubjectClick={onSubjectClick} subjects={subjects} />;
};


export const App: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // --- Global State ---
  const [user, setUser] = useState<User | null>(null);
  
  // --- Data State ---
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [videos, setVideos] = useState<GalleryVideo[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [claims, setClaims] = useState<ProfileClaim[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]); 
  const [settings, setSettings] = useState<SiteSettings | null>(null);

  // --- UI/Interaction State ---
  const [cart, setCart] = useState<(GalleryImage | GalleryVideo)[]>([]);
  const [savedImageIds, setSavedImageIds] = useState<Set<string>>(new Set());
  
  // Modals
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isGeneratorOpen, setIsGeneratorOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutItem, setCheckoutItem] = useState<GalleryImage | GalleryVideo | null>(null);
  const [isCreditModalOpen, setIsCreditModalOpen] = useState(false);
  const [isClaimModalOpen, setIsClaimModalOpen] = useState(false);
  const [isEditSubjectModalOpen, setIsEditSubjectModalOpen] = useState(false);
  const [activeSubject, setActiveSubject] = useState<Subject | null>(null); // For modals

  // Lightbox
  const [selectedImage, setSelectedImage] = useState<GalleryImage | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<GalleryVideo | null>(null);
  const [activeAd, setActiveAd] = useState<Campaign | undefined>(undefined);
  const [lightboxContextList, setLightboxContextList] = useState<GalleryImage[]>([]);

  // --- Traffic Tracking ---
  useEffect(() => {
    AnalyticsService.trackSiteView();
  }, []);

  // --- Auth Persistence ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser: any) => {
      if (firebaseUser) {
        try {
          const userDocRef = doc(db, 'users', firebaseUser.uid);
          const userDoc = await getDoc(userDocRef);
          
          if (userDoc.exists()) {
            const userData = userDoc.data();
            setUser({ id: firebaseUser.uid, email: firebaseUser.email!, ...userData } as User);
            
            const saved = await UserService.getSavedItems(firebaseUser.uid);
            setSavedImageIds(new Set(saved));
          } else {
            const newUser: User = {
                id: firebaseUser.uid,
                email: firebaseUser.email!,
                role: 'Customer',
                credits: 5,
                name: firebaseUser.displayName || firebaseUser.email!.split('@')[0],
                status: 'Active'
            };
            setUser(newUser);
          }
        } catch (error) {
          console.error("Error fetching user details:", error);
        }
      } else {
        setUser(null);
        setSavedImageIds(new Set());
      }
    });

    return () => unsubscribe();
  }, []);

  // --- Data Initialization ---
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [imgs, vids, evts, ints, cols, subs, cats, camps, settDoc, txs, usrs] = await Promise.all([
          DataService.getAll<GalleryImage>('images'),
          DataService.getAll<GalleryVideo>('videos'),
          DataService.getAll<Event>('events'),
          DataService.getAll<Interview>('interviews'),
          DataService.getAll<Collection>('collections'),
          DataService.getAll<Subject>('subjects'),
          DataService.getAll<Category>('categories'),
          DataService.getAll<Campaign>('campaigns'),
          getDoc(doc(db, 'settings', 'global_stats')),
          DataService.getAll<Transaction>('transactions'),
          DataService.getAll<User>('users')
        ]);
        
        const syncedEvents = evts.map(e => ({ ...e, imageCount: imgs.filter(i => i.eventId === e.id).length }));
        const syncedInterviews = ints.map(i => ({ ...i, videoCount: vids.filter(v => v.eventId === i.id).length }));
        const syncedCollections = cols.map(c => ({ ...c, count: imgs.filter(i => i.collectionId === c.id).length }));

        setImages(imgs);
        setVideos(vids);
        setEvents(syncedEvents);
        setInterviews(syncedInterviews);
        setCollections(syncedCollections);
        setSubjects(subs);
        setCategories(cats.length > 0 ? cats : [
            { id: '1', name: 'Nature', slug: 'nature' },
            { id: '2', name: 'Business', slug: 'business' },
            { id: '3', name: 'Technology', slug: 'technology' }
        ]);
        setCampaigns(camps);
        
        if (settDoc.exists()) {
            setSettings({ 
                heroTitle: settDoc.data().heroTitle || 'Find your vision.', 
                heroSubtitle: settDoc.data().heroSubtitle || 'Premium assets.', 
                heroImage: settDoc.data().heroImage || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=2564&auto=format&fit=crop',
                totalSiteViews: settDoc.data().totalSiteViews 
            } as SiteSettings);
        } else {
            setSettings({
                heroTitle: "Find your vision.",
                heroSubtitle: "Premium royalty-free assets.",
                heroImage: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=2564&auto=format&fit=crop"
            });
        }

        setClaims(await ClaimService.getAllClaims()); 
        setTransactions(txs);
        setAllUsers(usrs);
        
      } catch (err) {
        console.error("Initialization Error:", err);
      }
    };
    fetchData();
  }, []);

  // --- Standardized Navigation Handler ---
  // Adapts standard routing to the existing props interface of components
  const handleNavigation = (view: string, data?: any) => {
    window.scrollTo(0, 0);
    
    if (view === 'search') {
        navigate(`/search?q=${encodeURIComponent(data || '')}`);
        return;
    }
    
    if (data && data.id) {
        // Deep linking logic
        if (view === 'event-details') navigate(`/events/${data.id}`);
        else if (view === 'interview-details') navigate(`/interviews/${data.id}`);
        else if (view === 'collection-details') navigate(`/collections/${data.id}`);
        else if (view === 'subject-profile') navigate(`/profile/${data.id}`);
        return;
    }

    // Direct path mapping
    switch (view) {
        case 'home': navigate('/'); break;
        case 'gallery': navigate('/gallery'); break;
        case 'editorial': navigate('/editorial'); break;
        case 'videos': navigate('/videos'); break;
        case 'events': navigate('/events'); break;
        case 'interviews': navigate('/interviews'); break;
        case 'collections': navigate('/collections'); break;
        case 'cart': navigate('/cart'); break;
        case 'user-dashboard': navigate('/dashboard'); break;
        case 'contributor-dashboard': navigate('/contributor'); break;
        case 'admin': navigate('/admin'); break;
        case 'booking': navigate('/booking'); break;
        case 'licensing': navigate('/licensing'); break;
        default: navigate('/'); break;
    }
  };

  const handleOpenLightbox = (image: GalleryImage | null, list: GalleryImage[] = []) => {
      if (image) {
          setLightboxContextList(list.length > 0 ? list : images);
          AnalyticsService.trackView('images', image.id);
          
          const activeCampaigns = campaigns.filter(c => c.status === 'Active');
          if (activeCampaigns.length > 0) {
              const randomAd = activeCampaigns[Math.floor(Math.random() * activeCampaigns.length)];
              setActiveAd(randomAd);
          } else {
              setActiveAd(undefined);
          }
      }
      setSelectedImage(image);
      setSelectedVideo(null);
  };

  const handleOpenVideo = (video: GalleryVideo) => {
      AnalyticsService.trackView('videos', video.id);
      
      const activeCampaigns = campaigns.filter(c => c.status === 'Active');
      if (activeCampaigns.length > 0) {
          const randomAd = activeCampaigns[Math.floor(Math.random() * activeCampaigns.length)];
          setActiveAd(randomAd);
      } else {
          setActiveAd(undefined);
      }

      setSelectedVideo(video);
      setSelectedImage(null);
  };

  const handleSaveItem = async (eOrItem: React.MouseEvent | GalleryImage | GalleryVideo, item?: GalleryImage | GalleryVideo) => {
    const actualItem = item || (eOrItem as GalleryImage | GalleryVideo);
    if (!actualItem || 'nativeEvent' in actualItem) return;

    if (!user) {
      setIsAuthOpen(true);
      return;
    }

    const isSaved = savedImageIds.has(actualItem.id);
    try {
      if (isSaved) {
        await UserService.unsaveItem(user.id, actualItem.id);
        setSavedImageIds(prev => {
          const next = new Set(prev);
          next.delete(actualItem.id);
          return next;
        });
      } else {
        await UserService.saveItem(user.id, actualItem.id);
        setSavedImageIds(prev => new Set(prev).add(actualItem.id));
      }
    } catch (error) {
      console.error("Save error", error);
    }
  };

  const handleAddToCart = (item: GalleryImage | GalleryVideo) => {
    if (cart.some(i => i.id === item.id)) return;
    setCart(prev => [...prev, item]);
  };

  const handleGenerateImage = async (prompt: string, aspectRatio: AspectRatio) => {
    if (!user) {
      setIsAuthOpen(true);
      throw new Error("Must be logged in to generate images.");
    }
    const COST = 5;
    if (user.credits < COST) {
      setIsCreditModalOpen(true);
      throw new Error("Insufficient credits for AI generation.");
    }

    try {
      const imageUrl = await generateImage(prompt, aspectRatio);
      const updatedUser = await UserService.spendCredits(user.id, COST, [{ id: `gen-${Date.now()}`, type: 'AI-Generation', price: COST }]);
      setUser(updatedUser);

      const newImage: GalleryImage = {
        id: `gen-${Date.now()}`,
        url: imageUrl,
        optimizedUrl: imageUrl,
        title: prompt.slice(0, 40) + (prompt.length > 40 ? '...' : ''),
        width: 1024,
        height: 1024,
        isGenerated: true,
        createdAt: Date.now(),
        category: 'Generated',
        price: 5,
        uploaderId: user.id
      };

      const created = await DataService.create('images', newImage);
      if (created) {
        const final = created as GalleryImage;
        setImages(prev => [final, ...prev]);
        handleOpenLightbox(final, [final, ...images]);
      }
    } catch (error) {
      console.error("Generation failed:", error);
      throw error;
    }
  };

  const handlePurchaseCredits = async (amount: number, cost: number) => {
    if (!user) {
      setIsAuthOpen(true);
      return;
    }
    try {
      const updated = await UserService.addCredits(user.id, amount, cost);
      setUser(updated);
      setIsCreditModalOpen(false);
    } catch (error) {
      console.error("Purchase failed", error);
      throw error;
    }
  };

  const handleUnsave = async (image: GalleryImage) => {
      if (!user) return;
      try {
        await UserService.unsaveItem(user.id, image.id);
        setSavedImageIds(prev => {
            const next = new Set(prev);
            next.delete(image.id);
            return next;
        });
      } catch (e) {
        console.error(e);
      }
  };

  const handleCheckout = async () => {
    if (!user) {
        setIsAuthOpen(true);
        return;
    }
    const total = cart.reduce((sum, item) => sum + (item.eventId ? 1 : (item.price ?? 1)), 0);
    if (user.credits < total) throw new Error("Insufficient credits");
    
    try {
      const updatedUser = await UserService.spendCredits(user.id, total, cart);
      setUser(updatedUser);
      setCart([]);
    } catch (error) {
      console.error("Checkout failed:", error);
      throw error;
    }
  };

  const handleRemoveFromCart = (id: string) => {
    setCart(prev => prev.filter(i => i.id !== id));
  };

  const handleSaveSettings = async (newSettings: SiteSettings) => {
    try {
      const ref = doc(db, 'settings', 'global_stats');
      await setDoc(ref, newSettings, { merge: true });
      setSettings(newSettings);
    } catch (error) {
      console.error("Failed to save site settings:", error);
      throw error;
    }
  };

  // Helper to find claimed subject
  const claimedSubject = user ? subjects.find(s => s.ownerId === user.id) || null : null;

  return (
    <>
      <ScrollToTop />
      <Helmet>
        <title>Miezeer Images | Premium Stock Media & Editorial Coverage</title>
        <meta name="description" content="Discover high-quality royalty-free images, videos, and exclusive editorial event coverage. The marketplace for creative professionals." />
      </Helmet>

      {/* Render Header unless on Admin route */}
      {!location.pathname.startsWith('/admin') && (
          <Header 
            user={user} 
            cartCount={cart.length} 
            onOpenGenerator={() => setIsGeneratorOpen(true)}
            onNavigate={handleNavigation}
            onSearchClick={() => handleNavigation('search')}
            onLoginClick={() => setIsAuthOpen(true)}
            onLogoutClick={async () => {
                await auth.signOut();
                setUser(null);
                navigate('/');
                setSavedImageIds(new Set());
                setCart([]);
            }}
            onBuyCredits={() => setIsCreditModalOpen(true)}
          />
      )}

      <main>
        <Routes>
            <Route path="/" element={
                <Home 
                    events={events.slice(0, 4)} 
                    interviews={interviews.slice(0, 4)} 
                    onEventClick={(e) => handleNavigation('event-details', e)}
                    onInterviewClick={(i) => handleNavigation('interview-details', i)}
                    onSearch={(q) => handleNavigation('search', q)}
                    onNavigate={(v: any) => handleNavigation(v)}
                    subjects={subjects}
                    settings={settings}
                    categories={categories}
                />
            } />
            <Route path="/gallery" element={
                <Gallery 
                    images={images} 
                    onImageClick={(img) => handleOpenLightbox(img, images)} 
                    onSave={handleSaveItem}
                    onSubjectClick={(s) => handleNavigation('subject-profile', s)}
                    savedIds={savedImageIds}
                    subjects={subjects}
                />
            } />
            <Route path="/editorial" element={
                <Editorial 
                    images={images.filter(i => !i.eventId)} 
                    onImageClick={(img) => handleOpenLightbox(img, images.filter(i => !i.eventId))} 
                    onSave={handleSaveItem} 
                    savedIds={savedImageIds}
                    subjects={subjects}
                    categories={categories}
                />
            } />
            <Route path="/videos" element={
                <VideoGallery onVideoClick={handleOpenVideo} categories={categories} />
            } />
            <Route path="/collections" element={
                <Collections collections={collections} onCollectionClick={(c) => handleNavigation('collection-details', c)} />
            } />
            <Route path="/collections/:id" element={
                <CollectionDetailsWrapper collections={collections} images={images} onImageClick={(img) => handleOpenLightbox(img)} subjects={subjects} navigate={navigate} />
            } />
            <Route path="/events" element={
                <EventsGrid events={events} onEventClick={(e) => handleNavigation('event-details', e)} />
            } />
            <Route path="/events/:id" element={
                <EventDetailsWrapper events={events} images={images} onImageClick={(img) => handleOpenLightbox(img)} subjects={subjects} navigate={navigate} />
            } />
            <Route path="/interviews" element={
                <InterviewsGallery interviews={interviews} onInterviewClick={(i) => handleNavigation('interview-details', i)} />
            } />
            <Route path="/interviews/:id" element={
                <InterviewDetailsWrapper interviews={interviews} videos={videos} onVideoClick={handleOpenVideo} navigate={navigate} />
            } />
            <Route path="/profile/:id" element={
                <SubjectProfileWrapper 
                    subjects={subjects} 
                    images={images} 
                    videos={videos} 
                    onImageClick={(img: GalleryImage) => handleOpenLightbox(img)} 
                    onVideoClick={handleOpenVideo} 
                    onClaim={(sub: Subject) => { setActiveSubject(sub); setIsClaimModalOpen(true); }}
                    onEdit={(sub: Subject) => { setActiveSubject(sub); setIsEditSubjectModalOpen(true); }}
                    user={user}
                    navigate={navigate}
                />
            } />
            <Route path="/search" element={
                <SearchWrapper images={images} subjects={subjects} onImageClick={(img: GalleryImage) => handleOpenLightbox(img)} onSubjectClick={(s: Subject) => handleNavigation('subject-profile', s)} />
            } />
            <Route path="/cart" element={
                <CartView 
                    cartItems={cart} 
                    user={user} 
                    onRemoveItem={handleRemoveFromCart} 
                    onCheckout={handleCheckout} 
                    onLogin={() => setIsAuthOpen(true)} 
                    onNavigate={handleNavigation} 
                />
            } />
            <Route path="/dashboard" element={
                user ? (
                    <UserDashboard 
                        user={user} 
                        claimedSubject={claimedSubject}
                        savedImages={images.filter(i => savedImageIds.has(i.id))} 
                        onImageClick={handleOpenLightbox} 
                        onLogout={async () => { await auth.signOut(); setUser(null); handleNavigation('home'); }} 
                        onBuyCredits={() => setIsCreditModalOpen(true)} 
                        onUnsave={handleUnsave}
                        onEditProfile={() => { if (claimedSubject) { setActiveSubject(claimedSubject); setIsEditSubjectModalOpen(true); } }}
                        onViewProfile={(s) => handleNavigation('subject-profile', s)}
                        subjects={subjects}
                    />
                ) : <div className="text-center py-20">Please log in.</div>
            } />
            <Route path="/contributor" element={
                user ? (
                    <ContributorDashboard 
                        user={user} 
                        images={images} 
                        events={events} 
                        collections={collections} 
                        transactions={transactions} 
                        onImageClick={handleOpenLightbox} 
                        onUpdateData={(newImages) => setImages(newImages)} 
                        categories={categories}
                    />
                ) : <div className="text-center py-20">Please log in.</div>
            } />
            <Route path="/admin" element={
                user && user.role === 'Admin' ? (
                    <AdminDashboard 
                        onLogout={async () => { await auth.signOut(); setUser(null); navigate('/'); }} 
                        onNavigate={handleNavigation} 
                        images={images} setImages={setImages} 
                        events={events} setEvents={setEvents} 
                        interviews={interviews} setInterviews={setInterviews} 
                        videos={videos} setVideos={setVideos} 
                        collections={collections} setCollections={setCollections} 
                        campaigns={campaigns} setCampaigns={setCampaigns} 
                        subjects={subjects} setSubjects={setSubjects} 
                        categories={categories} setCategories={setCategories}
                        claims={claims} 
                        transactions={transactions}
                        users={allUsers} 
                        setAllUsers={setAllUsers}
                        onApproveClaim={async (id) => {
                            const claim = claims.find(c => c.id === id);
                            if (claim) {
                                await ClaimService.updateStatus(id, 'Approved', claim.subjectId);
                                setClaims(claims.map(c => c.id === id ? { ...c, status: 'Approved' } : c));
                                setSubjects(subjects.map(s => s.id === claim.subjectId ? { ...s, isClaimed: true, ownerId: claim.claimantId } : s));
                            }
                        }} 
                        onRejectClaim={async (id) => {
                            const claim = claims.find(c => c.id === id);
                            if (claim) {
                                await ClaimService.updateStatus(id, 'Rejected', claim.subjectId);
                                setClaims(claims.map(c => c.id === id ? { ...c, status: 'Rejected' } : c));
                                setSubjects(subjects.map(s => s.id === claim.subjectId ? { ...s, isClaimed: false, ownerId: undefined } : s));
                            }
                        }} 
                        onViewSubject={(sub) => handleNavigation('subject-profile', sub)} 
                        settings={settings} 
                        onSaveSettings={handleSaveSettings} 
                    />
                ) : <div className="text-center py-20">Unauthorized</div>
            } />
            <Route path="/booking" element={<BookingPage />} />
            <Route path="/licensing" element={<LicensingPage />} />
        </Routes>
      </main>

      <Lightbox 
        image={selectedImage} 
        video={selectedVideo} 
        adCampaign={activeAd} 
        isSaved={selectedImage ? savedImageIds.has(selectedImage.id) : false} 
        isInCart={selectedImage ? cart.some(i => i.id === selectedImage.id) : selectedVideo ? cart.some(i => i.id === selectedVideo.id) : false} 
        subjects={subjects} 
        allImages={images} 
        onClose={() => { setSelectedImage(null); setSelectedVideo(null); }} 
        onSave={(item) => handleSaveItem(item)} 
        onAddToCart={handleAddToCart} 
        onSubjectClick={(s) => handleNavigation('subject-profile', s)} 
        onLicenseClick={(item) => { setCheckoutItem(item); setIsCheckoutOpen(true); }} 
        onRelatedClick={(img) => handleOpenLightbox(img, images)}
        onNext={() => {
            const idx = lightboxContextList.findIndex(i => i.id === selectedImage?.id);
            if (idx !== -1 && idx < lightboxContextList.length - 1) {
                const next = lightboxContextList[idx + 1];
                setSelectedImage(next);
                AnalyticsService.trackView('images', next.id);
            }
        }}
        onPrev={() => {
            const idx = lightboxContextList.findIndex(i => i.id === selectedImage?.id);
            if (idx > 0) {
                const prev = lightboxContextList[idx - 1];
                setSelectedImage(prev);
                AnalyticsService.trackView('images', prev.id);
            }
        }}
        hasNext={selectedImage ? lightboxContextList.findIndex(i => i.id === selectedImage.id) < lightboxContextList.length - 1 : false}
        hasPrev={selectedImage ? lightboxContextList.findIndex(i => i.id === selectedImage.id) > 0 : false}
      />

      <GeneratorModal isOpen={isGeneratorOpen} onClose={() => setIsGeneratorOpen(false)} onGenerate={handleGenerateImage} />
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} onLogin={(u) => { setUser(u); setIsAuthOpen(false); }} />
      <CreditPurchaseModal isOpen={isCreditModalOpen} onClose={() => setIsCreditModalOpen(false)} onPurchase={handlePurchaseCredits} />
      <ClaimProfileModal isOpen={isClaimModalOpen} subject={activeSubject} onClose={() => setIsClaimModalOpen(false)} onSubmit={async (subId, data) => {
          await ClaimService.submitClaim({ 
              subjectId: subId, 
              claimantId: user?.id, 
              claimantName: data.name, 
              claimantEmail: data.email, 
              notes: data.notes, 
              profileName: activeSubject?.name || 'Unknown', 
              proofUrl: '' 
          });
          setIsClaimModalOpen(false);
          alert("Claim submitted successfully.");
      }} />
      <EditSubjectModal 
        isOpen={isEditSubjectModalOpen} 
        subject={activeSubject}
        subjectImages={activeSubject ? images.filter(i => i.taggedSubjects?.includes(activeSubject.id)) : []} 
        onClose={() => setIsEditSubjectModalOpen(false)} 
        onUpdate={(updated) => {
            setSubjects(prev => prev.map(s => s.id === updated.id ? updated : s));
            if (activeSubject?.id === updated.id) setActiveSubject(updated);
        }} 
      />
      <GuestCheckoutModal isOpen={isCheckoutOpen} item={checkoutItem} onClose={() => setIsCheckoutOpen(false)} />
    </>
  );
};