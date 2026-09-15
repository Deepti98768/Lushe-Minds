import React from 'react';
import { useParams, Link } from 'react-router-dom';

export default function OrderSuccess() {
  const { orderId } = useParams();
  return (
    <div className="max-w-md mx-auto text-center anim-fade-up py-12" data-testid="order-success">
      <span className="text-6xl block mb-4">🎉</span>
      <h1 className="font-display text-2xl font-bold mb-2">Order Confirmed!</h1>
      <p className="text-sm text-mist mb-6">Thank you for your purchase. Your content is now available.</p>
      <p className="text-xs text-mist mb-8">Order ID: <code className="bg-cream-wash px-2 py-0.5 rounded">{orderId}</code></p>
      <div className="flex flex-col gap-3">
        <Link to="/store/orders" data-testid="success-orders" className="px-6 py-3 rounded-full bg-butter-deep font-bold text-sm hover:bg-butter-base transition-colors">View My Orders</Link>
        <Link to="/store" data-testid="success-store" className="px-6 py-3 rounded-full bg-white border border-butter-border font-bold text-sm hover:bg-butter-wash transition-colors">Back to Store</Link>
      </div>
    </div>
  );
}
