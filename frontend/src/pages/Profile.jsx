import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Mail, Phone, ChevronRight, LogOut, Pencil } from 'lucide-react';
import { useAuth } from '../auth';
import { api } from '../api';

const INTEREST_OPTIONS = [
  { key: 'parenting', emoji: '🌸', label: 'Parenting' },
  { key: 'relationships', emoji: '💞', label: 'Relationships' },
  { key: 'personal_wellness', emoji: '🪷', label: 'Personal wellness' },
];

const ADMIN_LINKS = [
  { key: 'store-admin', emoji: '🛠️', title: 'Store Admin', sub: 'Manage LM Store products & orders', route: '/admin', tone: 'mint' },
  { key: 'category-admin', emoji: '🏷️', title: 'Category Admin', sub: 'Organize Store into shoppable groups', route: '/admin', tone: 'butter' },
  { key: 'lmplus-cats', emoji: '🗂️', title: 'LM Plus Categories', sub: 'Manage the library category tree', route: '/admin', tone: 'lavender' },
  { key: 'lmplus-content', emoji: '📚', title: 'LM Plus Content', sub: 'Add & manage videos, audio, PDFs, articles', route: '/admin', tone: 'lilac' },
  { key: 'sos-admin', emoji: '🚨', title: 'SOS Scripts Admin', sub: 'Manage 10-second calm scripts for parents', route: '/admin', tone: 'apricot' },
  { key: 'poll-admin', emoji: '📊', title: 'Daily Poll Admin', sub: 'Manage the daily parent poll pool', route: '/admin', tone: 'lilac' },
  { key: 'reflection-admin', emoji: '🌸', title: 'Reflection Admin', sub: 'Manage the 1-minute reflection prompts', route: '/admin', tone: 'blush' },
  { key: 'age-guides-admin', emoji: '🧠', title: 'Age Guides Admin', sub: 'Manage age-based behaviour tips', route: '/admin', tone: 'sky' },
  { key: 'stress-check-admin', emoji: '🌷', title: 'Stress Check Admin', sub: 'Manage parenting stress check questions', route: '/admin', tone: 'apricot' },
  { key: 'milestones-admin', emoji: '🌱', title: 'Milestones Admin', sub: 'Manage child milestone checklist items', route: '/admin', tone: 'sage' },
  { key: 'legal-admin', emoji: '📝', title: 'Edit Legal Docs', sub: 'Privacy · T&C · Refund policy', route: '/admin', tone: 'lilac' },
];

const CRISIS_LINES = [
  { name: 'iCall', tel: '9152987821', display: '+91 9152 987 821' },
  { name: 'Vandrevala', tel: '18602662345', display: '1860-2662-345' },
  { name: 'AASRA', tel: '9820466726', display: '+91 9820 466 726' },
  { name: 'Emergency', tel: '112', display: '112' },
];

