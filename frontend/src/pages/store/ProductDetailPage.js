import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api, fullImageUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft, ShoppingCart } from 'lucide-react';

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { signedIn } = useAuth();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState(false);
  const [error, setError] = useState(null);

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
    setBuying(true);
    setError(null);
    try {
      const r = await api.storeCreateOrder(id);
      const rpInfo = r.razorpay;
      if (rpInfo.is_dev_mode) {
        // Dev mode — auto-verify
        await api.storeVerifyOrder(r.order.id, {
          razorpay_order_id: rpInfo.order_id,
          razorpay_payment_id: `pay_dev_${Date.now()}`,
          razorpay_signature: 'dev_success',
        });
        navigate('/store/orders');
      } else {
        // Real Razorpay checkout not implemented on web yet
        setError('Payment gateway integration coming soon.');
      }
    } catch (e) {
      setError(e?.message ?? 'Purchase failed.');
    } finally {
      setBuying(false);
    }
  }, [id, signedIn, navigate]);

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: tones.butter.wash }}>
      <div className="w-6 h-6 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: colors.mist }} />
    </div>
  );

  return (
    <div className="min-h-screen" style={{ backgroundColor: tones.butter.wash }} data-testid="product-detail-screen">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <button onClick={() => navigate('/store')} className="flex items-center gap-2 text-sm font-sans font-semibold mb-4 hover:underline" style={{ color: colors.ink }} data-testid="product-back">
          <ArrowLeft size={16} /> Back to Store
        </button>

        {product ? (
          <div className="rounded-3xl border p-6 shadow-sm" style={{ backgroundColor: tones.butter.base, borderColor: tones.butter.deep }} data-testid={`product-${product.id}`}>
            {/* Image gallery */}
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

            <div className="flex items-center justify-between mt-6">
              <span className="font-serif font-bold text-2xl" style={{ color: colors.ink }} data-testid="product-price">{product.price_display}</span>
              <button
                data-testid="product-buy-btn"
                onClick={handleBuy}
                disabled={buying}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full border text-sm font-serif font-bold transition-all hover:shadow-md disabled:opacity-50 focus:outline-none focus:ring-2"
                style={{ backgroundColor: tones.butter.deep, borderColor: tones.butter.deep, color: colors.ink }}
              >
                <ShoppingCart size={16} />
                {buying ? 'Processing...' : 'Buy Now'}
              </button>
            </div>

            {error && (
              <p className="text-sm font-sans font-semibold mt-3 text-center" style={{ color: '#B04747' }} data-testid="product-error">{error}</p>
            )}
          </div>
        ) : (
          <p className="text-sm font-sans" style={{ color: '#B04747' }}>{error || 'Product not found.'}</p>
        )}
      </div>
    </div>
  );
}
