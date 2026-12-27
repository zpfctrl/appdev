import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Feather, Heart, Send, Sparkles, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MOOD_MAP } from '../../data/mockData';
import type { Letter, LetterType, MoodType } from '../../types';
import { formatDateTimeLabel } from '../../utils/date';
import { hapticMedium, hapticSuccess } from '../../utils/haptics';

const LETTER_TYPE_META: Record<
  LetterType,
  { label: string; desc: string; tagBg: string; tagText: string }
> = {
  reconcile: {
    label: '和解小纸条',
    desc: '把小委屈温柔说开',
    tagBg: '#EFF5FA',
    tagText: '#4B7599',
  },
  whisper: {
    label: '悄悄话',
    desc: '想你时的小心动',
    tagBg: '#FCF1F2',
    tagText: '#A85F63',
  },
  future: {
    label: '给未来的信',
    desc: '写给以后某天的我们',
    tagBg: '#EFF6F1',
    tagText: '#46724E',
  },
};

interface ComposeModalProps {
  open: boolean;
  onClose: () => void;
  initialType?: LetterType;
  initialMood?: MoodType;
  initialTitle?: string;
}

export const LetterComposeModal: React.FC<ComposeModalProps> = ({
  open,
  onClose,
  initialType = 'whisper',
  initialMood,
  initialTitle = '',
}) => {
  const { config, currentRole, partnerRole, sendLetter, showToast } = useApp();
  const [type, setType] = useState<LetterType>(initialType);
  const [moodTag, setMoodTag] = useState<MoodType | undefined>(initialMood);
  const [title, setTitle] = useState(initialTitle);
  const [content, setContent] = useState('');
  const [stage, setStage] = useState<'write' | 'fold' | 'seal' | 'done'>('write');

  useEffect(() => {
    if (open) {
      setType(initialType);
      setMoodTag(initialMood);
      setTitle(initialTitle);
      setContent('');
      setStage('write');
    }
  }, [open, initialType, initialMood, initialTitle]);

  const handleSend = () => {
    if (!content.trim()) {
      showToast('先写下一两句想对 TA 说的话吧');
      return;
    }
    setStage('fold');
    hapticMedium();
    window.setTimeout(() => {
      setStage('seal');
      hapticMedium();
    }, 650);
    window.setTimeout(() => {
      sendLetter({ type, moodTag, title, content });
      hapticSuccess();
      setStage('done');
    }, 1550);
    window.setTimeout(() => {
      onClose();
      showToast(`信封已封好火漆，发送给 ${config.profiles[partnerRole].nickname} 啦`);
    }, 2350);
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="absolute inset-0 z-50 flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="写一封信"
        >
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={stage === 'write' ? onClose : undefined}
            className="absolute inset-0 bg-[#2D2A26]/35 backdrop-blur-[3px]"
          />

          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 340, damping: 32 }}
            className="relative z-10 w-full h-[90%] bg-[#FAF8F5] rounded-t-[30px] border-t border-[#EFEAE2] shadow-[0_-16px_44px_rgba(45,42,38,0.16)] flex flex-col overflow-hidden"
          >
            {/* 顶部操作栏 */}
            <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-[#EFEAE2] shrink-0">
              <div className="flex items-center gap-2">
                <Feather className="w-4 h-4 text-[#E88D72]" />
                <span className="text-[15px] font-semibold text-[#2D2A26]">
                  寄给 {config.profiles[partnerRole].nickname} 的信
                </span>
              </div>
              {stage === 'write' && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭写信"
                  className="w-8 h-8 rounded-full bg-white border border-[#EFEAE2] flex items-center justify-center text-[#8A8279]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {stage === 'write' ? (
              <div className="flex-1 overflow-y-auto no-scrollbar px-5 py-4 space-y-4 safe-bottom">
                {/* 信件类型选择 */}
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(LETTER_TYPE_META) as LetterType[]).map((key) => {
                    const meta = LETTER_TYPE_META[key];
                    const active = type === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setType(key)}
                        className={`rounded-2xl p-2.5 border text-center transition-all active:scale-95 ${
                          active
                            ? 'bg-[#FDF1ED] border-[#E88D72]'
                            : 'bg-white border-[#EFEAE2]'
                        }`}
                      >
                        <div className="text-[12px] font-semibold text-[#2D2A26]">
                          {meta.label}
                        </div>
                        <div className="text-[9px] text-[#8A8279] mt-0.5">{meta.desc}</div>
                      </button>
                    );
                  })}
                </div>

                {/* 心情标签徽章 */}
                {moodTag && MOOD_MAP[moodTag] && (
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-[#EFEAE2]">
                    <span className="text-[12px] text-[#6B635B] flex items-center gap-1.5">
                      <span>已附带此刻心情：</span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-medium"
                        style={{
                          backgroundColor: MOOD_MAP[moodTag].bg,
                          color: MOOD_MAP[moodTag].color,
                        }}
                      >
                        {MOOD_MAP[moodTag].emoji} {MOOD_MAP[moodTag].label}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setMoodTag(undefined)}
                      className="text-[11px] text-[#B3ABA1]"
                    >
                      移除
                    </button>
                  </div>
                )}

                {/* 奶油横线信纸 */}
                <div className="rounded-[24px] border border-[#E6DDD0] shadow-[0_10px_28px_rgba(45,42,38,0.06)] overflow-hidden letter-paper p-5">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="信件标题（例如：其实我想说…）"
                    className="w-full bg-transparent border-b border-dashed border-[#DFD5C6] pb-2.5 text-[16px] font-semibold text-[#2D2A26] placeholder:text-[#B8AFA3] outline-none"
                  />

                  <textarea
                    rows={9}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder={`亲爱的${config.profiles[partnerRole].nickname}：\n\n把平时当面不好意思说、或者心里有点小憋屈的话，都慢慢写在这里吧…`}
                    className="w-full bg-transparent mt-3 text-[15px] leading-[32px] text-[#3F3933] placeholder:text-[#B8AFA3] outline-none resize-none"
                  />

                  <div className="mt-4 pt-2 border-t border-dashed border-[#E6DDD0] flex items-center justify-between text-[12px] text-[#8A8279]">
                    <span>落款：{config.profiles[currentRole].nickname}</span>
                    <span>
                      {new Date().getFullYear()}年{new Date().getMonth() + 1}月
                      {new Date().getDate()}日
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSend}
                  className="w-full py-3.5 rounded-2xl bg-[#FF5E62] text-white font-semibold text-[15px] shadow-[0_10px_24px_rgba(255,94,98,0.3)] flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                >
                  <Send className="w-4 h-4" />
                  折好信纸 · 盖火漆发送信封
                </button>
              </div>
            ) : (
              /* 折叠信封 + 贴火漆印仪式感动效 */
              <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
                <div className="relative w-[260px] h-[176px] flex items-center justify-center">
                  {/* 折叠滑入的信纸 */}
                  <motion.div
                    initial={{ y: -28, scale: 1, opacity: 1 }}
                    animate={
                      stage === 'fold'
                        ? { y: 12, scale: 0.72, opacity: 0.9 }
                        : { y: 20, scale: 0.6, opacity: 0 }
                    }
                    transition={{ duration: 0.58, ease: 'easeInOut' }}
                    className="w-[210px] h-[132px] rounded-xl bg-[#FFFDF9] border border-[#E6DDD0] shadow-md p-3 text-left"
                  >
                    <div className="h-2.5 w-24 bg-[#EAE1D5] rounded mb-2" />
                    <div className="h-2 w-full bg-[#F2ECE3] rounded mb-1.5" />
                    <div className="h-2 w-5/6 bg-[#F2ECE3] rounded mb-1.5" />
                    <div className="h-2 w-2/3 bg-[#F2ECE3] rounded" />
                  </motion.div>

                  {/* 奶油信封 */}
                  <motion.div
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.4 }}
                    className="absolute inset-0 rounded-[20px] bg-[#F7F1E7] border border-[#E4D8C8] shadow-[0_14px_34px_rgba(45,42,38,0.12)] overflow-hidden flex items-center justify-center"
                  >
                    {/* 信封三角封盖 */}
                    <motion.div
                      initial={{ rotateX: 165 }}
                      animate={{ rotateX: stage === 'fold' ? 90 : 0 }}
                      transition={{ duration: 0.5 }}
                      style={{
                        clipPath: 'polygon(0 0, 50% 62%, 100% 0)',
                        transformOrigin: 'top center',
                      }}
                      className="absolute top-0 inset-x-0 h-[110px] bg-[#EFE6D8] border-b border-[#E0D2BE]"
                    />
                    {/* 火漆印落下 */}
                    <AnimatePresence>
                      {(stage === 'seal' || stage === 'done') && (
                        <motion.div
                          initial={{ scale: 2.4, opacity: 0, y: -30 }}
                          animate={{ scale: 1, opacity: 1, y: 0 }}
                          transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                          className="relative z-10 w-14 h-14 rounded-full wax-seal flex items-center justify-center text-white"
                        >
                          {stage === 'done' ? (
                            <Check className="w-6 h-6 stroke-[2.5]" />
                          ) : (
                            <Heart className="w-6 h-6 fill-[#FFEBE5] text-[#FFEBE5]" />
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                </div>

                <motion.p
                  key={stage}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-7 text-[15px] font-medium text-[#4E4740]"
                >
                  {stage === 'fold' && '正在轻轻折起信纸…'}
                  {stage === 'seal' && '盖上专属火漆印章…'}
                  {stage === 'done' && '信封已妥帖发出 💌'}
                </motion.p>
                <p className="text-[12px] text-[#8E8E93] mt-1.5">
                  {config.profiles[partnerRole].nickname} 打开信封页就能破印拆封阅读
                </p>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

interface ReadModalProps {
  letter: Letter | null;
  onClose: () => void;
}

export const LetterReadModal: React.FC<ReadModalProps> = ({ letter, onClose }) => {
  const { config, markLetterRead, replyLetter, showToast } = useApp();
  const [unsealed, setUnsealed] = useState(false);
  const [replyText, setReplyText] = useState('');

  useEffect(() => {
    if (!letter) return;
    setUnsealed(letter.isRead);
    setReplyText('');
  }, [letter]);

  if (!letter) return null;

  const fromProfile = config.profiles[letter.from];
  const typeMeta = LETTER_TYPE_META[letter.type];

  const handleUnseal = () => {
    hapticMedium();
    setUnsealed(true);
    if (!letter.isRead) {
      markLetterRead(letter.id);
    }
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) {
      showToast('先写一句回信再发送哦');
      return;
    }
    replyLetter(letter.id, replyText);
    setReplyText('');
  };

  return (
    <div
      className="absolute inset-0 z-50 flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="阅读信件"
    >
      <motion.button
        type="button"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-[#2D2A26]/38 backdrop-blur-[3px]"
      />

      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 330, damping: 32 }}
        className="relative z-10 w-full max-h-[90%] bg-[#FAF8F5] rounded-t-[30px] border-t border-[#EFEAE2] shadow-[0_-16px_44px_rgba(45,42,38,0.16)] flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-[#EFEAE2] shrink-0">
          <div className="flex items-center gap-2">
            <span
              className="text-[11px] font-medium px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: typeMeta.tagBg, color: typeMeta.tagText }}
            >
              {typeMeta.label}
            </span>
            <span className="text-[12px] text-[#8A8279]">来自 {fromProfile.nickname}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭信件"
            className="w-8 h-8 rounded-full bg-white border border-[#EFEAE2] flex items-center justify-center text-[#8A8279]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar px-5 py-5 safe-bottom">
          {!unsealed ? (
            /* 未拆封火漆信封视图 */
            <div className="py-10 flex flex-col items-center text-center">
              <div className="relative w-[268px] h-[182px] rounded-[22px] bg-[#F7F1E7] border border-[#E4D8C8] shadow-[0_14px_34px_rgba(45,42,38,0.1)] flex flex-col items-center justify-center overflow-hidden">
                <div
                  style={{ clipPath: 'polygon(0 0, 50% 60%, 100% 0)' }}
                  className="absolute top-0 inset-x-0 h-[112px] bg-[#EFE5D6]"
                />
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={handleUnseal}
                  className="relative z-10 w-16 h-16 rounded-full wax-seal flex items-center justify-center text-white cursor-pointer"
                >
                  <Heart className="w-7 h-7 fill-[#FFEBE5] text-[#FFEBE5]" />
                </motion.button>
                <span className="relative z-10 mt-3 text-[12px] font-medium text-[#7A6A5B]">
                  {letter.title}
                </span>
              </div>
              <p className="text-[13px] text-[#8A8279] mt-6 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#E88D72]" />
                轻点火漆印章，破开信封阅读
              </p>
            </div>
          ) : (
            /* 展开的信纸正文与回信档案 */
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.4 }}
              className="space-y-4"
            >
              <div className="rounded-[24px] border border-[#E6DDD0] shadow-[0_8px_24px_rgba(45,42,38,0.06)] letter-paper p-5">
                <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-dashed border-[#DFD5C6]">
                  <h3 className="text-[17px] font-semibold text-[#2D2A26] leading-snug">
                    {letter.title}
                  </h3>
                  {letter.moodTag && MOOD_MAP[letter.moodTag] && (
                    <span
                      className="shrink-0 text-[10px] font-medium px-2 py-0.5 rounded-full"
                      style={{
                        backgroundColor: MOOD_MAP[letter.moodTag].bg,
                        color: MOOD_MAP[letter.moodTag].color,
                      }}
                    >
                      {MOOD_MAP[letter.moodTag].emoji} {MOOD_MAP[letter.moodTag].label}
                    </span>
                  )}
                </div>

                <div className="mt-4 text-[14.5px] leading-[32px] text-[#3B352F] whitespace-pre-wrap">
                  {letter.content}
                </div>

                <div className="mt-5 pt-2.5 border-t border-dashed border-[#E6DDD0] flex items-center justify-between text-[11px] text-[#8A8279]">
                  <span>{fromProfile.nickname} 笔</span>
                  <span>{formatDateTimeLabel(letter.createdAt)}</span>
                </div>
              </div>

              {/* 信尾回信档案 */}
              <div className="space-y-2.5">
                <div className="text-[12px] font-semibold text-[#6B635B] px-1">
                  信尾回信 ({letter.replies.length})
                </div>

                {letter.replies.map((rep) => {
                  const repProfile = config.profiles[rep.author];
                  const isBlue =
                    repProfile.themeColor === '#5A9BD5' || repProfile.themeColor === '#7CA5C8';
                  return (
                    <div
                      key={rep.id}
                      className={`rounded-2xl p-3.5 border ${
                        isBlue
                          ? 'bg-[#EFF5FA]/80 border-[#D7E6F4]'
                          : 'bg-[#FCF1F2]/80 border-[#F5D8DA]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span
                          className="font-semibold"
                          style={{ color: isBlue ? '#4B7599' : '#A85F63' }}
                        >
                          {repProfile.nickname} 回信
                        </span>
                        <span className="text-[#8A8279]">{formatDateTimeLabel(rep.createdAt)}</span>
                      </div>
                      <p className="text-[13px] text-[#3F3933] leading-relaxed whitespace-pre-wrap">
                        {rep.content}
                      </p>
                    </div>
                  );
                })}

                <form onSubmit={handleSendReply} className="warm-card rounded-2xl p-3 space-y-2.5">
                  <textarea
                    rows={2}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="在这封信末尾写下你的回信…"
                    className="w-full bg-transparent text-[14px] text-[#2D2A26] placeholder:text-[#B3ABA1] outline-none resize-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-full bg-[#E88D72] text-white text-[12px] font-medium flex items-center gap-1 shadow-[0_4px_12px_rgba(232,141,114,0.28)] active:scale-95 transition-transform"
                    >
                      <Send className="w-3.5 h-3.5" />
                      夹入回信
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
