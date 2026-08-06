import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { tones, colors } from '@/lib/theme';

const TABS = [
  { to: '/', label: 'Home', emoji: '🏡', tone: 'peach' },
  { to: '/selfcare', label: 'LM Self Care', emoji: '🪷', tone: 'dustyLilac' },
  { to: '/parents', label: 'LM Parents', emoji: '🧸', tone: 'peach' },
  { to: '/forum', label: 'LM Forum', emoji: '💬', tone: 'sky' },
  { to: '/store', label: 'LM Store', emoji: '🛍️', tone: 'butter' },
];

export default function Layout() {
  const { user, signedIn } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col" data-testid="app-layout">
      {/* Top Nav Bar */}
      <header
        className="sticky top-0 z-50 border-b backdrop-blur-sm"
        style={{ backgroundColor: 'rgba(255,255,255,0.95)', borderColor: '#F0DFB7' }}
      >
        <div className="max-w-6xl mx-auto px-4 flex items-center h-14 gap-2">
          <span
            className="font-serif font-bold tracking-widest text-lg mr-4 cursor-pointer"
            style={{ color: colors.ink }}
            onClick={() => navigate('/')}
            data-testid="nav-wordmark"
          >
            LUSHE MINDS
          </span>

          <nav className="flex items-center gap-1 flex-1 overflow-x-auto" data-testid="main-nav">
            {TABS.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.to === '/'}
                data-testid={`nav-${tab.label.toLowerCase().replace(/\s+/g, '-')}`}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold font-sans transition-all whitespace-nowrap border ${
                    isActive
                      ? 'border-current shadow-sm'
                      : 'border-transparent hover:border-gray-200'
                  }`
                }
                style={({ isActive }) => ({
                  backgroundColor: isActive ? tones[tab.tone].wash : 'transparent',
                  borderColor: isActive ? tones[tab.tone].deep : undefined,
                  color: colors.ink,
                })}
              >
                <span className="text-base">{tab.emoji}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2 ml-2">
            <button
              data-testid="nav-subscription"
              onClick={() => navigate('/subscription')}
              className="px-3 py-1 rounded-full text-xs font-bold font-sans border transition-all hover:shadow-sm"
              style={{
                backgroundColor: tones.dustyLilac.wash,
                borderColor: tones.dustyLilac.deep,
                color: '#4B3D6B',
              }}
            >
              LM+
            </button>

            {signedIn && user ? (
              <button
                data-testid="nav-avatar"
                onClick={() => navigate('/profile')}
                className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm border transition-all hover:shadow-sm"
                style={{
                  backgroundColor: tones.blush.base,
                  borderColor: tones.blush.deep,
                  color: colors.ink,
                }}
              >
                {(user.first_name?.[0] ?? '').toUpperCase() || '🌸'}
              </button>
            ) : (
              <button
                data-testid="nav-signin"
                onClick={() => navigate('/auth/welcome')}
                className="px-3 py-1.5 rounded-full text-xs font-bold font-sans border transition-all hover:shadow-sm"
                style={{
                  backgroundColor: tones.blush.wash,
                  borderColor: tones.blush.deep,
                  color: colors.ink,
                }}
              >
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
          <a href="/legal/privacy" className="text-xs font-sans underline" style={{ color: colors.mist }}>Privacy</a>
          <a href="/legal/terms" className="text-xs font-sans underline" style={{ color: colors.mist }}>Terms</a>
          <a href="/legal/refund" className="text-xs font-sans underline" style={{ color: colors.mist }}>Refund</a>
        </div>
      </footer>
    </div>
  );
}
