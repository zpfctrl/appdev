import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

export type EnvelopeSoundTone = 'chime' | 'melody' | 'bell';

export interface EnvelopeAlertSettings {
  popupEnabled: boolean; // App 内火漆来信弹窗
  systemNotifyEnabled: boolean; // 手机系统顶部通知栏弹窗
  soundEnabled: boolean; // 提示音开关
  tone: EnvelopeSoundTone; // 提示音音色
}

const SETTINGS_KEY = 'couple_space_v3_envelope_alert_settings';
const NOTIFIED_KEYS_STORAGE = 'couple_space_v3_notified_envelopes';
const CHANNEL_ID = 'envelope_alerts';

export const DEFAULT_ENVELOPE_ALERT_SETTINGS: EnvelopeAlertSettings = {
  popupEnabled: true,
  systemNotifyEnabled: true,
  soundEnabled: true,
  tone: 'chime',
};

export const SOUND_TONE_OPTIONS: Array<{
  key: EnvelopeSoundTone;
  label: string;
  desc: string;
}> = [
  { key: 'chime', label: '风铃叮咚', desc: '清澈水晶和弦，温柔灵动' },
  { key: 'melody', label: '心动八音盒', desc: '暖甜四音琶音，浪漫余韵' },
  { key: 'bell', label: '清脆信箱铃', desc: '干脆双响叮咚，清晰醒目' },
];

export function loadEnvelopeAlertSettings(): EnvelopeAlertSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_ENVELOPE_ALERT_SETTINGS;
    return { ...DEFAULT_ENVELOPE_ALERT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_ENVELOPE_ALERT_SETTINGS;
  }
}

export function saveEnvelopeAlertSettings(settings: EnvelopeAlertSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

function readNotifiedSet(): Set<string> {
  try {
    const raw = localStorage.getItem(NOTIFIED_KEYS_STORAGE);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr.slice(-200) : []);
  } catch {
    return new Set();
  }
}

export function hasNotifiedEnvelopeEvent(eventKey: string): boolean {
  return readNotifiedSet().has(eventKey);
}

export function markEnvelopeEventNotified(eventKey: string): void {
  const set = readNotifiedSet();
  set.add(eventKey);
  try {
    localStorage.setItem(NOTIFIED_KEYS_STORAGE, JSON.stringify(Array.from(set).slice(-200)));
  } catch {
    // ignore
  }
}

// ---------- Web Audio API 悦耳信封提示音合成（零外链延迟、离线 100% 可用） ----------
let sharedAudioCtx: AudioContext | null = null;
let audioUnlockBound = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

export function bindAudioContextAutoUnlock(): void {
  if (audioUnlockBound || typeof window === 'undefined') return;
  audioUnlockBound = true;
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('touchstart', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

function playNote(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  gainPeak: number,
  type: OscillatorType = 'sine'
) {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.016);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.03);
}

export function playEnvelopeSound(tone: EnvelopeSoundTone = 'chime'): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  try {
    if (tone === 'chime') {
      // C6 -> E6 -> G6 -> C7 水晶风铃叮咚
      playNote(ctx, 1046.5, 0.0, 0.42, 0.16, 'sine');
      playNote(ctx, 2093.0, 0.0, 0.24, 0.05, 'triangle');
      playNote(ctx, 1318.5, 0.11, 0.44, 0.15, 'sine');
      playNote(ctx, 1568.0, 0.22, 0.48, 0.15, 'sine');
      playNote(ctx, 2093.0, 0.34, 0.68, 0.14, 'sine');
    } else if (tone === 'melody') {
      // F5 -> A5 -> C6 -> F6 心动八音盒
      playNote(ctx, 698.46, 0.0, 0.45, 0.15, 'triangle');
      playNote(ctx, 880.0, 0.12, 0.45, 0.14, 'triangle');
      playNote(ctx, 1046.5, 0.24, 0.52, 0.15, 'sine');
      playNote(ctx, 1396.9, 0.38, 0.72, 0.16, 'sine');
      playNote(ctx, 1396.9 * 2, 0.38, 0.35, 0.04, 'sine');
    } else {
      // A5 -> E6 清脆信箱双响铃
      playNote(ctx, 880.0, 0.0, 0.36, 0.18, 'sine');
      playNote(ctx, 1760.0, 0.0, 0.2, 0.06, 'sine');
      playNote(ctx, 1318.5, 0.18, 0.56, 0.2, 'sine');
      playNote(ctx, 2637.0, 0.18, 0.28, 0.06, 'sine');
    }
  } catch {
    // 忽略音频播放异常
  }
}

