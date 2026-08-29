/**
 * Razorpay Standard Checkout — cross-platform helper.
 *
 * Web (Expo Web preview): dynamically loads checkout.razorpay.com/v1/checkout.js
 * and opens the widget in-page. Resolves with the signed payment details.
 *
 * Native (iOS/Android via Expo Go): falls back to a WebView modal (opened by
 * caller — this helper doesn't drive the WebView) OR returns `mode: 'unsupported'`
 * so the checkout screen shows a friendly message. This is because bundling the
 * real `react-native-razorpay` native module isn't possible inside Expo Go.
 */
import { Platform } from 'react-native';

export type RazorpaySuccess = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

export type RazorpayOpenOpts = {
  keyId: string;
  orderId: string;
  amountPaise: number;
  currency?: string;
  name?: string;
  description?: string;
  prefill?: { name?: string; email?: string; contact?: string };
  themeColor?: string;
};

const CHECKOUT_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

function ensureScriptLoaded(): Promise<void> {
  if (typeof document === 'undefined') return Promise.reject(new Error('No document'));
  const win: any = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${CHECKOUT_SCRIPT}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Razorpay script')));
      return;
    }
    const script = document.createElement('script');
    script.src = CHECKOUT_SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Razorpay script'));
    document.head.appendChild(script);
  });
}

export async function openRazorpayCheckout(opts: RazorpayOpenOpts): Promise<RazorpaySuccess> {
  if (Platform.OS !== 'web') {
    // Native path — delegate to the WebView-hosted Razorpay Standard Checkout
    // rendered by <NativeRazorpayHost /> in the root layout.
    const { openNativeRazorpay } = await import('./nativeRazorpay');
    return openNativeRazorpay(opts);
  }
  await ensureScriptLoaded();
  const win: any = window as any;
  const Razorpay = win.Razorpay;
  if (!Razorpay) throw new Error('Razorpay script loaded but constructor missing');

  return new Promise<RazorpaySuccess>((resolve, reject) => {
    let resolved = false;
    const rzp = new Razorpay({
      key: opts.keyId,
      amount: opts.amountPaise,
      currency: opts.currency || 'INR',
      name: opts.name || 'LUSHE MINDS',
      description: opts.description,
      order_id: opts.orderId,
      prefill: opts.prefill || {},
      theme: { color: opts.themeColor || '#F4BEC3' },
      handler: function (response: any) {
        resolved = true;
        resolve({
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
        });
      },
      modal: {
        ondismiss: () => {
          if (!resolved) reject(new Error('Payment cancelled'));
        },
      },
    });
    rzp.on('payment.failed', (resp: any) => {
      resolved = true;
      reject(new Error(resp?.error?.description || 'Payment failed'));
    });
    rzp.open();
  });
}

/**
 * Whether the current runtime can open Razorpay Standard Checkout directly
 * in-page (web) OR via a WebView modal (native). Both are now supported, so
 * this returns `true` on every platform.
 *
 * Kept as a function (not a constant) so existing call sites don't need to
 * change and future platform-specific gating stays cheap.
 */
export function isRazorpayWebSupported(): boolean {
  return true;
}
