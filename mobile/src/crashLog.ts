/**
 * LUSHE MINDS — Crash telemetry "black box recorder".
 *
 * On any uncaught JS error (via ErrorBoundary or ErrorUtils.setGlobalHandler)
 * we persist the error info to AsyncStorage BEFORE React unmounts. On the
 * next successful boot, RootLayout can read + display it for 5 seconds so
 * the user (or beta tester) can screenshot the actual crash reason —
 * something you *cannot* recover otherwise once a native crash kills the app.
 *
 * Keys:
 *   lm_last_crash              → JSON { at, message, stack, phase }
 *   lm_last_crash_shown_at     → ISO string (so we don't re-show forever)
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "lm_last_crash";
const SHOWN_KEY = "lm_last_crash_shown_at";

export type CrashRecord = {
  at: string;
  phase: "global" | "boundary" | "unknown";
  message: string;
  stack: string;
};

export async function recordCrash(
  err: unknown,
  phase: CrashRecord["phase"] = "unknown",
): Promise<void> {
  try {
    const e = err as Partial<Error>;
    const record: CrashRecord = {
      at: new Date().toISOString(),
      phase,
      message: String(e?.message ?? err ?? "unknown"),
      stack: String(e?.stack ?? "").split("\n").slice(0, 8).join("\n"),
    };
    await AsyncStorage.setItem(KEY, JSON.stringify(record));
  } catch {
    // swallow — we cannot afford to throw inside a crash handler
  }
}

// Fire-and-forget sync variant used from ErrorUtils.setGlobalHandler at boot,
// where we don't want to await inside a native crash path.
export function recordCrashFireAndForget(err: unknown, phase: CrashRecord["phase"] = "global"): void {
  // eslint-disable-next-line @typescript-eslint/no-floating-promises
  recordCrash(err, phase);
}

export async function readLastCrash(): Promise<CrashRecord | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CrashRecord;
  } catch {
    return null;
  }
}

/**
 * Returns the last crash IFF it hasn't already been shown to the user.
 * After reading it here, we mark it as shown so subsequent boots won't
 * keep interrupting the user.
 */
export async function popUnseenCrash(): Promise<CrashRecord | null> {
  const rec = await readLastCrash();
  if (!rec) return null;
  try {
    const seen = await AsyncStorage.getItem(SHOWN_KEY);
    if (seen === rec.at) return null; // already shown to user
    await AsyncStorage.setItem(SHOWN_KEY, rec.at);
  } catch {
    // ignore
  }
  return rec;
}
