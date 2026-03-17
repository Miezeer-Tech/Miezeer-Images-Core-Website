
import React, { useState } from 'react';
import { X, Mail, Lock, User, ArrowRight, ArrowLeft, Loader2, Image as ImageIcon, AlertCircle, CheckCircle2 } from 'lucide-react';
import { getAuthInstance, getDb, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail } from '../services/firebase';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { User as UserType } from '../types';

interface AuthModalProps {
    isOpen: boolean;
    onClose: () => void;
    onLogin: (user: UserType) => void;
}

type AuthView = 'login' | 'signup' | 'forgotPassword';

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onLogin }) => {
    const [view, setView] = useState<AuthView>('login');
    const [role, setRole] = useState<'Customer' | 'Contributor'>('Customer');
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: ''
    });
    const [resetEmail, setResetEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [resetSent, setResetSent] = useState(false);

    if (!isOpen) return null;

    const switchView = (newView: AuthView) => {
        setView(newView);
        setError(null);
        setResetSent(false);
        if (newView === 'forgotPassword') {
            setResetEmail(formData.email); // Pre-fill email from login form
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            if (view === 'login') {
                // LOGIN FLOW
                const auth = getAuthInstance();
                if (!auth) throw new Error("Auth not initialized");

                const userCredential = await signInWithEmailAndPassword(auth, formData.email, formData.password);
                const firebaseUser = userCredential.user;

                // Fetch User Details from Firestore
                const db = getDb();
                if (db) {
                    const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
                    if (userDoc.exists()) {
                        const userData = userDoc.data();
                        onLogin({ id: firebaseUser.uid, email: firebaseUser.email!, ...userData } as UserType);
                    } else {
                        // Fallback if record missing
                        onLogin({ id: firebaseUser.uid, email: firebaseUser.email!, role: 'Customer', credits: 5, name: formData.email.split('@')[0] });
                    }
                } else {
                    onLogin({ id: firebaseUser.uid, email: firebaseUser.email!, role: 'Customer', credits: 5, name: formData.email.split('@')[0] });
                }
            } else {
                // SIGN UP FLOW
                const auth = getAuthInstance();
                if (!auth) throw new Error("Auth not initialized");

                const userCredential = await createUserWithEmailAndPassword(auth, formData.email, formData.password);
                const firebaseUser = userCredential.user;

                const newUser: UserType = {
                    id: firebaseUser.uid,
                    email: firebaseUser.email!,
                    role: role,
                    name: formData.name,
                    credits: 5,
                    status: 'Active',
                    joinDate: new Date().toISOString(),
                    createdAt: Date.now() // Added numeric timestamp for database sorting
                };

                // Save to Firestore
                const db = getDb();
                if (db) {
                    await setDoc(doc(db, 'users', firebaseUser.uid), newUser);
                }
                onLogin(newUser);
            }
        } catch (err: any) {
            console.error("Auth Error", err);
            setError(err.message.replace('Firebase:', '').trim());
        } finally {
            setLoading(false);
        }
    };

    const handlePasswordReset = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            const auth = getAuthInstance();
            if (!auth) throw new Error("Auth not initialized");

            await sendPasswordResetEmail(auth, resetEmail);
            setResetSent(true);
        } catch (err: any) {
            console.error("Password Reset Error", err);
            const code = err.code;
            if (code === 'auth/user-not-found') {
                setError('No account found with that email address.');
            } else if (code === 'auth/invalid-email') {
                setError('Please enter a valid email address.');
            } else if (code === 'auth/too-many-requests') {
                setError('Too many requests. Please try again later.');
            } else {
                setError(err.message.replace('Firebase:', '').trim());
            }
        } finally {
            setLoading(false);
        }
    };

    // FORGOT PASSWORD VIEW
    const renderForgotPassword = () => (
        <div className="w-full md:w-1/2 bg-surface flex flex-col justify-center p-8 md:p-12 relative">
            <button
                onClick={() => switchView('login')}
                className="flex items-center gap-1.5 text-gray-400 hover:text-white transition-colors text-sm mb-6 group"
            >
                <ArrowLeft size={16} className="group-hover:-translate-x-0.5 transition-transform" />
                Back to Login
            </button>

            <div className="mb-8">
                <h2 className="text-3xl font-bold text-white mb-2">Reset Password</h2>
                <p className="text-gray-400">
                    Enter the email address linked to your account and we'll send you a reset link.
                </p>
            </div>

            {resetSent ? (
                <div className="space-y-6">
                    <div className="p-5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-center">
                        <CheckCircle2 size={40} className="text-emerald-400 mx-auto mb-3" />
                        <h3 className="text-white font-semibold text-lg mb-1">Check your inbox</h3>
                        <p className="text-gray-300 text-sm leading-relaxed">
                            A password reset link has been sent to <br />
                            <span className="text-white font-medium">{resetEmail}</span>
                        </p>
                    </div>
                    <p className="text-gray-500 text-xs text-center">
                        Didn't receive it? Check your spam folder or try again in a few minutes.
                    </p>
                    <button
                        onClick={() => switchView('login')}
                        className="w-full bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold py-3.5 rounded-xl transition-all flex items-center justify-center gap-2"
                    >
                        Back to Login
                        <ArrowRight size={18} />
                    </button>
                </div>
            ) : (
                <form onSubmit={handlePasswordReset} className="space-y-4">
                    <div className="relative group">
                        <Mail className="absolute left-3 top-3.5 text-gray-500 group-focus-within:text-white transition-colors" size={18} />
                        <input
                            id="reset-email"
                            name="email"
                            type="email"
                            value={resetEmail}
                            onChange={(e) => setResetEmail(e.target.value)}
                            placeholder="Email address"
                            className="w-full bg-black/40 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                            required
                            autoComplete="email"
                            autoFocus
                        />
                    </div>

                    {error && (
                        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
                            <AlertCircle size={16} /> {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-primary hover:bg-green-500 text-black font-bold py-3.5 rounded-xl transition-all shadow-lg hover:shadow-primary/20 flex items-center justify-center gap-2 mt-4"
                    >
                        {loading ? (
                            <Loader2 className="animate-spin" size={20} />
                        ) : (
                            <>
                                Send Reset Link
                                <ArrowRight size={18} />
                            </>
                        )}
                    </button>
                </form>
            )}
        </div>
    );

    // LOGIN / SIGNUP VIEW
    const renderAuthForm = () => (
        <div className="w-full md:w-1/2 bg-surface flex flex-col justify-center p-8 md:p-12 relative">

            <div className="mb-8">
                <h2 className="text-3xl font-bold text-white mb-2">
                    {view === 'login' ? 'Welcome Back' : 'Create Account'}
                </h2>
                <p className="text-gray-400">
                    {view === 'login' ? 'Enter your details to access your account.' : 'Start your creative journey with us.'}
                </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
                {view === 'signup' && (
                    <>
                        <div className="flex bg-white/5 p-1 rounded-xl mb-4 border border-white/5">
                            {(['Customer', 'Contributor'] as const).map((r) => (
                                <button
                                    key={r}
                                    type="button"
                                    onClick={() => setRole(r)}
                                    className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all ${role === r
                                        ? 'bg-primary text-black shadow-lg'
                                        : 'text-gray-500 hover:text-white'
                                        }`}
                                >
                                    {r}
                                </button>
                            ))}
                        </div>
                        <div className="relative group">
                            <User className="absolute left-3 top-3.5 text-gray-500 group-focus-within:text-white transition-colors" size={18} />
                            <input
                                id="auth-name"
                                name="name"
                                type="text"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                placeholder="Full Name"
                                className="w-full bg-black/40 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                                required
                                autoComplete="name"
                            />
                        </div>
                    </>
                )}

                <div className="relative group">
                    <Mail className="absolute left-3 top-3.5 text-gray-500 group-focus-within:text-white transition-colors" size={18} />
                    <input
                        id="auth-email"
                        name="email"
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="Email address"
                        className="w-full bg-black/40 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                        required
                        autoComplete="email"
                    />
                </div>

                <div className="relative group">
                    <Lock className="absolute left-3 top-3.5 text-gray-500 group-focus-within:text-white transition-colors" size={18} />
                    <input
                        id="auth-password"
                        name="password"
                        type="password"
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        placeholder="Password"
                        className="w-full bg-black/40 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                        required
                        autoComplete={view === 'login' ? "current-password" : "new-password"}
                    />
                </div>

                {/* Forgot Password Link — Login only */}
                {view === 'login' && (
                    <div className="flex justify-end -mt-1">
                        <button
                            type="button"
                            onClick={() => switchView('forgotPassword')}
                            className="text-xs text-gray-400 hover:text-primary transition-colors font-medium"
                        >
                            Forgot Password?
                        </button>
                    </div>
                )}

                {error && (
                    <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
                        <AlertCircle size={16} /> {error}
                    </div>
                )}

                <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-primary hover:bg-green-500 text-black font-bold py-3.5 rounded-xl transition-all shadow-lg hover:shadow-primary/20 flex items-center justify-center gap-2 mt-4"
                >
                    {loading ? (
                        <Loader2 className="animate-spin" size={20} />
                    ) : (
                        <>
                            {view === 'login' ? 'Sign In' : 'Create Account'}
                            <ArrowRight size={18} />
                        </>
                    )}
                </button>
            </form>

            <div className="mt-8 text-center border-t border-white/10 pt-6">
                <p className="text-gray-400 text-sm">
                    {view === 'login' ? "New to Miezeer? " : "Already have an account? "}
                    <button
                        onClick={() => switchView(view === 'login' ? 'signup' : 'login')}
                        className="text-white hover:text-primary font-bold transition-colors ml-1"
                    >
                        {view === 'login' ? 'Create Account' : 'Log In'}
                    </button>
                </p>
            </div>
        </div>
    );

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 animate-fade-in">
            {/* Split Layout Container */}
            <div className="flex w-full max-w-4xl h-[600px] bg-surface border border-white/10 rounded-3xl overflow-hidden shadow-2xl relative animate-slide-up">

                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 z-20 p-2 text-gray-400 hover:text-white bg-black/20 hover:bg-black/40 rounded-full backdrop-blur-md transition-colors"
                >
                    <X size={20} />
                </button>

                {/* LEFT: Visual / Branding */}
                <div className="hidden md:flex w-1/2 relative bg-gradient-to-br from-zinc-900 via-zinc-800 to-black items-center justify-center overflow-hidden">
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,210,106,0.15),transparent_70%)]"></div>
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-80"></div>

                    <div className="relative z-10 p-12 text-center">
                        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 mb-6 shadow-2xl">
                            <ImageIcon size={32} className="text-white" />
                        </div>
                        <h2 className="text-4xl font-bold text-white mb-4 tracking-tight">Miezeer Images</h2>
                        <p className="text-gray-300 text-lg font-light leading-relaxed">
                            {view === 'forgotPassword'
                                ? "No worries — it happens to the best of us. We'll help you get back in."
                                : "Discover a world of high-quality, royalty-free assets. Join the community of creators today."}
                        </p>
                    </div>
                </div>

                {/* RIGHT: Auth Form or Forgot Password */}
                {view === 'forgotPassword' ? renderForgotPassword() : renderAuthForm()}
            </div>
        </div>
    );
};
