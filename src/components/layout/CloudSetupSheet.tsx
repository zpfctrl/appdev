import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  Loader2,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  getActiveCloudConfig,
  saveCloudConfig,
  testCloudConnection,
} from '../../services/supabase';
import schemaSqlRaw from '../../../supabase/schema.sql?raw';
import { SheetModal } from '../common/SheetModal';

export const CloudSetupSheet: React.FC = () => {
  const {
    cloudModalOpen,
    setCloudModalOpen,
    refreshCloudConfigState,
    refreshFromCloud,
    showToast,
  } = useApp();

  const [url, setUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (cloudModalOpen) {
      const active = getActiveCloudConfig();
      setUrl(active?.url || '');
      setAnonKey(active?.anonKey || '');
      setStatusMsg(null);
    }
  }, [cloudModalOpen]);

  const handleSaveAndTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || !anonKey.trim()) {
      setStatusMsg({ ok: false, text: '请把 Supabase Project URL 和 Anon Key 都粘贴完整哦' });
      return;
    }
    saveCloudConfig({ url: url.trim(), anonKey: anonKey.trim() });
    refreshCloudConfigState();
    setTesting(true);
    const res = await testCloudConnection();
    setTesting(false);
    setStatusMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      showToast('云端连接成功！安卓与 iOS 可实时同步啦');
      await refreshFromCloud();
    }
  };

  const handleDisconnect = () => {
    saveCloudConfig(null);
    refreshCloudConfigState();
    setUrl('');
    setAnonKey('');
    setStatusMsg({ ok: false, text: '已切回本地离线体验模式' });
  };

  return (
    <SheetModal
      open={cloudModalOpen}
      onClose={() => setCloudModalOpen(false)}
      title="跨端云同步（Supabase）"
      subtitle="免费开通后，你的安卓与对象的 iPhone 秒级实时同步"
    >
      <div className="space-y-4">
        <form onSubmit={handleSaveAndTest} className="warm-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2D2A26]">
            <Cloud className="w-4 h-4 text-[#E88D72]" />
            填入 Supabase 连接信息
          </div>

          <div>
            <label className="block text-[11.5px] text-[#8A8279] mb-1">Project URL</label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://xxxxx.supabase.co"
              className="w-full rounded-xl bg-[#FAF8F5] border border-[#EFEAE2] px-3 py-2.5 text-[13.5px] outline-none focus:border-[#E88D72]"
            />
          </div>

          <div>
            <label className="block text-[11.5px] text-[#8A8279] mb-1">
              Publishable / Anon Public Key
            </label>
            <textarea
              rows={3}
              value={anonKey}
              onChange={(e) => setAnonKey(e.target.value)}
              placeholder="sb_publishable_... 或 eyJhbGci..."
              className="w-full rounded-xl bg-[#FAF8F5] border border-[#EFEAE2] px-3 py-2 text-[12.5px] font-mono outline-none focus:border-[#E88D72] resize-none"
            />
          </div>

          {statusMsg && (
            <div
              className={`rounded-xl px-3 py-2.5 text-[12px] flex items-start gap-2 ${
                statusMsg.ok
                  ? 'bg-[#EFF6F1] border border-[#CEE3D2] text-[#3F6B46]'
                  : 'bg-[#FDF1ED] border border-[#F5D4C8] text-[#B85842]'
              }`}
            >
              {statusMsg.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <CloudOff className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{statusMsg.text}</span>
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={testing}
              className="flex-1 py-2.5 rounded-xl bg-[#E88D72] text-white text-[13.5px] font-medium flex items-center justify-center gap-1.5 shadow-[0_6px_16px_rgba(232,141,114,0.28)] active:scale-[0.98] transition-transform"
            >
              {testing && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{testing ? '正在检测连接…' : '保存并检测连接'}</span>
            </button>
            {url && (
              <button
                type="button"
                onClick={handleDisconnect}
                className="px-3.5 py-2.5 rounded-xl bg-white border border-[#EFEAE2] text-[12px] text-[#8A8279]"
              >
                断开
              </button>
            )}
          </div>
        </form>

        {/* 保姆级简明免费指引 */}
        <div className="warm-card rounded-2xl p-4 space-y-3 text-[12px] text-[#5D554D] leading-relaxed">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#2D2A26]">
              <Sparkles className="w-4 h-4 text-[#8FB996]" />
              3 分钟免费开通联网与双端安装
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(schemaSqlRaw);
                  showToast('已复制全部建表 SQL，去 SQL Editor 粘贴运行即可');
                } catch {
                  showToast('复制失败，请直接打开项目里的 supabase/schema.sql 复制');
                }
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FDF1ED] border border-[#F5D4C8] text-[#C96B51] text-[11px] font-medium active:scale-95 transition-transform"
            >
              <Copy className="w-3 h-3" />
              一键复制建表 SQL
            </button>
          </div>
          <ol className="list-decimal pl-4 space-y-1.5">
            <li>
              前往 <span className="font-medium text-[#2D2A26]">supabase.com</span> 免费注册并新建项目，在左侧{' '}
              <span className="font-medium text-[#2D2A26]">SQL Editor</span> 中粘贴运行项目里的{' '}
              <code className="px-1 py-0.5 rounded bg-[#FAF8F5] border border-[#EFEAE2]">
                supabase/schema.sql
              </code>
              。
            </li>
            <li>
              在 <span className="font-medium text-[#2D2A26]">Project Settings → API</span> 复制 Project URL 与 Anon Key 填入上方（或写入项目{' '}
              <code className="px-1 py-0.5 rounded bg-[#FAF8F5] border border-[#EFEAE2]">.env</code> 打包内置，双方装上就能免填直接用）。
            </li>
            <li>
              <span className="inline-flex items-center gap-1 font-medium text-[#2D2A26]">
                <Smartphone className="w-3.5 h-3.5 text-[#E88D72]" />
                对象 iOS 免费免签全屏装法：
              </span>{' '}
              部署到免费 Vercel 后，让对象在 iPhone Safari 打开链接 → 点底部「分享」图标 → 选{' '}
              <span className="font-semibold text-[#C96B51]">「添加到主屏幕」</span>，即可生成桌面图标、100% 全屏且永不掉签！你的安卓可直接用 GitHub Actions 免费生成的{' '}
              <code className="px-1 py-0.5 rounded bg-[#FAF8F5] border border-[#EFEAE2]">.apk</code> 安装。
            </li>
          </ol>
        </div>
      </div>
    </SheetModal>
  );
};
