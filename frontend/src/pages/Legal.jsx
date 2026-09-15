import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../api';

export default function Legal() {
  const { key } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);

  useEffect(() => { api.legalGet(key).then(setData).catch(() => {}); }, [key]);

  if (!data) return <p className="text-mist text-center mt-12">Loading…</p>;

  return (
    <div className="max-w-3xl mx-auto anim-fade-up" data-testid="legal-page">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 mb-4 text-sm font-semibold text-mist hover:text-ink"><ArrowLeft className="w-4 h-4" />Back</button>
      <h1 className="font-display text-2xl font-bold mb-2" data-testid="legal-title">{data.title}</h1>
      <div className="h-1 w-16 bg-blush-deep rounded-full mb-6" />
      <div className="text-sm text-ink/70 leading-relaxed whitespace-pre-wrap" data-testid="legal-content">{data.content}</div>
    </div>
  );
}
