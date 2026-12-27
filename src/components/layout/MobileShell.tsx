import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { CallOverlay } from '../chat/CallOverlay';
import { CloudSetupSheet } from './CloudSetupSheet';

export const MobileShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { toastMessage, realtimeAlert } = useApp();

  return (
    <div className="w-full h-full flex items-center justify-center bg-[#E5E5EA] sm:bg-[radial-gradient(circle_at_top,#F4F4F8_0%,#DCDCE2_100%)] overflow-hidden">
      <div className="relative w-full h-[100dvh] sm:max-w-[430px] sm:h-[min(890px,95dvh)] sm:rounded-[46px] sm:border-[7px] sm:border-white sm:shadow-[0_28px_80px_-14px_rgba(0,0,0,0.2)] apple-surface overflow-hidden flex flex-col">
        {children}

        {/* Apple 灵动岛风格实时互动横幅 */}
        <AnimatePresence>
          {realtimeAlert && (
            <motion.div
              initial={{ opacity: 0, y: -24, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -18, scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              className="pointer-events-none absolute top-[14px] inset-x-4 z-[90] flex justify-center"
            >
              <div className="px-4 py-2.5 rounded-full bg-[#1C1C1E]/92 text-white text-[12.5px] font-medium shadow-[0_12px_32px_rgba(0,0,0,0.24)] backdrop-blur-xl text-center">
                {realtimeAlert}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 常规轻提示 Toast */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: -14, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 440, damping: 30 }}
              className="pointer-events-none absolute top-[62px] left-1/2 -translate-x-1/2 z-[85] max-w-[88%]"
            >
              <div className="px-4 py-2 rounded-full bg-[#1C1C1E]/88 text-white text-[12.5px] font-medium shadow-[0_10px_28px_rgba(0,0,0,0.18)] backdrop-blur-xl whitespace-nowrap overflow-hidden text-ellipsis">
                {toastMessage}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 全局 WebRTC 语音/视频来电与通话界面 */}
        <CallOverlay />

        {/* 云端联网设置弹窗 */}
        <CloudSetupSheet />
      </div>
    </div>
  );
};
