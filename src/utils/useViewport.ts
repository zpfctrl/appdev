import { useEffect, useRef, useState } from 'react';

export interface ViewportMetrics {
  viewportHeight: number;
  offsetTop: number;
  isKeyboardOpen: boolean;
  isMobileScreen: boolean;
}

function isTextInputElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'TEXTAREA') return true;
  if (tag === 'INPUT') {
    const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
    return !['file', 'checkbox', 'radio', 'button', 'submit', 'reset', 'date', 'time', 'range', 'color'].includes(
      type
    );
  }
  return (el as HTMLElement).isContentEditable === true;
}

/**
 * 实时监听移动端软键盘弹起与 visualViewport 可视高度变化：
 * - Android adjustResize 与 iOS Safari visualViewport 双兼容
 * - 防止输入法遮挡聊天已发消息与底部输入框
 */
export function useViewport(): ViewportMetrics {
  const maxHeightRef = useRef<number>(
    typeof window !== 'undefined' ? window.visualViewport?.height || window.innerHeight : 0
  );

  const [metrics, setMetrics] = useState<ViewportMetrics>(() => {
    if (typeof window === 'undefined') {
      return { viewportHeight: 0, offsetTop: 0, isKeyboardOpen: false, isMobileScreen: true };
    }
    const vh = Math.round(window.visualViewport?.height || window.innerHeight);
    return {
      viewportHeight: vh,
      offsetTop: Math.round(window.visualViewport?.offsetTop || 0),
      isKeyboardOpen: false,
      isMobileScreen: window.innerWidth < 640,
    };
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let blurTimer: number | null = null;

    const update = () => {
      const vv = window.visualViewport;
      const curH = Math.round(vv?.height || window.innerHeight);
      const offsetTop = Math.round(vv?.offsetTop || 0);
      const isMobileScreen = window.innerWidth < 640;

      // 仅在没有文本输入框聚焦且视口变高时刷新最大基准高度
      const focused = isTextInputElement(document.activeElement);
      if (!focused && curH > maxHeightRef.current) {
        maxHeightRef.current = curH;
      } else if (curH > maxHeightRef.current) {
        maxHeightRef.current = curH;
      }

      const deltaFromMax = maxHeightRef.current - curH;
      const deltaFromInner = window.innerHeight - curH;
      const keyboardDetected =
        isMobileScreen &&
        (deltaFromInner > 100 || (focused && deltaFromMax > 95));

      // iOS 键盘弹起有时会悄悄滚动 document，自动归零防止顶栏滚丢
      if (keyboardDetected && window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }

      setMetrics((prev) => {
        if (
          prev.viewportHeight === curH &&
          prev.offsetTop === offsetTop &&
          prev.isKeyboardOpen === keyboardDetected &&
          prev.isMobileScreen === isMobileScreen
        ) {
          return prev;
        }
        return {
          viewportHeight: curH,
          offsetTop,
          isKeyboardOpen: keyboardDetected,
          isMobileScreen,
        };
      });
    };

    const onFocusIn = () => {
      if (blurTimer) {
        window.clearTimeout(blurTimer);
        blurTimer = null;
      }
      update();
      window.setTimeout(update, 120);
      window.setTimeout(update, 320);
    };

    const onFocusOut = () => {
      if (blurTimer) window.clearTimeout(blurTimer);
      blurTimer = window.setTimeout(update, 120);
    };

    const vv = window.visualViewport;
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);

    update();

    return () => {
      if (blurTimer) window.clearTimeout(blurTimer);
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  return metrics;
}
