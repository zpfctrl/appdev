import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Mail, Sparkles, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useViewport } from '../../utils/useViewport';
import { CallOverlay } from '../chat/CallOverlay';
import { CloudSetupSheet } from './CloudSetupSheet';

export const MobileShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    toastMessage,
    realtimeAlert,
    incomingLetterPopup,
    closeIncomingLetterPopup,
    setActiveTab,
    setPendingOpenLetterId,
  } = useApp();
  const { viewportHeight, isMobileScreen } = useViewport();

  const handleOpenIncomingLetter = () => {
    const targetId = incomingLetterPopup?.letterId;
    closeIncomingLetterPopup();
    setActiveTab('envelope');
    if (targetId) {
      setPendingOpenLetterId(targetId);
    }
  };

  return (
    <div className="w-full h-full flex items-start sm:items-center justify-center bg-[#E5E5EA] sm:bg-[radial-gradient(circle_at_top,#F4F4F8_0%,#DCDCE2_100%)] overflow-hidden">
      <div
        style={
          isMobileScreen && viewportHeight > 0
            ? { height: `${viewportHeight}px` }
            : undefined
        }
        className="relative w-full h-[100dvh] sm:max-w-[430px] sm:h-[min(890px,95dvh)] sm:rounded-[46px] sm:border-[7px] sm:border-white sm:shadow-[0_28px_80px_-14px_rgba(0,0,0,0.2)] apple-surface overflow-hidden flex flex-col"
      >
        {children}

        {/* 全局高颜值「火漆信封手机弹窗提醒卡片」 */}
        <AnimatePresence>
          {incomingLetterPopup && (
            <motion.div
              initial={{ opacity: 0, y: -64, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -48, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 390, damping: 28 }}
              className="absolute top-[max(env(safe-area-inset-top,0px),12px)] inset-x-3.5 z-[96]"
            >
              <div className="rounded-[24px] bg-[#FFFDF9]/96 border border-[#F3D2C6] shadow-[0_18px_46px_rgba(45,42,38,0.22)] backdrop-blur-2xl p-3.5">
                <div className="flex items-start gap-3">
                  <motion.div
                    animate={{ rotate: [0, -8, 8, -5, 5, 0] }}
                    transition={{ duration: 0.8, delay: 0.12 }}
                    className="w-11 h-11 rounded-full wax-seal flex items-center justify-center text-white shrink-0 mt-0.5"
                  >
                    <Mail className="w-5 h-5" />
                  </motion.div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C9584B]">
                        <Sparkles className="w-3 h-3" />
                        {incomingLetterPopup.isTest
                          ? '信封弹窗提醒测试'
                          : `收到 ${incomingLetterPopup.fromName} 的新信封`}
                      </span>
                      <button
                        type="button"
                        onClick={closeIncomingLetterPopup}
                        aria-label="关闭来信提醒"
                        className="w-6 h-6 rounded-full bg-black/[0.05] text-[#8E8E93] flex items-center justify-center shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="text-[14px] font-bold text-[#1C1C1E] truncate mt-0.5">
                      {incomingLetterPopup.title}
                    </div>
                    <p className="text-[11.5px] text-[#6B635B] line-clamp-2 mt-0.5 leading-snug">
                      {incomingLetterPopup.summary}
                    </p>
                    <div className="flex items-center gap-2 mt-2.5">
                      <button
                        type="button"
                        onClick={handleOpenIncomingLetter}
                        className="flex-1 py-1.5 rounded-xl bg-[#FF5E62] text-white text-[12px] font-semibold shadow-[0_6px_14px_rgba(255,94,98,0.3)] active:scale-95 transition-transform"
                      >
                        {incomingLetterPopup.isTest ? '去信封页看看' : '立即破印拆封'}
                      </button>
                      <button
                        type="button"
                        onClick={closeIncomingLetterPopup}
                        className="px-3.5 py-1.5 rounded-xl bg-[#F2F2F7] text-[#636366] text-[12px] font-medium active:scale-95 transition-transform"
                      >
                        稍后
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Apple 灵动岛风格实时互动横幅 */}
        <AnimatePresence>
          {realtimeAlert && !incomingLetterPopup && (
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
