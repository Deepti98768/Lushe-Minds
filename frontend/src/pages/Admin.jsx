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

/* LM Plus Categories - Full Nested Tree with Edit Modal */
function PlusCategoriesAdmin() {
  const [cats, setCats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.lmPlusAdminCategories();
      setCats(r.categories || []);
    } catch { setCats([]); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const rootCats = (cats || []).filter(c => !c.parent_id);
  const childrenOf = (pid) => (cats || []).filter(c => c.parent_id === pid);

  const openCreate = (parentId = null) => {
    setForm({ name: '', description: '', icon_emoji: '🌸', parent_id: parentId, order: ((cats?.length ?? 0) * 10) + 10, is_active: true });
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (c) => {
    setForm({ ...c, editingId: c.id });
    setError(null);
    setModalOpen(true);
  };

  const save = async () => {
    if (!(form.name || '').trim()) { setError('Name is required'); return; }
    setBusy(true); setError(null);
    try {
      const body = { name: (form.name || '').trim(), description: (form.description || '').trim(), icon_emoji: (form.icon_emoji || '🌸').trim(), parent_id: form.parent_id || null, order: form.order ?? 100, is_active: form.is_active ?? true };
      if (form.editingId) await api.lmPlusAdminCatUpdate(form.editingId, body);
      else await api.lmPlusAdminCatCreate(body);
      setModalOpen(false);
      await load();
    } catch (e) { setError(e?.message || 'Save failed'); }
    finally { setBusy(false); }
  };

  const remove = async (c) => {
    if (!confirm(`Delete "${c.name}"? Sub-categories will be deactivated.`)) return;
    try { await api.lmPlusAdminCatDelete(c.id); await load(); } catch {}
  };

  return (
    <AdminShell title="📚 LM Plus Categories">
      <div className="flex items-center gap-3 mb-4">
        <button onClick={() => openCreate(null)} data-testid="lmplus-cat-add-root" className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-lilac-deep border border-lilac-deep text-xs font-bold hover:brightness-95">
          <Plus className="w-3 h-3" />Add Root Category
        </button>
        <Link to="/admin/plus-content" className="text-xs font-bold text-mist hover:text-ink">📚 Manage Content →</Link>
      </div>

      <p className="text-xs font-bold text-mist mb-2">All categories ({cats?.length ?? 0})</p>

      {loading ? <p className="text-mist text-sm">Loading…</p> : !cats || cats.length === 0 ? (
        <div className="text-center py-8 bg-white rounded-card border">
          <p className="text-mist text-sm">No categories yet.</p>
          <button onClick={() => openCreate(null)} data-testid="lmplus-cat-add-first" className="mt-3 px-4 py-2 rounded-full bg-lilac-deep text-xs font-bold">+ Add your first category</button>
        </div>
      ) : (
        <div className="space-y-1.5">
          {rootCats.map(c => (
            <div key={c.id}>
              <CatRow c={c} onEdit={openEdit} onDelete={remove} onAddChild={() => openCreate(c.id)} />
              {childrenOf(c.id).map(child => (
                <div key={child.id} className="ml-8">
                  <CatRow c={child} onEdit={openEdit} onDelete={remove} isChild />
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Edit/Create Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center" onClick={() => setModalOpen(false)}>
          <div className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl p-6 space-y-3 anim-fade-up" data-testid="cat-form-modal" onClick={e => e.stopPropagation()}>
            <h2 className="font-extrabold text-lg">{form.editingId ? 'Edit category' : 'New category'}</h2>
            <label className="block"><span className="text-[10px] font-bold tracking-wider text-mist uppercase">Name</span>
              <input value={form.name || ''} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} data-testid="cat-form-name" placeholder="e.g. Meditations" className="mt-1 w-full border border-butter-border rounded-xl px-3 py-2.5 text-sm bg-cream-wash focus:outline-none focus:ring-2 focus:ring-lilac-deep" />
            </label>
            <label className="block"><span className="text-[10px] font-bold tracking-wider text-mist uppercase">Icon emoji</span>
              <input value={form.icon_emoji || ''} onChange={e => setForm(f => ({ ...f, icon_emoji: e.target.value }))} data-testid="cat-form-emoji" placeholder="🌸" maxLength={4} className="mt-1 w-20 border border-butter-border rounded-xl px-3 py-2.5 text-lg bg-cream-wash focus:outline-none focus:ring-2 focus:ring-lilac-deep" />
            </label>
            <label className="block"><span className="text-[10px] font-bold tracking-wider text-mist uppercase">Description</span>
              <textarea value={form.description || ''} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} data-testid="cat-form-desc" placeholder="Short description" rows={2} className="mt-1 w-full border border-butter-border rounded-xl px-3 py-2.5 text-sm bg-cream-wash resize-none focus:outline-none focus:ring-2 focus:ring-lilac-deep" />
            </label>
            <label className="block"><span className="text-[10px] font-bold tracking-wider text-mist uppercase">Order (lower = higher up)</span>
              <input type="number" value={form.order ?? 100} onChange={e => setForm(f => ({ ...f, order: parseInt(e.target.value, 10) || 0 }))} data-testid="cat-form-order" className="mt-1 w-24 border border-butter-border rounded-xl px-3 py-2.5 text-sm bg-cream-wash focus:outline-none focus:ring-2 focus:ring-lilac-deep" />
            </label>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold tracking-wider text-mist uppercase">Active</span>
              <button onClick={() => setForm(f => ({ ...f, is_active: !f.is_active }))} data-testid="cat-form-active"
                className={`w-10 h-5 rounded-full transition-colors ${form.is_active ? 'bg-lilac-deep' : 'bg-gray-300'} relative`}>
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${form.is_active ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </button>
            </div>
            <p className="text-[10px] text-mist italic">{form.parent_id ? 'Sub-category of parent.' : 'Top-level category.'}</p>
            {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
            <div className="flex gap-2 pt-2">
              <button onClick={() => setModalOpen(false)} data-testid="cat-form-cancel" className="px-4 py-2.5 rounded-full border border-gray-300 text-sm font-semibold">Cancel</button>
              <button onClick={save} disabled={busy} data-testid="cat-form-save" className="flex-1 py-2.5 rounded-full bg-lilac-deep font-bold text-sm disabled:opacity-50">{busy ? 'Saving…' : form.editingId ? 'Save' : 'Create'}</button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}

function CatRow({ c, onEdit, onDelete, onAddChild, isChild }) {
  return (
    <div data-testid={`cat-row-${c.id}`} className={`flex items-center gap-2 p-2.5 rounded-xl border mb-1 ${!c.is_active ? 'opacity-50' : ''} ${isChild ? 'bg-lavender-wash border-lavender-border' : 'bg-white border-lilac-border'}`}>
      <span className="text-xl">{c.icon_emoji}</span>
      <div className="flex-1 min-w-0">
        <p className="font-extrabold text-sm truncate">{c.name}{!c.is_active ? ' · (deleted)' : ''}</p>
        <p className="text-[10px] text-mist truncate">{c.description || `${c.item_count ?? 0} items · order ${c.order}`}</p>
      </div>
      {c.is_active && (
        <>
          {onAddChild && <button onClick={onAddChild} data-testid={`cat-add-child-${c.id}`} className="w-7 h-7 rounded-full bg-sage-base border border-sage-deep flex items-center justify-center hover:bg-sage-deep transition-colors"><Plus className="w-3 h-3" /></button>}
          <button onClick={() => onEdit(c)} data-testid={`cat-edit-${c.id}`} className="w-7 h-7 rounded-full bg-white border border-lilac-border flex items-center justify-center hover:bg-lilac-wash"><Edit className="w-3 h-3" /></button>
          <button onClick={() => onDelete(c)} data-testid={`cat-delete-${c.id}`} className="w-7 h-7 rounded-full bg-[#F6C8D0] border border-rose-deep flex items-center justify-center hover:bg-rose-deep"><Trash2 className="w-3 h-3" /></button>
        </>
      )}
    </div>
  );
}

/* LM Plus Content - Full Admin with Filters, Form Modal, Upload */
const CONTENT_TYPES = [
  { key: 'text', emoji: '📄', label: 'Text' },
  { key: 'video', emoji: '🎥', label: 'Video' },
  { key: 'audio', emoji: '🎧', label: 'Audio' },
  { key: 'pdf', emoji: '📑', label: 'PDF' },
];

function PlusContentAdmin() {
  const [items, setItems] = useState(null);
  const [cats, setCats] = useState([]);
  const [filterCat, setFilterCat] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({});
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, contentRes] = await Promise.all([
        api.lmPlusAdminCategories().catch(() => ({ categories: [] })),
        api.lmPlusAdminContentList(filterCat).catch(() => ({ items: [] })),
      ]);
      setCats((catRes.categories || []).filter(c => c.is_active));
      setItems(contentRes.items || []);
    } catch {} finally { setLoading(false); }
  }, [filterCat]);

  useEffect(() => { load(); }, [load]);

  const catName = (id) => cats.find(c => c.id === id)?.name || 'Unknown';

  const openCreate = () => {
    setForm({ title: '', description: '', category_id: filterCat || (cats[0]?.id ?? ''), content_type: 'text', source_type: 'external', is_premium: true, order: 100, is_active: true, body_text: '', external_url: '', thumbnail_url: '' });
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (it) => {
    setForm({ ...it, editingId: it.id });
    setError(null);
    setModalOpen(true);
  };

  const uploadFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) { setError('File too large (max 50 MB). Use External URL for larger files.'); return; }
    const allowed = { video: ['video/'], audio: ['audio/'], pdf: ['application/pdf'] };
    const types = allowed[form.content_type] || [];
    if (types.length > 0 && !types.some(t => file.type.startsWith(t))) { setError(`Invalid file type for ${form.content_type}. Expected: ${types.join(', ')}`); return; }
    setUploading(true); setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('content_type', form.content_type);
      const r = await api.lmPlusAdminUpload(fd);
      setForm(f => ({ ...f, file_url: r.file_url || r.url, file_size_bytes: r.file_size_bytes }));
    } catch (e) { setError(e?.message || 'Upload failed'); }
    finally { setUploading(false); }
  };

  const save = async () => {
    if (!(form.title || '').trim()) { setError('Title is required'); return; }
    if (!form.category_id) { setError('Category is required'); return; }
    if (form.content_type === 'text' && !(form.body_text || '').trim()) { setError('Body text is required for text content'); return; }
    if (form.content_type !== 'text' && form.source_type === 'upload' && !form.file_url) { setError('Please upload a file first'); return; }
    if (form.content_type !== 'text' && form.source_type === 'external' && !(form.external_url || '').trim()) { setError('External URL is required'); return; }
    setBusy(true); setError(null);
    try {
      const body = {
        title: (form.title || '').trim(), description: (form.description || '').trim(),
        category_id: form.category_id, content_type: form.content_type,
        source_type: form.content_type === 'text' ? 'external' : form.source_type,
        file_url: form.file_url || null, external_url: form.external_url || null,
        body_text: form.body_text || null, thumbnail_url: form.thumbnail_url || null,
        duration_seconds: form.duration_seconds ?? null, file_size_bytes: form.file_size_bytes ?? null,
        is_premium: form.is_premium ?? true, order: form.order ?? 100, is_active: form.is_active ?? true,
      };
      if (form.editingId) await api.lmPlusAdminContentUpdate(form.editingId, body);
      else await api.lmPlusAdminContentCreate(body);
      setModalOpen(false);
      await load();
    } catch (e) { setError(e?.message || 'Save failed'); }
    finally { setBusy(false); }
  };

  const remove = async (it) => {
    if (!confirm(`Delete "${it.title}"?`)) return;
    try { await api.lmPlusAdminContentDelete(it.id); await load(); } catch {}
  };

  return (
    <AdminShell title="🌸 LM Plus Content">
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <button onClick={openCreate} disabled={cats.length === 0} data-testid="lmplus-content-add" className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-lilac-deep border border-lilac-deep text-xs font-bold hover:brightness-95 disabled:opacity-40">
          <Plus className="w-3 h-3" />Add Content
        </button>
        {cats.length === 0 ? (
          <Link to="/admin/plus-categories" className="text-xs font-bold text-red-500">⚠️ Create a category first →</Link>
        ) : (
          <Link to="/admin/plus-categories" data-testid="lmplus-jump-cats" className="text-xs font-bold text-mist hover:text-ink">🗂️ Manage Categories →</Link>
        )}
      </div>

      {/* Category filter chips */}
      <p className="text-[10px] font-bold tracking-wider text-mist uppercase mb-1.5">Filter by category</p>
      <div className="flex gap-1.5 flex-wrap mb-4">
        <button onClick={() => setFilterCat(null)} className={`px-3 py-1.5 rounded-full border text-[11px] font-semibold ${filterCat === null ? 'bg-lilac-deep border-lilac-deep' : 'bg-white border-lilac-border hover:bg-lilac-wash'}`}>All</button>
        {cats.map(c => (
          <button key={c.id} onClick={() => setFilterCat(c.id)} data-testid={`filter-cat-${c.id}`}
            className={`px-3 py-1.5 rounded-full border text-[11px] font-semibold ${filterCat === c.id ? 'bg-lilac-deep border-lilac-deep' : 'bg-white border-lilac-border hover:bg-lilac-wash'}`}>
            {c.icon_emoji} {c.name}
          </button>
        ))}
      </div>

      <p className="text-xs font-bold text-mist mb-2">Content ({items?.length ?? 0})</p>

      {loading ? <p className="text-mist text-sm">Loading…</p> : !items || items.length === 0 ? (
        <p className="text-mist text-sm italic text-center py-4">No content yet. Tap + to add.</p>
      ) : (
        <div className="space-y-1.5">
          {items.map(it => {
            const meta = CONTENT_TYPES.find(t => t.key === it.content_type);
            return (
              <div key={it.id} data-testid={`content-row-${it.id}`} className={`flex items-center gap-2.5 bg-white border border-lilac-border rounded-xl p-2.5 ${!it.is_active ? 'opacity-50' : ''}`}>
                <div className="w-10 h-10 rounded-lg bg-lilac-wash border border-lilac-border flex items-center justify-center text-lg shrink-0">{meta?.emoji || '📄'}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex gap-1.5 items-center flex-wrap">
                    <span className="px-2 py-0.5 rounded-full bg-lilac-base border border-lilac-deep text-[10px] font-bold">{meta?.label}</span>
                    {it.is_premium ? <span className="text-[10px] font-bold text-[#7A3E52]">🔒 Premium</span> : <span className="text-[10px] font-bold text-[#5A7A3E]">🌸 Free</span>}
                  </div>
                  <p className="font-extrabold text-sm truncate mt-0.5">{it.title}</p>
                  <p className="text-[10px] text-mist">{catName(it.category_id)}</p>
                </div>
                {it.is_active && (
                  <>
                    <button onClick={() => openEdit(it)} data-testid={`content-edit-${it.id}`} className="w-7 h-7 rounded-full bg-white border border-lilac-border flex items-center justify-center hover:bg-lilac-wash"><Edit className="w-3 h-3" /></button>
                    <button onClick={() => remove(it)} data-testid={`content-delete-${it.id}`} className="w-7 h-7 rounded-full bg-[#F6C8D0] border border-rose-deep flex items-center justify-center hover:bg-rose-deep"><Trash2 className="w-3 h-3" /></button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Content Form Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center" onClick={() => setModalOpen(false)}>
          <div className="bg-white w-full max-w-lg rounded-t-2xl sm:rounded-2xl p-6 max-h-[90vh] overflow-y-auto anim-fade-up" data-testid="content-form-modal" onClick={e => e.stopPropagation()}>
            <h2 className="font-extrabold text-lg mb-3">{form.editingId ? 'Edit content' : 'New content'}</h2>

            <label className="block mb-2"><span className="text-[10px] font-bold tracking-wider text-mist uppercase">Title</span>
              <input value={form.title || ''} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} data-testid="ct-form-title" placeholder="e.g. 5-Minute Calm Breath" className="mt-1 w-full border border-butter-border rounded-xl px-3 py-2.5 text-sm bg-cream-wash focus:outline-none focus:ring-2 focus:ring-lilac-deep" />
            </label>

            <label className="block mb-2"><span className="text-[10px] font-bold tracking-wider text-mist uppercase">Description</span>
              <textarea value={form.description || ''} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} data-testid="ct-form-desc" placeholder="Short summary" rows={2} className="mt-1 w-full border border-butter-border rounded-xl px-3 py-2.5 text-sm bg-cream-wash resize-none focus:outline-none focus:ring-2 focus:ring-lilac-deep" />
            </label>

            <div className="mb-2">
              <span className="text-[10px] font-bold tracking-wider text-mist uppercase">Category</span>
              <div className="flex gap-1.5 flex-wrap mt-1">
                {cats.map(c => (
                  <button key={c.id} onClick={() => setForm(f => ({ ...f, category_id: c.id }))} data-testid={`ct-form-cat-${c.id}`}
                    className={`px-2.5 py-1.5 rounded-full border text-[11px] font-semibold ${form.category_id === c.id ? 'bg-lilac-deep border-lilac-deep' : 'bg-white border-lilac-border hover:bg-lilac-wash'}`}>
                    {c.icon_emoji} {c.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-2">
              <span className="text-[10px] font-bold tracking-wider text-mist uppercase">Content type</span>
              <div className="flex gap-1.5 flex-wrap mt-1">
                {CONTENT_TYPES.map(t => (
                  <button key={t.key} onClick={() => setForm(f => ({ ...f, content_type: t.key, source_type: t.key === 'text' ? 'external' : (f.source_type || 'external') }))} data-testid={`ct-form-type-${t.key}`}
                    className={`px-2.5 py-1.5 rounded-full border text-[11px] font-semibold ${form.content_type === t.key ? 'bg-lilac-deep border-lilac-deep' : 'bg-white border-lilac-border hover:bg-lilac-wash'}`}>
                    {t.emoji} {t.label}
                  </button>
                ))}
              </div>
            </div>

            {form.content_type === 'text' ? (
              <label className="block mb-2"><span className="text-[10px] font-bold tracking-wider text-mist uppercase">Body text</span>
                <textarea value={form.body_text || ''} onChange={e => setForm(f => ({ ...f, body_text: e.target.value }))} data-testid="ct-form-body" placeholder="Paste article body here…" rows={6} className="mt-1 w-full border border-butter-border rounded-xl px-3 py-2.5 text-sm bg-cream-wash resize-y focus:outline-none focus:ring-2 focus:ring-lilac-deep" />
              </label>
            ) : (
              <>
                <div className="mb-2">
                  <span className="text-[10px] font-bold tracking-wider text-mist uppercase">Source</span>
                  <div className="flex gap-1.5 mt-1">
                    {['upload', 'external'].map(s => (
                      <button key={s} onClick={() => setForm(f => ({ ...f, source_type: s }))} data-testid={`ct-form-source-${s}`}
                        className={`px-2.5 py-1.5 rounded-full border text-[11px] font-semibold ${form.source_type === s ? 'bg-lilac-deep border-lilac-deep' : 'bg-white border-lilac-border hover:bg-lilac-wash'}`}>
                        {s === 'upload' ? '📤 Upload (≤50MB)' : '🔗 External URL'}
                      </button>
                    ))}
                  </div>
                </div>

                {form.source_type === 'upload' ? (
                  <div className="mb-2">
                    <input type="file" onChange={uploadFile} disabled={uploading} data-testid="ct-form-pick"
                      accept={form.content_type === 'video' ? 'video/*' : form.content_type === 'audio' ? 'audio/*' : 'application/pdf'}
                      className="text-sm" />
                    {uploading && <p className="text-xs text-mist mt-1">Uploading…</p>}
                    {form.file_url && <p className="text-[10px] text-mist mt-1 truncate">✓ {form.file_url}</p>}
                  </div>
                ) : (
                  <label className="block mb-2"><span className="text-[10px] font-bold tracking-wider text-mist uppercase">External URL</span>
                    <input value={form.external_url || ''} onChange={e => setForm(f => ({ ...f, external_url: e.target.value }))} data-testid="ct-form-external"
                      placeholder={form.content_type === 'video' ? 'YouTube/Vimeo/MP4 URL' : form.content_type === 'audio' ? 'SoundCloud/MP3 URL' : 'PDF URL'}
                      className="mt-1 w-full border border-butter-border rounded-xl px-3 py-2.5 text-sm bg-cream-wash focus:outline-none focus:ring-2 focus:ring-lilac-deep" />
                  </label>
                )}
              </>
            )}

            <label className="block mb-2"><span className="text-[10px] font-bold tracking-wider text-mist uppercase">Thumbnail URL (optional)</span>
              <input value={form.thumbnail_url || ''} onChange={e => setForm(f => ({ ...f, thumbnail_url: e.target.value }))} data-testid="ct-form-thumb" placeholder="https://…" className="mt-1 w-full border border-butter-border rounded-xl px-3 py-2.5 text-sm bg-cream-wash focus:outline-none focus:ring-2 focus:ring-lilac-deep" />
            </label>

            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold tracking-wider text-mist uppercase">Premium (LM Plus only)</span>
              <button onClick={() => setForm(f => ({ ...f, is_premium: !f.is_premium }))} data-testid="ct-form-premium"
                className={`w-10 h-5 rounded-full transition-colors ${form.is_premium ? 'bg-lilac-deep' : 'bg-gray-300'} relative`}>
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${form.is_premium ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </button>
            </div>

            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold tracking-wider text-mist uppercase">Active</span>
              <button onClick={() => setForm(f => ({ ...f, is_active: !f.is_active }))} data-testid="ct-form-active"
                className={`w-10 h-5 rounded-full transition-colors ${form.is_active ? 'bg-lilac-deep' : 'bg-gray-300'} relative`}>
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${form.is_active ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </button>
            </div>

            {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
            <div className="flex gap-2 pt-2">
              <button onClick={() => setModalOpen(false)} data-testid="ct-form-cancel" className="px-4 py-2.5 rounded-full border border-gray-300 text-sm font-semibold">Cancel</button>
              <button onClick={save} disabled={busy} data-testid="ct-form-save" className="flex-1 py-2.5 rounded-full bg-lilac-deep font-bold text-sm disabled:opacity-50">{busy ? 'Saving…' : form.editingId ? 'Save' : 'Create'}</button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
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
