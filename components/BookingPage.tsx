
import React, { useState } from 'react';
import { Camera, Calendar, Mail, CheckCircle, MapPin, Loader2 } from 'lucide-react';

export const BookingPage: React.FC = () => {
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        // Simulate API call
        setTimeout(() => {
            setLoading(false);
            setSuccess(true);
        }, 1500);
    };

    if (success) {
        return (
            <div className="w-full min-h-screen bg-background flex flex-col items-center justify-center p-4 animate-fade-in">
                <div className="w-20 h-20 bg-green-500/10 rounded-full flex items-center justify-center mb-6 border border-green-500/20">
                    <CheckCircle className="text-green-500" size={40} />
                </div>
                <h2 className="text-3xl font-bold text-white mb-2">Request Received</h2>
                <p className="text-gray-400 text-center max-w-md">
                    Thank you for your interest. A Miezeer representative will contact you within 24 hours to discuss your event details.
                </p>
                <button
                    onClick={() => setSuccess(false)}
                    className="mt-8 text-sm text-primary hover:underline"
                >
                    Send another request
                </button>
            </div>
        )
    }

    return (
        <div className="w-full min-h-screen bg-background animate-fade-in pb-20">
            {/* Hero */}
            <div className="relative h-[400px] flex items-center justify-center overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-zinc-900 via-zinc-800 to-black">
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,210,106,0.1),transparent_70%)]"></div>
                    <div className="absolute inset-0 bg-gradient-to-t from-background via-background/50 to-transparent" />
                </div>
                <div className="relative z-10 text-center px-4">
                    <h1 className="text-5xl font-bold text-white mb-4">Hire a Photographer</h1>
                    <p className="text-xl text-gray-300 max-w-2xl mx-auto">
                        Professional event coverage by Miezeer Images. Capture your moments with editorial quality.
                    </p>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-8 -mt-20 relative z-20">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">

                    {/* Info Column */}
                    <div className="space-y-8">
                        {/* Service Cards */}
                        <div className="bg-surface border border-white/10 rounded-2xl p-8">
                            <h3 className="text-2xl font-bold text-white mb-6">Our Services</h3>
                            <div className="space-y-6">
                                <div className="flex gap-4">
                                    <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary flex-shrink-0">
                                        <Camera size={24} />
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-white text-lg">Event Coverage</h4>
                                        <p className="text-gray-400 text-sm mt-1">Red carpets, galas, corporate events, and private parties. We provide full documentation.</p>
                                    </div>
                                </div>
                                <div className="flex gap-4">
                                    <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-400 flex-shrink-0">
                                        <CheckCircle size={24} />
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-white text-lg">Editorial Quality</h4>
                                        <p className="text-gray-400 text-sm mt-1">High-resolution images processed and ready for publication within 24 hours.</p>
                                    </div>
                                </div>
                                <div className="flex gap-4">
                                    <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-400 flex-shrink-0">
                                        <MapPin size={24} />
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-white text-lg">Global Network</h4>
                                        <p className="text-gray-400 text-sm mt-1">Available in major cities worldwide including New York, Los Angeles, London, and Paris.</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="bg-gradient-to-r from-primary/20 to-emerald-900/20 border border-primary/20 rounded-2xl p-8">
                            <h3 className="text-xl font-bold text-white mb-2">Pricing</h3>
                            <p className="text-gray-300 text-sm mb-4">
                                Rates vary based on location, duration, and usage rights. Most event packages range from <strong>$300 to $500 an hour</strong> depending on packages.
                            </p>
                            <ul className="space-y-2 text-sm text-gray-400">
                                <li className="flex items-center gap-2"><div className="w-1.5 h-1.5 bg-primary rounded-full" /> Minimum 2 hours booking</li>
                                <li className="flex items-center gap-2"><div className="w-1.5 h-1.5 bg-primary rounded-full" /> Includes post-processing</li>
                                <li className="flex items-center gap-2"><div className="w-1.5 h-1.5 bg-primary rounded-full" /> Full commercial release available</li>
                            </ul>
                        </div>
                    </div>

                    {/* Form Column */}
                    <div className="bg-surface border border-white/10 rounded-2xl p-8">
                        <h3 className="text-2xl font-bold text-white mb-2">Book Now</h3>
                        <p className="text-gray-400 mb-8">Fill out the form below and we'll get back to you shortly.</p>

                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">First Name</label>
                                    <input
                                        id="booking-fname"
                                        name="firstName"
                                        required
                                        type="text"
                                        className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white focus:border-primary outline-none"
                                        autoComplete="given-name"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Last Name</label>
                                    <input
                                        id="booking-lname"
                                        name="lastName"
                                        required
                                        type="text"
                                        className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white focus:border-primary outline-none"
                                        autoComplete="family-name"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Email Address</label>
                                <div className="relative">
                                    <Mail size={18} className="absolute left-3 top-3 text-gray-500" />
                                    <input
                                        id="booking-email"
                                        name="email"
                                        required
                                        type="email"
                                        className="w-full bg-black/40 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:border-primary outline-none"
                                        placeholder="you@company.com"
                                        autoComplete="email"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Event Date</label>
                                    <div className="relative">
                                        <Calendar size={18} className="absolute left-3 top-3 text-gray-500" />
                                        <input
                                            id="booking-date"
                                            name="eventDate"
                                            required
                                            type="date"
                                            className="w-full bg-black/40 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:border-primary outline-none [color-scheme:dark]"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Location</label>
                                    <input
                                        id="booking-location"
                                        name="location"
                                        required
                                        type="text"
                                        className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white focus:border-primary outline-none"
                                        placeholder="City, State"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Event Details</label>
                                <textarea
                                    id="booking-details"
                                    name="details"
                                    required
                                    className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white focus:border-primary outline-none h-32 resize-none"
                                    placeholder="Tell us about the event..."
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full bg-white hover:bg-gray-200 text-black font-bold py-4 rounded-xl transition-all flex items-center justify-center gap-2"
                            >
                                {loading ? <Loader2 className="animate-spin" size={20} /> : 'Submit Request'}
                            </button>
                        </form>
                    </div>

                </div>
            </div>
        </div>
    );
};
