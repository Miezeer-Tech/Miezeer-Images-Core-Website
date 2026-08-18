
export interface GalleryImage {
  id: string;
  url: string;
  optimizedUrl?: string;
  title: string;
  description?: string;
  width: number;
  height: number;
  isGenerated: boolean;
  createdAt: number;
  category?: string;
  subjectId?: string;
  eventId?: string;
  collectionId?: string;
  price?: number;
  taggedSubjects?: string[];
  uploaderId?: string;
  views?: number;
  downloads?: number;
  detectedFaces?: {
    embeddingId: string;
    box: { top: number; right: number; bottom: number; left: number; };
  }[];
}

export interface GalleryVideo {
  id: string;
  url: string;
  thumbnail: string;
  title: string;
  description: string;
  duration: string;
  createdAt: number;
  width: number;
  height: number;
  subjectId?: string;
  eventId?: string;
  collectionId?: string;
  price?: number;
  taggedSubjects?: string[];
  category?: string;
  uploaderId?: string;
  views?: number;
  downloads?: number;
}

export interface Collection {
  id: string;
  title: string;
  image: string;
  count: number;
  description: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  order?: number;
}

export interface EventSubmission {
  id: string;
  name: string;
  instagram: string;
  selfieUrl: string;
  eventId?: string;
  eventName?: string;
  createdAt: number;
  status: 'Pending' | 'Approved' | 'Rejected';
  subjectId?: string;
}

export interface Campaign {
  id: string;
  name: string;
  status: 'Active' | 'Paused' | 'Draft' | 'Completed';
  placementContext: 'Site' | 'Collection' | 'Event' | 'Image';
  placementId?: string;
  excludedIds?: string[];
  adType: 'Image' | 'Video' | 'Google';
  sourceType: 'Upload' | 'YouTube';
  mediaUrl: string;
  adCode?: string;
  adTitle: string;
  adLink: string;
  adCTA: string;
  duration: number;
  budget: number;
  spent: number;
  impressions: number;
  clicks: number;
  locationStats?: Record<string, number>;
  startDate: string;
  endDate: string;
}

export interface Event {
  id: string;
  title: string;
  date: string;
  location: string;
  coverImage: string;
  imageCount: number;
  slug: string;
  description?: string;
  views?: number; // Real tracking field
}

export interface Interview {
  id: string;
  title: string;
  description?: string;
  coverImage: string;
  date: string;
  videoCount: number;
  slug: string;
  views?: number; // Real tracking field
}

export interface Subject {
  id: string;
  name: string;
  slug: string; // URL-friendly name, e.g., "john-doe"
  role: string;
  avatar: string;
  coverImage: string;
  bio: string;
  socials: {
    instagram?: string;
    twitter?: string;
    linkedin?: string;
  };
  isClaimed: boolean;
  ownerId?: string;
  referenceEmbeddingIds?: string[]; // Known Faces Roster: IDs from ai_embeddings collection
  mediaConfig?: {
    [imageId: string]: {
      isHidden?: boolean;
      order?: number;
    }
  };
}

export interface User {
  id: string;
  email: string;
  role: 'Admin' | 'Contributor' | 'Customer' | 'Subject';
  name?: string;
  credits: number;
  status?: 'Active' | 'Pending' | 'Suspended' | 'Banned';
  joinDate?: string;
  createdAt?: number;
  savedImageIds?: string[]; // IDs of images saved by the user
}

export interface Transaction {
  id: string;
  itemId: string;
  itemType: 'Image' | 'Video';
  buyerEmail: string;
  amount: number;
  status: 'Completed' | 'Failed';
  paymentMethod: string;
  createdAt: number;
}

export enum AspectRatio {
  SQUARE = '1:1',
  PORTRAIT = '3:4',
  LANDSCAPE = '4:3',
  WIDE = '16:9',
  TALL = '9:16'
}

export interface SiteSettings {
  heroTitle: string;
  heroSubtitle: string;
  heroImage: string;
  eventsImage?: string;
  interviewsImage?: string;
  totalSiteViews?: number; // Global traffic tracking
}

export interface ProfileClaim {
  id: string;
  subjectId: string;
  claimantId?: string; // Link to user ID for ownership handover
  claimantName: string;
  claimantEmail: string;
  profileName: string;
  notes: string;
  proofUrl?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  submittedAt: string;
}

export interface DownloadLog {
  id: string;
  assetId: string;
  title: string;
  thumbnail: string;
  type: 'Image' | 'Video';
  timestamp: number;
}

export interface PendingTag {
  id: string;
  imageId: string;
  eventId?: string;
  subjectId: string;
  embeddingId: string;
  confidenceScore: number;
  boundingBox: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  createdAt: any;
  status: 'Pending' | 'Approved' | 'Rejected';
}
