import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { CloudSetupSheet } from './CloudSetupSheet';

export const MobileShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { toastMessage, realtimeAlert } = useApp();

  return (
    <div className="w-full h-full flex items-center justify-center bg-[#F1ECE4] sm:bg-[radial-gradient(circle_at_top,#F8F3EC_0%,#ECE4D9_100%)] overflow-hidden">
      <div className="relative w-full h-[100dvh] sm:max-w-[430px] sm:h-[min(880px,94dvh)] sm:rounded-[40px] sm:border-[6px] sm:border-white/90 sm:shadow-[0_26px_72px_-12px_rgba(45,42,38,0.16)] paper-surface overflow-hidden flex flex-col">
        {children}

        {/* 跨手机实时拍一拍 / 来信灵动提醒横幅 */}
        <AnimatePresence>
          {realtimeAlert && (
            <motion.div
              initial={{ opacity: 0, y: -24, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -18, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 400, damping: 28 }}
              className="pointer-events-none absolute top-[16px] inset-x-4 z-[90] flex justify-center"
            >
              <div className="px-4 py-2.5 rounded-2xl bg-[#FDF1ED]/95 border border-[#E88D72] text-[#7A3F32] text-[13px] font-medium shadow-[0_12px_30px_rgba(232,141,114,0.28)] backdrop-blur-md text-center">
                {realtimeAlert}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 常规轻提示 Toast */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: -14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              className="pointer-events-none absolute top-[66px] left-1/2 -translate-x-1/2 z-[80] max-w-[88%]"
            >
              <div className="px-4 py-2 rounded-full bg-[#2D2A26]/90 text-[#FAF8F5] text-[12.5px] font-medium shadow-[0_8px_24px_rgba(45,42,38,0.18)] backdrop-blur-md whitespace-nowrap overflow-hidden text-ellipsis">
                {toastMessage}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 全局云端联网设置弹窗（登录前与登录后均可打开） */}
        <CloudSetupSheet />
      </div>
    </div>
  );
};
