import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { api } from '../api';

export default function Profile() {
  const navigate = useNavigate();
  const { user, signedIn, signOut, refresh } = useAuth();
  const [editing, setEditing] = useState(false);
  const [first, setFirst] = useState(user?.first_name || '');
  const [last, setLast] = useState(user?.last_name || '');
  const [busy, setBusy] = useState(false);

  if (!signedIn) return (
    <div className="text-center py-12 anim-fade-up">
      <p className="text-mist mb-4">Sign in to view your profile</p>
      <Link to="/auth/signin" className="px-6 py-2.5 rounded-full bg-blush-deep font-bold text-sm">Sign in</Link>
    </div>
  );

  const save = async () => {
    setBusy(true);
    try { await api.patchMe({ first_name: first.trim(), last_name: last.trim() }); await refresh(); setEditing(false); } catch {} finally { setBusy(false); }
  };

  return (
    <div className="max-w-md mx-auto anim-fade-up" data-testid="profile-screen">
      <h1 className="font-display text-2xl font-bold mb-5">👤 Profile</h1>
      <div className="bg-white border border-lavender-border/40 rounded-card p-6 shadow-sm space-y-4">
        <div>
          <label className="text-xs font-bold text-mist tracking-wider">EMAIL</label>
          <p className="font-semibold text-sm mt-1">{user.email}</p>
        </div>
        {editing ? (
          <>
            <div>
              <label className="text-xs font-bold text-mist tracking-wider">FIRST NAME</label>
              <input value={first} onChange={e => setFirst(e.target.value)} data-testid="profile-first" className="w-full mt-1 border border-butter-border rounded-xl px-3 py-2 text-sm bg-cream-wash focus:outline-none focus:ring-2 focus:ring-blush-deep" />
            </div>
            <div>
              <label className="text-xs font-bold text-mist tracking-wider">LAST NAME</label>
              <input value={last} onChange={e => setLast(e.target.value)} data-testid="profile-last" className="w-full mt-1 border border-butter-border rounded-xl px-3 py-2 text-sm bg-cream-wash focus:outline-none focus:ring-2 focus:ring-blush-deep" />
            </div>
            <div className="flex gap-2">
              <button onClick={save} disabled={busy} data-testid="profile-save" className="px-5 py-2 rounded-full bg-mint-deep font-bold text-xs disabled:opacity-50">Save</button>
              <button onClick={() => setEditing(false)} className="px-5 py-2 rounded-full bg-white border border-cream-border font-bold text-xs">Cancel</button>
            </div>
          </>
        ) : (
          <>
            <div><label className="text-xs font-bold text-mist">NAME</label><p className="font-semibold text-sm mt-1">{[user.first_name, user.last_name].filter(Boolean).join(' ') || '—'}</p></div>
            <button onClick={() => { setFirst(user.first_name || ''); setLast(user.last_name || ''); setEditing(true); }} data-testid="profile-edit" className="px-4 py-2 rounded-full bg-lavender-wash border border-lavender-border text-xs font-bold hover:bg-lavender-base transition-colors">Edit Profile</button>
          </>
        )}
      </div>
      <div className="mt-6 flex flex-col gap-2">
        <Link to="/store/orders" className="px-4 py-3 rounded-xl bg-white border border-butter-border text-sm font-bold hover:bg-butter-wash transition-colors">📦 My Orders</Link>
        <Link to="/subscription" className="px-4 py-3 rounded-xl bg-white border border-lilac-border text-sm font-bold hover:bg-lilac-wash transition-colors">✨ LM Plus Subscription</Link>
      </div>
      <button onClick={async () => { await signOut(); navigate('/'); }} data-testid="profile-signout" className="mt-6 w-full py-3 rounded-full bg-rose-wash border border-rose-border text-sm font-bold text-rose-deep hover:bg-rose-base transition-colors">Sign Out</button>
    </div>
  );
}
