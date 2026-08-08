import React from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { Heart } from 'lucide-react';

const NAV = [
  { to: '/', label: 'Home' },
  { to: '/privacy', label: 'Privacy' },
  { to: '/terms', label: 'Terms' },
  { to: '/refund', label: 'Refund' },
  { to: '/contact', label: 'Contact' },
];

export default function Layout() {
  const { pathname } = useLocation();
  return (
    <div className="min-h-screen flex flex-col bg-cream">
      {/* Navbar */}
      <header className="sticky top-0 z-50 bg-cream/90 backdrop-blur-md border-b border-lavender/30">
        <nav className="mx-auto max-w-6xl flex items-center justify-between px-5 py-3">
          <Link to="/" className="flex items-center gap-2 group" data-testid="nav-brand">
            <Heart className="w-6 h-6 text-blush fill-blush group-hover:scale-110 transition-transform" />
            <span className="font-display font-bold text-lg tracking-widest text-navy">LUSHE MINDS</span>
          </Link>
          <ul className="hidden md:flex gap-6 items-center">
            {NAV.map(n => (
              <li key={n.to}>
                <Link
                  to={n.to}
                  data-testid={`nav-${n.label.toLowerCase()}`}
                  className={`text-sm font-semibold transition-colors hover:text-blush ${
                    pathname === n.to ? 'text-blush' : 'text-navy/70'
                  }`}
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
          {/* Mobile hamburger */}
          <MobileMenu pathname={pathname} />
        </nav>
      </header>

      {/* Page */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-navy text-white/80 mt-auto">
        <div className="mx-auto max-w-6xl px-5 py-10 grid gap-8 sm:grid-cols-3">
          <div>
            <p className="font-display font-bold text-lg tracking-widest text-white mb-2">LUSHE MINDS</p>
            <p className="text-sm leading-relaxed">Mindful parenting &amp; emotional wellness in one place.</p>
          </div>
          <div>
            <p className="font-semibold text-white mb-2 text-sm uppercase tracking-wide">Legal</p>
            <ul className="space-y-1 text-sm">
              <li><Link to="/privacy" className="hover:text-lavender transition-colors" data-testid="footer-privacy">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-lavender transition-colors" data-testid="footer-terms">Terms of Service</Link></li>
              <li><Link to="/refund" className="hover:text-lavender transition-colors" data-testid="footer-refund">Refund &amp; Cancellation</Link></li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-white mb-2 text-sm uppercase tracking-wide">Connect</p>
            <ul className="space-y-1 text-sm">
              <li><Link to="/contact" className="hover:text-lavender transition-colors" data-testid="footer-contact">Contact Us</Link></li>
              <li><a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="hover:text-lavender transition-colors">Instagram</a></li>
              <li><a href="https://youtube.com" target="_blank" rel="noopener noreferrer" className="hover:text-lavender transition-colors">YouTube</a></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 text-center py-4 text-xs text-white/50">
          &copy; {new Date().getFullYear()} Lushe Minds. All rights reserved.
        </div>
      </footer>
    </div>
  );
}

/* Simple mobile menu */
function MobileMenu({ pathname }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="md:hidden">
      <button onClick={() => setOpen(!open)} data-testid="mobile-menu-btn" className="p-2 rounded-lg hover:bg-lavender/20 transition-colors" aria-label="Toggle menu">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d={open ? 'M18 6L6 18M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'} /></svg>
      </button>
      {open && (
        <div className="absolute top-full left-0 right-0 bg-cream shadow-lg border-b border-lavender/30 animate-fade-up">
          <ul className="flex flex-col p-4 gap-3">
            {NAV.map(n => (
              <li key={n.to}>
                <Link
                  to={n.to}
                  onClick={() => setOpen(false)}
                  className={`block py-2 px-3 rounded-lg font-semibold text-sm ${pathname === n.to ? 'bg-blush/20 text-blush' : 'text-navy/70 hover:bg-lavender/10'}`}
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}


