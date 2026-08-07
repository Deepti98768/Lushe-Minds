import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api, fullImageUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft, ShoppingCart, Play, FileText as FileIcon } from 'lucide-react';

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { signedIn } = useAuth();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState(false);
  const [error, setError] = useState(null);
  const [streamUrl, setStreamUrl] = useState(null);
  const [playerOpen, setPlayerOpen] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const r = await api.storeProduct(id);
        setProduct(r.product);
      } catch (e) {
        setError(e?.message ?? 'Could not load product.');
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const handleBuy = useCallback(async () => {
    if (!signedIn) { navigate('/auth/signin'); return; }
    setBuying(true); setError(null);
    try {
      const r = await api.storeCreateOrder(id);
      const rpInfo = r.razorpay;
      if (rpInfo.is_dev_mode) {
        await api.storeVerifyOrder(r.order.id, {
          razorpay_order_id: rpInfo.order_id,
          razorpay_payment_id: `pay_dev_${Date.now()}`,
          razorpay_signature: 'dev_success',
        });
        navigate('/store/orders');
      } else {
        setError('Payment gateway integration coming soon.');
      }
    } catch (e) { setError(e?.message ?? 'Purchase failed.'); }
    finally { setBuying(false); }
  }, [id, signedIn, navigate]);

  const openPlayer = useCallback(async () => {
    try {
      const r = await api.storeProduct(id);
      const p = r.product;
      const url = p.content_url ? fullImageUrl(p.content_url) : null;
      if (url) { setStreamUrl(url); setPlayerOpen(true); }
    } catch {}
  }, [id]);

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: tones.butter.wash }}>
      <div className="w-6 h-6 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: colors.mist }} />
    </div>
  );

  const ct = product?.content_type;
  const hasContent = !!product?.content_url;

  return (
    <div className="min-h-screen" style={{ backgroundColor: tones.butter.wash }} data-testid="product-detail-screen">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <button onClick={() => navigate('/store')} className="flex items-center gap-2 text-sm font-sans font-semibold mb-4 hover:underline" style={{ color: colors.ink }} data-testid="product-back">
          <ArrowLeft size={16} /> Back to Store
        </button>

        {product ? (
          <>
            <div className="rounded-3xl border p-6 shadow-sm" style={{ backgroundColor: tones.butter.base, borderColor: tones.butter.deep }} data-testid={`product-${product.id}`}>
              {product.image_urls?.length > 0 && (
                <div className="flex gap-2 overflow-x-auto mb-4 pb-2">
                  {product.image_urls.map((url, i) => (
                    <img key={i} src={fullImageUrl(url)} alt={`${product.title} ${i + 1}`} className="h-48 rounded-2xl object-cover" />
                  ))}
                </div>
              )}
              {!product.image_urls?.length && product.thumbnail_image_url && (
                <img src={fullImageUrl(product.thumbnail_image_url)} alt={product.title} className="w-full h-48 rounded-2xl object-cover mb-4" />
              )}

              <h1 className="font-serif font-bold text-2xl" style={{ color: colors.ink }} data-testid="product-title">{product.title}</h1>
              <p className="text-sm font-serif mt-2 leading-relaxed opacity-80" style={{ color: colors.ink }} data-testid="product-desc">{product.description}</p>

              <div className="flex items-center justify-between mt-6 flex-wrap gap-2">
                <span className="font-serif font-bold text-2xl" style={{ color: colors.ink }} data-testid="product-price">{product.price_display}</span>
                <div className="flex gap-2">
                  {hasContent && (
                    <button data-testid="product-play-btn" onClick={openPlayer}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-full border text-sm font-serif font-bold transition-all hover:shadow-md focus:outline-none focus:ring-2"
                      style={{ backgroundColor: tones.lavender.base, borderColor: tones.lavender.deep, color: colors.ink }}>
                      <Play size={16} /> Play in App
                    </button>
                  )}
                  <button data-testid="product-buy-btn" onClick={handleBuy} disabled={buying}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full border text-sm font-serif font-bold transition-all hover:shadow-md disabled:opacity-50 focus:outline-none focus:ring-2"
                    style={{ backgroundColor: tones.butter.deep, borderColor: tones.butter.deep, color: colors.ink }}>
                    <ShoppingCart size={16} /> {buying ? 'Processing...' : 'Buy Now'}
                  </button>
                </div>
              </div>

              {error && <p className="text-sm font-sans font-semibold mt-3 text-center" style={{ color: '#B04747' }} data-testid="product-error">{error}</p>}
            </div>

            {/* In-app player */}
            {playerOpen && streamUrl && (
              <div className="mt-4 rounded-3xl border p-5 shadow-sm" data-testid="product-player"
                style={{ backgroundColor: ct === 'audio' ? tones.lavender.wash : ct === 'video' ? tones.sky.wash : tones.cream.wash,
                  borderColor: ct === 'audio' ? tones.lavender.border : ct === 'video' ? tones.sky.border : tones.cream.border }}>
                {product.thumbnail_image_url && ct === 'audio' && (
                  <img src={fullImageUrl(product.thumbnail_image_url)} alt="" className="w-full h-32 rounded-2xl object-cover mb-3" />
                )}
                <p className="font-serif font-bold text-sm mb-2" style={{ color: colors.ink }}>{product.title}</p>
                {ct === 'audio' && (
                  <audio controls className="w-full" data-testid="audio-player" src={streamUrl}>
                    Your browser does not support the audio element.
                  </audio>
                )}
                {ct === 'video' && (
                  <video controls className="w-full rounded-2xl" data-testid="video-player" src={streamUrl}>
                    Your browser does not support the video element.
                  </video>
                )}
                {(ct === 'pdf' || ct === 'ebook') && (
                  <div className="flex flex-col items-center gap-2">
                    <FileIcon size={32} style={{ color: tones.sage.deep }} />
                    <a href={streamUrl} target="_blank" rel="noopener noreferrer" data-testid="pdf-link"
                      className="px-4 py-2 rounded-full border text-sm font-sans font-bold"
                      style={{ backgroundColor: tones.sage.base, borderColor: tones.sage.deep, color: colors.ink }}>
                      Open PDF
                    </a>
                  </div>
                )}
                {ct === 'image' && (
                  <img src={streamUrl} alt={product.title} className="w-full rounded-2xl" data-testid="image-viewer" />
                )}
              </div>
            )}
          </>
        ) : (
          <p className="text-sm font-sans" style={{ color: '#B04747' }}>{error || 'Product not found.'}</p>
        )}
      </div>
    </div>
  );
}
