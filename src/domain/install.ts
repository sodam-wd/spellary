/**
 * PWA install contract (D75, leader-owned).
 * Imported first in main.tsx so `beforeinstallprompt` is never missed.
 * UI (experience) uses only these exports.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallPlatform =
  | 'ios' // iPhone/iPad Safari: Share → 홈 화면에 추가
  | 'ios-other' // iOS non-Safari browsers
  | 'android' // Android Chromium without a captured prompt
  | 'safari-mac' // macOS Safari 17+: 파일 → Dock에 추가
  | 'firefox' // desktop Firefox: no install support
  | 'chromium' // desktop Chrome/Edge without a captured prompt
  | 'other';

export interface InstallState {
  /** A native install prompt is ready to show. */
  canPrompt: boolean;
  /** Running as an installed app (standalone display). */
  installed: boolean;
  platform: InstallPlatform;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installedFlag = false;
const listeners = new Set<(s: InstallState) => void>();

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    installedFlag ||
    window.matchMedia?.('(display-mode: standalone)').matches ||
    // iOS Safari
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function detectPlatform(): InstallPlatform {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
  if (iOS) return /CriOS|FxiOS|EdgiOS/.test(ua) ? 'ios-other' : 'ios';
  if (/Android/.test(ua)) return 'android';
  if (/Firefox\//.test(ua)) return 'firefox';
  if (/Chrome\/|Edg\//.test(ua)) return 'chromium';
  if (/Safari\//.test(ua) && ua.includes('Macintosh')) return 'safari-mac';
  return 'other';
}

export function getInstallState(): InstallState {
  return { canPrompt: deferred !== null, installed: isStandalone(), platform: detectPlatform() };
}

function emit() {
  const s = getInstallState();
  listeners.forEach((l) => l(s));
}

export function subscribeInstall(listener: (s: InstallState) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Shows the native prompt when available. Never throws. */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const ev = deferred;
  if (!ev) return 'unavailable';
  deferred = null;
  try {
    await ev.prompt();
    const { outcome } = await ev.userChoice;
    emit();
    return outcome;
  } catch {
    emit();
    return 'unavailable';
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installedFlag = true;
    emit();
  });
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', emit);
}

/** Registers the service worker in production builds (relative scope under /spellary/). */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => {
      /* offline support is optional; the app works without it */
    });
  });
}
