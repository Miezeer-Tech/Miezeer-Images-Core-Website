import React from 'react';
import { Camera, Mail, MapPin, Instagram, Twitter, Linkedin } from 'lucide-react';

interface FooterProps {
    onNavigate: (view: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
    return (
        <footer className="w-full bg-surface border-t border-white/10 pt-16 pb-8">
            <div className="max-w-7xl mx-auto px-4 sm:px-8">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-12">

                    {/* Brand */}
                    <div className="col-span-1 md:col-span-1">
                        <div className="flex items-center gap-2 mb-6">
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-emerald-700 flex items-center justify-center">
                                <span className="font-bold text-white text-lg">M</span>
                            </div>
                            <span className="text-xl font-bold text-white">Miezeer</span>
                        </div>
                        <p className="text-gray-400 text-sm leading-relaxed mb-6">
                            Premium stock media marketplace for creative professionals. High-quality, royalty-free assets for any project.
                        </p>
                        <div className="flex gap-4">
                            <a href="#" className="p-2 bg-white/5 rounded-full hover:bg-white/10 text-gray-400 hover:text-white transition-colors" aria-label="Instagram"><Instagram size={18} /></a>
                            <a href="#" className="p-2 bg-white/5 rounded-full hover:bg-white/10 text-gray-400 hover:text-white transition-colors" aria-label="Twitter"><Twitter size={18} /></a>
                            <a href="#" className="p-2 bg-white/5 rounded-full hover:bg-white/10 text-gray-400 hover:text-white transition-colors" aria-label="LinkedIn"><Linkedin size={18} /></a>
                        </div>
                    </div>

                    {/* Explore */}
                    <div>
                        <h4 className="font-bold text-white mb-6">Explore</h4>
                        <ul className="space-y-4 text-sm text-gray-400">
                            <li><button onClick={() => onNavigate('home')} className="hover:text-primary transition-colors">Home</button></li>
                            <li><button onClick={() => onNavigate('editorial')} className="hover:text-primary transition-colors">Editorial</button></li>
                            <li><button onClick={() => onNavigate('videos')} className="hover:text-primary transition-colors">Videos</button></li>
                            <li><button onClick={() => onNavigate('collections')} className="hover:text-primary transition-colors">Collections</button></li>
                        </ul>
                    </div>

                    {/* Company */}
                    <div>
                        <h4 className="font-bold text-white mb-6">Company</h4>
                        <ul className="space-y-4 text-sm text-gray-400">
                            <li><button onClick={() => onNavigate('events')} className="hover:text-primary transition-colors">Events</button></li>
                            <li><button onClick={() => onNavigate('interviews')} className="hover:text-primary transition-colors">Interviews</button></li>
                            <li><button onClick={() => onNavigate('booking')} className="hover:text-primary transition-colors">Booking</button></li>
                            <li><button onClick={() => onNavigate('licensing')} className="hover:text-primary transition-colors">Licensing</button></li>
                            <li><a href="#" className="hover:text-primary transition-colors">Terms of Service</a></li>
                        </ul>
                    </div>

                    {/* Contact */}
                    <div>
                        <h4 className="font-bold text-white mb-6">Contact</h4>
                        <ul className="space-y-4 text-sm text-gray-400">
                            <li className="flex items-start gap-3">
                                <MapPin size={16} className="mt-1 text-primary" />
                                <span>123 Creative Ave,<br />Los Angeles, CA 90012</span>
                            </li>
                            <li className="flex items-center gap-3">
                                <Mail size={16} className="text-primary" />
                                <span>support@miezeer.com</span>
                            </li>
                            <li className="flex items-center gap-3">
                                <Camera size={16} className="text-primary" />
                                <span>+1 (555) 123-4567</span>
                            </li>
                        </ul>
                    </div>
                </div>

                <div className="border-t border-white/5 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
                    <p className="text-gray-500 text-xs">
                        &copy; {new Date().getFullYear()} Miezeer Images. All rights reserved.
                    </p>
                    <div className="flex gap-6 text-gray-500 text-xs">
                        <a href="#" className="hover:text-white transition-colors">Privacy Policy</a>
                        <a href="#" className="hover:text-white transition-colors">Cookie Policy</a>
                        <a href="#" className="hover:text-white transition-colors">Sitemap</a>
                    </div>
                </div>
            </div>
        </footer>
    );
};