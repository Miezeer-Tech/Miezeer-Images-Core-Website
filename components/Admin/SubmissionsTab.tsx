import React, { useState, useEffect } from 'react';
import { Camera, Search, CheckCircle, Trash2, Instagram, Calendar, UserPlus, Brain, Loader2, ExternalLink } from 'lucide-react';
import { EventSubmission, Subject, Event } from '../../types';
import { DataService } from '../../services/dataService';
import { getFunctions, httpsCallable } from 'firebase/functions';
const generateSlug = (name: string): string => name.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim();

interface SubmissionsTabProps {
    subjects: Subject[];
    setSubjects: React.Dispatch<React.SetStateAction<Subject[]>>;
    events?: Event[];
    onViewSubject?: (subject: Subject) => void;
}

export const SubmissionsTab: React.FC<SubmissionsTabProps> = ({ subjects, setSubjects, events = [], onViewSubject }) => {
    const [submissions, setSubmissions] = useState<EventSubmission[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [filterStatus, setFilterStatus] = useState<'All' | 'Pending' | 'Approved'>('Pending');
    const [processingId, setProcessingId] = useState<string | null>(null);

    // Subscribe to event_submissions collection in Firestore
    useEffect(() => {
        setLoading(true);
        const unsub = DataService.subscribe('event_submissions', (data) => {
            const sorted = [...(data as EventSubmission[])].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
            setSubmissions(sorted);
            setLoading(false);
        });
        return () => unsub();
    }, []);

    const filteredSubmissions = submissions.filter(sub => {
        const matchesStatus = filterStatus === 'All' ? true : sub.status === filterStatus;
        const q = search.toLowerCase().trim();
        const matchesSearch = !q || (
            sub.name?.toLowerCase().includes(q) ||
            sub.instagram?.toLowerCase().includes(q) ||
            sub.eventName?.toLowerCase().includes(q)
        );
        return matchesStatus && matchesSearch;
    });

    const pendingCount = submissions.filter(s => s.status === 'Pending').length;

    const handleApproveAndCreateSubject = async (submission: EventSubmission) => {
        setProcessingId(submission.id);

        try {
            // 1. Create a new Subject doc or update existing if name matches
            const slug = generateSlug(submission.name);
            const existingSubject = subjects.find(s => s.name.toLowerCase() === submission.name.toLowerCase() || s.slug === slug);

            let targetSubjectId = existingSubject?.id;

            if (!existingSubject) {
                const newSubject: Partial<Subject> = {
                    id: `subj-${Date.now()}`,
                    name: submission.name,
                    slug,
                    role: 'Event Guest',
                    avatar: submission.selfieUrl,
                    coverImage: submission.selfieUrl,
                    bio: `Registered via Event Intake Form${submission.eventName ? ` at ${submission.eventName}` : ''}.`,
                    socials: submission.instagram ? { instagram: submission.instagram.replace(/^@/, '') } : {},
                    isClaimed: false,
                    referenceEmbeddingIds: []
                };

                const created = await DataService.create('subjects', newSubject);
                if (created) {
                    const createdSub = created as Subject;
                    targetSubjectId = createdSub.id;
                    setSubjects(prev => [createdSub, ...prev]);
                }
            } else if (targetSubjectId && !existingSubject.avatar) {
                // Update avatar if missing
                await DataService.update('subjects', targetSubjectId, { avatar: submission.selfieUrl });
            }

            // 2. Mark submission as Approved
            await DataService.update('event_submissions', submission.id, {
                status: 'Approved',
                subjectId: targetSubjectId
            });

            alert(`✅ ${submission.name} added as Subject profile! You can now face-scan event photos to auto-tag them.`);
        } catch (err: any) {
            console.error('Failed to approve submission:', err);
            alert('Failed to process submission: ' + (err.message || 'Unknown error'));
        } finally {
            setProcessingId(null);
        }
    };

    const handleDeleteSubmission = async (id: string) => {
        if (!confirm('Are you sure you want to delete this event submission?')) return;
        try {
            await DataService.delete('event_submissions', id);
        } catch (err) {
            console.error('Delete failed:', err);
            alert('Failed to delete submission.');
        }
    };

    return (
        <div className="space-y-6 animate-fade-in pb-20">
            {/* Header Banner */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-surface p-6 rounded-2xl border border-white/10 shadow-xl">
                <div>
                    <h2 className="text-2xl font-bold text-white flex items-center gap-3">
                        <Camera className="text-primary" size={26} />
                        Event Intake Submissions
                    </h2>
                    <p className="text-gray-400 text-sm mt-1">
                        Selfies &amp; details submitted by event guests via <code className="bg-white/10 px-2 py-0.5 rounded text-primary text-xs">/intake</code>.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <span className="text-xs bg-white/5 border border-white/10 px-3 py-1.5 rounded-full text-gray-400 font-medium">
                        Total: <strong className="text-white">{submissions.length}</strong>
                    </span>
                    {pendingCount > 0 && (
                        <span className="text-xs bg-purple-500/20 border border-purple-500/30 px-3 py-1.5 rounded-full text-purple-300 font-bold flex items-center gap-1.5">
                            <Brain size={12} /> {pendingCount} Pending
                        </span>
                    )}
                </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
                {/* Search Input */}
                <div className="relative w-full sm:w-80">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search name, instagram, or event..."
                        className="w-full bg-surface border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-primary outline-none"
                    />
                </div>

                {/* Status Tabs */}
                <div className="flex bg-surface border border-white/10 rounded-xl p-1 gap-1 w-full sm:w-auto">
                    {(['Pending', 'Approved', 'All'] as const).map(status => (
                        <button
                            key={status}
                            onClick={() => setFilterStatus(status)}
                            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all flex-1 sm:flex-none ${
                                filterStatus === status
                                    ? 'bg-primary text-black shadow-md'
                                    : 'text-gray-400 hover:text-white'
                            }`}
                        >
                            {status}
                        </button>
                    ))}
                </div>
            </div>

            {/* Submissions List / Grid */}
            {loading ? (
                <div className="flex justify-center py-20">
                    <Loader2 className="animate-spin text-primary" size={36} />
                </div>
            ) : filteredSubmissions.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredSubmissions.map(sub => {
                        const isProcessing = processingId === sub.id;
                        const isApproved = sub.status === 'Approved';
                        const igHandle = sub.instagram ? sub.instagram.replace(/^@/, '') : '';

                        return (
                            <div
                                key={sub.id}
                                className={`bg-surface border rounded-2xl p-5 flex flex-col justify-between transition-all hover:border-white/20 shadow-xl ${
                                    isApproved ? 'border-green-500/30' : 'border-white/10'
                                }`}
                            >
                                <div className="space-y-4">
                                    {/* Top Row: Face Selfie Thumbnail + Name */}
                                    <div className="flex items-start gap-4">
                                        {/* Selfie Photo */}
                                        <a
                                            href={sub.selfieUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-white/15 bg-black flex-shrink-0 relative group shadow-md"
                                            title="Click to view full selfie"
                                        >
                                            <img src={sub.selfieUrl} alt={sub.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                <ExternalLink size={14} className="text-white" />
                                            </div>
                                        </a>

                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center justify-between gap-2">
                                                <h3 className="font-bold text-white text-base truncate">{sub.name}</h3>
                                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                                    isApproved ? 'bg-green-500/20 text-green-400 border border-green-500/30' : 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
                                                }`}>
                                                    {sub.status}
                                                </span>
                                            </div>

                                            {igHandle ? (
                                                <a
                                                    href={`https://instagram.com/${igHandle}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1 text-xs text-pink-400 hover:text-pink-300 font-medium mt-1 transition-colors"
                                                >
                                                    <Instagram size={12} /> @{igHandle}
                                                </a>
                                            ) : (
                                                <span className="text-xs text-gray-500 block mt-1">No Instagram</span>
                                            )}

                                            {sub.eventName && (
                                                <p className="text-xs text-gray-400 mt-2 flex items-center gap-1.5 truncate">
                                                    <Calendar size={12} className="text-purple-400 flex-shrink-0" />
                                                    <span className="truncate">{sub.eventName}</span>
                                                </p>
                                            )}

                                            <p className="text-[10px] text-gray-600 mt-1">
                                                {new Date(sub.createdAt).toLocaleDateString()} at {new Date(sub.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Bottom Action Buttons */}
                                <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                                    {!isApproved ? (
                                        <button
                                            onClick={() => handleApproveAndCreateSubject(sub)}
                                            disabled={isProcessing}
                                            className="flex-1 py-2.5 px-4 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all shadow-md disabled:opacity-50"
                                        >
                                            {isProcessing ? (
                                                <Loader2 size={14} className="animate-spin" />
                                            ) : (
                                                <>
                                                    <UserPlus size={14} /> Add as Subject
                                                </>
                                            )}
                                        </button>
                                    ) : (
                                        <span className="text-xs text-green-400 font-bold flex items-center gap-1.5">
                                            <CheckCircle size={14} /> Subject Added
                                        </span>
                                    )}

                                    <button
                                        onClick={() => handleDeleteSubmission(sub.id)}
                                        className="p-2.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-colors"
                                        title="Delete Submission"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="text-center py-20 bg-surface/30 border border-dashed border-white/10 rounded-2xl">
                    <Camera size={48} className="mx-auto text-gray-600 mb-4" />
                    <h3 className="text-lg font-bold text-white mb-1">No Submissions Found</h3>
                    <p className="text-gray-400 text-sm max-w-sm mx-auto">
                        Share <code className="text-primary font-mono text-xs">/intake</code> link with event guests to collect their selfies and Instagram handles!
                    </p>
                </div>
            )}
        </div>
    );
};
