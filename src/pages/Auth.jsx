import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Capacitor } from '@capacitor/core';

export default function AuthPage() {
  const { user, signUp, login, loginWithGoogle, forgotPassword } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [tab, setTab] = useState('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    institution: '',
    email: '',
    password: '',
    confirmPassword: '',
    remember: true,
  });

  const isNative = Capacitor.isNativePlatform();

  if (user) {
    const redirect = location.state?.from?.pathname || '/';
    return <Navigate to={redirect} replace />;
  }

  const handleTabSwitch = (newTab) => {
    setTab(newTab);
    setLoading(false);
    setError('');
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    if (tab === 'signup') {
      if (form.password !== form.confirmPassword) {
        setError('Passwords do not match');
        setLoading(false);
        return;
      }
      if (form.password.length < 8) {
        setError('Password should be at least 8 characters');
        setLoading(false);
        return;
      }
      const result = await signUp({
        name: form.name,
        institution: form.institution,
        email: form.email,
        password: form.password,
      });
      if (!result.ok) {
        setError(result.message);
      } else {
        navigate('/');
      }
    } else {
      const result = await login({
        email: form.email,
        password: form.password,
        remember: form.remember,
      });
      if (!result.ok) setError(result.message);
      else navigate('/');
    }
    setLoading(false);
  };

  return (
    <div className="flex-1 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-brand-border bg-brand-panel p-5 space-y-4">
        <div className="flex gap-2">
          <button onClick={() => handleTabSwitch('login')} className={`flex-1 py-2 rounded-lg text-sm ${tab === 'login' ? 'bg-brand-accent text-slate-900 font-semibold' : 'bg-brand-bg text-slate-300'}`}>Login</button>
          <button onClick={() => handleTabSwitch('signup')} className={`flex-1 py-2 rounded-lg text-sm ${tab === 'signup' ? 'bg-brand-accent text-slate-900 font-semibold' : 'bg-brand-bg text-slate-300'}`}>Sign Up</button>
        </div>
        <form className="space-y-3" onSubmit={onSubmit}>
          {tab === 'signup' && (
            <>
              <input className="w-full rounded-lg bg-brand-bg border border-brand-border px-3 py-2 text-sm" placeholder="Full Name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
              <input className="w-full rounded-lg bg-brand-bg border border-brand-border px-3 py-2 text-sm" placeholder="College/Institution (optional)" value={form.institution} onChange={(e) => setForm((f) => ({ ...f, institution: e.target.value }))} />
            </>
          )}
          <input className="w-full rounded-lg bg-brand-bg border border-brand-border px-3 py-2 text-sm" type="email" placeholder="Email address" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} required />
          <input className="w-full rounded-lg bg-brand-bg border border-brand-border px-3 py-2 text-sm" type="password" placeholder="Password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} required />
          {tab === 'signup' && (
            <input className="w-full rounded-lg bg-brand-bg border border-brand-border px-3 py-2 text-sm" type="password" placeholder="Confirm Password" value={form.confirmPassword} onChange={(e) => setForm((f) => ({ ...f, confirmPassword: e.target.value }))} required />
          )}
          {tab === 'login' && (
            <div className="flex items-center justify-between text-xs text-slate-400">
              <label className="flex items-center gap-1">
                <input type="checkbox" checked={form.remember} onChange={(e) => setForm((f) => ({ ...f, remember: e.target.checked }))} />
                Remember me
              </label>
              <button
                type="button"
                className="text-brand-accent hover:underline"
                onClick={async () => {
                  if (!form.email) {
                    setError('Enter your email first');
                    return;
                  }
                  setLoading(true);
                  const result = await forgotPassword(form.email);
                  setLoading(false);
                  if (!result.ok) setError(result.message);
                  else setError('Password reset email sent.');
                }}
              >
                Forgot Password?
              </button>
            </div>
          )}
          {error && <p className="text-sm text-red-300">{error}</p>}
          <button disabled={loading} type="submit" className="w-full py-2 rounded-lg bg-brand-accent text-slate-900 font-semibold flex items-center justify-center gap-2">
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {tab === 'login' ? 'Login' : 'Create Account'}
          </button>
          
          {!isNative && (
            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                const result = await loginWithGoogle();
                setLoading(false);
                if (!result.ok) setError(result.message);
                else navigate('/');
              }}
              className="w-full py-2 rounded-lg border border-brand-border text-slate-200 mt-2"
            >
              Continue with Google
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
