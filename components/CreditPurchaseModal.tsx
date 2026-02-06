
import React, { useState } from 'react';
import { X, Database, Check, ShieldCheck, Loader2, AlertCircle } from 'lucide-react';

interface CreditPurchaseModalProps {
    isOpen: boolean;
    onClose: () => void;
    onPurchase: (amount: number, cost: number) => Promise<void>;
}

export const CreditPurchaseModal: React.FC<CreditPurchaseModalProps> = ({ isOpen, onClose, onPurchase }) => {
    const [selectedPkg, setSelectedPkg] = useState<number | null>(1);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const packages = [
        { id: 0, credits: 10, cost: 15, popular: false },
        { id: 1, credits: 50, cost: 60, popular: true },
        { id: 2, credits: 100, cost: 100, popular: false },
    ];

    const handleBuy = async () => {
        if (selectedPkg === null) return;
        setLoading(true);
        setError(null);
        
        try {
            const pkg = packages[selectedPkg];
            await onPurchase(pkg.credits, pkg.cost);
            onClose();
        } catch (err: any) {
            setError(err.message || "Transaction failed. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 animate-fade-in">
             <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl relative animate-slide-up">
                <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-white"><X size={20} /></button>
                
                <div className="p-8 text-center">
                    <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-6 text-primary">
                        <Database size={32} />
                    </div>
                    <h2 className="text-2xl font-bold text-white mb-2">Top Up Credits</h2>
                    <p className="text-gray-400 mb-8">Purchase credits to download high-quality assets.</p>

                    <div className="space-y-3 mb-8">
                        {packages.map((pkg, idx) => (
                            <div 
                                key={pkg.id}
                                onClick={() => setSelectedPkg(idx)}
                                className={`relative flex items-center justify-between p-4 rounded-xl border cursor-pointer transition-all ${
                                    selectedPkg === idx 
                                    ? 'bg-primary/5 border-primary ring-1 ring-primary' 
                                    : 'bg-white/5 border-white/5 hover:border-white/20'
                                }`}
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${selectedPkg === idx ? 'border-primary bg-primary' : 'border-gray-500'}`}>
                                        {selectedPkg === idx && <Check size={12} className="text-black" />}
                                    </div>
                                    <div className="text-left">
                                        <div className="font-bold text-white">{pkg.credits} Credits</div>
                                        <div className="text-xs text-gray-400">approx ${ (pkg.cost / pkg.credits).toFixed(2) } / credit</div>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="font-bold text-white text-lg">${pkg.cost}</div>
                                </div>
                                {pkg.popular && (
                                    <div className="absolute -top-3 right-4 bg-primary text-black text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                                        Best Value
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    {error && (
                        <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-sm rounded-lg flex items-center justify-center gap-2">
                             <AlertCircle size={16} /> {error}
                        </div>
                    )}

                    <button 
                        onClick={handleBuy}
                        disabled={loading}
                        className="w-full bg-primary hover:bg-green-500 text-black font-bold py-4 rounded-xl transition-all shadow-lg shadow-primary/20 flex items-center justify-center gap-2"
                    >
                        {loading ? <Loader2 className="animate-spin" size={20} /> : 'Confirm Purchase'}
                    </button>
                    
                    <div className="flex items-center justify-center gap-2 text-gray-500 text-xs mt-4">
                        <ShieldCheck size={12} /> Secure Payment via Stripe
                    </div>
                </div>
             </div>
        </div>
    );
};
