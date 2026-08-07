import { useState, useRef, useEffect } from 'react';
import { Outlet, NavLink, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { tones, colors } from '@/lib/theme';
import { User, ShoppingBag, Crown, FileText, Scale, RefreshCcw, LogOut, Settings, Database, BookOpen } from 'lucide-react';

const TABS = [
  { to: '/', label: 'Home', emoji: '🏡', tone: 'peach' },
  { to: '/selfcare', label: 'LM Self Care', emoji: '🪷', tone: 'dustyLilac' },
  { to: '/parents', label: 'LM Parents', emoji: '🧸', tone: 'peach' },
  { to: '/forum', label: 'LM Forum', emoji: '💬', tone: 'sky' },
  { to: '/store', label: 'LM Store', emoji: '🛍️', tone: 'butter' },
];

export default function Layout() {
  const { user, signedIn, signOut } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const isAdmin = user?.role === 'therapist' || user?.email === 'deepthi@lushemindsapp.com';

  // Close menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [menuOpen]);

  const goTo = (path) => { setMenuOpen(false); navigate(path); };
  const handleLogout = async () => { setMenuOpen(false); await signOut(); navigate('/'); };

  return (
    <div className="min-h-screen flex flex-col" data-testid="app-layout">
      {/* Top Nav Bar */}
      <header className="sticky top-0 z-50 border-b backdrop-blur-sm" style={{ backgroundColor: 'rgba(255,255,255,0.95)', borderColor: '#F0DFB7' }}>
        <div className="max-w-6xl mx-auto px-4 flex items-center h-14 gap-2">
          <span className="font-serif font-bold tracking-widest text-lg mr-4 cursor-pointer" style={{ color: colors.ink }}
            onClick={() => navigate('/')} data-testid="nav-wordmark">
            LUSHE MINDS
          </span>

          <nav className="flex items-center gap-1 flex-1 overflow-x-auto" data-testid="main-nav">
            {TABS.map((tab) => (
              <NavLink key={tab.to} to={tab.to} end={tab.to === '/'}
                data-testid={`nav-${tab.label.toLowerCase().replace(/\s+/g, '-')}`}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold font-sans transition-all whitespace-nowrap border ${isActive ? 'border-current shadow-sm' : 'border-transparent hover:border-gray-200'}`
                }
                style={({ isActive }) => ({
                  backgroundColor: isActive ? tones[tab.tone].wash : 'transparent',
                  borderColor: isActive ? tones[tab.tone].deep : undefined,
                  color: colors.ink,
                })}>
                <span className="text-base">{tab.emoji}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2 ml-2">
            <button data-testid="nav-subscription" onClick={() => navigate('/subscription')}
              className="px-3 py-1 rounded-full text-xs font-bold font-sans border transition-all hover:shadow-sm"
              style={{ backgroundColor: tones.dustyLilac.wash, borderColor: tones.dustyLilac.deep, color: '#4B3D6B' }}>
              LM+
            </button>

            {signedIn && user ? (
              <div className="relative" ref={menuRef}>
                <button data-testid="nav-avatar" onClick={() => setMenuOpen(!menuOpen)}
                  className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm border transition-all hover:shadow-sm"
                  style={{ backgroundColor: tones.blush.base, borderColor: tones.blush.deep, color: colors.ink }}>
                  {(user.first_name?.[0] ?? '').toUpperCase() || '🌸'}
                </button>

                {menuOpen && (
                  <div className="absolute right-0 top-full mt-2 bg-white rounded-2xl border shadow-xl p-2 z-[100] min-w-[220px]"
                    style={{ borderColor: tones.blush.border }} data-testid="avatar-dropdown">
                    {/* User info */}
                    <div className="px-3 py-2 mb-1 border-b" style={{ borderColor: tones.cream.border }}>
                      <p className="font-sans font-bold text-sm" style={{ color: colors.ink }}>
                        {[user.first_name, user.last_name].filter(Boolean).join(' ') || 'Friend'}
                      </p>
                      <p className="text-xs font-sans" style={{ color: colors.mist }}>{user.email || user.phone || ''}</p>
                    </div>

                    <MenuItem icon={User} label="Profile" onClick={() => goTo('/profile')} testId="menu-profile" />
                    <MenuItem icon={ShoppingBag} label="My Orders" onClick={() => goTo('/store/orders')} testId="menu-orders" />
                    <MenuItem icon={Crown} label="LM Plus Subscription" onClick={() => goTo('/subscription')} testId="menu-subscription" />

                    <div className="h-px my-1" style={{ backgroundColor: tones.cream.border }} />

                    <MenuItem icon={FileText} label="Privacy Policy" onClick={() => goTo('/legal/privacy')} testId="menu-privacy" />
                    <MenuItem icon={Scale} label="Terms of Service" onClick={() => goTo('/legal/terms')} testId="menu-terms" />
                    <MenuItem icon={RefreshCcw} label="Refund Policy" onClick={() => goTo('/legal/refund')} testId="menu-refund" />

                    {isAdmin && (
                      <>
                        <div className="h-px my-1" style={{ backgroundColor: tones.cream.border }} />
                        <p className="px-3 py-1 text-[9px] font-sans font-bold tracking-widest" style={{ color: colors.mist }}>ADMIN</p>
                        <MenuItem icon={Settings} label="Store Admin" onClick={() => goTo('/admin/store/products')} testId="menu-admin-store" />
                        <MenuItem icon={Database} label="Category Admin" onClick={() => goTo('/admin/store/categories')} testId="menu-admin-categories" />
                        <MenuItem icon={BookOpen} label="Content Library Admin" onClick={() => goTo('/admin/plus/content')} testId="menu-admin-content" />
                        <MenuItem icon={FileText} label="Edit Legal Docs" onClick={() => goTo('/admin/legal')} testId="menu-admin-legal" />
                      </>
                    )}

                    <div className="h-px my-1" style={{ backgroundColor: tones.cream.border }} />
                    <MenuItem icon={LogOut} label="Sign Out" onClick={handleLogout} testId="menu-logout" danger />
                  </div>
                )}
              </div>
            ) : (
              <button data-testid="nav-signin" onClick={() => navigate('/auth/signin')}
                className="px-3 py-1.5 rounded-full text-xs font-bold font-sans border transition-all hover:shadow-sm"
                style={{ backgroundColor: tones.blush.wash, borderColor: tones.blush.deep, color: colors.ink }}>
                🌸 Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="py-6 text-center border-t" style={{ borderColor: '#F0DFB7' }}>
        <p className="text-xs font-sans" style={{ color: colors.mist }}>
          LUSHE MINDS · Nurturing Minds, Strengthening Human Connections
        </p>
        <div className="flex items-center justify-center gap-4 mt-2">
          <Link to="/legal/privacy" className="text-xs font-sans underline" style={{ color: colors.mist }} data-testid="footer-privacy">Privacy Policy</Link>
          <Link to="/legal/terms" className="text-xs font-sans underline" style={{ color: colors.mist }} data-testid="footer-terms">Terms of Service</Link>
          <Link to="/legal/refund" className="text-xs font-sans underline" style={{ color: colors.mist }} data-testid="footer-refund">Refund Policy</Link>
        </div>
      </footer>
    </div>
  );
}

function MenuItem({ icon: Icon, label, onClick, testId, danger }) {
  return (
    <button data-testid={testId} onClick={onClick}
      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-sans font-semibold transition-colors hover:bg-gray-50 text-left"
      style={{ color: danger ? '#B04747' : colors.ink }}>
      <Icon size={15} />
      {label}
    </button>
  );
}
