import React, { useState, useRef, useEffect } from 'react';
import { Save, Upload, Image as ImageIcon, Loader2 } from 'lucide-react';
import { SiteSettings } from '../../types';
import { uploadToFirebase } from '../../services/firebase';
import { compressImage } from '../../services/imageCompression';

interface SettingsTabProps {
    settings: SiteSettings | null;
    onSave: (settings: SiteSettings) => Promise<void>;
}

const defaultSettings: SiteSettings = {
    heroTitle: "",
    heroSubtitle: "",
    heroImage: "",
    eventsImage: "",
    interviewsImage: ""
};

export const SettingsTab: React.FC<SettingsTabProps> = ({ settings, onSave }) => {
    // Local state init - start with empty defaults, no fallbacks
    const [localSettings, setLocalSettings] = useState<SiteSettings>({
        heroTitle: '',
        heroSubtitle: '',
        heroImage: '',
        eventsImage: '',
        interviewsImage: ''
    });

    const [isSaving, setIsSaving] = useState(false);
    const [uploadingField, setUploadingField] = useState<string | null>(null);

    useEffect(() => {
        if (settings) {
            // Use settings directly - NO fallback merge
            setLocalSettings(settings);
        }
    }, [settings]);

    // File input refs
    const heroInputRef = useRef<HTMLInputElement>(null);
    const eventsInputRef = useRef<HTMLInputElement>(null);
    const interviewsInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, field: string) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 300 * 1024 * 1024) {
            alert('File too large');
            return;
        }

        setUploadingField(field);

        try {
            // Convert to WebP and Compress
            const result = await compressImage(file, {
                outputFormat: 'image/webp',
                quality: 0.9,
                maxWidth: 1920
            });

            // Background Upload
            const uploadedUrl = await uploadToFirebase(result.file, 'webp', 'settings');

            if (field === 'heroImage') setLocalSettings(prev => ({ ...prev, heroImage: uploadedUrl }));
            else if (field === 'eventsImage') setLocalSettings(prev => ({ ...prev, eventsImage: uploadedUrl }));
            else if (field === 'interviewsImage') setLocalSettings(prev => ({ ...prev, interviewsImage: uploadedUrl }));
        } catch (err) {
            console.error("Upload failed", err);
            alert("Failed to upload image. Please try again.");
        } finally {
            setUploadingField(null);
        }
    };

    const handleSave = async () => {
        setIsSaving(true);
        try {
            await onSave(localSettings);
            alert("Settings saved successfully.");
        } catch (error) {
            console.error(error);
            alert("Failed to save settings.");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="max-w-4xl animate-fade-in">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h3 className="text-2xl font-bold text-white">Site Configuration</h3>
                    <p className="text-gray-400 text-sm">Manage global variables and appearance.</p>
                </div>
                <button
                    onClick={handleSave}
                    disabled={isSaving || !!uploadingField}
                    className="bg-primary hover:bg-green-500 text-black font-bold px-6 py-2 rounded-xl flex items-center gap-2 transition-colors disabled:opacity-50"
                >
                    {isSaving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                    {uploadingField ? 'Uploading...' : 'Save Changes'}
                </button>
            </div>

            <div className="space-y-8">
                {/* Hero Section */}
                <div className="bg-surface border border-white/5 rounded-2xl p-6">
                    <h4 className="text-lg font-bold text-white mb-4 border-b border-white/5 pb-2">Hero Section</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-gray-400 text-sm mb-2">Main Headline</label>
                            <input
                                type="text"
                                value={localSettings.heroTitle}
                                onChange={(e) => setLocalSettings({ ...localSettings, heroTitle: e.target.value })}
                                className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-gray-400 text-sm mb-2">Sub Headline</label>
                            <input
                                type="text"
                                value={localSettings.heroSubtitle}
                                onChange={(e) => setLocalSettings({ ...localSettings, heroSubtitle: e.target.value })}
                                className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none"
                            />
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-gray-400 text-sm mb-2">Hero Background Image</label>

                            <div className="flex flex-col gap-4">
                                <div
                                    className="relative w-full h-48 rounded-xl overflow-hidden border border-white/10 group cursor-pointer"
                                    onClick={() => !uploadingField && heroInputRef.current?.click()}
                                >
                                    <img src={localSettings.heroImage} alt="Hero Preview" className={`w-full h-full object-cover transition-all ${uploadingField === 'heroImage' ? 'opacity-30' : 'opacity-70 group-hover:opacity-50'}`} />

                                    <div className="absolute inset-0 flex items-center justify-center">
                                        {uploadingField === 'heroImage' ? (
                                            <div className="flex flex-col items-center text-primary animate-pulse">
                                                <Loader2 size={32} className="animate-spin mb-2" />
                                                <span className="text-sm font-bold">Processing & Uploading...</span>
                                            </div>
                                        ) : (
                                            <div className="bg-black/50 backdrop-blur-md px-4 py-2 rounded-lg border border-white/20 flex items-center gap-2 text-white group-hover:bg-primary group-hover:text-black group-hover:border-primary transition-all">
                                                <Upload size={16} /> Upload New WebP
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-gray-500 text-[10px] uppercase font-bold tracking-widest mb-1.5 ml-1">Direct Image URL</label>
                                    <input
                                        type="text"
                                        placeholder="Paste external image link here..."
                                        value={localSettings.heroImage}
                                        onChange={(e) => setLocalSettings({ ...localSettings, heroImage: e.target.value })}
                                        className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white text-sm focus:border-primary outline-none"
                                    />
                                </div>
                            </div>

                            <input
                                type="file"
                                ref={heroInputRef}
                                className="hidden"
                                accept="image/*"
                                disabled={!!uploadingField}
                                onChange={(e) => handleFileChange(e, 'heroImage')}
                            />
                            <p className="text-xs text-gray-500 mt-2">Recommended: 1920x600px, WebP format preferred.</p>
                        </div>
                    </div>
                </div>

                {/* Features */}
                <div className="bg-surface border border-white/5 rounded-2xl p-6">
                    <h4 className="text-lg font-bold text-white mb-4 border-b border-white/5 pb-2">Feature Cards</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                        {/* Events Card */}
                        <div>
                            <label className="block text-gray-400 text-sm mb-2">Events Card Image</label>
                            <div
                                className="relative w-full h-48 rounded-xl overflow-hidden border border-white/10 group cursor-pointer"
                                onClick={() => !uploadingField && eventsInputRef.current?.click()}
                            >
                                <img src={localSettings.eventsImage} alt="Events Preview" className={`w-full h-full object-cover transition-all ${uploadingField === 'eventsImage' ? 'opacity-30' : 'opacity-70 group-hover:opacity-50'}`} />
                                <div className="absolute inset-0 flex items-center justify-center">
                                    {uploadingField === 'eventsImage' ? (
                                        <div className="flex flex-col items-center text-primary animate-pulse">
                                            <Loader2 size={24} className="animate-spin mb-1" />
                                            <span className="text-xs font-bold">Uploading...</span>
                                        </div>
                                    ) : (
                                        <div className="bg-black/50 backdrop-blur-md px-4 py-2 rounded-lg border border-white/20 flex items-center gap-2 text-white group-hover:bg-primary group-hover:text-black group-hover:border-primary transition-all">
                                            <ImageIcon size={16} /> Upload
                                        </div>
                                    )}
                                </div>
                                <input
                                    type="file"
                                    ref={eventsInputRef}
                                    className="hidden"
                                    accept="image/*"
                                    disabled={!!uploadingField}
                                    onChange={(e) => handleFileChange(e, 'eventsImage')}
                                />
                            </div>
                        </div>

                        {/* Interviews Card */}
                        <div>
                            <label className="block text-gray-400 text-sm mb-2">Interviews Card Image</label>
                            <div
                                className="relative w-full h-48 rounded-xl overflow-hidden border border-white/10 group cursor-pointer"
                                onClick={() => !uploadingField && interviewsInputRef.current?.click()}
                            >
                                <img src={localSettings.interviewsImage} alt="Interviews Preview" className={`w-full h-full object-cover transition-all ${uploadingField === 'interviewsImage' ? 'opacity-30' : 'opacity-70 group-hover:opacity-50'}`} />
                                <div className="absolute inset-0 flex items-center justify-center">
                                    {uploadingField === 'interviewsImage' ? (
                                        <div className="flex flex-col items-center text-primary animate-pulse">
                                            <Loader2 size={24} className="animate-spin mb-1" />
                                            <span className="text-xs font-bold">Uploading...</span>
                                        </div>
                                    ) : (
                                        <div className="bg-black/50 backdrop-blur-md px-4 py-2 rounded-lg border border-white/20 flex items-center gap-2 text-white group-hover:bg-primary group-hover:text-black group-hover:border-primary transition-all">
                                            <ImageIcon size={16} /> Upload
                                        </div>
                                    )}
                                </div>
                                <input
                                    type="file"
                                    ref={interviewsInputRef}
                                    className="hidden"
                                    accept="image/*"
                                    disabled={!!uploadingField}
                                    onChange={(e) => handleFileChange(e, 'interviewsImage')}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* System */}
                <div className="bg-surface border border-white/5 rounded-2xl p-6">
                    <h4 className="text-lg font-bold text-white mb-4 border-b border-white/5 pb-2">System</h4>
                    <div className="flex items-center justify-between py-2">
                        <span className="text-gray-300">Maintenance Mode</span>
                        <div className="w-12 h-6 bg-white/10 rounded-full relative cursor-pointer">
                            <div className="absolute left-1 top-1 w-4 h-4 bg-gray-400 rounded-full"></div>
                        </div>
                    </div>
                    <div className="flex items-center justify-between py-2">
                        <span className="text-gray-300">Allow New Registrations</span>
                        <div className="w-12 h-6 bg-primary rounded-full relative cursor-pointer">
                            <div className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full shadow"></div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
