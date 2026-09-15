import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api, fullUrl } from '../api';
import { useAuth } from '../auth';

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { signedIn } = useAuth();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { api.storeProduct(id).then(r => setProduct(r.product)).catch(() => {}).finally(() => setLoading(false)); }, [id]);

  if (loading) return <p className="text-mist text-center mt-12">Loading…</p>;
  if (!product) return <p className="text-red-600 text-center mt-12">Product not found</p>;

  const buy = () => { if (!signedIn) navigate('/auth/signin'); else navigate(`/store/checkout/${id}`); };

  return (
    <div className="max-w-2xl mx-auto anim-fade-up" data-testid="product-detail">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 mb-4 text-sm font-semibold text-mist hover:text-ink" data-testid="product-back"><ArrowLeft className="w-4 h-4" />Back</button>
      {product.thumbnail_image_url && <img src={fullUrl(product.thumbnail_image_url)} alt="" className="w-full h-48 object-cover rounded-card mb-5" />}
      <h1 className="font-display text-2xl font-bold mb-2" data-testid="product-title">{product.title}</h1>
      <p className="text-sm text-mist mb-4">{product.description}</p>
      {product.content_type && <span className="inline-block px-3 py-1 rounded-full bg-sky-wash border border-sky-border text-xs font-bold mb-4">{product.content_type.toUpperCase()}</span>}

      {/* In-app player preview */}
      {product.digital_file_url && (product.content_type === 'audio' || product.content_type === 'video') && (
        <div className="mb-5" data-testid="product-player">
          {product.content_type === 'video' ? (
            <video controls className="w-full rounded-xl"><source src={fullUrl(product.digital_file_url)} /></video>
          ) : (
            <audio controls className="w-full"><source src={fullUrl(product.digital_file_url)} /></audio>
          )}
        </div>
      )}
      {product.digital_file_url && product.content_type === 'pdf' && (
        <iframe src={`https://docs.google.com/viewer?url=${encodeURIComponent(fullUrl(product.digital_file_url))}&embedded=true`} className="w-full h-96 rounded-xl border mb-5" title="PDF preview" data-testid="product-pdf" />
      )}

      <div className="flex items-center justify-between bg-butter-base border border-butter-deep rounded-card p-5">
        <div>
          <span className="font-extrabold text-2xl">{product.price_display}</span>
          <p className="text-[10px] text-mist mt-1">LM Plus members save 15% ✨</p>
        </div>
        <button onClick={buy} data-testid="product-buy-btn" className="px-6 py-3 rounded-full bg-butter-deep border border-butter-deep font-bold text-sm hover:bg-butter-base transition-colors">
          {signedIn ? 'Buy Now →' : 'Sign in to Buy'}
        </button>
      </div>
    </div>
  );
}
