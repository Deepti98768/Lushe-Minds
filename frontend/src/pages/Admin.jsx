import React, { useEffect, useState, useCallback } from 'react';
import { Link, Routes, Route, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Edit, Save } from 'lucide-react';
import { api, fullUrl } from '../api';
import { useAuth } from '../auth';

function Guard({ children }) {
  const { isAdmin, hydrated } = useAuth();
  if (!hydrated) return null;
  if (!isAdmin) return <div className="text-center py-12"><span className="text-4xl">🔒</span><p className="font-bold mt-3">Admin access only</p><p className="text-sm text-mist mt-1">This area is restricted to Deepthi.</p></div>;
  return children;
}

function AdminShell({ title, back, children }) {
  const navigate = useNavigate();
  return (
    <div className="anim-fade-up" data-testid="admin-panel">
      <button onClick={() => navigate(back || '/admin')} className="flex items-center gap-2 mb-4 text-sm font-semibold text-mist hover:text-ink"><ArrowLeft className="w-4 h-4" />Back</button>
      <h1 className="font-display text-xl font-bold mb-5">{title}</h1>
      {children}
    </div>
  );
}

/* ====== Admin Hub ====== */
function AdminHub() {
  const panels = [
    { to: '/admin/store-products', label: 'Store Products', emoji: '🛍️' },
    { to: '/admin/store-categories', label: 'Store Categories', emoji: '📁' },
    { to: '/admin/store-orders', label: 'Store Orders', emoji: '📦' },
    { to: '/admin/polls', label: 'Daily Polls', emoji: '📊' },
    { to: '/admin/reflections', label: 'Reflections', emoji: '✍️' },
    { to: '/admin/sos', label: 'SOS Scripts', emoji: '🆘' },
    { to: '/admin/age-guides', label: 'Age Guides', emoji: '🧩' },
    { to: '/admin/stress-check', label: 'Stress Check Qs', emoji: '🧸' },
    { to: '/admin/milestones', label: 'Milestones', emoji: '📈' },
    { to: '/admin/plus-categories', label: 'LM Plus Categories', emoji: '📚' },
    { to: '/admin/plus-content', label: 'LM Plus Content', emoji: '🌸' },
    { to: '/admin/legal', label: 'Legal Pages', emoji: '📜' },
  ];
  return (
    <div className="anim-fade-up" data-testid="admin-hub">
      <h1 className="font-display text-2xl font-bold tracking-wider mb-5">⚙️ Admin Hub</h1>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {panels.map(p => (
          <Link key={p.to} to={p.to} className="flex items-center gap-3 bg-white border border-lavender-border/40 rounded-xl p-4 hover:shadow-md transition-shadow" data-testid={`admin-link-${p.to.split('/').pop()}`}>
            <span className="text-2xl">{p.emoji}</span><span className="font-bold text-sm">{p.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

/* ====== Generic CRUD helpers ====== */
function CrudList({ title, loadFn, deleteFn, renderItem, createLink, emptyText = 'None yet.' }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(() => { setLoading(true); loadFn().then(setItems).catch(() => {}).finally(() => setLoading(false)); }, [loadFn]);
  useEffect(() => { load(); }, [load]);
  const del = async (id) => { if (!confirm('Delete?')) return; try { await deleteFn(id); load(); } catch {} };

  return (
    <AdminShell title={title}>
      {createLink && <Link to={createLink} className="inline-flex items-center gap-1 mb-4 px-3 py-1.5 rounded-full bg-mint-base border border-mint-deep text-xs font-bold hover:bg-mint-wash"><Plus className="w-3 h-3" />Add New</Link>}
      {loading ? <p className="text-mist text-sm">Loading…</p> : items.length === 0 ? <p className="text-mist text-sm italic">{emptyText}</p> : (
        <div className="space-y-2">{items.map(item => renderItem(item, () => del(item.id)))}</div>
      )}
    </AdminShell>
  );
}

/* ====== Store Products ====== */
function StoreProducts() {
  return <CrudList title="🛍️ Store Products" createLink="/admin/store-products/new"
    loadFn={() => api.storeProducts(false).then(r => r.products || [])}
    deleteFn={(id) => api.storeAdminDelete(id)}
    renderItem={(p, onDel) => (
      <div key={p.id} className="flex items-center gap-3 bg-white border border-butter-border/40 rounded-xl p-3" data-testid={`admin-product-${p.id}`}>
        <span className="text-xl">{p.emoji || '📦'}</span>
        <div className="flex-1 min-w-0"><p className="font-bold text-sm truncate">{p.title}</p><p className="text-[10px] text-mist">{p.price_display} · {p.is_active ? 'Active' : 'Inactive'}</p></div>
        <button onClick={onDel} className="text-rose-deep hover:text-red-700"><Trash2 className="w-4 h-4" /></button>
      </div>
    )} />;
}

function StoreProductForm() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ title: '', description: '', price_paise: 0, content_type: 'pdf', is_active: true, digital_file_url: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError(null);
    try { await api.storeAdminCreate(form); navigate('/admin/store-products'); } catch (e) { setError(e?.message); } finally { setBusy(false); }
  };

  const uploadFile = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    const fd = new FormData(); fd.append('file', file);
    try { const r = await api.storeAdminUploadFile(fd); set('digital_file_url', r.url || r.file_url); } catch {}
  };

  return (
    <AdminShell title="New Product" back="/admin/store-products">
      <form onSubmit={submit} className="space-y-4 max-w-lg">
        <input value={form.title} onChange={e => set('title', e.target.value)} placeholder="Title" required className="w-full border border-butter-border rounded-xl px-4 py-3 text-sm bg-cream-wash" />
        <textarea value={form.description} onChange={e => set('description', e.target.value)} placeholder="Description" className="w-full border border-butter-border rounded-xl px-4 py-3 text-sm bg-cream-wash" rows={3} />
        <div className="flex gap-3">
          <input type="number" value={form.price_paise} onChange={e => set('price_paise', Number(e.target.value))} placeholder="Price (paise)" className="flex-1 border border-butter-border rounded-xl px-4 py-3 text-sm bg-cream-wash" />
          <select value={form.content_type} onChange={e => set('content_type', e.target.value)} className="border border-butter-border rounded-xl px-4 py-3 text-sm bg-cream-wash">
            <option value="pdf">PDF</option><option value="audio">Audio</option><option value="video">Video</option><option value="text">Text</option>
          </select>
        </div>
        <div><label className="text-xs font-bold text-mist">Content File</label><input type="file" onChange={uploadFile} className="mt-1 text-sm" /></div>
        {form.digital_file_url && <p className="text-[10px] text-mist truncate">File: {form.digital_file_url}</p>}
        {error && <p className="text-xs text-red-600">{error}</p>}
        <button type="submit" disabled={busy} className="px-6 py-2.5 rounded-full bg-butter-deep font-bold text-sm disabled:opacity-50">{busy ? 'Creating…' : 'Create Product'}</button>
      </form>
    </AdminShell>
  );
}

/* Store Categories */
function StoreCategories() {
  const [name, setName] = useState(''); const [slug, setSlug] = useState(''); const [emoji, setEmoji] = useState('');
  const create = async () => { if (!name) return; await api.storeCatCreate({ name, slug: slug || name.toLowerCase().replace(/\s+/g, '-'), icon_emoji: emoji, is_active: true, sort_order: 0 }); setName(''); setSlug(''); setEmoji(''); window.location.reload(); };
  return <CrudList title="📁 Store Categories"
    loadFn={() => api.storeCategories(true).then(r => r.categories || [])}
    deleteFn={(id) => api.storeCatDelete(id)}
    renderItem={(c, onDel) => (
      <div key={c.id} className="flex items-center gap-3 bg-white border rounded-xl p-3"><span>{c.icon_emoji}</span><span className="font-bold text-sm flex-1">{c.name}</span><button onClick={onDel} className="text-rose-deep"><Trash2 className="w-4 h-4" /></button></div>
    )}>
    <div className="flex gap-2 mt-4"><input value={emoji} onChange={e=>setEmoji(e.target.value)} placeholder="Emoji" className="w-16 border rounded-xl px-2 py-2 text-sm bg-cream-wash" /><input value={name} onChange={e=>setName(e.target.value)} placeholder="Name" className="flex-1 border rounded-xl px-3 py-2 text-sm bg-cream-wash" /><button onClick={create} className="px-3 py-2 rounded-full bg-mint-deep text-xs font-bold">Add</button></div>
  </CrudList>;
}

/* Store Orders */
function StoreOrders() {
  return <CrudList title="📦 Store Orders"
    loadFn={() => api.storeAdminOrders().then(r => r.orders || [])}
    deleteFn={() => Promise.resolve()}
    renderItem={(o) => (
      <div key={o.id} className="bg-white border rounded-xl p-3"><p className="font-bold text-sm">{o.product_title} — {o.amount_display}</p><p className="text-xs text-mist">{o.status} · {o.user_email} · {new Date(o.created_at).toLocaleDateString()}</p></div>
    )} />;
}

/* Polls */
function Polls() {
  const [q, setQ] = useState(''); const [opts, setOpts] = useState('');
  const create = async () => { if (!q || !opts) return; const options = opts.split(',').map((t,i)=>({key:String(i),text:t.trim()})); await api.pollCreate({question:q,options,is_active:true}); setQ('');setOpts(''); window.location.reload(); };
  return <CrudList title="📊 Daily Polls" loadFn={() => api.pollsList().then(r => r.polls||[])} deleteFn={(id) => api.pollDelete(id)}
    renderItem={(p,onDel) => (<div key={p.id} className="flex items-center gap-3 bg-white border rounded-xl p-3"><div className="flex-1"><p className="font-bold text-sm">{p.question}</p><p className="text-[10px] text-mist">{p.options?.map(o=>o.text).join(', ')}</p></div><button onClick={onDel} className="text-rose-deep"><Trash2 className="w-4 h-4" /></button></div>)}>
    <div className="space-y-2 mt-4"><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Question" className="w-full border rounded-xl px-3 py-2 text-sm bg-cream-wash" /><input value={opts} onChange={e=>setOpts(e.target.value)} placeholder="Options (comma-separated)" className="w-full border rounded-xl px-3 py-2 text-sm bg-cream-wash" /><button onClick={create} className="px-4 py-2 rounded-full bg-sky-deep text-xs font-bold">Create Poll</button></div>
  </CrudList>;
}

/* Reflections */
function Reflections() {
  const [text, setText] = useState('');
  const create = async () => { if (!text) return; await api.reflectionCreate({prompt_text:text,is_active:true}); setText(''); window.location.reload(); };
  return <CrudList title="✍️ Reflections" loadFn={() => api.reflectionsList().then(r => r.prompts||[])} deleteFn={(id) => api.reflectionDelete(id)}
    renderItem={(p,onDel) => (<div key={p.id} className="flex items-center gap-3 bg-white border rounded-xl p-3"><p className="font-bold text-sm flex-1">{p.prompt_text}</p><button onClick={onDel} className="text-rose-deep"><Trash2 className="w-4 h-4" /></button></div>)}>
    <div className="flex gap-2 mt-4"><input value={text} onChange={e=>setText(e.target.value)} placeholder="Prompt text" className="flex-1 border rounded-xl px-3 py-2 text-sm bg-cream-wash" /><button onClick={create} className="px-3 py-2 rounded-full bg-lilac-deep text-xs font-bold">Add</button></div>
  </CrudList>;
}

/* SOS Scripts */
function SosAdmin() {
  const [title, setTitle] = useState(''); const [body, setBody] = useState('');
  const create = async () => { if (!title||!body) return; await api.sosCreate({title,body}); setTitle('');setBody(''); window.location.reload(); };
  return <CrudList title="🆘 SOS Scripts" loadFn={() => api.sosAdminList().then(r => r.scripts||[])} deleteFn={(id) => api.sosDelete(id)}
    renderItem={(s,onDel) => (<div key={s.id} className="flex items-center gap-3 bg-white border rounded-xl p-3"><div className="flex-1"><p className="font-bold text-sm">{s.title}</p></div><button onClick={onDel} className="text-rose-deep"><Trash2 className="w-4 h-4" /></button></div>)}>
    <div className="space-y-2 mt-4"><input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Title" className="w-full border rounded-xl px-3 py-2 text-sm bg-cream-wash" /><textarea value={body} onChange={e=>setBody(e.target.value)} placeholder="Script body" className="w-full border rounded-xl px-3 py-2 text-sm bg-cream-wash" rows={3} /><button onClick={create} className="px-4 py-2 rounded-full bg-rose-deep text-white text-xs font-bold">Add SOS Script</button></div>
  </CrudList>;
}

/* Age Guides */
function AgeGuidesAdmin() {
  return <CrudList title="🧩 Age Guides" loadFn={() => api.ageGuideAdminList().then(r => r.guides||[])} deleteFn={(id) => api.ageGuideDelete(id)}
    renderItem={(g,onDel) => (<div key={g.id} className="flex items-center gap-3 bg-white border rounded-xl p-3"><div className="flex-1"><p className="font-bold text-sm">{g.title}</p><p className="text-[10px] text-mist">{g.bracket}</p></div><button onClick={onDel} className="text-rose-deep"><Trash2 className="w-4 h-4" /></button></div>)} />;
}

/* Stress Check */
function StressCheckAdmin() {
  return <CrudList title="🧸 Stress Check Questions" loadFn={() => api.stressCheckAdminList().then(r => r.questions||[])} deleteFn={(id) => api.stressCheckDelete(id)}
    renderItem={(q,onDel) => (<div key={q.id} className="flex items-center gap-3 bg-white border rounded-xl p-3"><p className="font-bold text-sm flex-1">{q.text}</p><span className="text-[10px] text-mist">{q.is_reversed?'Reversed':''}</span><button onClick={onDel} className="text-rose-deep"><Trash2 className="w-4 h-4" /></button></div>)} />;
}

/* Milestones */
function MilestonesAdmin() {
  return <CrudList title="📈 Milestones" loadFn={() => api.milestonesAdminList().then(r => r.milestones||[])} deleteFn={(id) => api.milestoneDelete(id)}
    renderItem={(m,onDel) => (<div key={m.id} className="flex items-center gap-3 bg-white border rounded-xl p-3"><div className="flex-1"><p className="font-bold text-sm">{m.title}</p><p className="text-[10px] text-mist">{m.bracket} · {m.category}</p></div><button onClick={onDel} className="text-rose-deep"><Trash2 className="w-4 h-4" /></button></div>)} />;
}

/* LM Plus Categories */
function PlusCategoriesAdmin() {
  const [name, setName] = useState(''); const [emoji, setEmoji] = useState('');
  const create = async () => { if (!name) return; await api.lmPlusCatCreate({name,icon_emoji:emoji,is_active:true}); setName('');setEmoji(''); window.location.reload(); };
  return <CrudList title="📚 LM Plus Categories" loadFn={() => api.lmPlusCategories().then(r => r.categories||[])} deleteFn={(id) => api.lmPlusCatDelete(id)}
    renderItem={(c,onDel) => (<div key={c.id} className="flex items-center gap-3 bg-white border rounded-xl p-3"><span>{c.icon_emoji}</span><div className="flex-1"><p className="font-bold text-sm">{c.name}</p><p className="text-[10px] text-mist">{c.parent_id?'Sub':'Root'} · {c.item_count??0} items</p></div><button onClick={onDel} className="text-rose-deep"><Trash2 className="w-4 h-4" /></button></div>)}>
    <div className="flex gap-2 mt-4"><input value={emoji} onChange={e=>setEmoji(e.target.value)} placeholder="Emoji" className="w-16 border rounded-xl px-2 py-2 text-sm bg-cream-wash" /><input value={name} onChange={e=>setName(e.target.value)} placeholder="Name" className="flex-1 border rounded-xl px-3 py-2 text-sm bg-cream-wash" /><button onClick={create} className="px-3 py-2 rounded-full bg-lilac-deep text-xs font-bold">Add</button></div>
  </CrudList>;
}

/* LM Plus Content */
function PlusContentAdmin() {
  return <CrudList title="🌸 LM Plus Content" loadFn={() => api.lmPlusContent().then(r => r.items||[])} deleteFn={(id) => api.lmPlusContentDelete(id)}
    renderItem={(i,onDel) => (<div key={i.id} className="flex items-center gap-3 bg-white border rounded-xl p-3"><div className="flex-1"><p className="font-bold text-sm">{i.title}</p><p className="text-[10px] text-mist">{i.content_type} · {i.is_premium?'Premium':'Free'}</p></div><button onClick={onDel} className="text-rose-deep"><Trash2 className="w-4 h-4" /></button></div>)} />;
}

/* Legal Admin */
function LegalAdmin() {
  const [key, setKey] = useState('privacy');
  const [data, setData] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { api.legalGet(key).then(setData).catch(() => {}); }, [key]);
  const save = async () => { setSaving(true); try { await api.legalPut(key, data); } catch {} finally { setSaving(false); } };

  return (
    <AdminShell title="📜 Legal Pages">
      <div className="flex gap-2 mb-4">
        {['privacy','terms','refund'].map(k => (
          <button key={k} onClick={() => setKey(k)} className={`px-3 py-1.5 rounded-full border text-xs font-bold ${key===k?'bg-lavender-deep border-lavender-deep':'bg-white border-lavender-border hover:bg-lavender-wash'}`}>{k}</button>
        ))}
      </div>
      {data && (
        <div className="space-y-3">
          <input value={data.title||''} onChange={e => setData(p=>({...p,title:e.target.value}))} className="w-full border rounded-xl px-4 py-3 text-sm bg-cream-wash font-bold" />
          <textarea value={data.content||''} onChange={e => setData(p=>({...p,content:e.target.value}))} className="w-full border rounded-xl px-4 py-3 text-sm bg-cream-wash min-h-[300px]" />
          <button onClick={save} disabled={saving} className="px-6 py-2.5 rounded-full bg-lavender-deep font-bold text-sm disabled:opacity-50">{saving?'Saving…':'Save'}</button>
        </div>
      )}
    </AdminShell>
  );
}

/* Main Admin Router */
export default function Admin() {
  return (
    <Guard>
      <Routes>
        <Route index element={<AdminHub />} />
        <Route path="store-products" element={<StoreProducts />} />
        <Route path="store-products/new" element={<StoreProductForm />} />
        <Route path="store-categories" element={<StoreCategories />} />
        <Route path="store-orders" element={<StoreOrders />} />
        <Route path="polls" element={<Polls />} />
        <Route path="reflections" element={<Reflections />} />
        <Route path="sos" element={<SosAdmin />} />
        <Route path="age-guides" element={<AgeGuidesAdmin />} />
        <Route path="stress-check" element={<StressCheckAdmin />} />
        <Route path="milestones" element={<MilestonesAdmin />} />
        <Route path="plus-categories" element={<PlusCategoriesAdmin />} />
        <Route path="plus-content" element={<PlusContentAdmin />} />
        <Route path="legal" element={<LegalAdmin />} />
      </Routes>
    </Guard>
  );
}
