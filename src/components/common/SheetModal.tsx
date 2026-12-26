import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

interface SheetModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  maxHeightClass?: string;
  children: React.ReactNode;
}

/**
 * 约束在手机视口容器内部的底部抽屉弹窗（使用 absolute 而非 fixed），
 * 确保电脑端预览框与真机全屏下均严丝合缝且不突破安全区。
 */
export const SheetModal: React.FC<SheetModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxHeightClass = 'max-h-[86%]',
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="absolute inset-0 z-50 flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={title || '弹窗'}
        >
          <motion.button
            type="button"
            aria-label="关闭弹窗"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#2D2A26]/28 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ y: '100%', opacity: 0.85 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.85 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className={`relative z-10 w-full ${maxHeightClass} bg-[#FAF8F5] rounded-t-[28px] border-t border-[#EFEAE2] shadow-[0_-12px_40px_rgba(45,42,38,0.12)] flex flex-col overflow-hidden`}
          >
            <div className="flex justify-center pt-2.5 pb-1 shrink-0">
              <div className="w-10 h-1 rounded-full bg-[#DDD5C9]" />
            </div>
            {(title || subtitle) && (
              <div className="flex items-start justify-between px-5 pt-1 pb-3 border-b border-[#EFEAE2]/80 shrink-0">
                <div>
                  {title && (
                    <h3 className="text-[17px] font-semibold text-[#2D2A26] tracking-tight">
                      {title}
                    </h3>
                  )}
                  {subtitle && (
                    <p className="text-[12px] text-[#8A8279] mt-0.5">{subtitle}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭"
                  className="w-8 h-8 rounded-full bg-white border border-[#EFEAE2] flex items-center justify-center text-[#8A8279] active:scale-90 transition-transform"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
            <div className="overflow-y-auto no-scrollbar px-5 py-4 safe-bottom flex-1">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
