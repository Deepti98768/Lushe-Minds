import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft } from 'lucide-react';

const TITLES = { privacy: 'Privacy Policy', terms: 'Terms of Service', refund: 'Refund Policy' };

export default function LegalPage() {
  const { key } = useParams();
  const navigate = useNavigate();
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const r = await api.legalGet(key);
        setDoc(r);
      } catch (e) {
        setError(e?.message ?? 'Could not load document.');
      } finally {
        setLoading(false);
      }
    })();
  }, [key]);

  const title = doc?.title || TITLES[key] || key;
  const content = doc?.content || '';

  return (
    <div className="min-h-screen" style={{ backgroundColor: tones.cream.wash }} data-testid="legal-screen">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <button onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-sm font-sans font-semibold mb-4 hover:underline focus:outline-none focus:ring-2 rounded"
          style={{ color: colors.ink }} data-testid="legal-back">
          <ArrowLeft size={16} /> Back
        </button>

        <h1 className="font-serif font-bold text-2xl mb-2" style={{ color: colors.ink }} data-testid="legal-title">
          {title}
        </h1>

        {doc?.updated_at && (
          <p className="text-xs font-sans mb-4" style={{ color: colors.mist }} data-testid="legal-updated">
            Last updated: {new Date(doc.updated_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        )}

        {loading ? (
          <div className="flex justify-center py-10">
            <div className="w-6 h-6 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: colors.mist }} />
          </div>
        ) : error ? (
          <div className="rounded-2xl border p-6 text-center" style={{ backgroundColor: tones.rose.wash, borderColor: tones.rose.border }}>
            <p className="text-sm font-sans font-semibold" style={{ color: '#B04747' }} data-testid="legal-error">{error}</p>
          </div>
        ) : content ? (
          <div className="rounded-3xl border p-6 shadow-sm bg-white" style={{ borderColor: tones.cream.border }} data-testid="legal-content">
            {content.split('\n').map((line, i) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={i} className="h-3" />;
              // Section headers (numbered like "1. ", "2. " etc.)
              if (/^\d+\.\s/.test(trimmed)) {
                return (
                  <h2 key={i} className="font-serif font-bold text-lg mt-6 mb-2" style={{ color: colors.ink }}>
                    {trimmed}
                  </h2>
                );
              }
              // Sub-headers (Title Case lines that are short, or all-caps)
              if (trimmed.length < 80 && /^[A-Z]/.test(trimmed) && trimmed.endsWith(':')) {
                return (
                  <h3 key={i} className="font-serif font-bold text-base mt-4 mb-1" style={{ color: colors.ink }}>
                    {trimmed}
                  </h3>
                );
              }
              return (
                <p key={i} className="text-sm font-serif leading-relaxed mb-2" style={{ color: colors.ink }}>
                  {trimmed}
                </p>
              );
            })}
          </div>
        ) : (
          <p className="text-sm font-serif" style={{ color: colors.mist }}>Content not available yet.</p>
        )}

        {/* Quick links to other legal pages */}
        <div className="flex items-center justify-center gap-4 mt-8">
          {Object.entries(TITLES).filter(([k]) => k !== key).map(([k, label]) => (
            <Link key={k} to={`/legal/${k}`} className="text-xs font-sans underline" style={{ color: colors.mist }} data-testid={`legal-link-${k}`}>
              {label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
