import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarHeart,
  Dices,
  Download,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DRINK_SUB_TAGS, FOOD_SUB_TAGS } from '../../data/foodCatalog';
import type { FoodCategory, FoodItem } from '../../types';
import { getTodayISO } from '../../utils/date';
import { hapticLight, hapticMedium, hapticSuccess } from '../../utils/haptics';
import { SheetModal } from '../common/SheetModal';

const WHEEL_COLORS = ['#FFE4E1', '#E3F0FF', '#E4F8E9', '#FFF2DC', '#F3E8FF', '#EFEFF4'];

const FORTUNE_NUMBERS = ['第壹签', '第贰签', '第叁签', '第伍签', '第柒签', '第捌签', '第玖签'];
const FORTUNE_BLESSINGS_FOOD = [
  '上上食签 · 宜双人分食热乎美味',
  '大吉食签 · 宜慢悠悠吃顿好的',
  '喜乐食签 · 宜多加一份喜欢的配菜',
  '圆满食签 · 宜饭后手牵手散步',
];
const FORTUNE_BLESSINGS_DRINK = [
  '上上茶签 · 宜半糖少冰配好心情',
  '甜蜜茶签 · 宜一人一杯贴贴喝',
  '清爽茶签 · 宜加满喜欢的 Q 弹小料',
  '心动茶签 · 宜顺路给 TA 也带一杯',
];

