import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

const safeVibrate = (pattern: number | number[]) => {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // 忽略不支持震动的浏览器
  }
};

export async function hapticLight() {
  try {
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    safeVibrate(12);
  }
}

export async function hapticMedium() {
  try {
    await Haptics.impact({ style: ImpactStyle.Medium });
  } catch {
    safeVibrate(24);
  }
}

export async function hapticSuccess() {
  try {
    await Haptics.notification({ type: NotificationType.Success });
  } catch {
    safeVibrate([18, 40, 22]);
  }
}

export async function hapticWarning() {
  try {
    await Haptics.notification({ type: NotificationType.Warning });
  } catch {
    safeVibrate([30, 35, 30]);
  }
}
