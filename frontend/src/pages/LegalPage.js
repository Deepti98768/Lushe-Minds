import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft } from 'lucide-react';

const TITLES = { privacy: 'Privacy Policy', terms: 'Terms of Service', refund: 'Refund Policy' };

export default function LegalPage() {
  const { key } = useParams();
  const navigate = useNavigate();
  const [html, setHtml] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const r = await api.legalGet(key);
        setHtml(r.html_content || r.content || r.body || '');
      } catch {}
      setLoading(false);
    })();
  }, [key]);

  return (
    <div className="min-h-screen" style={{ backgroundColor: tones.cream.wash }} data-testid="legal-screen">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm font-sans font-semibold mb-4" style={{ color: colors.ink }} data-testid="legal-back">
          <ArrowLeft size={16} /> Back
        </button>
        <h1 className="font-serif font-bold text-2xl mb-4" style={{ color: colors.ink }}>{TITLES[key] || key}</h1>
        {loading ? (
          <div className="flex justify-center py-6">
            <div className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: colors.mist }} />
          </div>
        ) : html ? (
          <div className="prose prose-sm max-w-none font-serif" style={{ color: colors.ink }} dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <p className="text-sm font-serif" style={{ color: colors.mist }}>Content not available yet.</p>
        )}
      </div>
    </div>
  );
}
