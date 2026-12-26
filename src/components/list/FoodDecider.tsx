import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarHeart,
  Dices,
  Plus,
  RefreshCw,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { FOOD_TAGS } from '../../data/mockData';
import type { FoodItem } from '../../types';
import { getTodayISO } from '../../utils/date';
import { hapticLight, hapticMedium, hapticSuccess } from '../../utils/haptics';
import { SheetModal } from '../common/SheetModal';

const WHEEL_COLORS = ['#F5D7CB', '#DCE9F2', '#E2EEE4', '#F6E6D4', '#F4DCE0', '#E8E3DC'];

const FORTUNE_NUMBERS = ['第壹签', '第贰签', '第叁签', '第伍签', '第柒签', '第捌签', '第玖签'];
const FORTUNE_BLESSINGS = [
  '上上食签 · 宜双人分食热乎美味',
  '大吉食签 · 宜慢悠悠吃顿好的',
  '喜乐食签 · 宜加一份喜欢的配菜',
  '圆满食签 · 宜饭后手牵手散步',
  '心动食签 · 宜配一杯暖甜饮品',
];

export const FoodDecider: React.FC = () => {
  const { foods, addFood, deleteFood, openAppointmentModal, showToast } = useApp();

  const [selectedTag, setSelectedTag] = useState<string>('全部');
  const [mode, setMode] = useState<'shake' | 'cards' | 'wheel'>('shake');

  // 摇签筒状态
  const [shaking, setShaking] = useState(false);
  const [stickFortune, setStickFortune] = useState<{
    food: FoodItem;
    numLabel: string;
    blessing: string;
  } | null>(null);
  const [motionEnabled, setMotionEnabled] = useState(false);
  const lastShakeRef = useRef(0);

  // 盲盒翻牌状态
  const [cardChoices, setCardChoices] = useState<FoodItem[]>([]);
  const [flippedIndex, setFlippedIndex] = useState<number | null>(null);
  const [pickedFood, setPickedFood] = useState<FoodItem | null>(null);

  // 转盘状态
  const [wheelAngle, setWheelAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);

  // 新增美食抽屉
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPlace, setNewPlace] = useState('');
  const [newNote, setNewNote] = useState('');
  const [newTags, setNewTags] = useState<string[]>(['聚餐']);

  const filteredFoods = useMemo(() => {
    if (selectedTag === '全部') return foods;
    return foods.filter((f) => f.tags.includes(selectedTag));
  }, [foods, selectedTag]);

  // 摇签核心触发逻辑
  const triggerShakeDraw = useCallback(() => {
    if (filteredFoods.length === 0) {
      showToast('这个标签下还没有菜品哦');
      return;
    }
    if (shaking) return;
    setShaking(true);
    setStickFortune(null);
    hapticMedium();
    window.setTimeout(() => hapticLight(), 220);
    window.setTimeout(() => hapticLight(), 460);
    window.setTimeout(() => hapticMedium(), 700);
    window.setTimeout(() => {
      const chosen = filteredFoods[Math.floor(Math.random() * filteredFoods.length)];
      const numLabel = FORTUNE_NUMBERS[Math.floor(Math.random() * FORTUNE_NUMBERS.length)];
      const blessing =
        FORTUNE_BLESSINGS[Math.floor(Math.random() * FORTUNE_BLESSINGS.length)];
      setStickFortune({ food: chosen, numLabel, blessing });
      setPickedFood(chosen);
      setShaking(false);
      hapticSuccess();
    }, 920);
  }, [filteredFoods, shaking, showToast]);

  // 兼容 Android & iOS 的手机摇一摇加速度传感器监听
  const handleEnableMotion = async () => {
    try {
      const dme = DeviceMotionEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof dme !== 'undefined' && typeof dme.requestPermission === 'function') {
        const res = await dme.requestPermission();
        if (res !== 'granted') {
          showToast('未获得手机摇一摇权限，也可以直接点签筒摇签哦');
          return;
        }
      }
      setMotionEnabled(true);
      showToast('已开启真机摇一摇，轻轻晃动手机就能出签！');
    } catch {
      setMotionEnabled(true);
      showToast('已尝试开启摇一摇感应');
    }
  };

  useEffect(() => {
    if (!motionEnabled || mode !== 'shake') return;
    const onMotion = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity;
      if (!acc) return;
      const magnitude =
        Math.abs(acc.x || 0) + Math.abs(acc.y || 0) + Math.abs(acc.z || 0);
      const now = Date.now();
      if (magnitude > 28 && now - lastShakeRef.current > 1500) {
        lastShakeRef.current = now;
        triggerShakeDraw();
      }
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [motionEnabled, mode, triggerShakeDraw]);

  const pickThreeCards = () => {
    const pool = filteredFoods;
    if (pool.length === 0) return [];
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    return [0, 1, 2].map((i) => shuffled[i % shuffled.length]);
  };

  const handleFlipCard = (idx: number) => {
    if (filteredFoods.length === 0) {
      showToast('这个标签下还没有菜品哦');
      return;
    }
    hapticMedium();
    const choices =
      cardChoices.length === 3 && flippedIndex === null ? cardChoices : pickThreeCards();
    setCardChoices(choices);
    setFlippedIndex(idx);
    setPickedFood(choices[idx]);
    window.setTimeout(() => hapticSuccess(), 260);
  };

  const handleResetCards = () => {
    hapticLight();
    setFlippedIndex(null);
    setPickedFood(null);
    setCardChoices(pickThreeCards());
  };

  const wheelItems = useMemo(() => filteredFoods.slice(0, 8), [filteredFoods]);

  const handleSpinWheel = () => {
    if (wheelItems.length === 0 || spinning) {
      if (wheelItems.length === 0) showToast('这个标签下还没有菜品哦');
      return;
    }
    hapticMedium();
    setSpinning(true);
    const n = wheelItems.length;
    const targetIdx = Math.floor(Math.random() * n);
    const sliceAngle = 360 / n;
    const desiredMod = (360 - (targetIdx * sliceAngle + sliceAngle / 2)) % 360;
    const currentMod = wheelAngle % 360;
    const delta = 360 * 5 + ((desiredMod - currentMod + 360) % 360);
    setWheelAngle((prev) => prev + delta);
    window.setTimeout(() => {
      setSpinning(false);
      setPickedFood(wheelItems[targetIdx]);
      hapticSuccess();
    }, 3200);
  };

  const handleAddFood = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      showToast('请填写美食或店名');
      return;
    }
    addFood({
      name: newName.trim(),
      place: newPlace.trim() || undefined,
      note: newNote.trim() || undefined,
      tags: newTags.length > 0 ? newTags : ['聚餐'],
    });
    setNewName('');
    setNewPlace('');
    setNewNote('');
    setAddOpen(false);
  };

  const toggleTag = (tag: string) => {
    setNewTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const renderWheelSlices = () => {
    const n = wheelItems.length;
    if (n === 0) return null;
    const r = 104;
    const cx = 110;
    const cy = 110;
    return wheelItems.map((item, idx) => {
      const startDeg = (idx * 360) / n - 90;
      const endDeg = ((idx + 1) * 360) / n - 90;
      const startRad = (startDeg * Math.PI) / 180;
      const endRad = (endDeg * Math.PI) / 180;
      const x1 = cx + r * Math.cos(startRad);
      const y1 = cy + r * Math.sin(startRad);
      const x2 = cx + r * Math.cos(endRad);
      const y2 = cy + r * Math.sin(endRad);
      const largeArc = 360 / n > 180 ? 1 : 0;
      const path =
        n === 1
          ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
          : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
      const midDeg = startDeg + 180 / n;
      const midRad = (midDeg * Math.PI) / 180;
      const tx = cx + r * 0.6 * Math.cos(midRad);
      const ty = cy + r * 0.6 * Math.sin(midRad);
      const shortName = item.name.length > 5 ? `${item.name.slice(0, 5)}…` : item.name;
      return (
        <g key={item.id}>
          <path
            d={path}
            fill={WHEEL_COLORS[idx % WHEEL_COLORS.length]}
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <text
            x={tx}
            y={ty}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#473F38"
            fontSize="10.5"
            fontWeight="600"
            transform={`rotate(${midDeg + 90}, ${tx}, ${ty})`}
          >
            {shortName}
          </text>
        </g>
      );
    });
  };

  return (
    <div className="space-y-4">
      {/* 标签筛选栏 */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {['全部', ...FOOD_TAGS].map((tag) => {
          const active = selectedTag === tag;
          return (
            <button
              key={tag}
              type="button"
              onClick={() => {
                setSelectedTag(tag);
                setFlippedIndex(null);
                setStickFortune(null);
                setPickedFood(null);
              }}
              className={`shrink-0 px-3 py-1.5 rounded-full border text-[12px] font-medium transition-all ${
                active
                  ? 'bg-[#E88D72] border-[#E88D72] text-white'
                  : 'bg-white border-[#EFEAE2] text-[#6B635B]'
              }`}
            >
              {tag}
            </button>
          );
        })}
      </div>

      {/* 吃啥摇签筒 / 盲盒翻牌 / 幸运转盘 */}
      <div className="warm-card rounded-[26px] p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-[15px] font-semibold text-[#2D2A26]">今天吃什么？</h3>
            <p className="text-[11px] text-[#8A8279]">当前筛选 {filteredFoods.length} 道美食</p>
          </div>
          <div className="inline-flex bg-[#FAF8F5] border border-[#EFEAE2] rounded-full p-0.5">
            {[
              { key: 'shake', label: '摇签筒' },
              { key: 'cards', label: '盲盒' },
              { key: 'wheel', label: '转盘' },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setMode(item.key as typeof mode);
                  setFlippedIndex(null);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
                  mode === item.key ? 'bg-white text-[#2D2A26] shadow-sm' : 'text-[#8A8279]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* 模式 1：国风奶油吃啥摇签筒 */}
        {mode === 'shake' && (
          <div className="flex flex-col items-center py-2 space-y-3.5">
            <div className="relative h-[185px] w-full flex flex-col items-center justify-end">
              {/* 跃出的上上食签卡片 */}
              <AnimatePresence>
                {stickFortune && !shaking && (
                  <motion.div
                    initial={{ y: 42, opacity: 0, scale: 0.78 }}
                    animate={{ y: -8, opacity: 1, scale: 1 }}
                    exit={{ y: 20, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                    className="absolute top-0 z-20 px-5 py-3 rounded-2xl bg-[#FFFDF8] border-2 border-[#E88D72] shadow-[0_12px_28px_rgba(232,141,114,0.22)] text-center max-w-[260px]"
                  >
                    <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#C96B51] bg-[#FDF1ED] px-2 py-0.5 rounded-full">
                      <Sparkles className="w-3 h-3" />
                      {stickFortune.numLabel}
                    </div>
                    <div className="text-[17px] font-bold text-[#2D2A26] mt-1">
                      {stickFortune.food.name}
                    </div>
                    <div className="text-[10.5px] text-[#8A8279] mt-0.5">
                      {stickFortune.blessing}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* 奶油暖木色签筒 + 摇晃竹签 */}
              <motion.button
                type="button"
                onClick={triggerShakeDraw}
                animate={
                  shaking
                    ? {
                        rotate: [0, -14, 14, -12, 12, -8, 8, 0],
                        y: [0, -5, 2, -6, 2, -3, 0],
                      }
                    : { rotate: 0, y: 0 }
                }
                transition={{ duration: 0.88, ease: 'easeInOut' }}
                whileTap={{ scale: 0.95 }}
                className="relative flex flex-col items-center cursor-pointer focus:outline-none"
                aria-label="点击摇签筒"
              >
                {/* 伸出筒口的竹签束 */}
                <div className="flex items-end justify-center gap-1.5 -mb-2.5 z-0">
                  {[-18, -9, 0, 9, 18].map((deg, idx) => (
                    <motion.div
                      key={idx}
                      animate={
                        shaking
                          ? { y: [0, -14, -2, -18, 0] }
                          : { y: idx === 2 && stickFortune ? -10 : 0 }
                      }
                      transition={{ duration: 0.45, delay: idx * 0.04, repeat: shaking ? 1 : 0 }}
                      style={{ transform: `rotate(${deg}deg)` }}
                      className="w-2.5 h-14 rounded-t-full bg-[linear-gradient(to_bottom,#E88D72_0%,#E88D72_22%,#F3DFC1_22%,#E6C99E_100%)] border border-[#D4B387]"
                    />
                  ))}
                </div>

                {/* 签筒筒身 */}
                <div className="relative z-10 w-[96px] h-[108px] rounded-b-[26px] rounded-t-[10px] bg-[linear-gradient(135deg,#F2DFC6_0%,#DFC09C_58%,#CFA77E_100%)] border border-[#C89D72] shadow-[0_12px_26px_rgba(148,104,64,0.22)] flex flex-col items-center justify-center">
                  <div className="absolute top-2 inset-x-2 h-1.5 rounded-full bg-[#B98B5E]/35" />
                  <div className="px-2 py-2.5 rounded-xl bg-[#FFFDF8]/92 border border-[#E5C9A8] shadow-inner">
                    <span className="block text-[13px] font-bold tracking-[0.25em] text-[#7D4F2E] [writing-mode:vertical-rl]">
                      食签
                    </span>
                  </div>
                  <div className="absolute bottom-2 inset-x-3 h-1 rounded-full bg-[#B98B5E]/30" />
                </div>
              </motion.button>
            </div>

            <div className="flex items-center gap-2 w-full">
              <button
                type="button"
                onClick={triggerShakeDraw}
                disabled={shaking}
                className="flex-1 py-2.5 rounded-2xl bg-[#E88D72] text-white text-[13.5px] font-medium shadow-[0_8px_18px_rgba(232,141,114,0.3)] flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
              >
                <RefreshCw className={`w-4 h-4 ${shaking ? 'animate-spin' : ''}`} />
                <span>{shaking ? '正在哗啦啦摇签…' : '摇一摇求食签'}</span>
              </button>

              <button
                type="button"
                onClick={handleEnableMotion}
                className={`px-3 py-2.5 rounded-2xl border text-[11.5px] font-medium inline-flex items-center gap-1 shrink-0 ${
                  motionEnabled
                    ? 'bg-[#EFF6F1] border-[#CEE3D2] text-[#3F6B46]'
                    : 'bg-[#FAF8F5] border-[#EFEAE2] text-[#6B635B]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                {motionEnabled ? '摇晃已开' : '晃手机'}
              </button>
            </div>
          </div>
        )}

        {/* 模式 2：3D 盲盒翻牌 */}
        {mode === 'cards' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2.5">
              {[0, 1, 2].map((idx) => {
                const isFlipped = flippedIndex === idx;
                const food = cardChoices[idx];
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleFlipCard(idx)}
                    className="perspective-1000 h-[132px] w-full focus:outline-none"
                  >
                    <motion.div
                      animate={{ rotateY: isFlipped ? 180 : 0 }}
                      transition={{ duration: 0.52, type: 'spring', stiffness: 200, damping: 22 }}
                      className="relative w-full h-full preserve-3d"
                    >
                      <div className="absolute inset-0 backface-hidden rounded-2xl bg-[linear-gradient(155deg,#FDF3EE_0%,#F6E3D7_100%)] border border-[#EED3C3] shadow-[0_6px_16px_rgba(232,141,114,0.12)] flex flex-col items-center justify-center gap-1.5">
                        <span className="text-[22px]">🍽️</span>
                        <span className="text-[11px] font-semibold text-[#B86A50]">
                          盲盒 {idx + 1}
                        </span>
                        <span className="text-[9px] text-[#C48E7B]">轻点翻开</span>
                      </div>

                      <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-2xl bg-white border-2 border-[#E88D72] shadow-[0_8px_20px_rgba(232,141,114,0.18)] p-2.5 flex flex-col items-center justify-center text-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-[#E88D72]" />
                        <div className="text-[12px] font-semibold text-[#2D2A26] leading-snug line-clamp-2">
                          {food?.name || '神秘美食'}
                        </div>
                        {food?.place && (
                          <div className="text-[9px] text-[#8A8279] line-clamp-1">
                            {food.place}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  </button>
                );
              })}
            </div>
            {flippedIndex !== null && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={handleResetCards}
                  className="inline-flex items-center gap-1 text-[12px] text-[#8A8279] hover:text-[#E88D72]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  洗牌重抽一次
                </button>
              </div>
            )}
          </div>
        )}

        {/* 模式 3：幸运转盘 */}
        {mode === 'wheel' && (
          <div className="flex flex-col items-center py-1">
            <div className="relative w-[220px] h-[220px] flex items-center justify-center">
              <div
                style={{ clipPath: 'polygon(50% 100%, 0 0, 100% 0)' }}
                className="w-5 h-5 bg-[#E88D72] absolute -top-1.5 z-20 shadow-sm"
              />
              <motion.svg
                viewBox="0 0 220 220"
                animate={{ rotate: wheelAngle }}
                transition={{ duration: 3.1, ease: [0.16, 0.85, 0.25, 1] }}
                className="w-full h-full drop-shadow-[0_8px_18px_rgba(45,42,38,0.08)]"
              >
                {renderWheelSlices()}
              </motion.svg>
              <button
                type="button"
                onClick={handleSpinWheel}
                disabled={spinning}
                className="absolute z-10 w-14 h-14 rounded-full bg-white border-2 border-[#E88D72] shadow-[0_6px_16px_rgba(45,42,38,0.12)] flex flex-col items-center justify-center text-[#C96B51] active:scale-90 transition-transform"
              >
                <Dices className="w-4 h-4" />
                <span className="text-[10px] font-semibold leading-none mt-0.5">
                  {spinning ? '旋转中' : '开转'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* 抽中结果与一键发起约饭 */}
        {pickedFood && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl bg-[#FDF1ED] border border-[#F5D4C8] p-3.5 flex items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <div className="text-[10px] font-medium text-[#C96B51]">今天决定就是它啦</div>
              <div className="text-[15px] font-semibold text-[#2D2A26] truncate mt-0.5">
                {pickedFood.name}
              </div>
              {pickedFood.place && (
                <div className="text-[11px] text-[#8A8279] truncate">{pickedFood.place}</div>
              )}
            </div>
            <button
              type="button"
              onClick={() =>
                openAppointmentModal({
                  date: getTodayISO(),
                  startTime: '18:00',
                  endTime: '19:30',
                  location: pickedFood.place || '一起去探店',
                  activity: `一起去吃「${pickedFood.name}」`,
                  note: pickedFood.note,
                })
              }
              className="shrink-0 px-3 py-2 rounded-xl bg-[#E88D72] text-white text-[12px] font-medium flex items-center gap-1 shadow-[0_4px_12px_rgba(232,141,114,0.28)] active:scale-95 transition-transform"
            >
              <CalendarHeart className="w-3.5 h-3.5" />
              发起约饭
            </button>
          </motion.div>
        )}
      </div>

      {/* 专属美食库列表 */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h4 className="text-[13px] font-semibold text-[#2D2A26]">
            我们的美食库 ({filteredFoods.length})
          </h4>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#EFEAE2] text-[11px] font-medium text-[#E88D72] active:scale-95 transition-transform"
          >
            <Plus className="w-3.5 h-3.5" />
            添加想吃的
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2">
          {filteredFoods.map((item) => (
            <div
              key={item.id}
              className="warm-card rounded-2xl px-3.5 py-3 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-[13.5px] font-semibold text-[#2D2A26] truncate">
                  {item.name}
                </div>
                <div className="flex items-center flex-wrap gap-1.5 mt-1">
                  {item.place && <span className="text-[10px] text-[#8A8279]">{item.place}</span>}
                  {item.tags.map((t) => (
                    <span
                      key={t}
                      className="text-[9.5px] px-1.5 py-0.5 rounded bg-[#FAF8F5] border border-[#EFEAE2] text-[#6B635B]"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => deleteFood(item.id)}
                aria-label="删除美食"
                className="p-1.5 text-[#C2BAB0] hover:text-[#B86A60]"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 新增美食抽屉 */}
      <SheetModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="添加美食到专属库"
        subtitle="打好标签后就能分类摇签啦"
      >
        <form onSubmit={handleAddFood} className="space-y-3.5">
          <div>
            <label className="block text-[12px] text-[#8A8279] mb-1">菜品 / 餐厅名称</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="例如：阿婆牛杂煲"
              className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 outline-none focus:border-[#E88D72]"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[#8A8279] mb-1">位置 / 平台（选填）</label>
            <input
              type="text"
              value={newPlace}
              onChange={(e) => setNewPlace(e.target.value)}
              placeholder="例如：西门小吃街 / 外卖"
              className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 outline-none focus:border-[#E88D72]"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[#8A8279] mb-1.5">选择标签</label>
            <div className="flex flex-wrap gap-1.5">
              {FOOD_TAGS.map((tag) => {
                const active = newTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`px-3 py-1.5 rounded-full border text-[12px] ${
                      active
                        ? 'bg-[#FDF1ED] border-[#E88D72] text-[#C96B51]'
                        : 'bg-white border-[#EFEAE2] text-[#6B635B]'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className="block text-[12px] text-[#8A8279] mb-1">小备注（选填）</label>
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="比如：微辣不要香菜"
              className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 outline-none focus:border-[#E88D72]"
            />
          </div>
          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-[#E88D72] text-white font-medium text-[15px]"
          >
            收进美食库
          </button>
        </form>
      </SheetModal>
    </div>
  );
};
