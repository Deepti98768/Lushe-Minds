/**
 * LUSHE MINDS — Native Razorpay Checkout host.
 *
 * On native (iOS/Android/APK/Expo Go), we render Razorpay Standard Checkout
 * inside a full-screen <Modal><WebView>. The WebView loads a tiny HTML page
 * that pulls in `checkout.razorpay.com/v1/checkout.js`, immediately invokes
 * `new Razorpay({...}).open()`, and posts the result back to native via
 * `window.ReactNativeWebView.postMessage`.
 *
 * Public API:
 *   • <NativeRazorpayHost /> — mount ONCE in the root layout. Owns the modal.
 *   • openNativeRazorpay(opts) → Promise<RazorpaySuccess> — imperative call
 *     from any checkout handler. Resolves on `handler` success, rejects on
 *     `payment.failed` or on user dismiss.
 *
 * No native code, no config plugin, no prebuild required. Works with
 * `newArchEnabled: true`.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Modal, View, StyleSheet, Text, ActivityIndicator, Pressable, StatusBar } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';

import type { RazorpayOpenOpts, RazorpaySuccess } from './razorpay';

type Pending = {
  opts: RazorpayOpenOpts;
  resolve: (v: RazorpaySuccess) => void;
  reject: (e: Error) => void;
};
type Listener = (p: Pending | null) => void;

let currentPending: Pending | null = null;
const listeners = new Set<Listener>();

function setPending(next: Pending | null) {
  currentPending = next;
  listeners.forEach((l) => {
    try { l(next); } catch { /* noop */ }
  });
}

export function openNativeRazorpay(opts: RazorpayOpenOpts): Promise<RazorpaySuccess> {
  if (currentPending) {
    return Promise.reject(
      new Error('A payment is already in progress. Please finish or close it first.'),
    );
  }
  return new Promise<RazorpaySuccess>((resolve, reject) => {
    setPending({ opts, resolve, reject });
  });
}

function buildHtml(opts: RazorpayOpenOpts): string {
  const cfg = {
    keyId: opts.keyId,
    orderId: opts.orderId,
    amountPaise: opts.amountPaise,
    currency: opts.currency || 'INR',
    name: opts.name || 'LUSHE MINDS',
    description: opts.description || '',
    prefill: opts.prefill || {},
    themeColor: opts.themeColor || '#F4BEC3',
  };
  // NOTE: keep the inline script small — Razorpay checkout injects its own
  // fullscreen iframe, so our body only needs a soft loading placeholder.
  return `<!doctype html>
<html><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"/>
<style>
  html,body{margin:0;padding:0;background:#FFF5E1;color:#3D3B4B;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;height:100%}
  .wrap{display:flex;align-items:center;justify-content:center;height:100vh;padding:20px;text-align:center}
  .emoji{font-size:44px;display:inline-block;animation:bob 1.4s ease-in-out infinite}
  @keyframes bob{0%,100%{transform:translateY(0) rotate(-6deg)}50%{transform:translateY(-6px) rotate(6deg)}}
  .t{font-size:18px;font-weight:800;margin-top:10px}
  .s{font-size:13px;opacity:.7;margin-top:6px}
</style></head><body>
<div class="wrap"><div>
  <div class="emoji">🌸</div>
  <div class="t">Opening secure payment…</div>
  <div class="s">Powered by Razorpay</div>
</div></div>
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
<script>
(function(){
  var CFG=${JSON.stringify(cfg)};
  function post(p){
    if(window.ReactNativeWebView && window.ReactNativeWebView.postMessage){
      window.ReactNativeWebView.postMessage(JSON.stringify(p));
    }
  }
  function boot(){
    try{
      var rzp = new Razorpay({
        key: CFG.keyId,
        amount: CFG.amountPaise,
        currency: CFG.currency,
        name: CFG.name,
        description: CFG.description,
        order_id: CFG.orderId,
        prefill: CFG.prefill,
        theme: { color: CFG.themeColor },
        handler: function(r){
          post({type:'success',
            razorpay_order_id:r.razorpay_order_id,
            razorpay_payment_id:r.razorpay_payment_id,
            razorpay_signature:r.razorpay_signature});
        },
        modal: {
          ondismiss: function(){ post({type:'cancel'}); },
          escape: true, backdropclose: false, confirm_close: false
        }
      });
      rzp.on('payment.failed', function(r){
        var msg = (r && r.error && r.error.description) ? r.error.description : 'Payment failed';
        post({type:'failed', error: msg});
      });
      rzp.open();
    }catch(e){
      post({type:'failed', error:(e && e.message) ? e.message : 'Could not open Razorpay'});
    }
  }
  if(typeof Razorpay==='function'){ boot(); }
  else{ window.addEventListener('load', boot); setTimeout(boot, 1500); }
})();
</script></body></html>`;
}

export function NativeRazorpayHost() {
  const [pending, setLocal] = useState<Pending | null>(null);

  useEffect(() => {
    const l: Listener = (p) => setLocal(p);
    listeners.add(l);
    // Sync initial state (in case openNativeRazorpay fired before mount).
    setLocal(currentPending);
    return () => { listeners.delete(l); };
  }, []);

  const onMessage = useCallback((evt: WebViewMessageEvent) => {
    const p = currentPending;
    if (!p) return;
    let data: any;
    try { data = JSON.parse(evt.nativeEvent.data); } catch { return; }
    if (data.type === 'success') {
      p.resolve({
        razorpay_order_id: data.razorpay_order_id,
        razorpay_payment_id: data.razorpay_payment_id,
        razorpay_signature: data.razorpay_signature,
      });
      setPending(null);
    } else if (data.type === 'cancel') {
      p.reject(new Error('Payment cancelled'));
      setPending(null);
    } else if (data.type === 'failed') {
      p.reject(new Error(data.error || 'Payment failed'));
      setPending(null);
    }
  }, []);

  const onClose = useCallback(() => {
    const p = currentPending;
    if (!p) return;
    p.reject(new Error('Payment cancelled'));
    setPending(null);
  }, []);

  return (
    <Modal
      visible={!!pending}
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="fullScreen"
      statusBarTranslucent
    >
      <StatusBar barStyle="dark-content" backgroundColor="#FFF5E1" />
      <View style={styles.wrap} testID="native-rzp-modal">
        <View style={styles.headerRow}>
          <Pressable onPress={onClose} testID="native-rzp-close" hitSlop={12} style={styles.closeBtn}>
            <Text style={styles.close}>×</Text>
          </Pressable>
          <Text style={styles.title}>Secure Payment</Text>
          <View style={{ width: 40 }} />
        </View>
        {pending ? (
          <WebView
            testID="native-rzp-webview"
            source={{ html: buildHtml(pending.opts), baseUrl: 'https://checkout.razorpay.com' }}
            javaScriptEnabled
            domStorageEnabled
            originWhitelist={['*']}
            mixedContentMode="always"
            onMessage={onMessage}
            startInLoadingState
            renderLoading={() => (
              <View style={styles.loading}>
                <ActivityIndicator />
              </View>
            )}
            style={{ flex: 1, backgroundColor: '#FFF5E1' }}
          />
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#FFF5E1' },
  headerRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 12, paddingTop: 44, paddingBottom: 10,
    backgroundColor: '#FFF5E1',
    borderBottomWidth: 1, borderBottomColor: '#F3E4D0',
  },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
  close: { fontSize: 30, color: '#3D3B4B', lineHeight: 32 },
  title: { fontSize: 16, fontWeight: '800', color: '#3D3B4B' },
  loading: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center', justifyContent: 'center',
  },
});
