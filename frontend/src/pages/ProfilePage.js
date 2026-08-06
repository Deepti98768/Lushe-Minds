import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { tones, colors } from '@/lib/theme';
import { LogOut } from 'lucide-react';

export default function ProfilePage() {
  const navigate = useNavigate();
  const { user, signedIn, signOut, refresh } = useAuth();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    if (!signedIn) { navigate('/auth/welcome'); return; }
    if (user) { setFirstName(user.first_name || ''); setLastName(user.last_name || ''); }
  }, [signedIn, user, navigate]);

  const onSave = async () => {
    setSaving(true); setMessage(null);
    try {
      await api.patchMe({ first_name: firstName.trim(), last_name: lastName.trim() });
      await refresh();
      setMessage('Profile updated ✨');
    } catch (e) { setMessage(e?.message ?? 'Could not update.'); }
    setSaving(false);
  };

  const onLogout = async () => {
    await signOut();
    navigate('/');
  };

  if (!user) return null;

  return (
    <div className="min-h-screen" style={{ backgroundColor: tones.cream.wash }} data-testid="profile-screen">
      <div className="max-w-md mx-auto px-4 py-8">
        <h1 className="font-serif font-bold text-2xl tracking-widest mb-6" style={{ color: colors.ink }}>PROFILE</h1>

        <div className="flex items-center gap-4 mb-6">
          <div className="w-16 h-16 rounded-full flex items-center justify-center font-serif font-bold text-2xl border-2" style={{ backgroundColor: tones.blush.base, borderColor: tones.blush.deep, color: colors.ink }}>
            {(user.first_name?.[0] ?? '').toUpperCase() || '🌸'}
          </div>
          <div>
            <p className="font-serif font-bold text-lg" style={{ color: colors.ink }}>{[user.first_name, user.last_name].filter(Boolean).join(' ') || 'Friend'}</p>
            <p className="text-sm font-sans" style={{ color: colors.mist }}>{user.email || user.phone || ''}</p>
          </div>
        </div>

        <div className="rounded-3xl border p-6 shadow-sm bg-white" style={{ borderColor: tones.cream.border }}>
          <label className="block mb-1 text-xs font-sans font-bold tracking-widest" style={{ color: colors.mist }} htmlFor="profile-first-name">FIRST NAME</label>
          <input id="profile-first-name" data-testid="profile-first-name" value={firstName} onChange={(e) => setFirstName(e.target.value)}
            className="w-full px-4 py-3 rounded-2xl border text-sm font-sans focus:outline-none focus:ring-2 mb-3"
            style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />

          <label className="block mb-1 text-xs font-sans font-bold tracking-widest" style={{ color: colors.mist }} htmlFor="profile-last-name">LAST NAME</label>
          <input id="profile-last-name" data-testid="profile-last-name" value={lastName} onChange={(e) => setLastName(e.target.value)}
            className="w-full px-4 py-3 rounded-2xl border text-sm font-sans focus:outline-none focus:ring-2 mb-4"
            style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />

          <button data-testid="profile-save" onClick={onSave} disabled={saving}
            className="w-full py-3 rounded-full border font-serif font-bold text-sm disabled:opacity-50"
            style={{ backgroundColor: tones.blush.deep, borderColor: tones.blush.deep, color: colors.ink }}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>

          {message && <p className="text-center text-sm font-sans mt-2" style={{ color: message.includes('✨') ? colors.ink : '#B04747' }} data-testid="profile-message">{message}</p>}
        </div>

        <button data-testid="profile-logout" onClick={onLogout} className="flex items-center gap-2 mx-auto mt-6 px-4 py-2 rounded-full border text-sm font-sans font-semibold bg-white" style={{ borderColor: tones.rose.deep, color: '#B04747' }}>
          <LogOut size={16} /> Sign out
        </button>
      </div>
    </div>
  );
}
