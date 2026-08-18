import React, { useState, useEffect, Suspense, lazy, useMemo } from 'react';
import { Helmet } from 'react-helmet-async';
import { Routes, Route, useNavigate, useLocation, useParams } from 'react-router-dom';

// Critical components loaded immediately (needed for first paint)
import { Header } from './components/Header';
import { Home } from './components/Home';

// Lazy loaded components (code splitting for reduced initial bundle)
const Editorial = lazy(() => import('./components/Editorial').then(m => ({ default: m.Editorial })));
const VideoGallery = lazy(() => import('./components/VideoGallery').then(m => ({ default: m.VideoGallery })));
const Collections = lazy(() => import('./components/Collections').then(m => ({ default: m.Collections }))) as any;
const CollectionDetails = lazy(() => import('./components/CollectionDetails').then(m => ({ default: m.CollectionDetails })));
const EventsGrid = lazy(() => import('./components/EventsGrid').then(m => ({ default: m.EventsGrid })));
const EventDetails = lazy(() => import('./components/EventDetails').then(m => ({ default: m.EventDetails })));
const InterviewsGallery = lazy(() => import('./components/InterviewsGallery').then(m => ({ default: m.InterviewsGallery })));
const InterviewDetails = lazy(() => import('./components/InterviewDetails').then(m => ({ default: m.InterviewDetails })));
const SubjectProfile = lazy(() => import('./components/SubjectProfile').then(m => ({ default: m.SubjectProfile })));
const SearchResults = lazy(() => import('./components/SearchResults').then(m => ({ default: m.SearchResults })));
const CartView = lazy(() => import('./components/CartView').then(m => ({ default: m.CartView })));
const UserDashboard = lazy(() => import('./components/UserDashboard').then(m => ({ default: m.UserDashboard })));
const AdminDashboard = lazy(() => import('./components/Admin/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const ContributorDashboard = lazy(() => import('./components/ContributorDashboard').then(m => ({ default: m.ContributorDashboard })));
const Lightbox = lazy(() => import('./components/Lightbox').then(m => ({ default: m.Lightbox })));
const GeneratorModal = lazy(() => import('./components/GeneratorModal').then(m => ({ default: m.GeneratorModal })));
const AuthModal = lazy(() => import('./components/AuthModal').then(m => ({ default: m.AuthModal })));
const CreditPurchaseModal = lazy(() => import('./components/CreditPurchaseModal').then(m => ({ default: m.CreditPurchaseModal })));
const GuestCheckoutModal = lazy(() => import('./components/GuestCheckoutModal').then(m => ({ default: m.GuestCheckoutModal })));
const ClaimProfileModal = lazy(() => import('./components/ClaimProfileModal').then(m => ({ default: m.ClaimProfileModal })));
const EditSubjectModal = lazy(() => import('./components/EditSubjectModal').then(m => ({ default: m.EditSubjectModal })));
const BookingPage = lazy(() => import('./components/BookingPage').then(m => ({ default: m.BookingPage })));
const LicensingPage = lazy(() => import('./components/LicensingPage').then(m => ({ default: m.LicensingPage })));
const Gallery = lazy(() => import('./components/Gallery').then(m => ({ default: m.Gallery })));
const NotFound = lazy(() => import('./components/NotFound').then(m => ({ default: m.NotFound })));
const Footer = lazy(() => import('./components/Footer').then(m => ({ default: m.Footer })));
const IntakePage = lazy(() => import('./components/IntakePage').then(m => ({ default: m.IntakePage })));

// Re-import Types
import { User, GalleryImage, GalleryVideo, Event, Interview, Collection, Subject, SiteSettings, AspectRatio, Category, Campaign } from './types';
import type { AnalyticsService } from './services/analyticsService';
import { DataService } from './services/dataService';
import { initializeFirebase } from './services/firebase';

// Initialize Firebase immediately at module load — ensures Firestore is ready
// before any component or useEffect tries to query it (critical for SSR-rewritten routes)
initializeFirebase().catch(() => {});

// Loading fallback for lazy components
const LoadingFallback = ({ message }: { message?: string }) => (
  <div className="fixed inset-0 bg-black flex flex-col items-center justify-center z-[100]">
    <div className="relative group">
      {/* Animated Glow Effect */}
      <div className="absolute -inset-8 bg-primary/20 rounded-full blur-3xl animate-pulse group-hover:bg-primary/30 transition-all duration-1000"></div>

      <div className="relative w-24 h-24 rounded-2xl bg-gradient-to-br from-primary to-emerald-700 flex items-center justify-center shadow-2xl animate-bounce-subtle">
        <span className="text-4xl font-extrabold text-white">M</span>
      </div>
    </div>
    <div className="mt-8 flex flex-col items-center gap-2">
      <h2 className="text-white text-xl font-black tracking-[0.3em] uppercase opacity-80">Miezeer</h2>
      {message && (
        <p className="text-primary text-xs font-bold tracking-[0.2em] uppercase animate-pulse mt-1">{message}</p>
      )}
      <div className="flex gap-1.5 mt-2">
        <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]"></div>
        <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.15s]"></div>
        <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce"></div>
      </div>
    </div>
  </div>
);

// --- Scroll To Top Component for MPA feel ---
const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

// --- Helper: Generate URL-friendly slug from name ---
const generateSlug = (name: string): string => {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
    .replace(/\s+/g, '-')          // Replace spaces with hyphens
    .replace(/-+/g, '-')           // Replace multiple hyphens with single
    .trim();
};

