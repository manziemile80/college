import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Eye, EyeOff, Loader2, GraduationCap, Mail, Lock, CheckCircle2, ArrowRight, ArrowUpRight } from '@/lib/icons';
import { toast } from 'sonner';
import { useLightThemeOnly } from '@/hooks/useLightThemeOnly';
import schoolLogo from '@/assets/college-rebero-logo.png';

export default function Login() {
  useLightThemeOnly();
  const { user, loading: authLoading, signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // The application never restores credentials. Whenever there is no signed-in
  // user (initial load or after sign-out), keep the form clean.
  useEffect(() => {
    if (!user && !authLoading) {
      setEmail('');
      setPassword('');
      setShowPassword(false);
      setLoading(false);
    }
  }, [user, authLoading]);

  useEffect(() => {
    const clear = () => {
      setEmail('');
      setPassword('');
      setShowPassword(false);
      setLoading(false);
    };
    window.addEventListener('auth:signed-out', clear);
    return () => window.removeEventListener('auth:signed-out', clear);
  }, []);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
      </div>
    );
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await signIn(email, password);
    if (error) {
      toast.error('Login failed', { description: error.message });
    } else {
      setPassword('');
      setEmail('');
      setShowPassword(false);
      toast.success('Welcome back!');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 overflow-hidden">
      <div className="flex items-center justify-center px-4 py-10 min-h-screen">
        <div className="w-full max-w-lg">
          <div className="mb-6 flex items-center gap-3">
            <img src={schoolLogo} alt="College De Rebero" className="h-16 w-16 object-contain" />
            <div>
              <h1 className="text-2xl font-bold text-slate-900">College De Rebero</h1>
              <p className="text-sm text-slate-500">Behavior Management System</p>
            </div>
          </div>

          <div className="bd-login-card p-6 sm:p-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Welcome back</h2>
              <p className="mt-2 text-sm text-slate-500">Sign in to your account to continue.</p>
            </div>

            <form onSubmit={handleSubmit} autoComplete="off" className="bd-login-form">
              <div className="bd-login-field">
                <label htmlFor="email" className="bd-login-label">Email address</label>
                <div className="bd-login-control">
                  <Mail className="w-4 h-4" />
                  <input
                    id="email"
                    type="email"
                    autoComplete="username"
                    className="bd-login-input"
                    placeholder="you@school.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <p className="bd-login-hint">Use the email address your account was created with.</p>
              </div>

              <div className="bd-login-field">
                <label htmlFor="password" className="bd-login-label">Password</label>
                <div className="bd-login-control">
                  <Lock className="w-4 h-4" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    className="bd-login-input"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="bd-login-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button type="submit" className="bd-login-submit" disabled={loading}>
                {loading ? (
                  <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> Signing in...</>
                ) : (
                  <><GraduationCap className="w-5 h-5" /> Sign In</>
                )}
              </button>
            </form>

            <div className="text-center mt-4">
              <Link to="/signup" className="text-sm font-medium text-emerald-600 hover:underline">
                Sign Up
              </Link>
            </div>

            <div className="flex gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 mt-5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div className="min-w-0">
                <p className="font-semibold text-slate-900">Student Marks Checking</p>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  View your behavior records, attendance and academic progress from anywhere.
                </p>
                <Link to="/check-marks" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline">
                  Check your marks
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-center items-center gap-2 text-xs text-slate-500">
            College De Rebero · Excellence · Discipline · Integrity
            <a href="https://college-mis-beta.vercel.app/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-emerald-600 hover:underline">
              Live site
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>

        </div>
      </div>
    </div>
  );
}
