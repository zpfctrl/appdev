import React, { useMemo, useRef, useState } from 'react';
import { CalendarClock, Camera, Check, Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { TodoItem } from '../../types';
import { formatFriendlyDate, getTodayISO } from '../../utils/date';
import { SheetModal } from '../common/SheetModal';

export const TodoMemoryTab: React.FC = () => {
  const { todos, addTodo, completeTodoWithMemory, reopenTodo, deleteTodo, uploadPhoto, showToast } =
    useApp();
  const [subView, setSubView] = useState<'dated' | 'longterm' | 'memories'>('dated');

  // 新增待办
  const [addOpen, setAddOpen] = useState(false);
  const [newCategory, setNewCategory] = useState<'dated' | 'longterm'>('dated');
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(getTodayISO());

  // 勾选完成 -> 上传照片与感想归档回忆
  const [completingItem, setCompletingItem] = useState<TodoItem | null>(null);
  const [memPhoto, setMemPhoto] = useState<string>('');
  const [memNote, setMemNote] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const datedList = useMemo(
    () =>
      todos
        .filter((t) => t.category === 'dated' && !t.completed)
        .sort((a, b) => (a.targetDate || '9999').localeCompare(b.targetDate || '9999')),
    [todos]
  );
  const longtermList = useMemo(
    () => todos.filter((t) => t.category === 'longterm' && !t.completed),
    [todos]
  );
  const memoriesList = useMemo(
    () =>
      todos
        .filter((t) => t.completed)
        .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || '')),
    [todos]
  );

  const totalLongterm = todos.filter((t) => t.category === 'longterm').length;
  const doneLongterm = todos.filter((t) => t.category === 'longterm' && t.completed).length;

  const openCompleteSheet = (item: TodoItem) => {
    setCompletingItem(item);
    setMemPhoto('');
    setMemNote('');
  };

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const url = await uploadPhoto(file, 900);
      setMemPhoto(url);
    } catch {
      showToast('照片上传失败，换一张试试');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleConfirmComplete = () => {
    if (!completingItem) return;
    completeTodoWithMemory(completingItem.id, memPhoto || undefined, memNote);
    setCompletingItem(null);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      showToast('写下想一起做的事吧');
      return;
    }
    addTodo({
      category: newCategory,
      title: newTitle.trim(),
      targetDate: newCategory === 'dated' ? newDate : undefined,
    });
    setNewTitle('');
    setAddOpen(false);
  };

  return (
    <div className="space-y-3.5">
      {/* 视图切换胶囊 */}
      <div className="grid grid-cols-3 gap-1 bg-white border border-[#EFEAE2] rounded-2xl p-1">
        {[
          { key: 'dated', label: `日期约定 (${datedList.length})` },
          { key: 'longterm', label: `100件小事 (${longtermList.length})` },
          { key: 'memories', label: `已完成回忆 (${memoriesList.length})` },
        ].map((tab) => {
          const active = subView === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSubView(tab.key as typeof subView)}
              className={`py-2 rounded-xl text-[11px] font-medium transition-colors ${
                active ? 'bg-[#FDF1ED] text-[#C96B51]' : 'text-[#8A8279]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 进度条与添加按钮 */}
      {subView !== 'memories' && (
        <div className="flex items-center justify-between px-1">
          {subView === 'longterm' ? (
            <div className="flex items-center gap-2 text-[11px] text-[#6B635B]">
              <span>已完成 {doneLongterm} / {totalLongterm}</span>
              <div className="w-20 h-1.5 rounded-full bg-[#EFEAE2] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#8FB996]"
                  style={{
                    width: `${totalLongterm ? Math.round((doneLongterm / totalLongterm) * 100) : 0}%`,
                  }}
                />
              </div>
            </div>
          ) : (
            <span className="text-[11px] text-[#8A8279]">按日期排序，勾选可存照片归档</span>
          )}

          <button
            type="button"
            onClick={() => {
              setNewCategory(subView === 'longterm' ? 'longterm' : 'dated');
              setAddOpen(true);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#E88D72] text-white text-[11.5px] font-medium shadow-[0_4px_12px_rgba(232,141,114,0.28)] active:scale-95 transition-transform"
          >
            <Plus className="w-3.5 h-3.5" />
            添加约定
          </button>
        </div>
      )}

      {/* 列表区 */}
      {subView === 'dated' && (
        <div className="space-y-2.5">
          {datedList.length === 0 ? (
            <div className="warm-card rounded-2xl p-5 text-center text-[12px] text-[#8A8279]">
              近期指定日期约定都完成啦，真棒～
            </div>
          ) : (
            datedList.map((item) => (
              <div
                key={item.id}
                className="warm-card rounded-[20px] p-3.5 flex items-center gap-3"
              >
                <button
                  type="button"
                  onClick={() => openCompleteSheet(item)}
                  aria-label="完成并记录回忆"
                  className="w-6 h-6 rounded-full border-2 border-[#E88D72]/70 flex items-center justify-center shrink-0 hover:bg-[#FDF1ED] transition-colors"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-medium text-[#2D2A26]">
                    {item.title}
                  </div>
                  {item.targetDate && (
                    <div className="text-[11px] text-[#C96B51] mt-1 inline-flex items-center gap-1">
                      <CalendarClock className="w-3 h-3" />
                      {formatFriendlyDate(item.targetDate)}（{item.targetDate}）
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => deleteTodo(item.id)}
                  className="p-1.5 text-[#C5BCB2] hover:text-[#B86A60]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {subView === 'longterm' && (
        <div className="space-y-2.5">
          {longtermList.length === 0 ? (
            <div className="warm-card rounded-2xl p-5 text-center text-[12px] text-[#8A8279]">
              快添上想一起打卡的新愿望吧～
            </div>
          ) : (
            longtermList.map((item) => (
              <div
                key={item.id}
                className="warm-card rounded-[20px] p-3.5 flex items-center gap-3"
              >
                <button
                  type="button"
                  onClick={() => openCompleteSheet(item)}
                  aria-label="完成并记录回忆"
                  className="w-6 h-6 rounded-full border-2 border-[#8FB996] flex items-center justify-center shrink-0 hover:bg-[#EFF6F1] transition-colors"
                />
                <div className="min-w-0 flex-1 text-[13.5px] font-medium text-[#2D2A26]">
                  {item.title}
                </div>
                <button
                  type="button"
                  onClick={() => deleteTodo(item.id)}
                  className="p-1.5 text-[#C5BCB2] hover:text-[#B86A60]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {subView === 'memories' && (
        <div className="space-y-3">
          {memoriesList.length === 0 ? (
            <div className="warm-card rounded-2xl p-5 text-center text-[12px] text-[#8A8279]">
              勾选任意待办就能顺手上传照片，在这里留成回忆相册哦
            </div>
          ) : (
            memoriesList.map((item) => (
              <article
                key={item.id}
                className="warm-card rounded-[24px] overflow-hidden"
              >
                {item.memoryPhoto && (
                  <img
                    src={item.memoryPhoto}
                    alt={item.title}
                    className="w-full h-[168px] object-cover"
                  />
                )}
                <div className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#46724E] bg-[#EFF6F1] px-2 py-0.5 rounded-full">
                      <Check className="w-3 h-3" />
                      已完成 · {item.completedAt || getTodayISO()}
                    </span>
                    <button
                      type="button"
                      onClick={() => reopenTodo(item.id)}
                      className="text-[10.5px] text-[#B3ABA1] hover:text-[#6B635B]"
                    >
                      放回待办
                    </button>
                  </div>
                  <h4 className="text-[14px] font-semibold text-[#2D2A26]">
                    {item.title}
                  </h4>
                  {item.memoryNote && (
                    <p className="text-[12.5px] text-[#5D554D] leading-relaxed">
                      {item.memoryNote}
                    </p>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* 新增待办抽屉 */}
      <SheetModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="添加共同约定"
        subtitle="可以选指定日期，也可以放进长期 100 件小事"
      >
        <form onSubmit={handleAdd} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setNewCategory('dated')}
              className={`py-2 rounded-xl border text-[12px] font-medium ${
                newCategory === 'dated'
                  ? 'bg-[#FDF1ED] border-[#E88D72] text-[#C96B51]'
                  : 'bg-white border-[#EFEAE2] text-[#8A8279]'
              }`}
            >
              指定日期的约定
            </button>
            <button
              type="button"
              onClick={() => setNewCategory('longterm')}
              className={`py-2 rounded-xl border text-[12px] font-medium ${
                newCategory === 'longterm'
                  ? 'bg-[#EFF6F1] border-[#8FB996] text-[#46724E]'
                  : 'bg-white border-[#EFEAE2] text-[#8A8279]'
              }`}
            >
              长期共同待办
            </button>
          </div>

          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="例如：一起去看跨年烟花"
            className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 outline-none focus:border-[#E88D72]"
          />

          {newCategory === 'dated' && (
            <div>
              <label className="block text-[12px] text-[#8A8279] mb-1">约定日期</label>
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 outline-none focus:border-[#E88D72]"
              />
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-[#E88D72] text-white font-medium text-[15px]"
          >
            加入清单
          </button>
        </form>
      </SheetModal>

      {/* 勾选完成 -> 上传照片和感想归档回忆抽屉 */}
      <SheetModal
        open={Boolean(completingItem)}
        onClose={() => setCompletingItem(null)}
        title="珍藏这份共同回忆"
        subtitle={completingItem?.title}
      >
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full h-[160px] rounded-2xl border-2 border-dashed border-[#DFD5C8] bg-white overflow-hidden flex flex-col items-center justify-center gap-2 text-[#8A8279] hover:border-[#E88D72] transition-colors"
          >
            {uploadingPhoto ? (
              <div className="flex flex-col items-center gap-1.5 text-[#E88D72]">
                <Loader2 className="w-6 h-6 animate-spin" />
                <span className="text-[12px]">正在压缩并上传照片…</span>
              </div>
            ) : memPhoto ? (
              <img src={memPhoto} alt="回忆照片" className="w-full h-full object-cover" />
            ) : (
              <>
                <Camera className="w-6 h-6 text-[#E88D72]" />
                <span className="text-[12px]">顺手上传 1 张照片（选填，自动同步云端）</span>
              </>
            )}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handlePickPhoto}
          />

          <textarea
            rows={3}
            value={memNote}
            onChange={(e) => setMemNote(e.target.value)}
            placeholder="写一句当时的感想或好玩的小插曲…"
            className="w-full rounded-2xl bg-white border border-[#EFEAE2] px-3.5 py-2.5 text-[14px] outline-none focus:border-[#E88D72] resize-none"
          />

          <button
            type="button"
            onClick={handleConfirmComplete}
            className="w-full py-3 rounded-2xl bg-[#8FB996] text-white font-medium text-[15px] shadow-[0_8px_20px_rgba(143,185,150,0.35)] flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" />
            完成打卡并归档回忆
          </button>
        </div>
      </SheetModal>
    </div>
  );
};
