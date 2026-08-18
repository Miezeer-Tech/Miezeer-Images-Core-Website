
import React, { useState } from 'react';
import { X, CreditCard, Lock, ShieldCheck, Download, Loader2, Mail } from 'lucide-react';
import { GalleryImage, GalleryVideo } from '../types';
import { PaymentService } from '../services/paymentService';

interface GuestCheckoutModalProps {
    isOpen: boolean;
    item: GalleryImage | GalleryVideo | null;
    onClose: () => void;
}

export const GuestCheckoutModal: React.FC<GuestCheckoutModalProps> = ({ isOpen, item, onClose }) => {
    const [step, setStep] = useState<'form' | 'success'>('form');
    const [email, setEmail] = useState('');
    const [cardInfo, setCardInfo] = useState({ number: '', expiry: '', cvc: '' });
    const [isProcessing, setIsProcessing] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);
    const [error, setError] = useState('');

    if (!isOpen || !item) return null;

    // Determine price: Event items are 199 credits ($199), otherwise use item.price * 5 multiplier
    const creditPrice = item.eventId ? 199 : (item.price || 1);
    const priceInDollars = item.eventId ? 199.00 : creditPrice * 5.00; // Force $199 for events

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsProcessing(true);
        setError('');

        try {
            const result = await PaymentService.processGuestPayment(item, email, {
                cardNumber: cardInfo.number,
                expiry: cardInfo.expiry,
                cvc: cardInfo.cvc
            });

            if (result.success) {
                setStep('success');
            } else {
                setError(result.error || 'Payment failed. Please try again.');
            }
        } catch (err) {
            setError('An unexpected error occurred.');
        } finally {
            setIsProcessing(false);
        }
    };

    const handleDownload = async () => {
        setIsDownloading(true);
        const isVideo = 'duration' in item;
        const ext = isVideo ? 'mp4' : 'jpg';
        const safeTitle = (item.title || 'license').replace(/[^a-z0-9]/gi, '-').toLowerCase();
        const filename = `miezeer-license-${safeTitle}-${item.id}.${ext}`;

        try {
            // Use our own Backend Proxy to fetch the file server-side.
            // Bypass Firebase Hosting limits (32MB) for videos by routing directly to Cloud Run
            const proxyUrl = isVideo
                ? `https://proxydownload-bvjxkmriwa-uc.a.run.app/?url=${encodeURIComponent(item.url)}&filename=${filename}`
                : `/api/proxy-download?url=${encodeURIComponent(item.url)}&filename=${filename}`;

            const response = await fetch(proxyUrl);
            if (!response.ok) throw new Error("Download proxy failed");

            const blob = await response.blob();
            const blobUrl = window.URL.createObjectURL(blob);

            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = filename;
            document.body.appendChild(link);
            link.click();

            setTimeout(() => {
                document.body.removeChild(link);
                window.URL.revokeObjectURL(blobUrl);
            }, 100);

        } catch (e) {
            console.error('Download failed', e);
            // Fallback: Open in new tab
            window.open(item.url, '_blank');
        } finally {
            setIsDownloading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 animate-fade-in">
            <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl relative animate-slide-up">
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 text-gray-400 hover:text-white z-10"
                >
                    <X size={20} />
                </button>

                {step === 'form' ? (
                    <div className="p-8">
                        <div className="flex items-start gap-4 mb-6 border-b border-white/10 pb-6">
                            <div className="w-20 h-20 rounded-lg bg-black/50 overflow-hidden flex-shrink-0 border border-white/10">
                                <img
                                    src={'thumbnail' in item ? (item as GalleryVideo).thumbnail : item.url}
                                    className="w-full h-full object-cover"
                                />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold text-white mb-1 line-clamp-1">{item.title}</h2>
                                <div className="flex items-center gap-2 text-sm text-gray-400 mb-2">
                                    <span>Standard License</span>
                                    <span>•</span>
                                    <span>Royalty-Free</span>
                                </div>
                                <div className="text-2xl font-bold text-primary">
                                    ${priceInDollars.toFixed(2)}
                                </div>
                            </div>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Email Address (For Receipt)</label>
                                <div className="relative">
                                    <Mail className="absolute left-3 top-3 text-gray-500" size={18} />
                                    <input
                                        id="checkout-email"
                                        name="email"
                                        required
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className="w-full bg-black/40 border border-white/10 rounded-lg py-3 pl-10 pr-3 text-white focus:border-primary outline-none"
                                        placeholder="you@example.com"
                                        autoComplete="email"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Card Details</label>
                                <div className="space-y-3">
                                    <div className="relative">
                                        <CreditCard className="absolute left-3 top-3 text-gray-500" size={18} />
                                        <input
                                            id="checkout-card"
                                            name="cardNumber"
                                            required
                                            type="text"
                                            value={cardInfo.number}
                                            onChange={(e) => setCardInfo({ ...cardInfo, number: e.target.value })}
                                            className="w-full bg-black/40 border border-white/10 rounded-lg py-3 pl-10 pr-3 text-white focus:border-primary outline-none"
                                            placeholder="0000 0000 0000 0000"
                                            autoComplete="cc-number"
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <input
                                            id="checkout-expiry"
                                            name="cardExpiry"
                                            required
                                            type="text"
                                            value={cardInfo.expiry}
                                            onChange={(e) => setCardInfo({ ...cardInfo, expiry: e.target.value })}
                                            className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none text-center"
                                            placeholder="MM / YY"
                                            autoComplete="cc-exp"
                                        />
                                        <input
                                            id="checkout-cvc"
                                            name="cardCvc"
                                            required
                                            type="text"
                                            value={cardInfo.cvc}
                                            onChange={(e) => setCardInfo({ ...cardInfo, cvc: e.target.value })}
                                            className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none text-center"
                                            placeholder="CVC"
                                            autoComplete="cc-csc"
                                        />
                                    </div>
                                </div>
                            </div>

                            {error && (
                                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm text-center">
                                    {error}
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={isProcessing}
                                className="w-full bg-white hover:bg-gray-200 text-black font-bold py-4 rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 mt-4"
                            >
                                {isProcessing ? <Loader2 className="animate-spin" size={20} /> : <ShieldCheck size={20} />}
                                {isProcessing ? 'Processing Payment...' : `Pay $${priceInDollars.toFixed(2)}`}
                            </button>

                            <div className="text-center">
                                <span className="text-[10px] text-gray-500 uppercase tracking-widest flex items-center justify-center gap-2">
                                    <Lock size={10} /> Secure SSL Encrypted Checkout
                                </span>
                            </div>
                        </form>
                    </div>
                ) : (
                    <div className="p-12 text-center flex flex-col items-center justify-center min-h-[400px]">
                        <div className="w-20 h-20 rounded-full bg-green-500/20 text-green-500 flex items-center justify-center mb-6 animate-blob">
                            <ShieldCheck size={40} />
                        </div>
                        <h2 className="text-2xl font-bold text-white mb-2">Payment Successful!</h2>
                        <p className="text-gray-400 mb-8 max-w-xs mx-auto">
                            Thank you for your license purchase. A receipt has been sent to <span className="text-white font-medium">{email}</span>.
                        </p>

                        <button
                            onClick={handleDownload}
                            disabled={isDownloading}
                            className="bg-primary hover:bg-green-500 text-black font-bold px-8 py-3 rounded-xl transition-all shadow-lg shadow-primary/20 flex items-center gap-2 mb-4"
                        >
                            {isDownloading ? <Loader2 className="animate-spin" size={20} /> : <Download size={20} />}
                            {isDownloading ? 'Downloading...' : 'Download Asset'}
                        </button>

                        <button
                            onClick={onClose}
                            className="text-sm text-gray-500 hover:text-white transition-colors"
                        >
                            Close Window
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};
