import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import LogoSrc from '../assets/logo.png';

export default function Navbar() {
  const location = useLocation();
  const { user, profile, logout, notebookEntries } = useAuth();
  const notebookCount = notebookEntries ? notebookEntries.length : 0;
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);
  
  const navItems = user
    ? [
    { name: 'Home', path: '/' },
    { name: 'Lab', path: '/lab' },
    { name: 'Synthesis', path: '/synthesis' },
    { name: 'Quiz', path: '/quiz' },
    { name: `Lab Notebook${notebookCount ? ` (${notebookCount})` : ''}`, path: '/notebook' },
      { name: 'Profile', path: '/profile' },
    ]
    : [{ name: 'Home', path: '/' }, { name: 'Login / Register', path: '/auth' }];

  return (
    <nav className="sticky top-0 z-50 bg-brand-panel/85 backdrop-blur-md border-b border-brand-border px-4 pb-3 pt-[max(2.5rem,env(safe-area-inset-top))] md:px-6 md:py-4 md:pt-[max(1rem,env(safe-area-inset-top))] flex items-center justify-between">
      <Link to="/" className="flex items-center gap-2 md:gap-4 group min-w-0">
        <div className="shrink-0 relative flex items-center justify-center w-8 h-8 md:w-11 md:h-11 rounded-full bg-brand-accent/10 border border-brand-accent/30 shadow-[0_0_15px_rgba(59,130,246,0.15)] group-hover:shadow-[0_0_25px_rgba(59,130,246,0.3)] transition-all duration-500 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-tr from-brand-accent/20 to-transparent opacity-50" />
          <img src={LogoSrc} alt="Logo" className="w-4 h-4 md:w-6 md:h-6 object-contain relative z-10 group-hover:scale-110 group-hover:rotate-3 transition-transform duration-500" />
        </div>
        <span className="font-extrabold text-base md:text-xl tracking-tight bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent drop-shadow-sm group-hover:brightness-125 transition-all duration-500 truncate">
          Virtual Chem Lab
        </span>
      </Link>
      
      <div className="flex items-center gap-2 sm:gap-6 shrink-0">
        <div className="hidden md:flex items-center gap-2">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`px-3 py-2 rounded-md text-sm font-medium tracking-wide transition-all duration-300 border-b-2 ${
                  isActive
                    ? 'text-brand-accent bg-brand-accent/10 border-brand-accent/60'
                    : 'text-slate-300 border-transparent hover:text-slate-100 hover:bg-brand-panel-light'
                }`}
              >
                {item.name}
              </Link>
            );
          })}
          {user && (
            <div className="flex items-center gap-2">
              <Link to="/profile" className="text-xs text-slate-400 hover:text-brand-accent">
                {profile?.name || user.displayName || user.email}
              </Link>
              <button
                type="button"
                onClick={logout}
                className="px-2 py-1 rounded border border-brand-border text-xs text-slate-300 hover:text-slate-100 hover:bg-brand-panel-light"
              >
                Logout
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className="md:hidden relative w-10 h-10 flex items-center justify-center rounded-xl border border-white/10 bg-slate-900/5 text-slate-200 hover:text-slate-100 hover:bg-slate-900/10 hover:border-brand-accent/30 transition-all duration-300 shadow-sm"
          onClick={() => setDrawerOpen((prev) => !prev)}
          aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {drawerOpen ? <X className="w-5 h-5 transition-transform duration-300 rotate-90" /> : <Menu className="w-5 h-5 transition-transform duration-300" />}
        </button>
      </div>
      {drawerOpen && (
        <div className="md:hidden absolute inset-x-4 top-[calc(100%+0.5rem)] rounded-2xl border border-white/10 bg-brand-panel/95 backdrop-blur-2xl shadow-2xl shadow-black/50 overflow-hidden transform origin-top animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="flex flex-col gap-1 p-3">
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setDrawerOpen(false)}
                className="block w-full text-left px-4 py-3 rounded-xl text-sm text-slate-200 hover:bg-brand-panel-light"
              >
                {item.name}
              </Link>
            ))}
            {user && (
              <button
                type="button"
                onClick={() => { setDrawerOpen(false); logout(); }}
                className="w-full text-left px-4 py-3 rounded-xl text-sm text-slate-200 hover:bg-brand-panel-light"
              >
                Logout
              </button>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
