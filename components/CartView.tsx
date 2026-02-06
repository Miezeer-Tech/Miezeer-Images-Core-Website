
import React, { useState } from 'react';
import { GalleryImage, GalleryVideo, User } from '../types';
import { Trash2, ShoppingBag, ArrowRight, CreditCard, Lock, CheckCircle, Database, Loader2, AlertTriangle } from 'lucide-react';

interface CartViewProps {
    cartItems: (GalleryImage | GalleryVideo)[];
    user: User | null;
    onRemoveItem: (id: string) => void;
    onCheckout: () => Promise<void>;
    onLogin: () => void;
    onNavigate: (view: string) => void;
}

export const CartView: React.FC<CartViewProps> = ({ cartItems, user, onRemoveItem, onCheckout, onLogin, onNavigate }) => {
    // Calculate total: Event items = 1 Cr, others = item.price
    const totalCredits = cartItems.reduce((sum, item) => {
        const itemPrice = item.eventId ? 1 : (item.price ?? 1);
        return sum + itemPrice;
    }, 0);

    const [isProcessing, setIsProcessing] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState('');

    const handleCheckout = async () => {
        if (!user) {
            onLogin();
            return;
        }

        if (user.credits < totalCredits) {
            setError('Insufficient credits. Please purchase more.');
            return;
        }

        setIsProcessing(true);
        setError('');
        
        try {
            await onCheckout();
            setSuccess(true);
        } catch (err: any) {
            setError(err.message || 'Checkout failed. Please try again.');
        } finally {
            setIsProcessing(false);
        }
    };

    if (success) {
        return (
            <div className="w-full h-[60vh] flex flex-col items-center justify-center animate-fade-in text-center px-4">
                <div className="w-20 h-20 bg-green-500/10 rounded-full flex items-center justify-center mb-6 border border-green-500/20 animate-blob">
                    <CheckCircle className="text-green-500" size={40} />
                </div>
                <h2 className="text-3xl font-bold text-white mb-4">Purchase Successful!</h2>
                <p className="text-gray-400 mb-8 max-w-md">
                    Your assets have been acquired using credits. They are now available in your Dashboard and can be downloaded anytime.
                </p>
                <div className="flex gap-4">
                    <button 
                        onClick={() => onNavigate('user-dashboard')}
                        className="bg-primary hover:bg-green-500 text-black font-bold px-8 py-3 rounded-xl transition-colors shadow-lg shadow-primary/20"
                    >
                        Go to Dashboard
                    </button>
                     <button 
                        onClick={() => onNavigate('home')}
                        className="bg-white/10 hover:bg-white/20 text-white font-bold px-8 py-3 rounded-xl transition-colors"
                    >
                        Keep Browsing
                    </button>
                </div>
            </div>
        );
    }

    if (cartItems.length === 0) {
        return (
            <div className="w-full h-[60vh] flex flex-col items-center justify-center animate-fade-in text-center px-4">
                <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6">
                    <ShoppingBag className="text-gray-600" size={40} />
                </div>
                <h2 className="text-2xl font-bold text-white mb-2">Your cart is empty</h2>
                <p className="text-gray-500 mb-8">Looks like you haven't added any assets yet.</p>
                <button 
                    onClick={() => onNavigate('home')}
                    className="bg-white/10 hover:bg-white/20 text-white font-bold px-8 py-3 rounded-xl transition-colors border border-white/10"
                >
                    Start Browsing
                </button>
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-12 animate-fade-in">
            <h1 className="text-3xl font-bold text-white mb-8 flex items-center gap-3">
                <ShoppingBag /> Shopping Cart
            </h1>

            <div className="flex flex-col lg:flex-row gap-12">
                {/* Items List */}
                <div className="flex-1 space-y-4">
                    {cartItems.map((item) => (
                        <div key={item.id} className="flex gap-4 p-4 bg-surface border border-white/5 rounded-2xl hover:border-white/10 transition-colors group">
                             <div className="w-32 h-24 rounded-lg overflow-hidden flex-shrink-0 bg-black/20 border border-white/5 group-hover:border-white/10 transition-colors">
                                <img 
                                    src={'thumbnail' in item ? (item as GalleryVideo).thumbnail : item.url} 
                                    alt={item.title} 
                                    className="w-full h-full object-cover"
                                />
                            </div>
                            <div className="flex-1 flex flex-col justify-between py-1">
                                <div>
                                    <h3 className="font-bold text-white text-lg line-clamp-1">{item.title}</h3>
                                    <p className="text-sm text-gray-400">Standard License • Royalty Free</p>
                                </div>
                                <div className="flex justify-between items-center mt-2">
                                     <button 
                                        onClick={() => onRemoveItem(item.id)}
                                        className="text-sm text-red-400 hover:text-red-300 flex items-center gap-1 opacity-70 hover:opacity-100 transition-opacity"
                                     >
                                        <Trash2 size={14} /> Remove
                                     </button>
                                     <span className="font-bold text-primary flex items-center gap-1 bg-primary/10 px-2 py-1 rounded text-sm">
                                         <Database size={12} /> {item.eventId ? 1 : (item.price ?? 1)} Cr
                                     </span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Checkout Summary */}
                <div className="lg:w-96 flex-shrink-0">
                    <div className="bg-surface border border-white/10 rounded-2xl p-6 sticky top-24 shadow-2xl">
                        <h2 className="text-xl font-bold text-white mb-6">Order Summary</h2>
                        
                        <div className="space-y-4 mb-6 border-b border-white/10 pb-6">
                            <div className="flex justify-between text-gray-400 text-sm">
                                <span>Subtotal ({cartItems.length} items)</span>
                                <span>{totalCredits} Credits</span>
                            </div>
                            <div className="flex justify-between text-gray-400 text-sm">
                                <span>Processing Fee</span>
                                <span>0 Credits</span>
                            </div>
                        </div>

                        <div className="flex justify-between text-xl font-bold text-white mb-4">
                            <span>Total</span>
                            <span className="flex items-center gap-2 text-primary">
                                <Database size={20} /> {totalCredits} Credits
                            </span>
                        </div>

                        {user && (
                            <div className={`mb-6 p-4 rounded-xl border flex flex-col gap-1 ${
                                user.credits < totalCredits 
                                ? 'bg-red-500/10 border-red-500/20' 
                                : 'bg-green-500/10 border-green-500/20'
                            }`}>
                                <div className="flex justify-between items-center text-sm font-medium">
                                    <span className={user.credits < totalCredits ? 'text-red-300' : 'text-green-300'}>Your Balance</span>
                                    <span className={`font-bold ${user.credits < totalCredits ? 'text-red-400' : 'text-green-400'}`}>
                                        {user.credits} Credits
                                    </span>
                                </div>
                                {user.credits < totalCredits && (
                                    <div className="flex items-center gap-2 text-xs text-red-400 mt-1">
                                        <AlertTriangle size={12} /> Insufficient funds
                                    </div>
                                )}
                            </div>
                        )}

                        {error && (
                            <div className="mb-6 p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-sm rounded-lg flex items-center gap-2">
                                <AlertTriangle size={16} /> {error}
                            </div>
                        )}

                        <button 
                            onClick={handleCheckout}
                            disabled={isProcessing}
                            className={`w-full font-bold py-4 rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 mb-4 ${
                                isProcessing 
                                ? 'bg-white/10 text-gray-400 cursor-not-allowed' 
                                : 'bg-primary hover:bg-green-500 text-black shadow-primary/20'
                            }`}
                        >
                            {isProcessing ? (
                                <><Loader2 className="animate-spin" size={20} /> Processing...</>
                            ) : (
                                <>Confirm & Pay <ArrowRight size={18} /></>
                            )}
                        </button>
                        
                        <div className="flex items-center justify-center gap-2 text-gray-500 text-xs">
                            <Lock size={12} /> Secure Checkout
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
