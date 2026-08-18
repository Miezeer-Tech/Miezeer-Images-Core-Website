import React, { useState } from 'react';
import { Camera, CheckCircle, Instagram, User, Sparkles, Loader2 } from 'lucide-react';
import { DataService } from '../services/dataService';
import { uploadToFirebase } from '../services/firebase';

interface IntakePageProps {
    onNavigate?: (view: string) => void;
}

export const IntakePage: React.FC<IntakePageProps> = ({ onNavigate }) => {
    const [name, setName] = useState('');
    const [instagram, setInstagram] = useState('');
    const [selfieFile, setSelfieFile] = useState<File | null>(null);
    const [selfiePreview, setSelfiePreview] = useState<string | null>(null);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setSelfieFile(file);
            setSelfiePreview(URL.createObjectURL(file));
            setErrorMessage('');
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMessage('');

        if (!name.trim()) {
            setErrorMessage('Please enter your full name.');
            return;
        }

        if (!selfieFile) {
            setErrorMessage('Please take or upload a selfie so we can tag you in event photos.');
            return;
        }

        setIsSubmitting(true);

        try {
            // 1. Upload selfie image to Firebase Storage
            const selfieUrl = await uploadToFirebase(selfieFile, 'images', 'intake_selfies');

            // Clean Instagram handle (strip leading @)
            const cleanIg = instagram.trim().replace(/^@/, '');

            // 2. Create document in 'event_submissions' Firestore collection
            const submissionData = {
                id: `sub-${Date.now()}`,
                name: name.trim(),
                instagram: cleanIg ? `@${cleanIg}` : '',
                selfieUrl,
                createdAt: Date.now(),
                status: 'Pending'
            };

            await DataService.create('event_submissions', submissionData);

            setIsSubmitted(true);
        } catch (err: any) {
            console.error('Intake Submission Error:', err);
            setErrorMessage(err.message || 'Submission failed. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-4 sm:p-6 animate-fade-in relative overflow-hidden">
            {/* Ambient Lighting Background */}
            <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-primary/20 rounded-full blur-[120px] pointer-events-none" />
            <div className="absolute bottom-10 right-10 w-72 h-72 bg-purple-600/15 rounded-full blur-[100px] pointer-events-none" />

            <div className="w-full max-w-lg relative z-10">
                {/* Header Logo */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-emerald-700 shadow-xl mb-3 shadow-primary/20">
                        <span className="font-black text-white text-2xl">M</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">Event Face Tagging</h1>
                    <p className="text-xs sm:text-sm text-gray-400 mt-1 max-w-xs mx-auto">
                        Register your face &amp; details so we can tag you in event photos!
                    </p>
                </div>

                {isSubmitted ? (
                    <div className="bg-surface/90 border border-green-500/30 rounded-3xl p-8 text-center backdrop-blur-2xl shadow-2xl space-y-6 animate-fade-in">
                        <div className="w-20 h-20 bg-green-500/20 border-2 border-green-500 rounded-full flex items-center justify-center mx-auto text-green-400 shadow-[0_0_30px_rgba(34,197,94,0.3)]">
                            <CheckCircle size={44} />
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold text-white mb-2">You're All Set!</h2>
                            <p className="text-gray-300 text-sm leading-relaxed max-w-sm mx-auto">
                                Thank you, <strong className="text-white">{name}</strong>! Your selfie has been registered. You'll be tagged automatically when event photos go live.
                            </p>
                        </div>
                        <button
                            onClick={() => {
                                setIsSubmitted(false);
                                setName('');
                                setInstagram('');
                                setSelfieFile(null);
                                setSelfiePreview(null);
                            }}
                            className="w-full py-3.5 bg-white/10 hover:bg-white/15 border border-white/10 rounded-2xl font-bold text-sm text-white transition-all"
                        >
                            Register Another Person
                        </button>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="bg-surface/80 border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-2xl shadow-2xl space-y-6">
                        {errorMessage && (
                            <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-2xl text-red-400 text-xs font-medium text-center animate-fade-in">
                                {errorMessage}
                            </div>
                        )}

                        {/* Name Input */}
                        <div>
                            <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                                <User size={14} className="text-primary" />
                                Full Name <span className="text-red-400">*</span>
                            </label>
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="e.g. Alex Morgan"
                                required
                                className="w-full bg-black/60 border border-white/10 rounded-2xl px-4 py-3.5 text-white placeholder-gray-500 text-sm focus:border-primary outline-none transition-colors"
                            />
                        </div>

                        {/* Instagram Input */}
                        <div>
                            <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                                <Instagram size={14} className="text-pink-400" />
                                Instagram Handle <span className="text-gray-600 font-normal lowercase">(optional)</span>
                            </label>
                            <input
                                type="text"
                                value={instagram}
                                onChange={(e) => setInstagram(e.target.value)}
                                placeholder="@yourusername"
                                className="w-full bg-black/60 border border-white/10 rounded-2xl px-4 py-3.5 text-white placeholder-gray-500 text-sm focus:border-pink-500 outline-none transition-colors"
                            />
                        </div>

                        {/* Selfie Upload / Camera */}
                        <div>
                            <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                                <Camera size={14} className="text-emerald-400" />
                                Take or Upload a Selfie <span className="text-red-400">*</span>
                            </label>

                            {selfiePreview ? (
                                <div className="relative rounded-2xl overflow-hidden aspect-square max-w-[240px] mx-auto border-2 border-primary shadow-2xl group">
                                    <img src={selfiePreview} alt="Selfie preview" className="w-full h-full object-cover" />
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                        <label className="cursor-pointer bg-white text-black font-bold text-xs px-4 py-2 rounded-full shadow-lg hover:bg-gray-200 transition-colors">
                                            Retake Selfie
                                            <input
                                                type="file"
                                                accept="image/*"
                                                capture="user"
                                                onChange={handleFileChange}
                                                className="hidden"
                                            />
                                        </label>
                                    </div>
                                </div>
                            ) : (
                                <label className="flex flex-col items-center justify-center aspect-video rounded-2xl border-2 border-dashed border-white/15 hover:border-primary/50 bg-black/40 cursor-pointer p-6 transition-all group">
                                    <div className="w-14 h-14 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                                        <Camera className="text-primary" size={26} />
                                    </div>
                                    <span className="text-sm font-bold text-white mb-1">Take a Selfie</span>
                                    <span className="text-xs text-gray-500 text-center">Tap to open phone camera or select photo</span>
                                    <input
                                        type="file"
                                        accept="image/*"
                                        capture="user"
                                        onChange={handleFileChange}
                                        className="hidden"
                                    />
                                </label>
                            )}
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={isSubmitting || !name.trim() || !selfieFile}
                            className="w-full py-4 bg-gradient-to-r from-primary to-emerald-600 hover:from-primary/90 hover:to-emerald-500 text-black font-extrabold rounded-2xl text-base shadow-xl shadow-primary/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isSubmitting ? (
                                <>
                                    <Loader2 className="animate-spin" size={20} />
                                    Saving Selfie &amp; Profile...
                                </>
                            ) : (
                                <>
                                    <Sparkles size={18} />
                                    Submit Registration
                                </>
                            )}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
};
