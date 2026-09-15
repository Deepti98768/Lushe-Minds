import React, { useState, useEffect } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { Heart, Menu, X } from 'lucide-react';
import { useAuth } from '../auth';
import InstallBanner from './InstallBanner';

const NAV = [
  { to: '/', label: 'Home', emoji: '🏡' },
  { to: '/selfcare', label: 'Self Care', emoji: '🪷' },
  { to: '/parents', label: 'Parents', emoji: '🧸' },
  { to: '/forum', label: 'Forum', emoji: '💬' },
  { to: '/store', label: 'Store', emoji: '🛍️' },
  { to: '/plus', label: 'LM Plus', emoji: '🌸' },
];

export default function Layout() {
  const { pathname } = useLocation();
  const { signedIn, user, signOut, isAdmin } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  useEffect(() => { setMobileOpen(false); setUserMenuOpen(false); }, [pathname]);

  return (
    <div className="min-h-screen flex flex-col bg-cream-wash">
      <InstallBanner />
      {/* Watercolor bg */}
      <div className="fixed inset-0 -z-10 pointer-events-none">
        <img src="/rainbow_watercolor.jpg" alt="" className="w-full h-full object-cover opacity-[0.12]" />
      </div>

      {/* Top Nav */}
      <header className="sticky top-0 z-50 bg-cream-wash/90 backdrop-blur-lg border-b border-lavender-border/40">
        <nav className="max-w-6xl mx-auto flex items-center justify-between px-4 h-14">
          <Link to="/" className="flex items-center gap-2 group" data-testid="nav-brand">
            <Heart className="w-5 h-5 text-blush-deep fill-blush-deep group-hover:scale-110 transition-transform" />
            <span className="font-display font-bold text-base tracking-[3px] text-ink">LUSHE MINDS</span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden lg:flex items-center gap-1">
            {NAV.map(n => {
              const active = pathname === n.to || (n.to !== '/' && pathname.startsWith(n.to));
              return (
                <Link key={n.to} to={n.to} data-testid={`nav-${n.label.toLowerCase().replace(' ', '-')}`}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${active ? 'bg-lavender-base text-ink' : 'text-mist hover:bg-lavender-wash hover:text-ink'}`}>
                  <span className="mr-1">{n.emoji}</span>{n.label}
                </Link>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <Link to="/admin" data-testid="nav-admin" className="hidden sm:inline-flex text-xs font-bold text-mist hover:text-ink px-2 py-1 rounded-full hover:bg-apricot-wash transition-colors">⚙️ Admin</Link>
            )}
            {signedIn ? (
              <div className="relative">
                <button onClick={() => setUserMenuOpen(!userMenuOpen)} data-testid="nav-user-menu"
                  className="w-9 h-9 rounded-full bg-blush-base border border-blush-deep flex items-center justify-center font-display font-bold text-sm text-ink hover:scale-105 transition-transform">
                  {(user?.first_name?.[0] || '🌸').toUpperCase()}
                </button>
                {userMenuOpen && (
                  <div className="absolute right-0 top-11 w-44 bg-white rounded-card shadow-lg border border-lavender-border/40 py-2 anim-fade-up">
                    <Link to="/profile" data-testid="nav-profile" className="block px-4 py-2 text-sm font-semibold hover:bg-lavender-wash">👤 Profile</Link>
                    <Link to="/store/orders" data-testid="nav-orders" className="block px-4 py-2 text-sm font-semibold hover:bg-lavender-wash">📦 My Orders</Link>
                    <Link to="/subscription" data-testid="nav-subscription" className="block px-4 py-2 text-sm font-semibold hover:bg-lavender-wash">✨ LM Plus</Link>
                    <hr className="my-1 border-lavender-border/30" />
                    <button onClick={signOut} data-testid="nav-signout" className="w-full text-left px-4 py-2 text-sm font-semibold text-rose-deep hover:bg-rose-wash">Sign out</button>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/auth/signin" data-testid="nav-signin"
                className="px-4 py-1.5 rounded-full bg-blush-wash border border-blush-deep text-xs font-bold text-ink hover:bg-blush-base transition-colors">
                🌸 Sign in
              </Link>
            )}
            <button className="lg:hidden p-1.5" onClick={() => setMobileOpen(!mobileOpen)} data-testid="nav-mobile-toggle">
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </nav>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-lavender-border/30 bg-cream-wash/95 backdrop-blur-lg anim-fade-up">
            <div className="px-4 py-3 flex flex-col gap-1">
              {NAV.map(n => (
                <Link key={n.to} to={n.to} className={`px-3 py-2.5 rounded-xl text-sm font-bold ${pathname === n.to || (n.to !== '/' && pathname.startsWith(n.to)) ? 'bg-lavender-base' : 'hover:bg-lavender-wash'}`}>
                  {n.emoji} {n.label}
                </Link>
              ))}
              {isAdmin && <Link to="/admin" className="px-3 py-2.5 rounded-xl text-sm font-bold hover:bg-apricot-wash">⚙️ Admin Hub</Link>}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-6"><Outlet /></main>

      {/* Footer */}
      <footer className="bg-ink text-white/70 mt-auto">
        <div className="max-w-6xl mx-auto px-4 py-8 grid sm:grid-cols-3 gap-6 text-sm">
          <div>
            <p className="font-display font-bold text-white tracking-[3px] mb-1">LUSHE MINDS</p>
            <p className="text-xs">Mindful parenting & emotional wellness.</p>
          </div>
          <div className="flex flex-col gap-1">
            <Link to="/legal/privacy" className="hover:text-lavender-base transition-colors">Privacy Policy</Link>
            <Link to="/legal/terms" className="hover:text-lavender-base transition-colors">Terms of Service</Link>
            <Link to="/legal/refund" className="hover:text-lavender-base transition-colors">Refund Policy</Link>
          </div>
          <div className="flex flex-col gap-1">
            <Link to="/contact" className="hover:text-lavender-base transition-colors">Contact</Link>
            <a href="mailto:support@lusheminds.com" className="hover:text-lavender-base transition-colors">support@lusheminds.com</a>
          </div>
        </div>
        <div className="border-t border-white/10 text-center py-3 text-xs text-white/40">© {new Date().getFullYear()} Lushe Minds</div>
      </footer>
    </div>
  );
}
