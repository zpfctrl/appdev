import React, { useEffect, useState } from 'react';
import { ExternalLink, Loader2, LocateFixed, MapPin, Navigation, Send } from 'lucide-react';
import type { ChatLocationMeta } from '../../types';
import { SheetModal } from '../common/SheetModal';

interface LocationPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSend: (loc: ChatLocationMeta) => Promise<void>;
}

export const LocationPickerModal: React.FC<LocationPickerModalProps> = ({
  open,
  onClose,
  onSend,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [address, setAddress] = useState('');
  const [detail, setDetail] = useState('');
  const [sending, setSending] = useState(false);

  const locateNow = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('当前设备不支持定位功能');
      return;
    }
    setLoading(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setCoords({ lat, lng });

        // 免费免 Key 中文逆地理编码
        try {
          const resp = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=zh`
          );
          if (resp.ok) {
            const data = await resp.json();
            const parts = [
              data.principalSubdivision,
              data.city,
              data.locality,
            ].filter(Boolean);
            const unique = Array.from(new Set(parts)).join(' ');
            setAddress(unique || `当前位置 (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
          } else {
            setAddress(`当前位置 (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
          }
        } catch {
          setAddress(`当前位置 (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
        } finally {
          setLoading(false);
        }
      },
      (err) => {
        setLoading(false);
        if (err.code === 1) {
          setError('未获得定位权限，请在手机/浏览器设置中允许获取位置后再试');
        } else {
          setError('暂时获取不到 GPS 信号，可以点重试或手动填下你现在在哪里');
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 }
    );
  };

  useEffect(() => {
    if (open) {
      setDetail('');
      locateNow();
    }
  }, [open]);

  const handleConfirm = async () => {
    if (!coords && !address.trim()) return;
    setSending(true);
    await onSend({
      lat: coords?.lat ?? 39.9042,
      lng: coords?.lng ?? 116.4074,
      address: address.trim() || '我当前所在位置',
      detail: detail.trim() || undefined,
    });
    setSending(false);
    onClose();
  };

  const bbox = coords
    ? `${coords.lng - 0.008},${coords.lat - 0.006},${coords.lng + 0.008},${coords.lat + 0.006}`
    : '';

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title="发送我的实时位置"
      subtitle="让对方一眼看到你此刻在哪里，支持一键导航来找你"
    >
      <div className="space-y-3.5">
        <div className="rounded-[22px] overflow-hidden border border-black/[0.08] bg-[#F2F2F7] h-[190px] relative flex items-center justify-center">
          {loading ? (
            <div className="flex flex-col items-center gap-2 text-[#8E8E93]">
              <Loader2 className="w-6 h-6 animate-spin text-[#007AFF]" />
              <span className="text-[12.5px]">正在精准定位你的位置…</span>
            </div>
          ) : coords ? (
            <iframe
              title="我的当前位置地图"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${coords.lat},${coords.lng}`}
              className="w-full h-full border-0"
            />
          ) : (
            <div className="px-6 text-center space-y-2">
              <MapPin className="w-7 h-7 text-[#FF5E62] mx-auto" />
              <p className="text-[12px] text-[#8E8E93] leading-relaxed">{error}</p>
            </div>
          )}

          <button
            type="button"
            onClick={locateNow}
            className="absolute right-3 bottom-3 px-3 py-1.5 rounded-full bg-white/95 shadow-md text-[11.5px] font-medium text-[#1C1C1E] flex items-center gap-1 active:scale-95 transition-transform"
          >
            <LocateFixed className="w-3.5 h-3.5 text-[#007AFF]" />
            重新定位
          </button>
        </div>

        <div className="apple-card rounded-2xl p-3.5 space-y-2.5">
          <div>
            <label className="block text-[11.5px] text-[#8E8E93] mb-1">位置名称</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="例如：图书馆三楼 / 万象城星巴克"
              className="w-full rounded-xl bg-[#F2F2F7] px-3 py-2 text-[14.5px] outline-none"
            />
          </div>
          <div>
            <label className="block text-[11.5px] text-[#8E8E93] mb-1">附一句话（选填）</label>
            <input
              type="text"
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder="例如：我就在靠窗的位置等你～"
              className="w-full rounded-xl bg-[#F2F2F7] px-3 py-2 text-[14px] outline-none"
            />
          </div>
          {coords && (
            <div className="text-[10.5px] text-[#8E8E93] tabular-nums">
              坐标：{coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={sending || (!coords && !address.trim())}
          onClick={handleConfirm}
          className="w-full py-3.5 rounded-2xl bg-[#007AFF] text-white font-semibold text-[15px] shadow-[0_8px_20px_rgba(0,122,255,0.28)] flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
          {sending ? '发送中…' : '发送当前位置给 TA'}
        </button>
      </div>
    </SheetModal>
  );
};

interface LocationViewerModalProps {
  location: ChatLocationMeta | null;
  senderName: string;
  onClose: () => void;
}

export const LocationViewerModal: React.FC<LocationViewerModalProps> = ({
  location,
  senderName,
  onClose,
}) => {
  if (!location) return null;
  const bbox = `${location.lng - 0.008},${location.lat - 0.006},${location.lng + 0.008},${
    location.lat + 0.006
  }`;

  const amapUrl = `https://uri.amap.com/marker?position=${location.lng},${
    location.lat
  }&name=${encodeURIComponent(location.address)}`;
  const appleMapUrl = `https://maps.apple.com/?ll=${location.lat},${
    location.lng
  }&q=${encodeURIComponent(location.address)}`;

  return (
    <SheetModal
      open={Boolean(location)}
      onClose={onClose}
      title={`${senderName} 的实时位置`}
      subtitle={location.detail || location.address}
    >
      <div className="space-y-4">
        <div className="rounded-[22px] overflow-hidden border border-black/[0.08] h-[250px] bg-[#F2F2F7]">
          <iframe
            title="对方位置地图"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${location.lat},${location.lng}`}
            className="w-full h-full border-0"
          />
        </div>

        <div className="apple-card rounded-2xl p-3.5 space-y-1">
          <div className="text-[14.5px] font-semibold text-[#1C1C1E]">{location.address}</div>
          {location.detail && <div className="text-[12.5px] text-[#636366]">{location.detail}</div>}
          <div className="text-[11px] text-[#8E8E93] tabular-nums pt-0.5">
            经纬度：{location.lat.toFixed(5)}, {location.lng.toFixed(5)}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <a
            href={amapUrl}
            target="_blank"
            rel="noreferrer"
            className="py-3 rounded-2xl bg-[#007AFF] text-white text-[13.5px] font-semibold flex items-center justify-center gap-1.5"
          >
            <Navigation className="w-4 h-4" />
            高德地图导航
          </a>
          <a
            href={appleMapUrl}
            target="_blank"
            rel="noreferrer"
            className="py-3 rounded-2xl bg-[#1C1C1E] text-white text-[13.5px] font-semibold flex items-center justify-center gap-1.5"
          >
            <ExternalLink className="w-4 h-4" />
            Apple 地图
          </a>
        </div>
      </div>
    </SheetModal>
  );
};