// --- Route Wrappers for ID Lookup ---
const EventDetailsWrapper = ({ events, images, onImageClick, subjects, navigate, isDataLoaded, onNavigate }: any) => {
  const { slug } = useParams();
  const [localEvent, setLocalEvent] = useState<Event | null>(null);
  const [isFetching, setIsFetching] = useState(false);

  const event = events.find((e: Event) => e.slug === slug || e.id === slug) || localEvent;

  useEffect(() => {
    if (!event && slug && !isFetching) {
      const fetchFallback = async () => {
        setIsFetching(true);
        try {
          const results = await DataService.getByField<Event>('events', 'slug', slug);
          if (results.length > 0) {
            setLocalEvent(results[0]);
          } else {
            // Try by ID fallback
            const byId = await DataService.getAll<Event>('events');
            const found = byId.find(e => e.id === slug);
            if (found) setLocalEvent(found);
          }
        } catch (e) {
          console.error("Fallback fetch failed", e);
        } finally {
          setIsFetching(false);
        }
      };
      fetchFallback();
    }
  }, [slug, event, isFetching]);

  const [localEventImages, setLocalEventImages] = useState<GalleryImage[]>([]);
  const [isMediaFetching, setIsMediaFetching] = useState(true);

  useEffect(() => {
    if (event?.id) {
      let isMounted = true;
      const timer = setTimeout(() => {
        if (isMounted) setIsMediaFetching(false);
      }, 3000);

      const fetchEventImages = async () => {
        setIsMediaFetching(true);
        try {
          const fetched = await DataService.getByField<GalleryImage>('images', 'eventId', event.id);
          if (fetched && fetched.length > 0 && isMounted) {
            setLocalEventImages(fetched);
          }
        } catch (e) {
          console.error("Failed to fetch event images", e);
        } finally {
          if (isMounted) setIsMediaFetching(false);
          clearTimeout(timer);
        }
      };
      fetchEventImages();
      return () => {
        isMounted = false;
        clearTimeout(timer);
      };
    } else {
      setIsMediaFetching(false);
    }
  }, [event?.id]);

  // Merge images from global state and targeted event query
  const eventImages = useMemo(() => {
    if (!event?.id) return [];
    
    const map = new Map<string, GalleryImage>();
    if (images) {
      images.filter((i: GalleryImage) => i.eventId === event.id).forEach((img: GalleryImage) => map.set(img.id, img));
    }
    localEventImages.forEach(img => map.set(img.id, img));
    
    const combined = Array.from(map.values());
    const seen = new Set<string>();
    return combined.filter(img => {
      const filename = (img.title && img.title.toUpperCase().startsWith('DSC')) 
        ? img.title.toUpperCase().split('.')[0] 
        : null;
        
      const rawUrl = img.url || img.optimizedUrl;
      const urlKey = rawUrl ? rawUrl.split('?')[0] : null;
      const key = filename || urlKey || img.id;
      
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [images, localEventImages, event?.id]);

  if (!event && (!isDataLoaded || isFetching)) return <LoadingFallback message="Loading event..." />;
  if (!event) return <NotFound onNavigate={onNavigate} />;

  if (isMediaFetching && eventImages.length === 0) {
    return <LoadingFallback message="Loading event images..." />;
  }

  return <EventDetails event={event} images={eventImages} onBack={() => navigate(-1)} onImageClick={onImageClick} subjects={subjects} />;
};

const InterviewDetailsWrapper = ({ interviews, videos, onVideoClick, navigate, isDataLoaded, onNavigate }: any) => {
  const { slug } = useParams();
  const [localInterview, setLocalInterview] = useState<Interview | null>(null);
  const [isFetching, setIsFetching] = useState(false);

  const interview = interviews.find((i: Interview) => i.slug === slug || i.id === slug) || localInterview;

  useEffect(() => {
    if (!interview && slug && !isFetching) {
      const fetchFallback = async () => {
        setIsFetching(true);
        try {
          const results = await DataService.getByField<Interview>('interviews', 'slug', slug);
          if (results.length > 0) {
            setLocalInterview(results[0]);
          }
        } catch (e) {
          console.error("Fallback fetch failed", e);
        } finally {
          setIsFetching(false);
        }
      };
      fetchFallback();
    }
  }, [slug, interview, isFetching]);

  if (!interview && (!isDataLoaded || isFetching)) return <LoadingFallback />;
  if (!interview) return <NotFound onNavigate={onNavigate} />;

  const interviewVideos = (videos || []).filter((v: GalleryVideo) => v.eventId === interview.id);
  return <InterviewDetails interview={interview} videos={interviewVideos} onBack={() => navigate(-1)} onVideoClick={onVideoClick} />;
};

const CollectionDetailsWrapper = ({ collections, images, onImageClick, subjects, navigate, isDataLoaded }: any) => {
  const { id } = useParams();
  const collection = collections.find((c: Collection) => c.id === id);

  if (!isDataLoaded && !collection) return <LoadingFallback />;
  if (isDataLoaded && !collection) return <div className="text-center py-20 text-gray-500">Collection not found.</div>;

  return collection ? <CollectionDetails collection={collection} images={images.filter((i: GalleryImage) => i.collectionId === collection.id)} onBack={() => navigate(-1)} onImageClick={onImageClick} subjects={subjects} /> : null;
};

const SubjectProfileWrapper = ({ subjects, images, videos, onImageClick, onVideoClick, onClaim, onEdit, user, navigate, isDataLoaded }: any) => {
  const { slug } = useParams();

  // Seed from SSR-injected subject data immediately — avoids waiting for Firestore hydration
  const [localSubject, setLocalSubject] = useState<Subject | null>(() => {
    if (typeof window !== 'undefined') {
      const init = (window as any).INITIAL_SUBJECT;
      if (init) {
        const initSlug = init.slug || generateSlug(init.name || '');
        if (initSlug === slug || init.id === slug || (init.name && generateSlug(init.name) === slug)) {
          return init as Subject;
        }
      }
    }
    return null;
  });

  const [isFetching, setIsFetching] = useState(false);
  const [isMediaFetching, setIsMediaFetching] = useState(true);
  const [subjectImages, setSubjectImages] = useState<GalleryImage[]>([]);

  // Synchronously match subject from global subjects state by ID, stored slug, or generated slug
  const subject = useMemo(() => {
    if (!slug) return null;
    return subjects.find((s: Subject) =>
      s.id === slug ||
      s.slug === slug ||
      (s.name && generateSlug(s.name) === slug)
    ) || localSubject;
  }, [subjects, slug, localSubject]);

  useEffect(() => {
    if (!subject && slug && !isFetching) {
      const fetchFallback = async () => {
        setIsFetching(true);
        try {
          // 1. Try direct slug match in Firestore
          const results = await DataService.getByField<Subject>('subjects', 'slug', slug);
          if (results.length > 0) {
            setLocalSubject(results[0]);
            return;
          }

          // 2. Try direct ID match in Firestore
          const { getDb } = await import('./services/firebase');
          const { doc, getDoc } = await import('firebase/firestore');
          const db = getDb();
          if (db) {
            const docRef = doc(db, 'subjects', slug);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
              setLocalSubject({ id: docSnap.id, ...docSnap.data() } as Subject);
              return;
            }
          }

          // 3. Fallback: Search all subjects in database using generated slug
          const allSubjects = await DataService.getAll<Subject>('subjects');
          const found = allSubjects.find((s: Subject) =>
            s.id === slug ||
            s.slug === slug ||
            (s.name && generateSlug(s.name) === slug)
          );
          if (found) {
            setLocalSubject(found);
          }
        } catch (e) {
          console.error("Fallback subject fetch failed", e);
        } finally {
          setIsFetching(false);
        }
      };
      fetchFallback();
    }
  }, [slug, subject, isFetching]);

  // Dedicated Firestore fetch for subject's tagged images
  useEffect(() => {
    if (subject?.id) {
      let isMounted = true;
      const timer = setTimeout(() => {
        if (isMounted) setIsMediaFetching(false);
      }, 3000);

      const fetchSubjectMedia = async () => {
        setIsMediaFetching(true);
        try {
          // Fetch images tagged with subject ID
          const byId = await DataService.getByField<GalleryImage>('images', 'taggedSubjects', subject.id, 'array-contains');
          
          // Also fetch images tagged with subject slug if different
          let bySlug: GalleryImage[] = [];
          if (subject.slug && subject.slug !== subject.id) {
            bySlug = await DataService.getByField<GalleryImage>('images', 'taggedSubjects', subject.slug, 'array-contains');
          }

          const map = new Map<string, GalleryImage>();
          byId.forEach(img => map.set(img.id, img));
          bySlug.forEach(img => map.set(img.id, img));

          if (isMounted) setSubjectImages(Array.from(map.values()));
        } catch (e) {
          console.error("Failed to fetch subject images", e);
        } finally {
          if (isMounted) setIsMediaFetching(false);
          clearTimeout(timer);
        }
      };
      fetchSubjectMedia();
      return () => {
        isMounted = false;
        clearTimeout(timer);
      };
    } else {
      setIsMediaFetching(false);
    }
  }, [subject?.id, subject?.slug]);

  const displayImages = useMemo(() => {
    if (!subject?.id) return [];
    const map = new Map<string, GalleryImage>();
    if (images) {
      images.forEach((img: GalleryImage) => {
        if (
          img.taggedSubjects?.includes(subject.id) ||
          (subject.slug && img.taggedSubjects?.includes(subject.slug)) ||
          img.subjectId === subject.id
        ) {
          map.set(img.id, img);
        }
      });
    }
    subjectImages.forEach(img => map.set(img.id, img));
    return Array.from(map.values());
  }, [images, subjectImages, subject?.id, subject?.slug]);

  if (!subject && (!isDataLoaded || isFetching)) return <LoadingFallback message="Loading profile..." />;
  if (!subject) return <div className="text-center py-20 text-gray-500">Profile not found.</div>;

  // Show Miezeer logo loading screen until media fetch finishes if no initial images found
  if (isMediaFetching && displayImages.length === 0) {
    return <LoadingFallback message="Loading profile images..." />;
  }

  // Pass a wrapper to onClaim/onEdit that knows the current subject
  const handleClaim = () => onClaim(subject);
  const handleEdit = () => onEdit(subject);

  return (
    <>
      <Helmet>
        <title>{`${subject.name} | Miezeer Images`}</title>
        <meta name="description" content={`View ${subject.name}'s professional portfolio on Miezeer Images. High-quality editorial media and professional coverage.`} />
        <link rel="canonical" href={`https://miezeerimages.com/profile/${subject.slug || subject.id}`} />

        {/* Open Graph / Social Media Tags */}
        <meta property="og:title" content={`${subject.name} | Miezeer Images`} />
        <meta property="og:description" content={`Professional portfolio of ${subject.name} on Miezeer Images.`} />
        {subject.avatar && <meta property="og:image" content={subject.avatar} />}
        <meta property="og:url" content={`https://miezeerimages.com/profile/${subject.slug || subject.id}`} />
      </Helmet>
      <SubjectProfile
        subject={subject}
        images={displayImages}
        videos={videos.filter((v: GalleryVideo) =>
          v.taggedSubjects?.includes(subject.id) ||
          (subject.slug && v.taggedSubjects?.includes(subject.slug)) ||
          v.taggedSubjects?.includes(subject.name) ||
          v.taggedSubjects?.includes('41fdf4c8-f60c-4897-8e24-5c1d24095d5c')
        )}
        onImageClick={onImageClick}
        onVideoClick={onVideoClick}
        onBack={() => navigate(-1)}
        onClaim={handleClaim}
        onEdit={handleEdit}
        user={user}
        subjects={subjects}
      />
    </>
  );
};

const SearchWrapper = ({ images, subjects, onImageClick, onSubjectClick, isDataLoaded, ssrResults }: any) => {
  const location = useLocation();
  const query = new URLSearchParams(location.search).get('q') || '';

  // Use SSR results if available for instant paint, otherwise fallback to global data
  const effectiveImages = ssrResults?.images?.length > 0 ? ssrResults.images : images;
  const effectiveSubjects = ssrResults?.subjects?.length > 0 ? ssrResults.subjects : subjects;

  const isLoading = !isDataLoaded && (effectiveImages || []).length === 0 && (effectiveSubjects || []).length === 0;

  const q = query.trim().toLowerCase();

  const filteredSubjects = (effectiveSubjects || []).filter((s: Subject) =>
    s.name?.toLowerCase().includes(q) ||
    (s.role && s.role.toLowerCase().includes(q))
  );

  // Collect identifiers (IDs, slugs, names) for all matched subjects
  const matchedSubjectIdentifiers = new Set<string>();
  filteredSubjects.forEach((s: Subject) => {
    if (s.id) matchedSubjectIdentifiers.add(s.id);
    if (s.slug) matchedSubjectIdentifiers.add(s.slug);
    if (s.name) matchedSubjectIdentifiers.add(s.name.toLowerCase());
  });

  const filteredImages = (effectiveImages || []).filter((i: GalleryImage) => {
    if (!q) return true;
    if (i.title?.toLowerCase().includes(q)) return true;
    if (i.category?.toLowerCase().includes(q)) return true;
    if (i.description?.toLowerCase().includes(q)) return true;

    // Check taggedSubjects for direct matches or matching subject identifiers
    if (i.taggedSubjects) {
      const tags = Array.isArray(i.taggedSubjects)
        ? i.taggedSubjects
        : typeof i.taggedSubjects === 'string'
        ? (i.taggedSubjects as string).split(',').map(t => t.trim())
        : [];
      return tags.some(tag => {
        const tagStr = String(tag).toLowerCase();
        return tagStr.includes(q) || matchedSubjectIdentifiers.has(tag) || matchedSubjectIdentifiers.has(tagStr);
      });
    }

    return false;
  });

  return <SearchResults query={query} images={filteredImages} foundSubjects={filteredSubjects} onImageClick={onImageClick} onSubjectClick={onSubjectClick} subjects={subjects} isLoading={isLoading} />;
};

export const App: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // --- Global State ---
  const [user, setUser] = useState<User | null>(null);

  // --- Data State ---
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [videos, setVideos] = useState<GalleryVideo[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>(() => {
    // Hydrate from server injection if available (fixes Soft 404 / loading flash)
    if (typeof window !== 'undefined' && (window as any).INITIAL_SUBJECT) {
      return [(window as any).INITIAL_SUBJECT];
    }
    return [];
  });
  const [categories, setCategories] = useState<Category[]>([]);
  // Removed unused state: claims, transactions, allUsers (Admin handles these)
  const [campaigns, setCampaigns] = useState<Campaign[]>([]); // Restore campaigns state
  const [settings, setSettings] = useState<SiteSettings | null>(() => {
    // Hydrate from server-injected settings for immediate LCP
    if (typeof window !== 'undefined' && (window as any).INITIAL_SETTINGS) {
      return (window as any).INITIAL_SETTINGS as SiteSettings;
    }
    return null;
  });

  // --- Search Hydration ---
  const [ssrSearchResults, setSsrSearchResults] = useState<{ images: GalleryImage[], subjects: Subject[] } | null>(() => {
    if (typeof window !== 'undefined' && (window as any).INITIAL_SEARCH_RESULTS) {
      return (window as any).INITIAL_SEARCH_RESULTS;
    }
    return null;
  });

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
  const [adCampaign, setAdCampaign] = useState<Campaign | undefined>(undefined); // Restore adCampaign state
  const [lightboxContextList, setLightboxContextList] = useState<GalleryImage[]>([]);

  // --- Traffic Tracking (Deferred) ---
  useEffect(() => {
    // Defer analytics to idle time or after load
    const track = async () => {
      const { AnalyticsService } = await import('./services/analyticsService');
      AnalyticsService.trackSiteView();
    };
    if ('requestIdleCallback' in window) {
      (window as any).requestIdleCallback(track);
    } else {
      setTimeout(track, 2000);
    }
  }, []);

  // --- Auth Persistence & Firebase Init (Deferred until idle) ---
  useEffect(() => {
    let unsubscribe: () => void;

    const initAuth = async () => {
      try {
        // Dynamic Import of Firebase Services
        const { initializeFirebase, onAuthStateChanged, getAuthLazy, getDb } = await import('./services/firebase');
        const { doc, getDoc } = await import('firebase/firestore');
        const { UserService } = await import('./services/userService');

        await initializeFirebase(); // Ensure Firebase core + Firestore is initialized
        const auth = await getAuthLazy(); // Lazy-load Auth only when needed
        const db = getDb();

        unsubscribe = await onAuthStateChanged(auth, async (firebaseUser: any) => {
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
                // Persist new user to Firestore
                const { setDoc } = await import('firebase/firestore');
                await setDoc(userDocRef, {
                  email: newUser.email,
                  role: newUser.role,
                  credits: newUser.credits,
                  name: newUser.name,
                  status: newUser.status,
                  createdAt: Date.now()
                });
                setUser(newUser);
              }

              // --- Auto-link approved claims to real Firebase UID ---
              // Fixes: users who claimed a profile before signing in get a placeholder ownerId.
              // On every login, re-check and relink so "Manage Profile" works immediately.
              try {
                const { collection: col, query: fq, where, getDocs: gd, updateDoc: upd, doc: fd } = await import('firebase/firestore');
                const claimsSnap = await gd(fq(
                  col(db, 'profile_claims'),
                  where('claimantEmail', '==', firebaseUser.email),
                  where('status', '==', 'Approved')
                ));
                for (const claimDoc of claimsSnap.docs) {
                  const claim = claimDoc.data();
                  if (claim.subjectId) {
                    const subjectRef = fd(db, 'subjects', claim.subjectId);
                    const subjectSnap = await getDoc(subjectRef);
                    if (subjectSnap.exists()) {
                      const subjectData = subjectSnap.data();
                      // Only relink if ownerId is missing or a placeholder (not a real Firebase UID)
                      if (!subjectData.ownerId || subjectData.ownerId.startsWith('claim_')) {
                        await upd(subjectRef, { ownerId: firebaseUser.uid, isClaimed: true });
                        // Upgrade user role to Subject if still Customer
                        const userRef2 = fd(db, 'users', firebaseUser.uid);
                        const userSnap2 = await getDoc(userRef2);
                        if (userSnap2.exists() && userSnap2.data().role === 'Customer') {
                          await upd(userRef2, { role: 'Subject' });
                          setUser(prev => prev ? { ...prev, role: 'Subject' } : prev);
                        }
                        // Update local subjects state so UI updates instantly
                        setSubjects(prev => prev.map(s =>
                          s.id === claim.subjectId ? { ...s, ownerId: firebaseUser.uid, isClaimed: true } : s
                        ));
                        console.log(`[ClaimLinker] Linked ${firebaseUser.email} as owner of subject ${claim.subjectId}`);
                      }
                    }
                  }
                }
              } catch (linkErr) {
                console.warn('[ClaimLinker] Could not auto-link claims (non-critical):', linkErr);
              }

            } catch (error) {
              console.error("Error fetching user details:", error);
            }
          } else {
            setUser(null);
            setSavedImageIds(new Set());
          }
        });
      } catch (err) {
        console.error("Firebase init failed:", err);
      }
    };

    // Defer auth init until the browser is idle so it doesn't block FCP/LCP
    const startAuth = () => initAuth();
    if ('requestIdleCallback' in window) {
      (window as any).requestIdleCallback(startAuth, { timeout: 3000 });
    } else {
      setTimeout(startAuth, 1000);
    }

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  // --- Real-time Settings & Stats (Critical for Dashboard & LCP) ---
  useEffect(() => {
    let unsubscribe: () => void;

    const setupSettingsListener = async () => {
      try {
        // Lazy load firebase parts for settings
        const { initializeFirebase, getDb } = await import('./services/firebase');
        const { doc, onSnapshot } = await import('firebase/firestore');

        await initializeFirebase(); // Ensure DB is ready
        const db = getDb();
        if (!db) return;

        unsubscribe = onSnapshot(doc(db, 'settings', 'global_stats'), (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data();
            // console.log('[Settings Update] Live content received');
            const loadedSettings = {
              heroTitle: data.heroTitle,
              heroSubtitle: data.heroSubtitle,
              heroImage: data.heroImage,
              eventsImage: data.eventsImage,
              interviewsImage: data.interviewsImage,
              totalSiteViews: data.totalSiteViews
            } as SiteSettings;
            setSettings(loadedSettings);
            // Persist the hero image URL for instant LCP on next visit
            if (data.heroImage) {
              try { localStorage.setItem('miezeer_hero_image_url', data.heroImage); } catch { }
            }
          } else {
            console.warn("[Settings Listener] Settings document not found. Using defaults.");
            setSettings({
              heroTitle: "Miezeer Images",
              heroSubtitle: "Premium Stock Media & Editorial Coverage",
              heroImage: "",
              eventsImage: "",
              interviewsImage: "",
              totalSiteViews: 0
            });
          }
        }, (err) => {
          console.error("[Settings Listener] Update failed:", err);
        });
      } catch (err) {
        console.error("[Settings Init] Failed to start listener:", err);
      }
    };

    setupSettingsListener();

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  // ... Data Initialization ...
  useEffect(() => {
    const fetchData = async () => {
      try {
        await initializeFirebase(); // Ensure DB is ready for DataService

        const [imgs, vids, evts, ints, cols, subs, cats, cmps] = await Promise.all([
          DataService.getAll<GalleryImage>('images', 300), // Cap at 300 for fast load; profiles use targeted queries
          DataService.getAll<GalleryVideo>('videos', 50), // Increased video limit
          DataService.getAll<Event>('events', 20),        // Limit to 20 newest events
          DataService.getAll<Interview>('interviews', 20),// Limit to 20 newest interviews
          DataService.getAll<Collection>('collections', 20), // Limit to 20 newest collections
          DataService.getAll<Subject>('subjects'),        // Subjects are critical for linking, keep all (usually fewer than images)
          DataService.getAll<Category>('categories'),      // Categories are small
          DataService.getAll<Campaign>('campaigns')       // Fetch campaigns
        ]);

        console.log(`[Data Debug] Images: ${imgs.length}, Videos: ${vids.length}, Events: ${evts.length}`);
        console.log(`[Data Debug] Campaigns: ${cmps.length}, Subjects: ${subs.length}`);

        // ... mapping logic ...
        const syncedEvents = evts.map(e => ({ ...e, slug: e.slug || generateSlug(e.title), imageCount: e.imageCount || imgs.filter(i => i.eventId === e.id).length }));
        const syncedInterviews = ints.map(i => ({ ...i, slug: i.slug || generateSlug(i.title), videoCount: vids.filter(v => v.eventId === i.id).length }));
        const syncedCollections = cols.map(c => {
          const collectionImages = imgs.filter(i => i.collectionId === c.id);
          console.log(`[Collection Sync] "${c.title}": found ${collectionImages.length} images with collectionId=${c.id}`);
          return { ...c, count: collectionImages.length };
        });

        // Deduplicate images at the source (App.tsx state) to ensure no component 
        // receives redundant data. 
        // CRITICAL: We deduplicate by the base URL (ignoring tokens/query params)
        // to catch cases where the same photo was uploaded twice or has different access tokens.
        const seenKeys = new Set<string>();
        const uniqueImages = imgs.filter(img => {
          // Priority: 1. Cleaned original URL, 2. Cleaned optimized URL, 3. ID
          const rawUrl = img.url || img.optimizedUrl;
          const key = rawUrl ? rawUrl.split('?')[0] : img.id;
          
          if (seenKeys.has(key)) return false;
          seenKeys.add(key);
          return true;
        });

        setImages(uniqueImages);
        setVideos(vids);
        setEvents(syncedEvents);
        setInterviews(syncedInterviews);
        setCollections(syncedCollections);
        setSubjects(subs.map(s => ({ ...s, slug: s.slug || generateSlug(s.name) })));
        setCampaigns(cmps); // Set campaigns
        setCategories(cats.length > 0 ? cats : [
          { id: '1', name: 'Nature', slug: 'nature' },
          { id: '2', name: 'Business', slug: 'business' },
          { id: '3', name: 'Technology', slug: 'technology' }
        ]);

        setIsDataLoaded(true);

      } catch (err) {
        console.error("Initialization Error:", err);
        setIsDataLoaded(true); // Even on error, we stop loading
      }
    };

    fetchData();
  }, []);

  // --- Standardized Navigation Handler ---
  // Adapts standard routing to the existing props interface of components
  const handleNavigation = (view: string, data?: any) => {
    window.scrollTo(0, 0);

    if (view === 'search') {
      const query = (data || '').trim();

      // Check if it's a profile URL (e.g. https://miezeerimages.com/profile/erin-mcclain)
      if (query.includes('/profile/')) {
        const slug = query.split('/profile/')[1]?.split('?')[0];
        if (slug) {
          navigate(`/profile/${slug}`);
          return;
        }
      }

      navigate(`/search?q=${encodeURIComponent(query)}`);
      return;
    }

    if (data && data.id) {
      // Deep linking logic
      if (view === 'event-details') navigate(`/events/${data.slug || generateSlug(data.title) || data.id}`);
      else if (view === 'interview-details') navigate(`/interviews/${data.slug || generateSlug(data.title) || data.id}`);
      else if (view === 'collection-details') navigate(`/collections/${data.id}`);
      else if (view === 'subject-profile') navigate(`/profile/${data.slug || generateSlug(data.name) || data.id}`);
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
      case 'sitemap': window.open('/sitemap.xml', '_blank'); break;
      case 'terms': case 'privacy': case 'cookies': navigate('/licensing'); break; // Fallback for now
      default: navigate('/'); break;
    }
  };

  const handleOpenLightbox = (image: GalleryImage | null, list: any[] = []) => {
    if (image) {
      setLightboxContextList(list.length > 0 ? list : images);
      import('./services/analyticsService').then(({ AnalyticsService }) => {
        AnalyticsService.trackView('images', image.id);
      });

      // Ad Logic: Filter by Status, Targeting, and Exclusions
      const activeCampaigns = campaigns.filter(c => {
        if (c.status !== 'Active') return false;

        // Context check
        const isSiteTarget = c.placementContext === 'Site';
        const isEventMatch = (c.placementContext === 'Event' || !c.placementContext) && image.eventId === c.placementId;
        const isCollectionMatch = c.placementContext === 'Collection' && image.collectionId === c.placementId;
        const isImageMatch = c.placementContext === 'Image' && image.id === c.placementId;

        if (!isSiteTarget && !isEventMatch && !isCollectionMatch && !isImageMatch) return false;

        // Exclusion check
        if (c.excludedIds) {
          if (c.excludedIds.includes(image.id)) return false;
          if (image.eventId && c.excludedIds.includes(image.eventId)) return false;
          if (image.collectionId && c.excludedIds.includes(image.collectionId)) return false;
        }

        return true;
      });

      if (activeCampaigns.length > 0) {
        const randomAd = activeCampaigns[Math.floor(Math.random() * activeCampaigns.length)];
        setAdCampaign(randomAd);
      } else {
        setAdCampaign(undefined);
      }
    }
    setSelectedImage(image);
    setSelectedVideo(null);
  };

  const handleOpenVideo = (video: GalleryVideo | null, list: any[] = []) => {
    if (video) {
      setLightboxContextList(list.length > 0 ? list : videos);
      import('./services/analyticsService').then(({ AnalyticsService }) => {
        AnalyticsService.trackView('videos', video.id);
      });

      // Ad Logic: Filter by Status, Targeting, and Exclusions
      const activeCampaigns = campaigns.filter(c => {
        if (c.status !== 'Active') return false;

        // Context check
        const isSiteTarget = c.placementContext === 'Site';
        const isEventMatch = (c.placementContext === 'Event' || !c.placementContext) && video.eventId === c.placementId;
        const isCollectionMatch = c.placementContext === 'Collection' && video.collectionId === c.placementId;
        const isImageMatch = c.placementContext === 'Image' && video.id === c.placementId;

        if (!isSiteTarget && !isEventMatch && !isCollectionMatch && !isImageMatch) return false;

        // Exclusion check
        if (c.excludedIds) {
          if (c.excludedIds.includes(video.id)) return false;
          if (video.eventId && c.excludedIds.includes(video.eventId)) return false;
          if (video.collectionId && c.excludedIds.includes(video.collectionId)) return false;
        }

        return true;
      });

      if (activeCampaigns.length > 0) {
        const randomAd = activeCampaigns[Math.floor(Math.random() * activeCampaigns.length)];
        setAdCampaign(randomAd);
      } else {
        setAdCampaign(undefined);
      }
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
      const { UserService } = await import('./services/userService');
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
      // Dynamic imports for heavy image generation logic
      const { generateImage } = await import('./services/geminiService');
      const { UserService } = await import('./services/userService');
      const { DataService } = await import('./services/dataService');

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
      const { UserService } = await import('./services/userService');
      const updated = await UserService.addCredits(user.id, amount, cost);
      setUser(updated);
      setIsCreditModalOpen(false);
    } catch (error) {
      console.error("Purchase failed", error);
      throw error;
    }
  };

  const handleAuthSuccess = async (user: User) => {
    setUser(user);
    setIsAuthOpen(false);

    // Sync saved IDs from Firestore on login
    if (user.savedImageIds) {
      setSavedImageIds(new Set(user.savedImageIds));
    }
  };

  const handleLogout = async () => {
    const { getAuthInstance } = await import('./services/firebase');
    const auth = getAuthInstance();
    if (auth) {
      await auth.signOut();
      setUser(null);
      setSavedImageIds(new Set());
      // clear cart if needed, or keep local
    }
  };

  const handleUnsave = async (image: GalleryImage) => {
    if (!user) return;
    try {
      const { UserService } = await import('./services/userService');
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

  const handleClaim = async (subject: Subject) => {
    const { getAuthInstance, getDb } = await import('./services/firebase');
    const { doc, setDoc } = await import('firebase/firestore');

    const auth = getAuthInstance();
    const db = getDb();
    if (!auth || !auth.currentUser || !db) {
      setIsAuthOpen(true);
      return;
    }

    try {
      // 1. Create a claim record
      const claimRef = doc(db, 'claims', `${auth.currentUser.uid}_${subject.id}`);
      await setDoc(claimRef, {
        userId: auth.currentUser.uid,
        userEmail: auth.currentUser.email,
        subjectId: subject.id,
        subjectName: subject.name,
        status: 'pending',
        createdAt: new Date().toISOString(),
      });

      // 2. Update user's claims array (optional, redundancy)
      // For now, valid claims are sufficient.

      alert('Claim request submitted! We will review your request shortly.');
    } catch (error) {
      console.error("Error submitting claim:", error);
      alert('Failed to submit claim.');
    }
  };

  const handleEditSubject = async (updatedSubject: Subject) => {
    const { getAuthInstance, getDb } = await import('./services/firebase');
    const { doc, setDoc } = await import('firebase/firestore');

    const auth = getAuthInstance();
    const db = getDb();
    if (!auth || !auth.currentUser || !db) return;

    try {
      // Verify ownership/claim again if needed, or trust the UI/Rules
      const subjectRef = doc(db, 'subjects', updatedSubject.id);
      await setDoc(subjectRef, updatedSubject, { merge: true });

      // Update local state
      setSubjects(prev => prev.map(s => s.id === updatedSubject.id ? updatedSubject : s));
      setIsEditSubjectModalOpen(false);
      setActiveSubject(null);
    } catch (error) {
      console.error("Error updating subject:", error);
      alert("Failed to update profile.");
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
      const { UserService } = await import('./services/userService');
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
      console.log('[Settings Save] Saving settings:', JSON.stringify(newSettings));
      const { getDb } = await import('./services/firebase');
      const { doc, setDoc } = await import('firebase/firestore');

      const db = getDb();
      if (!db) throw new Error("Firestore not initialized");
      const ref = doc(db, 'settings', 'global_stats');
      await setDoc(ref, newSettings, { merge: true });
      console.log('[Settings Save] Settings saved successfully');
      setSettings(newSettings);
    } catch (error) {
      console.error("[Settings Save] Failed to save site settings:", error);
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
            const { getAuthInstance } = await import('./services/firebase');
            const auth = getAuthInstance();
            if (auth) await auth.signOut();
            setUser(null);
            navigate('/');
            setSavedImageIds(new Set());
            setCart([]);
          }}
          onBuyCredits={() => setIsCreditModalOpen(true)}
        />
      )}

      <main>
        <Suspense fallback={<LoadingFallback />}>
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
              <Collections collections={collections} images={images} onCollectionClick={(c) => handleNavigation('collection-details', c)} />
            } />
            <Route path="/collections/:id" element={
              <CollectionDetailsWrapper collections={collections} images={images} onImageClick={(img) => handleOpenLightbox(img)} subjects={subjects} navigate={navigate} isDataLoaded={isDataLoaded} />
            } />
            <Route path="/events" element={
              <EventsGrid events={events} images={images} subjects={subjects} onEventClick={(e) => handleNavigation('event-details', e)} />
            } />
            <Route path="/events/:slug" element={
              <EventDetailsWrapper events={events} images={images} onImageClick={(img) => handleOpenLightbox(img)} subjects={subjects} navigate={navigate} isDataLoaded={isDataLoaded} onNavigate={handleNavigation} />
            } />
            <Route path="/interviews" element={
              <InterviewsGallery interviews={interviews} onInterviewClick={(i) => handleNavigation('interview-details', i)} />
            } />
            <Route path="/interviews/:slug" element={
              <InterviewDetailsWrapper interviews={interviews} videos={videos} onVideoClick={handleOpenVideo} navigate={navigate} isDataLoaded={isDataLoaded} onNavigate={handleNavigation} />
            } />
            <Route path="/profile/:slug" element={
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
                isDataLoaded={isDataLoaded}
              />
            } />
            <Route path="/search" element={
              <SearchWrapper images={images} subjects={subjects} onImageClick={(img: GalleryImage) => handleOpenLightbox(img)} onSubjectClick={(s: Subject) => handleNavigation('subject-profile', s)} isDataLoaded={isDataLoaded} ssrResults={ssrSearchResults} />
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
                  onLogout={async () => {
                    const { getAuthInstance } = await import('./services/firebase');
                    const auth = getAuthInstance();
                    if (auth) await auth.signOut();
                    setUser(null);
                    handleNavigation('home');
                  }}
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
                  transactions={[]} // TODO: Fetch transactions internally in ContributorDashboard
                  onImageClick={handleOpenLightbox}
                  onUpdateData={(newImages) => setImages(newImages)}
                  categories={categories}
                />
              ) : <div className="text-center py-20">Please log in.</div>
            } />
            <Route path="/admin" element={
              user && user.role === 'Admin' ? (
                <AdminDashboard
                  onLogout={async () => {
                    const { getAuthInstance } = await import('./services/firebase');
                    const auth = getAuthInstance();
                    if (auth) await auth.signOut();
                    setUser(null);
                    navigate('/');
                  }}
                  onNavigate={handleNavigation}
                  // Shared Public State
                  subjects={subjects}
                  setSubjects={setSubjects}
                  categories={categories}
                  setCategories={setCategories}
                  onViewSubject={(sub) => handleNavigation('subject-profile', sub)}
                  // Optional: Images for backward compat, though Admin fetches full list internally
                  images={images}
                  setImages={setImages}
                  settings={settings}
                  onSaveSettings={handleSaveSettings}
                />
              ) : <div className="text-center py-20">Unauthorized</div>
            } />
            <Route path="/booking" element={<BookingPage />} />
            <Route path="/licensing" element={<LicensingPage />} />
            <Route path="/intake" element={<IntakePage onNavigate={handleNavigation} />} />

            {/* Catch-all 404 Not Found Route */}
            <Route path="*" element={<NotFound onNavigate={handleNavigation} />} />
          </Routes>
        </Suspense>
      </main>

      <Suspense fallback={null}>
        <Footer onNavigate={handleNavigation} />
      </Suspense>

      <Lightbox
        image={selectedImage}
        video={selectedVideo}
        adCampaign={adCampaign}
        isSaved={selectedImage ? savedImageIds.has(selectedImage.id) : false}
        isInCart={selectedImage ? cart.some(i => i.id === selectedImage.id) : selectedVideo ? cart.some(i => i.id === selectedVideo.id) : false}
        subjects={subjects}
        allImages={images}
        onClose={() => { setSelectedImage(null); setSelectedVideo(null); setAdCampaign(undefined); }}
        onSave={(item) => handleSaveItem(item)}
        onAddToCart={handleAddToCart}
        onSubjectClick={(s) => handleNavigation('subject-profile', s)}
        onLicenseClick={(item) => { setCheckoutItem(item); setIsCheckoutOpen(true); }}
        onRelatedClick={(img) => handleOpenLightbox(img, images)}
        onNext={() => {
          const currentId = selectedImage?.id || selectedVideo?.id;
          const idx = lightboxContextList.findIndex(i => i.id === currentId);
          if (idx !== -1 && idx < lightboxContextList.length - 1) {
            const next = lightboxContextList[idx + 1];
            if ('duration' in next) {
              setSelectedVideo(next as any);
              setSelectedImage(null);
              import('./services/analyticsService').then(({ AnalyticsService }) => {
                AnalyticsService.trackView('videos', next.id);
              });
            } else {
              setSelectedImage(next as any);
              setSelectedVideo(null);
              import('./services/analyticsService').then(({ AnalyticsService }) => {
                AnalyticsService.trackView('images', next.id);
              });
            }
          }
        }}
        onPrev={() => {
          const currentId = selectedImage?.id || selectedVideo?.id;
          const idx = lightboxContextList.findIndex(i => i.id === currentId);
          if (idx > 0) {
            const prev = lightboxContextList[idx - 1];
            if ('duration' in prev) {
              setSelectedVideo(prev as any);
              setSelectedImage(null);
              import('./services/analyticsService').then(({ AnalyticsService }) => {
                AnalyticsService.trackView('videos', prev.id);
              });
            } else {
              setSelectedImage(prev as any);
              setSelectedVideo(null);
              import('./services/analyticsService').then(({ AnalyticsService }) => {
                AnalyticsService.trackView('images', prev.id);
              });
            }
          }
        }}
        hasNext={(selectedImage || selectedVideo) ? lightboxContextList.findIndex(i => i.id === (selectedImage?.id || selectedVideo?.id)) < lightboxContextList.length - 1 : false}
        hasPrev={(selectedImage || selectedVideo) ? lightboxContextList.findIndex(i => i.id === (selectedImage?.id || selectedVideo?.id)) > 0 : false}
      />

      <GeneratorModal isOpen={isGeneratorOpen} onClose={() => setIsGeneratorOpen(false)} onGenerate={handleGenerateImage} />
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} onLogin={(u) => { setUser(u); setIsAuthOpen(false); }} />
      <CreditPurchaseModal isOpen={isCreditModalOpen} onClose={() => setIsCreditModalOpen(false)} onPurchase={handlePurchaseCredits} />
      <ClaimProfileModal isOpen={isClaimModalOpen} subject={activeSubject} onClose={() => setIsClaimModalOpen(false)} onSubmit={async (subId, data) => {
        const { ClaimService } = await import('./services/claimService');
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