// ---------- 手机系统级横幅弹窗通知（Capacitor LocalNotifications + Web Notification） ----------
let systemInitDone = false;

export async function initSystemNotifications(
  onTapLetter?: (letterId?: string) => void
): Promise<void> {
  bindAudioContextAutoUnlock();
  if (systemInitDone) return;
  systemInitDone = true;

  if (Capacitor.isNativePlatform()) {
    try {
      await LocalNotifications.createChannel({
        id: CHANNEL_ID,
        name: '信封飞鸽传书提醒',
        description: '收到对方寄来的新信封或回信时弹出手机提醒并播放提示音',
        importance: 5, // IMPORTANCE_HIGH：支持手机顶部横幅 Heads-up 弹窗
        visibility: 1, // PUBLIC
        vibration: true,
        lights: true,
        lightColor: '#FF5E62',
      });
    } catch {
      // iOS 无 channel 概念，忽略
    }

    try {
      await LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
        const extra = action.notification.extra as { letterId?: string } | undefined;
        onTapLetter?.(extra?.letterId);
      });
    } catch {
      // ignore
    }
  }
}

export async function getSystemNotificationPermissionStatus(): Promise<
  'granted' | 'denied' | 'prompt' | 'unsupported'
> {
  if (Capacitor.isNativePlatform()) {
    try {
      const status = await LocalNotifications.checkPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'prompt';
    } catch {
      return 'unsupported';
    }
  }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    if (Notification.permission === 'granted') return 'granted';
    if (Notification.permission === 'denied') return 'denied';
    return 'prompt';
  }
  return 'unsupported';
}

export async function requestNotificationPermission(): Promise<
  'granted' | 'denied' | 'unsupported'
> {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await LocalNotifications.requestPermissions();
      return res.display === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'unsupported';
    }
  }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      const perm = await Notification.requestPermission();
      return perm === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }
  return 'unsupported';
}

export async function fireEnvelopeSystemNotification(params: {
  title: string;
  body: string;
  letterId?: string;
  onWebClick?: () => void;
}): Promise<boolean> {
  const settings = loadEnvelopeAlertSettings();
  if (!settings.systemNotifyEnabled) return false;

  if (Capacitor.isNativePlatform()) {
    try {
      const check = await LocalNotifications.checkPermissions();
      if (check.display !== 'granted') {
        const req = await LocalNotifications.requestPermissions();
        if (req.display !== 'granted') return false;
      }
      const id = Math.floor(Date.now() % 2147483000);
      await LocalNotifications.schedule({
        notifications: [
          {
            id,
            title: params.title,
            body: params.body,
            channelId: CHANNEL_ID,
            schedule: { at: new Date(Date.now() + 120) },
            extra: { letterId: params.letterId },
            smallIcon: 'ic_launcher_foreground',
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  // Web / PWA 浏览器系统弹窗通知
  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      if (Notification.permission === 'granted') {
        const n = new Notification(params.title, {
          body: params.body,
          icon: './icon-192.png',
          badge: './icon-192.png',
          tag: params.letterId || `envelope-${Date.now()}`,
        });
        n.onclick = () => {
          window.focus();
          params.onWebClick?.();
          n.close();
        };
        return true;
      }
    } catch {
      return false;
    }
  }

  return false;
}