export default function Profile() {
  const navigate = useNavigate();
  const { user, signedIn, signOut, refresh, isAdmin } = useAuth();

  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [interest, setInterest] = useState(user?.interest_area || null);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [error, setError] = useState(null);
  const [showCrisis, setShowCrisis] = useState(false);

  const dirty = useMemo(() => {
    if (!user) return false;
    return firstName.trim() !== (user.first_name || '') || (lastName.trim() || null) !== (user.last_name || null) || interest !== (user.interest_area || null);
  }, [user, firstName, lastName, interest]);

  const save = useCallback(async () => {
    if (!user || !dirty) return;
    setSaving(true); setError(null);
    try {
      const p = {};
      if (firstName.trim() !== (user.first_name || '')) p.first_name = firstName.trim();
      if ((lastName.trim() || null) !== (user.last_name || null)) p.last_name = lastName.trim() || null;
      if (interest !== (user.interest_area || null) && interest) p.interest_area = interest;
      await api.patchMe(p);
      await refresh();
      setSavedFlash(true); setTimeout(() => setSavedFlash(false), 1600);
    } catch (e) { setError(e?.message || 'Could not save.'); }
    finally { setSaving(false); }
  }, [user, dirty, firstName, lastName, interest, refresh]);

  const confirmSignOut = useCallback(async () => {
    if (!window.confirm("Sign out?\n\nYou'll return to guest mode. Your saved journey stays safe and will come back when you sign in.")) return;
    await signOut(); navigate('/');
  }, [signOut, navigate]);

  if (!signedIn) return (
    <div className="max-w-md mx-auto text-center py-12 anim-fade-up" data-testid="profile-guest">
      <p className="font-extrabold text-xl">{"You're browsing as guest"}</p>
      <p className="text-sm opacity-75 mt-2">Sign in to save your journey across devices.</p>
      <Link to="/auth/signin" data-testid="profile-guest-signin" className="inline-block mt-5 px-6 py-3 rounded-full bg-blush-deep font-bold text-sm">Sign in</Link>
      <button onClick={() => navigate(-1)} data-testid="profile-guest-close" className="block mx-auto mt-3 text-xs text-mist underline">Back</button>
    </div>
  );

  const initial = (user.first_name?.[0] || '').toUpperCase() || '🌸';
  const isOwnerAdmin = isAdmin;

  return (
    <div className="max-w-lg mx-auto anim-fade-up" data-testid="profile-screen">
      <div className="flex items-center gap-3 mb-5">
        <button onClick={() => navigate(-1)} data-testid="profile-back" className="w-10 h-10 rounded-full bg-blush-base border border-blush-deep flex items-center justify-center"><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="font-display text-xl font-extrabold">YOUR PROFILE</h1>
      </div>

      {/* Avatar */}
      <div className="flex flex-col items-center mb-5" data-testid="profile-avatar">
        <div className="w-[76px] h-[76px] rounded-full bg-blush-base border-2 border-blush-deep flex items-center justify-center shadow-sm">
          <span className="font-display font-extrabold text-3xl">{initial}</span>
        </div>
        <p className="font-extrabold text-lg mt-2" data-testid="profile-name">{`${user.first_name || ''}${user.last_name ? ' ' + user.last_name : ''}`.trim() || 'Friend'}</p>
        <span className="mt-1 px-3 py-1 rounded-full bg-sage-base border border-sage-deep text-xs font-bold" data-testid="profile-role-pill">🌱 Client</span>
      </div>

      {/* Editable card */}
      <div className="bg-white border border-blush-border rounded-card p-5 shadow-sm space-y-4">
        <p className="text-[11px] font-bold tracking-wider text-mist">YOUR NAME</p>
        <input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="First name" data-testid="profile-first-name" maxLength={80}
          className="w-full bg-cream-wash border border-butter-border rounded-xl px-3.5 py-3 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blush-deep" />
        <input value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Last name (optional)" data-testid="profile-last-name" maxLength={80}
          className="w-full bg-cream-wash border border-butter-border rounded-xl px-3.5 py-3 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blush-deep" />

        <p className="text-[11px] font-bold tracking-wider text-mist mt-3">SIGN-IN DETAILS</p>
        {user.email && <div className="flex items-center gap-2 py-1" data-testid="profile-email"><Mail className="w-4 h-4 text-mist" /><span className="text-sm font-semibold">{user.email}</span></div>}
        {user.phone && <div className="flex items-center gap-2 py-1" data-testid="profile-phone"><Phone className="w-4 h-4 text-mist" /><span className="text-sm font-semibold">{user.phone}</span></div>}

        {/* Interest area */}
        <p className="text-[11px] font-bold tracking-wider text-mist mt-3">WHAT BRINGS YOU HERE</p>
        <div className="flex gap-2 flex-wrap" data-testid="profile-interest-chips">
          {INTEREST_OPTIONS.map(o => (
            <button key={o.key} onClick={() => setInterest(o.key)} data-testid={`profile-interest-${o.key}`}
              className={`px-3 py-2 rounded-full border text-xs font-semibold transition-colors ${interest === o.key ? 'bg-lavender-base border-lavender-deep' : 'bg-white border-lavender-border hover:bg-lavender-wash'}`}>
              {o.emoji}  {o.label}
            </button>
          ))}
        </div>

        {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
        {savedFlash && <p className="text-xs font-bold text-green-700 text-center" data-testid="profile-saved">Saved ✓</p>}

        <button onClick={save} disabled={!dirty || saving} data-testid="profile-save"
          className={`w-full py-3 rounded-full border font-bold text-sm transition-all ${dirty ? 'bg-blush-deep border-blush-deep hover:brightness-95' : 'bg-[#F1E6E8] border-blush-deep opacity-60'} disabled:opacity-50`}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>

      {/* Quick links */}
      <div className="space-y-3 mt-5">
        <Link to="/store/orders" data-testid="profile-my-orders" className="flex items-center gap-3 p-3 bg-butter-base border border-butter-deep rounded-card shadow-sm hover:shadow-md transition-shadow">
          <div className="w-10 h-10 rounded-full bg-butter-wash border border-butter-deep flex items-center justify-center text-lg">📦</div>
          <div className="flex-1"><p className="font-extrabold text-sm">My Orders</p><p className="text-xs opacity-70">Access your LM Store purchases</p></div>
          <ChevronRight className="w-4 h-4" />
        </Link>
        <Link to="/subscription" data-testid="profile-lm-plus" className="flex items-center gap-3 p-3 bg-lilac-base border border-lilac-deep rounded-card shadow-sm hover:shadow-md transition-shadow">
          <div className="w-10 h-10 rounded-full bg-lilac-wash border border-lilac-deep flex items-center justify-center text-lg">⭐</div>
          <div className="flex-1"><p className="font-extrabold text-sm">LM PLUS Subscription</p><p className="text-xs opacity-70">₹399/mo · 15% off store · Exclusive content library</p></div>
          <ChevronRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Admin links */}
      {isOwnerAdmin && (
        <div className="space-y-3 mt-5">
          {ADMIN_LINKS.map(a => (
            <Link key={a.key} to={a.route} data-testid={`profile-${a.key}`}
              className={`flex items-center gap-3 p-3 bg-${a.tone}-base border border-${a.tone}-deep rounded-card shadow-sm hover:shadow-md transition-shadow`}>
              <div className={`w-10 h-10 rounded-full bg-${a.tone}-wash border border-${a.tone}-deep flex items-center justify-center text-lg`}>{a.emoji}</div>
              <div className="flex-1"><p className="font-extrabold text-sm">{a.title}</p><p className="text-xs opacity-70">{a.sub}</p></div>
              <ChevronRight className="w-4 h-4" />
            </Link>
          ))}
        </div>
      )}

      {/* Legal & Support */}
      <p className="text-[11px] font-bold tracking-wider text-mist mt-6 mb-2">LEGAL & SUPPORT</p>
      <div className="bg-white border border-blush-border rounded-card overflow-hidden shadow-sm">
        {[
          { tid: 'profile-legal-privacy', icon: '📄', label: 'Privacy Policy', to: '/legal/privacy' },
          { tid: 'profile-legal-terms', icon: '📜', label: 'Terms of Service', to: '/legal/terms' },
          { tid: 'profile-legal-refund', icon: '💸', label: 'Refund & Cancellation Policy', to: '/legal/refund' },
        ].map((l, i) => (
          <Link key={l.tid} to={l.to} data-testid={l.tid} className={`flex items-center gap-3 px-4 py-3 hover:bg-lavender-wash transition-colors ${i < 2 ? 'border-b border-black/5' : ''}`}>
            <span className="text-base">{l.icon}</span><span className="flex-1 text-sm font-semibold">{l.label}</span><ChevronRight className="w-4 h-4 text-mist" />
          </Link>
        ))}
        <button onClick={() => setShowCrisis(true)} data-testid="profile-legal-crisis" className="w-full flex items-center gap-3 px-4 py-3 hover:bg-rose-wash transition-colors text-left border-t border-black/5">
          <span className="text-base">📞</span><span className="flex-1 text-sm font-semibold">Crisis Support</span><ChevronRight className="w-4 h-4 text-mist" />
        </button>
      </div>

      {/* Sign out */}
      <button onClick={confirmSignOut} data-testid="profile-signout"
        className="w-full flex items-center justify-center gap-2 mt-5 py-3.5 rounded-full bg-white border border-[#E5B4B4] text-[#B04747] font-bold text-sm hover:bg-rose-wash transition-colors">
        <LogOut className="w-4 h-4" /> Sign out
      </button>

      <p className="text-center text-[11px] text-mist mt-5 mb-8">LUSHE MINDS · {user.role || 'client'} account · Member since {user.created_at?.slice(0, 10)}</p>

      {/* Crisis Modal */}
      {showCrisis && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center" onClick={() => setShowCrisis(false)}>
          <div className="bg-white w-full max-w-lg rounded-t-2xl p-5 space-y-3 anim-fade-up" onClick={e => e.stopPropagation()}>
            <p className="font-extrabold text-lg">Crisis Support · India</p>
            <p className="text-sm font-semibold opacity-75">{"You're not alone. Reach out, help is a call away."}</p>
            {CRISIS_LINES.map(l => (
              <a key={l.name} href={`tel:${l.tel}`} data-testid={`crisis-${l.name.toLowerCase().replace(/[^a-z]/g, '')}`}
                className="flex items-center gap-3 px-4 py-3 bg-rose-base border border-rose-deep rounded-xl">
                <div className="flex-1"><p className="font-extrabold text-sm">{l.name}</p><p className="text-xs opacity-75 mt-0.5">{l.display}</p></div>
                <Phone className="w-4 h-4" />
              </a>
            ))}
            <button onClick={() => setShowCrisis(false)} data-testid="crisis-close" className="w-full py-3 rounded-xl bg-white border border-gray-300 font-bold text-sm text-mist">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
