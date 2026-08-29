/**
 * Client-side helper — is the Razorpay client key in TEST mode?
 *
 * We read the public key from the SAME env var that the checkout code uses,
 * so the banner label always tells the truth about what the SDK is actually
 * initialised with. The backend also returns `is_dev_mode` on checkout order
 * responses — treat this as a secondary source of truth for banners that
 * already have the order payload in scope.
 */
const KEY: string = (process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID ?? "").trim();

export function isRazorpayTestMode(): boolean {
  return KEY.startsWith("rzp_test_");
}

export function razorpayPublicKey(): string {
  return KEY;
}