export const FoodDecider: React.FC = () => {
  const {
    foods,
    addFood,
    deleteFood,
    importPresetFoods100,
    openAppointmentModal,
    sendTextMessage,
    setActiveTab,
    showToast,
  } = useApp();

  // 一级大类：全部 | 美食 | 奶茶饮品
  const [categoryFilter, setCategoryFilter] = useState<'all' | FoodCategory>('all');
  const [selectedTag, setSelectedTag] = useState<string>('全部');
  const [searchText, setSearchText] = useState('');
  const [mode, setMode] = useState<'shake' | 'cards' | 'wheel'>('shake');
  const [importing, setImporting] = useState(false);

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

  // 新增美食/奶茶抽屉
  const [addOpen, setAddOpen] = useState(false);
  const [newCategory, setNewCategory] = useState<FoodCategory>('food');
  const [newName, setNewName] = useState('');
  const [newPlace, setNewPlace] = useState('');
  const [newNote, setNewNote] = useState('');
  const [newTags, setNewTags] = useState<string[]>(['正餐盖饭']);

  const foodCount = useMemo(() => foods.filter((f) => f.category !== 'drink').length, [foods]);
  const drinkCount = useMemo(() => foods.filter((f) => f.category === 'drink').length, [foods]);

  const activeSubTags = useMemo(() => {
    if (categoryFilter === 'food') return FOOD_SUB_TAGS;
    if (categoryFilter === 'drink') return DRINK_SUB_TAGS;
    return [...FOOD_SUB_TAGS.slice(0, 6), ...DRINK_SUB_TAGS];
  }, [categoryFilter]);

  const filteredFoods = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return foods.filter((f) => {
      const cat = f.category || 'food';
      if (categoryFilter !== 'all' && cat !== categoryFilter) return false;
      if (selectedTag !== '全部' && !f.tags.includes(selectedTag)) return false;
      if (q && !f.name.toLowerCase().includes(q) && !(f.place || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [foods, categoryFilter, selectedTag, searchText]);

  const triggerShakeDraw = useCallback(() => {
    if (filteredFoods.length === 0) {
      showToast('当前分类下还没有备选项哦');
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
      const pool = chosen.category === 'drink' ? FORTUNE_BLESSINGS_DRINK : FORTUNE_BLESSINGS_FOOD;
      const blessing = pool[Math.floor(Math.random() * pool.length)];
      setStickFortune({ food: chosen, numLabel, blessing });
      setPickedFood(chosen);
      setShaking(false);
      hapticSuccess();
    }, 900);
  }, [filteredFoods, shaking, showToast]);

  const handleEnableMotion = async () => {
    try {
      const dme = DeviceMotionEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof dme !== 'undefined' && typeof dme.requestPermission === 'function') {
        const res = await dme.requestPermission();
        if (res !== 'granted') {
          showToast('未获得摇一摇权限，也可以直接点签筒摇签哦');
          return;
        }
      }
      setMotionEnabled(true);
      showToast('已开启真机摇一摇，晃动手机就能出签！');
    } catch {
      setMotionEnabled(true);
    }
  };

  useEffect(() => {
    if (!motionEnabled || mode !== 'shake') return;
    const onMotion = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity;
      if (!acc) return;
      const magnitude = Math.abs(acc.x || 0) + Math.abs(acc.y || 0) + Math.abs(acc.z || 0);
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
      showToast('当前分类下还没有备选项哦');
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

  const wheelItems = useMemo(() => {
    const shuffled = [...filteredFoods].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 8);
  }, [filteredFoods]);

  const handleSpinWheel = () => {
    if (wheelItems.length === 0 || spinning) {
      if (wheelItems.length === 0) showToast('当前分类下还没有备选项哦');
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
      showToast('请填写名称');
      return;
    }
    addFood({
      name: newName.trim(),
      category: newCategory,
      place: newPlace.trim() || undefined,
      note: newNote.trim() || undefined,
      tags: newTags.length > 0 ? newTags : [newCategory === 'drink' ? '鲜奶茶' : '正餐盖饭'],
    });
    setNewName('');
    setNewPlace('');
    setNewNote('');
    setAddOpen(false);
  };

  const handleShareToChat = async (food: FoodItem) => {
    const verb = food.category === 'drink' ? '喝' : '吃';
    await sendTextMessage(
      `🎋 我刚刚摇签抽中了「${food.name}」${food.place ? `（${food.place}）` : ''}，今天一起${verb}这个好不好呀？`
    );
    setActiveTab('chat');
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
            fill="#1C1C1E"
            fontSize="10"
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
    <div className="space-y-3.5">
      {/* 一级大类切换：全部 | 🍜 美食 | 🧋 奶茶饮品 */}
      <div className="bg-[#E5E5EA]/70 rounded-2xl p-1 grid grid-cols-3 gap-1">
        {[
          { key: 'all', label: `全部 (${foods.length})` },
          { key: 'food', label: `🍜 美食 (${foodCount})` },
          { key: 'drink', label: `🧋 奶茶 (${drinkCount})` },
        ].map((cat) => {
          const active = categoryFilter === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => {
                hapticLight();
                setCategoryFilter(cat.key as typeof categoryFilter);
                setSelectedTag('全部');
                setFlippedIndex(null);
                setStickFortune(null);
                setPickedFood(null);
              }}
              className={`py-2 rounded-xl text-[12px] font-semibold transition-all ${
                active ? 'bg-white text-[#1C1C1E] shadow-xs' : 'text-[#636366]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* 细分标签横滑栏 */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {['全部', ...activeSubTags].map((tag) => {
          const active = selectedTag === tag;
          return (
            <button
              key={tag}
              type="button"
              onClick={() => {
                setSelectedTag(tag);
                setFlippedIndex(null);
                setStickFortune(null);
              }}
              className={`shrink-0 px-3 py-1.5 rounded-full text-[12px] font-medium transition-all ${
                active
                  ? 'bg-[#1C1C1E] text-white'
                  : 'bg-white text-[#636366] border border-black/[0.06]'
              }`}
            >
              {tag}
            </button>
          );
        })}
      </div>

      {/* 若纯美食不足 50 道或总数不足 100 道，提供一键补全 80 道精选美食与 30 款人气奶茶 */}
      {(foodCount < 50 || foods.length < 100) && (
        <button
          type="button"
          disabled={importing}
          onClick={async () => {
            setImporting(true);
            await importPresetFoods100();
            setImporting(false);
          }}
          className="w-full py-2.5 px-4 rounded-2xl bg-[#EEF6FF] border border-[#CFE4FA] text-[#007AFF] text-[12.5px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
        >
          <Download className="w-4 h-4" />
          {importing ? '正在导入 110 道精选库…' : '✨ 一键补全 80 道精选美食与 30 款人气奶茶'}
        </button>
      )}

      {/* 吃啥摇签筒 / 盲盒 / 转盘主卡片 */}
      <div className="apple-card rounded-[26px] p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-[15.5px] font-semibold text-[#1C1C1E]">
              {categoryFilter === 'drink' ? '今天喝什么奶茶？' : '今天吃什么？'}
            </h3>
            <p className="text-[11px] text-[#8E8E93]">
              当前签池 {filteredFoods.length} 项
            </p>
          </div>
          <div className="inline-flex bg-[#F2F2F7] rounded-full p-0.5">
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
                  mode === item.key ? 'bg-white text-[#1C1C1E] shadow-xs' : 'text-[#8E8E93]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* 模式 1：摇签筒 */}
        {mode === 'shake' && (
          <div className="flex flex-col items-center py-1 space-y-3.5">
            <div className="relative h-[182px] w-full flex flex-col items-center justify-end">
              <AnimatePresence>
                {stickFortune && !shaking && (
                  <motion.div
                    initial={{ y: 42, opacity: 0, scale: 0.78 }}
                    animate={{ y: -8, opacity: 1, scale: 1 }}
                    exit={{ y: 20, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                    className="absolute top-0 z-20 px-5 py-3 rounded-2xl bg-white border-2 border-[#FF6B6B] shadow-[0_14px_32px_rgba(255,107,107,0.2)] text-center max-w-[270px]"
                  >
                    <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#FF5E62] bg-[#FFF1F0] px-2 py-0.5 rounded-full">
                      <Sparkles className="w-3 h-3" />
                      {stickFortune.numLabel} ·{' '}
                      {stickFortune.food.category === 'drink' ? '🧋奶茶饮品' : '🍜美食'}
                    </div>
                    <div className="text-[17px] font-bold text-[#1C1C1E] mt-1">
                      {stickFortune.food.name}
                    </div>
                    <div className="text-[10.5px] text-[#8E8E93] mt-0.5">
                      {stickFortune.blessing}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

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
                className="relative flex flex-col items-center focus:outline-none"
                aria-label="点击摇签筒"
              >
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
                      className="w-2.5 h-14 rounded-t-full bg-[linear-gradient(to_bottom,#FF6B6B_0%,#FF6B6B_22%,#F7E7CE_22%,#E9CCA1_100%)] border border-[#D4B387]"
                    />
                  ))}
                </div>

                <div className="relative z-10 w-[94px] h-[104px] rounded-b-[26px] rounded-t-[10px] bg-[linear-gradient(135deg,#F5E4CD_0%,#E2C39E_58%,#CFA77E_100%)] border border-[#C89D72] shadow-[0_12px_26px_rgba(0,0,0,0.12)] flex flex-col items-center justify-center">
                  <div className="px-2 py-2 rounded-xl bg-white/95 border border-[#E5C9A8] shadow-inner">
                    <span className="block text-[13px] font-bold tracking-[0.22em] text-[#7D4F2E] [writing-mode:vertical-rl]">
                      {categoryFilter === 'drink' ? '茶签' : '食签'}
                    </span>
                  </div>
                </div>
              </motion.button>
            </div>

            <div className="flex items-center gap-2 w-full">
              <button
                type="button"
                onClick={triggerShakeDraw}
                disabled={shaking}
                className="flex-1 py-2.5 rounded-2xl bg-[#FF5E62] text-white text-[13.5px] font-semibold shadow-[0_8px_20px_rgba(255,94,98,0.28)] flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
              >
                <RefreshCw className={`w-4 h-4 ${shaking ? 'animate-spin' : ''}`} />
                <span>{shaking ? '正在哗啦啦摇签…' : '摇一摇出签'}</span>
              </button>

              <button
                type="button"
                onClick={handleEnableMotion}
                className={`px-3 py-2.5 rounded-2xl text-[11.5px] font-medium inline-flex items-center gap-1 shrink-0 ${
                  motionEnabled
                    ? 'bg-[#EDFBF0] text-[#1D7A34]'
                    : 'bg-[#F2F2F7] text-[#3A3A3C]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                {motionEnabled ? '摇晃已开' : '晃手机'}
              </button>
            </div>
          </div>
        )}

        {/* 模式 2：盲盒翻牌 */}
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
                    className="perspective-1000 h-[130px] w-full focus:outline-none"
                  >
                    <motion.div
                      animate={{ rotateY: isFlipped ? 180 : 0 }}
                      transition={{ duration: 0.5, type: 'spring', stiffness: 210, damping: 22 }}
                      className="relative w-full h-full preserve-3d"
                    >
                      <div className="absolute inset-0 backface-hidden rounded-2xl bg-[linear-gradient(150deg,#FFF3F2_0%,#FFE4E2_100%)] border border-[#FFD1CE] flex flex-col items-center justify-center gap-1.5">
                        <span className="text-[22px]">
                          {categoryFilter === 'drink' ? '🧋' : '🍽️'}
                        </span>
                        <span className="text-[11px] font-semibold text-[#D94A4A]">
                          盲盒 {idx + 1}
                        </span>
                        <span className="text-[9.5px] text-[#E07A7A]">轻点翻开</span>
                      </div>
                      <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-2xl bg-white border-2 border-[#FF6B6B] p-2.5 flex flex-col items-center justify-center text-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-[#FF5E62]" />
                        <div className="text-[12px] font-semibold text-[#1C1C1E] leading-snug line-clamp-2">
                          {food?.name || '神秘美食'}
                        </div>
                        {food?.place && (
                          <div className="text-[9.5px] text-[#8E8E93] line-clamp-1">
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
                  onClick={() => {
                    hapticLight();
                    setFlippedIndex(null);
                    setCardChoices(pickThreeCards());
                  }}
                  className="inline-flex items-center gap-1 text-[12px] text-[#007AFF] font-medium"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  洗牌重抽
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
                className="w-5 h-5 bg-[#FF5E62] absolute -top-1.5 z-20"
              />
              <motion.svg
                viewBox="0 0 220 220"
                animate={{ rotate: wheelAngle }}
                transition={{ duration: 3.1, ease: [0.16, 0.85, 0.25, 1] }}
                className="w-full h-full drop-shadow-md"
              >
                {renderWheelSlices()}
              </motion.svg>
              <button
                type="button"
                onClick={handleSpinWheel}
                disabled={spinning}
                className="absolute z-10 w-14 h-14 rounded-full bg-white border-2 border-[#FF5E62] shadow-md flex flex-col items-center justify-center text-[#FF5E62] active:scale-90 transition-transform"
              >
                <Dices className="w-4 h-4" />
                <span className="text-[10px] font-semibold leading-none mt-0.5">
                  {spinning ? '旋转' : '开转'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* 抽中结果：支持「发到聊天问 TA」和「发起约饭」 */}
        {pickedFood && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl bg-[#FFF1F0] border border-[#FFD6D3] p-3.5 space-y-2.5"
          >
            <div>
              <div className="text-[10.5px] font-semibold text-[#FF5E62]">
                今天决定就是它啦 · {pickedFood.category === 'drink' ? '🧋奶茶饮品' : '🍜美食'}
              </div>
              <div className="text-[15.5px] font-bold text-[#1C1C1E] mt-0.5">
                {pickedFood.name}
              </div>
              {(pickedFood.place || pickedFood.note) && (
                <div className="text-[11.5px] text-[#636366] mt-0.5">
                  {pickedFood.place}
                  {pickedFood.note ? ` · ${pickedFood.note}` : ''}
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleShareToChat(pickedFood)}
                className="py-2 rounded-xl bg-white text-[#1C1C1E] text-[12px] font-semibold flex items-center justify-center gap-1 shadow-2xs active:scale-95 transition-transform"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#007AFF]" />
                发到聊天问TA
              </button>
              <button
                type="button"
                onClick={() =>
                  openAppointmentModal({
                    date: getTodayISO(),
                    startTime: '18:00',
                    endTime: '19:30',
                    location: pickedFood.place || '一起决定',
                    activity: `一起去${pickedFood.category === 'drink' ? '喝' : '吃'}「${
                      pickedFood.name
                    }」`,
                    note: pickedFood.note,
                  })
                }
                className="py-2 rounded-xl bg-[#FF5E62] text-white text-[12px] font-semibold flex items-center justify-center gap-1 shadow-xs active:scale-95 transition-transform"
              >
                <CalendarHeart className="w-3.5 h-3.5" />
                发起约饭
              </button>
            </div>
          </motion.div>
        )}
      </div>

      {/* 美食与奶茶库搜索 + 列表 */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h4 className="text-[13.5px] font-semibold text-[#1C1C1E]">
            {categoryFilter === 'drink'
              ? '奶茶饮品库'
              : categoryFilter === 'food'
              ? '常用美食库'
              : '全部美食与奶茶'}{' '}
            ({filteredFoods.length})
          </h4>
          <button
            type="button"
            onClick={() => {
              setNewCategory(categoryFilter === 'drink' ? 'drink' : 'food');
              setNewTags([categoryFilter === 'drink' ? '鲜奶茶' : '正餐盖饭']);
              setAddOpen(true);
            }}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-black/[0.06] text-[11.5px] font-semibold text-[#007AFF] active:scale-95 transition-transform"
          >
            <Plus className="w-3.5 h-3.5" />
            自定义添加
          </button>
        </div>

        {/* Apple 风格搜索框 */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#8E8E93] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="搜索想吃的菜名、火锅或奶茶品牌…"
            className="w-full rounded-2xl bg-white border border-black/[0.06] pl-10 pr-4 py-2.5 text-[14px] outline-none focus:ring-2 focus:ring-[#007AFF]/25"
          />
        </div>

        <div className="grid grid-cols-1 gap-2">
          {filteredFoods.map((item) => (
            <div
              key={item.id}
              className="apple-card rounded-2xl px-3.5 py-3 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] shrink-0">
                    {item.category === 'drink' ? '🧋' : '🍜'}
                  </span>
                  <span className="text-[14px] font-semibold text-[#1C1C1E] truncate">
                    {item.name}
                  </span>
                </div>
                <div className="flex items-center flex-wrap gap-1.5 mt-1">
                  {item.place && <span className="text-[10.5px] text-[#8E8E93]">{item.place}</span>}
                  {item.tags.map((t) => (
                    <span
                      key={t}
                      className="text-[9.5px] px-1.5 py-0.5 rounded-md bg-[#F2F2F7] text-[#636366] font-medium"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => deleteFood(item.id)}
                aria-label="删除"
                className="p-1.5 text-[#C7C7CC] hover:text-[#FF3B30] shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 自定义添加美食/奶茶抽屉 */}
      <SheetModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="添加美食或奶茶"
        subtitle="按大类区分后，摇签和筛选更顺手"
      >
        <form onSubmit={handleAddFood} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setNewCategory('food');
                setNewTags(['正餐盖饭']);
              }}
              className={`py-2.5 rounded-xl text-[13px] font-semibold border ${
                newCategory === 'food'
                  ? 'bg-[#FFF1F0] border-[#FF6B6B] text-[#FF5E62]'
                  : 'bg-white border-black/[0.06] text-[#8E8E93]'
              }`}
            >
              🍜 美食正餐 / 小吃
            </button>
            <button
              type="button"
              onClick={() => {
                setNewCategory('drink');
                setNewTags(['鲜奶茶']);
              }}
              className={`py-2.5 rounded-xl text-[13px] font-semibold border ${
                newCategory === 'drink'
                  ? 'bg-[#EEF6FF] border-[#007AFF] text-[#007AFF]'
                  : 'bg-white border-black/[0.06] text-[#8E8E93]'
              }`}
            >
              🧋 奶茶饮品 / 甜品
            </button>
          </div>

          <div>
            <label className="block text-[12px] text-[#8E8E93] mb-1">名称</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={newCategory === 'drink' ? '例如：喜茶 · 轻芝莓莓' : '例如：阿婆牛杂煲'}
              className="w-full rounded-xl bg-white border border-black/[0.08] px-3.5 py-2.5 outline-none"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[#8E8E93] mb-1">地点 / 品牌（选填）</label>
            <input
              type="text"
              value={newPlace}
              onChange={(e) => setNewPlace(e.target.value)}
              placeholder="例如：西门商业街 / 外卖"
              className="w-full rounded-xl bg-white border border-black/[0.08] px-3.5 py-2.5 outline-none"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[#8E8E93] mb-1.5">细分标签</label>
            <div className="flex flex-wrap gap-1.5">
              {(newCategory === 'drink' ? DRINK_SUB_TAGS : FOOD_SUB_TAGS).map((tag) => {
                const active = newTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setNewTags((prev) =>
                        prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                      )
                    }
                    className={`px-3 py-1.5 rounded-full text-[12px] font-medium ${
                      active
                        ? 'bg-[#1C1C1E] text-white'
                        : 'bg-white border border-black/[0.08] text-[#636366]'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className="block text-[12px] text-[#8E8E93] mb-1">小备注（选填）</label>
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="例如：微辣不要香菜 / 三分糖去冰"
              className="w-full rounded-xl bg-white border border-black/[0.08] px-3.5 py-2.5 outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-[#1C1C1E] text-white font-semibold text-[15px]"
          >
            收进列表
          </button>
        </form>
      </SheetModal>
    </div>
  );
};
