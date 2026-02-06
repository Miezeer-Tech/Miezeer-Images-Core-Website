
import React, { useState } from 'react';
import { X, ShieldCheck, Upload, Loader2, CheckCircle } from 'lucide-react';
import { Subject } from '../types';

interface ClaimProfileModalProps {
    isOpen: boolean;
    subject: Subject | null;
    onClose: () => void;
    onSubmit: (subjectId: string, data: any) => void;
}

export const ClaimProfileModal: React.FC<ClaimProfileModalProps> = ({ isOpen, subject, onClose, onSubmit }) => {
    const [step, setStep] = useState(1);
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        notes: '',
        file: null as File | null
    });
    const [loading, setLoading] = useState(false);

    if (!isOpen || !subject) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        // Simulate upload/submit delay
        setTimeout(() => {
            onSubmit(subject.id, formData);
            setLoading(false);
            setStep(3); // Success state
        }, 1500);
    };

    return (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 animate-fade-in">
            <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl relative animate-slide-up">
                
                {step < 3 && (
                    <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-white"><X size={20} /></button>
                )}

                <div className="p-8">
                    {/* Header */}
                    <div className="text-center mb-8">
                        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 text-primary mb-4 border border-primary/20">
                            {step === 3 ? <CheckCircle size={32} /> : <ShieldCheck size={32} />}
                        </div>
                        <h2 className="text-2xl font-bold text-white mb-2">
                            {step === 3 ? 'Request Submitted' : `Claim Profile: ${subject.name}`}
                        </h2>
                        <p className="text-gray-400 text-sm">
                            {step === 1 && 'Verify your identity to manage this public profile.'}
                            {step === 2 && 'Upload proof of identity (ID, License, or Agent Verification).'}
                            {step === 3 && 'Our team will review your request within 24-48 hours.'}
                        </p>
                    </div>

                    {/* Step 1: Contact Info */}
                    {step === 1 && (
                        <form onSubmit={(e) => { e.preventDefault(); setStep(2); }} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Legal Name</label>
                                <input 
                                    id="claim-name"
                                    name="claimantName"
                                    required 
                                    type="text" 
                                    value={formData.name} 
                                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                                    className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none" 
                                    placeholder="Your Full Name"
                                    autoComplete="name"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Business Email</label>
                                <input 
                                    id="claim-email"
                                    name="claimantEmail"
                                    required 
                                    type="email" 
                                    value={formData.email} 
                                    onChange={(e) => setFormData({...formData, email: e.target.value})}
                                    className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none" 
                                    placeholder="name@agency.com"
                                    autoComplete="email"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Additional Notes</label>
                                <textarea 
                                    id="claim-notes"
                                    name="notes"
                                    value={formData.notes} 
                                    onChange={(e) => setFormData({...formData, notes: e.target.value})}
                                    className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none h-24 resize-none" 
                                    placeholder="I am the agent representing..."
                                />
                            </div>
                            <button type="submit" className="w-full bg-white text-black font-bold py-3 rounded-xl mt-4 hover:bg-gray-200 transition-colors">
                                Next: Identity Proof
                            </button>
                        </form>
                    )}

                    {/* Step 2: Upload Proof */}
                    {step === 2 && (
                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div className="border-2 border-dashed border-white/10 rounded-xl p-8 text-center bg-white/5 hover:border-primary/50 transition-colors cursor-pointer relative">
                                <input 
                                    id="claim-file"
                                    name="proofDocument"
                                    type="file" 
                                    required
                                    className="absolute inset-0 opacity-0 cursor-pointer"
                                    onChange={(e) => setFormData({...formData, file: e.target.files?.[0] || null})}
                                />
                                <Upload className="mx-auto text-gray-400 mb-4" size={32} />
                                {formData.file ? (
                                    <div className="text-primary font-bold">{formData.file.name}</div>
                                ) : (
                                    <>
                                        <p className="text-white font-medium mb-1">Upload ID or Verification Document</p>
                                        <p className="text-gray-500 text-xs">PDF, JPG, PNG up to 10MB</p>
                                    </>
                                )}
                            </div>

                            <div className="flex gap-3">
                                <button type="button" onClick={() => setStep(1)} className="flex-1 py-3 text-gray-400 hover:text-white font-medium">Back</button>
                                <button 
                                    type="submit" 
                                    disabled={loading || !formData.file}
                                    className={`flex-1 flex items-center justify-center gap-2 bg-primary hover:bg-green-500 text-black font-bold py-3 rounded-xl transition-colors ${loading || !formData.file ? 'opacity-50 cursor-not-allowed' : ''}`}
                                >
                                    {loading ? <Loader2 className="animate-spin" size={20} /> : 'Submit Claim'}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* Step 3: Success */}
                    {step === 3 && (
                        <div className="text-center">
                            <button 
                                onClick={onClose}
                                className="bg-white/10 hover:bg-white/20 text-white font-bold px-8 py-3 rounded-xl border border-white/10 transition-colors"
                            >
                                Return to Profile
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
