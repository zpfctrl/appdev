import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Camera,
  Check,
  Compass,
  Grid,
  ImagePlus,
  Layers,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Navigation,
  Plus,
  Search,
  Sticker,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { CheckinCategory, MapCheckin } from '../../types';
import {
  gcj02ToWgs84,
  reverseGeocodeZh,
  searchPlaceZh,
  wgs84ToGcj02,
  type PlaceSearchResult,
} from '../../utils/coord';
import { getTodayISO } from '../../utils/date';
import { hapticLight, hapticMedium } from '../../utils/haptics';
import { SheetModal } from '../common/SheetModal';

const CATEGORY_META: Record<
  CheckinCategory,
  { label: string; emoji: string; bg: string; color: string }
> = {
  date: { label: '约会圣地', emoji: '🎡', bg: '#FFF0F4', color: '#E11D48' },
  food: { label: '美食探店', emoji: '🍽️', bg: '#FFF7ED', color: '#EA580C' },
  travel: { label: '旅行足迹', emoji: '✈️', bg: '#EFF6FF', color: '#2563EB' },
  campus: { label: '校园日常', emoji: '🏫', bg: '#ECFDF5', color: '#059669' },
  scenery: { label: '风景纪念', emoji: '🌅', bg: '#F5F3FF', color: '#7C3AED' },
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface MapCheckinPageProps {
  isActive: boolean;
}

export const MapCheckinPage: React.FC<MapCheckinPageProps> = ({ isActive }) => {
  const {
    config,
    checkins,
    stickers,
    addCheckin,
    appendCheckinPhotos,
    deleteCheckinPhoto,
    deleteCheckin,
    uploadPhoto,
    saveImageAsSticker,
    sendTextMessage,
    setActiveTab,
    showToast,
  } = useApp();

  const [viewMode, setViewMode] = useState<'map' | 'gallery'>('map');
  const [tileSource, setTileSource] = useState<'amap' | 'osm'>('amap');
  const [locating, setLocating] = useState(false);

  // 搜索全国地点补打卡
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<PlaceSearchResult[]>([]);

  // 地图临时选点
  const [pickedCoord, setPickedCoord] = useState<{
    lat: number;
    lng: number;
    address: string;
  } | null>(null);

  // 新建打卡抽屉
  const [createOpen, setCreateOpen] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formLat, setFormLat] = useState<number>(30.2596);
  const [formLng, setFormLng] = useState<number>(120.165);
  const [formCategory, setFormCategory] = useState<CheckinCategory>('date');
  const [formDate, setFormDate] = useState(getTodayISO());
  const [formNote, setFormNote] = useState('');
  const [formPhotos, setFormPhotos] = useState<string[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // 查看打卡地点详情抽屉
  const [activeCheckinId, setActiveCheckinId] = useState<string | null>(null);
  const [appendingPhotos, setAppendingPhotos] = useState(false);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [savingSticker, setSavingSticker] = useState(false);

  const mapDivRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const tempPinRef = useRef<L.Marker | null>(null);
  const tileSourceRef = useRef(tileSource);
  tileSourceRef.current = tileSource;

  const createPhotoInputRef = useRef<HTMLInputElement>(null);
  const appendPhotoInputRef = useRef<HTMLInputElement>(null);

  const activeCheckin = useMemo(
    () => checkins.find((c) => c.id === activeCheckinId) || null,
    [checkins, activeCheckinId]
  );

  const totalPhotosCount = useMemo(
    () => checkins.reduce((sum, c) => sum + c.photos.length, 0),
    [checkins]
  );

  const stickerUrlSet = useMemo(() => new Set(stickers.map((s) => s.url)), [stickers]);

  // 坐标转换：高德底图使用 GCJ-02，OSM 底图使用 WGS-84
  const toDisplayLatLng = useCallback(
    (lat: number, lng: number, src: 'amap' | 'osm' = tileSourceRef.current): [number, number] => {
      return src === 'amap' ? wgs84ToGcj02(lat, lng) : [lat, lng];
    },
    []
  );

  const fromDisplayLatLng = useCallback(
    (lat: number, lng: number, src: 'amap' | 'osm' = tileSourceRef.current): [number, number] => {
      return src === 'amap' ? gcj02ToWgs84(lat, lng) : [lat, lng];
    },
    []
  );

  // 初始化 Leaflet 地图实例
  useEffect(() => {
    if (!mapDivRef.current || mapRef.current) return;

    const first = checkins[0];
    const initCenter = first
      ? toDisplayLatLng(first.lat, first.lng, 'amap')
      : toDisplayLatLng(31.2304, 121.4737, 'amap');

    const map = L.map(mapDivRef.current, {
      center: initCenter,
      zoom: first ? 11 : 5,
      zoomControl: false,
      attributionControl: false,
    });

    const markersGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = markersGroup;

    // 点击地图任意位置即可选点打卡
    map.on('click', async (ev: L.LeafletMouseEvent) => {
      hapticLight();
      const [wgsLat, wgsLng] = fromDisplayLatLng(ev.latlng.lat, ev.latlng.lng);
      setPickedCoord({
        lat: Number(wgsLat.toFixed(6)),
        lng: Number(wgsLng.toFixed(6)),
        address: '正在解析地点名称…',
      });
      const addr = await reverseGeocodeZh(wgsLat, wgsLng);
      setPickedCoord({
        lat: Number(wgsLat.toFixed(6)),
        lng: Number(wgsLng.toFixed(6)),
        address: addr,
      });
    });

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      tempPinRef.current = null;
    };
  }, []);

  // 切换地图瓦片底图（高德高清中文 / OSM 全球）
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const layer =
      tileSource === 'amap'
        ? L.tileLayer(
            'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}',
            {
              subdomains: ['1', '2', '3', '4'],
              maxZoom: 18,
              minZoom: 3,
            }
          )
        : L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            subdomains: ['a', 'b', 'c'],
            maxZoom: 18,
            minZoom: 2,
          });
    layer.addTo(map);
    tileLayerRef.current = layer;
  }, [tileSource]);

  // Keep-Alive 切回地图页或切换回地图视图时强制刷新地图容器尺寸，杜绝半屏灰块
  useEffect(() => {
    if (!isActive || viewMode !== 'map') return;
    const map = mapRef.current;
    if (!map) return;
    const raf = requestAnimationFrame(() => map.invalidateSize());
    const t = window.setTimeout(() => map.invalidateSize(), 120);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, [isActive, viewMode]);

  // 在地图上渲染所有打卡地点的拍立得照片气泡大头针
  useEffect(() => {
    const group = markersLayerRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();

    for (const item of checkins) {
      const [dLat, dLng] = toDisplayLatLng(item.lat, item.lng, tileSource);
      const creatorProfile = config.profiles[item.creator];
      const ringColor = creatorProfile?.themeColor || '#FF5E62';
      const cover = item.photos[0];
      const cat = CATEGORY_META[item.category] || CATEGORY_META.date;
      const safeTitle = escapeHtml(
        item.title.length > 7 ? `${item.title.slice(0, 7)}…` : item.title
      );

      const html = `
        <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);pointer-events:auto;">
          <div style="position:relative;width:54px;height:54px;border-radius:16px;padding:3px;background:#ffffff;box-shadow:0 8px 20px rgba(0,0,0,0.22);border:2.5px solid ${ringColor};">
            ${
              cover
                ? `<img src="${cover}" style="width:100%;height:100%;object-fit:cover;border-radius:11px;display:block;" />`
                : `<div style="width:100%;height:100%;border-radius:11px;background:${cat.bg};display:flex;align-items:center;justify-content:center;font-size:22px;">${cat.emoji}</div>`
            }
            ${
              item.photos.length > 1
                ? `<span style="position:absolute;top:-7px;right:-7px;min-width:19px;height:19px;padding:0 5px;border-radius:999px;background:#FF3B30;color:#fff;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.2);">${item.photos.length}</span>`
                : ''
            }
          </div>
          <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:7px solid ${ringColor};margin-top:-1px;"></div>
          <div style="margin-top:2px;padding:2px 7px;border-radius:999px;background:rgba(28,28,30,0.82);color:#fff;font-size:10px;font-weight:600;white-space:nowrap;backdrop-filter:blur(8px);">${safeTitle}</div>
        </div>
      `;

      const icon = L.divIcon({
        html,
        className: 'checkin-photo-pin',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([dLat, dLng], { icon });
      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        hapticLight();
        setPickedCoord(null);
        setActiveCheckinId(item.id);
        map.flyTo([dLat, dLng], Math.max(map.getZoom(), 13), { duration: 0.55 });
      });
      marker.addTo(group);
    }
  }, [checkins, tileSource, config.profiles, toDisplayLatLng]);

  // 渲染临时点选位置图钉
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tempPinRef.current) {
      map.removeLayer(tempPinRef.current);
      tempPinRef.current = null;
    }
    if (!pickedCoord) return;

    const [dLat, dLng] = toDisplayLatLng(pickedCoord.lat, pickedCoord.lng, tileSource);
    const icon = L.divIcon({
      html: `<div style="transform:translate(-50%,-50%);width:22px;height:22px;border-radius:999px;background:#007AFF;border:3px solid #fff;box-shadow:0 0 0 6px rgba(0,122,255,0.22),0 4px 12px rgba(0,0,0,0.22);"></div>`,
      className: 'temp-pick-pin',
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    tempPinRef.current = L.marker([dLat, dLng], { icon }).addTo(map);
  }, [pickedCoord, tileSource, toDisplayLatLng]);

  const openCreateModalAt = (lat: number, lng: number, address: string, defaultTitle = '') => {
    setFormLat(lat);
    setFormLng(lng);
    setFormAddress(address);
    setFormTitle(defaultTitle);
    setFormCategory('date');
    setFormDate(getTodayISO());
    setFormNote('');
    setFormPhotos([]);
    setCreateOpen(true);
  };

  // 一键定位我的当前位置打卡
  const handleLocateAndCheckin = (autoOpenCreate = false) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showToast('当前设备不支持定位，可以直接点击地图或搜索地点打卡哦');
      return;
    }
    setLocating(true);
    hapticMedium();
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const addr = await reverseGeocodeZh(lat, lng);
        setLocating(false);
        const map = mapRef.current;
        if (map) {
          const [dLat, dLng] = toDisplayLatLng(lat, lng);
          map.flyTo([dLat, dLng], 15, { duration: 0.7 });
        }
        setPickedCoord({ lat, lng, address: addr });
        if (autoOpenCreate) {
          openCreateModalAt(lat, lng, addr);
        }
      },
      () => {
        setLocating(false);
        showToast('未获取到定位权限，可直接在地图上轻点或搜索地点打卡');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 20000 }
    );
  };

  // 搜索全国地点并飞到目标位置
  const handleSearchPlaces = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    const list = await searchPlaceZh(searchQuery);
    setSearchResults(list);
    setSearching(false);
    if (list.length === 0) {
      showToast('没找到该地点，换个城市或地标关键词试试');
    }
  };

  const handleSelectSearchPlace = (place: PlaceSearchResult) => {
    setSearchResults([]);
    setSearchQuery('');
    const map = mapRef.current;
    if (map) {
      const [dLat, dLng] = toDisplayLatLng(place.lat, place.lng);
      map.flyTo([dLat, dLng], 14, { duration: 0.7 });
    }
    setPickedCoord({
      lat: Number(place.lat.toFixed(6)),
      lng: Number(place.lng.toFixed(6)),
      address: place.displayName,
    });
    openCreateModalAt(
      Number(place.lat.toFixed(6)),
      Number(place.lng.toFixed(6)),
      place.displayName,
      place.name
    );
  };

  // 上传多张打卡照片（新建时）
  const handlePickCreatePhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remain = Math.max(0, 9 - formPhotos.length);
    const batch = files.slice(0, remain);
    if (batch.length === 0) {
      showToast('单个打卡地点一次最多上传 9 张照片，建好后还能继续追加哦');
      e.target.value = '';
      return;
    }
    setUploadingPhotos(true);
    try {
      const uploaded: string[] = [];
      for (const f of batch) {
        const url = await uploadPhoto(f, 960);
        uploaded.push(url);
      }
      setFormPhotos((prev) => [...prev, ...uploaded]);
    } catch {
      showToast('部分照片处理失败，请重试');
    } finally {
      setUploadingPhotos(false);
      e.target.value = '';
    }
  };

  // 往已有打卡地点继续存入更多照片
  const handleAppendPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!activeCheckin) return;
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setAppendingPhotos(true);
    try {
      const uploaded: string[] = [];
      for (const f of files.slice(0, 9)) {
        const url = await uploadPhoto(f, 960);
        uploaded.push(url);
      }
      await appendCheckinPhotos(activeCheckin.id, uploaded);
    } catch {
      showToast('照片存入失败，请重试');
    } finally {
      setAppendingPhotos(false);
      e.target.value = '';
    }
  };

  const handleSubmitCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      showToast('给这个打卡地点起个名字吧');
      return;
    }
    setSubmitting(true);
    try {
      const created = await addCheckin({
        title: formTitle.trim(),
        address: formAddress.trim() || formTitle.trim(),
        lat: formLat,
        lng: formLng,
        category: formCategory,
        note: formNote.trim(),
        photos: formPhotos,
        date: formDate || getTodayISO(),
      });
      setCreateOpen(false);
      setPickedCoord(null);
      setActiveCheckinId(created.id);
      const map = mapRef.current;
      if (map) {
        const [dLat, dLng] = toDisplayLatLng(created.lat, created.lng);
        map.flyTo([dLat, dLng], 14, { duration: 0.6 });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleFitAllMarkers = () => {
    const map = mapRef.current;
    if (!map || checkins.length === 0) return;
    if (checkins.length === 1) {
      const [dLat, dLng] = toDisplayLatLng(checkins[0].lat, checkins[0].lng);
      map.flyTo([dLat, dLng], 13, { duration: 0.6 });
      return;
    }
    const bounds = L.latLngBounds(
      checkins.map((c) => toDisplayLatLng(c.lat, c.lng))
    );
    map.fitBounds(bounds.pad(0.25), { animate: true });
  };

  const handleShareCheckinToChat = async (item: MapCheckin) => {
    await sendTextMessage(
      `📍 我在足迹地图打卡了「${item.title}」（存入 ${item.photos.length} 张照片）${
        item.note ? `：${item.note}` : ''
      }`
    );
    setActiveCheckinId(null);
    setActiveTab('chat');
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* 顶部足迹统计与视图切换 */}
      <div className="px-3.5 pt-2.5 pb-2 shrink-0 space-y-2 z-20">
        <div className="apple-card rounded-[20px] px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-[#1C1C1E] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#FF5E62] shrink-0" />
              <span>已点亮 {checkins.length} 个打卡地点</span>
            </div>
            <p className="text-[11px] text-[#8E8E93] mt-0.5 truncate">
              共珍藏 {totalPhotosCount} 张地点照片 · 轻点地图任意处即可选点打卡
            </p>
          </div>

          <div className="inline-flex bg-[#F2F2F7] rounded-full p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                viewMode === 'map' ? 'bg-white text-[#1C1C1E] shadow-xs' : 'text-[#8E8E93]'
              }`}
            >
              <MapIcon className="w-3 h-3" />
              地图
            </button>
            <button
              type="button"
              onClick={() => setViewMode('gallery')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                viewMode === 'gallery' ? 'bg-white text-[#1C1C1E] shadow-xs' : 'text-[#8E8E93]'
              }`}
            >
              <Grid className="w-3 h-3" />
              相册
            </button>
          </div>
        </div>

        {/* 搜索全国任意地点补打卡 */}
        <div className="relative">
          <form onSubmit={handleSearchPlaces} className="flex gap-1.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜城市、景区、学校或店名定位打卡…"
                className="w-full rounded-2xl bg-white border border-black/[0.06] pl-8.5 pr-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-[#007AFF]/25"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="px-3.5 py-2 rounded-2xl bg-[#1C1C1E] text-white text-[12px] font-medium shrink-0 active:scale-95 transition-transform"
            >
              {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : '搜地点'}
            </button>
          </form>

          {searchResults.length > 0 && (
            <div className="absolute inset-x-0 top-full mt-1.5 z-40 rounded-2xl bg-white border border-black/[0.08] shadow-[0_14px_34px_rgba(0,0,0,0.14)] overflow-hidden max-h-[210px] overflow-y-auto">
              {searchResults.map((res, idx) => (
                <button
                  key={`${res.lat}-${res.lng}-${idx}`}
                  type="button"
                  onClick={() => handleSelectSearchPlace(res)}
                  className="w-full px-3.5 py-2.5 text-left border-b border-black/[0.05] last:border-b-0 hover:bg-[#F2F2F7] transition-colors"
                >
                  <div className="text-[13px] font-semibold text-[#1C1C1E] truncate">
                    {res.name}
                  </div>
                  <div className="text-[10.5px] text-[#8E8E93] truncate mt-0.5">
                    {res.displayName}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 主体：交互式地图视图（始终保活挂载） + 相册墙视图 */}
      <div className="flex-1 min-h-0 relative">
        <div
          className={`absolute inset-0 ${
            viewMode === 'map' ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div ref={mapDivRef} className="w-full h-full bg-[#E8EEF5]" />

          {/* 右上角地图工具组：底图切换 & 查看全部足迹 */}
          <div className="absolute right-3 top-3 z-[400] flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                hapticLight();
                setTileSource((s) => (s === 'amap' ? 'osm' : 'amap'));
              }}
              className="px-2.5 py-1.5 rounded-xl bg-white/95 backdrop-blur-md shadow-md border border-black/[0.06] text-[11px] font-semibold text-[#1C1C1E] flex items-center gap-1 active:scale-95 transition-transform"
            >
              <Layers className="w-3.5 h-3.5 text-[#007AFF]" />
              {tileSource === 'amap' ? '高德中文' : '全球OSM'}
            </button>

            {checkins.length > 0 && (
              <button
                type="button"
                onClick={handleFitAllMarkers}
                className="px-2.5 py-1.5 rounded-xl bg-white/95 backdrop-blur-md shadow-md border border-black/[0.06] text-[11px] font-semibold text-[#1C1C1E] flex items-center gap-1 active:scale-95 transition-transform"
              >
                <Compass className="w-3.5 h-3.5 text-[#FF5E62]" />
                全景足迹
              </button>
            )}
          </div>

          {/* 临时点选地点浮条 */}
          <AnimatePresence>
            {pickedCoord && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 16 }}
                className="absolute inset-x-3.5 bottom-[148px] z-[400] rounded-2xl bg-white/96 backdrop-blur-xl border border-black/[0.08] shadow-[0_12px_30px_rgba(0,0,0,0.16)] p-3 flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <div className="text-[10.5px] font-semibold text-[#007AFF]">已选中地图位置</div>
                  <div className="text-[12.5px] font-semibold text-[#1C1C1E] truncate mt-0.5">
                    {pickedCoord.address}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      openCreateModalAt(pickedCoord.lat, pickedCoord.lng, pickedCoord.address)
                    }
                    className="px-3 py-1.5 rounded-xl bg-[#FF5E62] text-white text-[12px] font-semibold flex items-center gap-1 shadow-sm active:scale-95 transition-transform"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    在此存照片
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickedCoord(null)}
                    className="w-7 h-7 rounded-full bg-[#F2F2F7] text-[#8E8E93] flex items-center justify-center"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 底部悬浮打卡操作栏（预留底部 Tab 栏空间） */}
          <div className="absolute inset-x-3.5 bottom-[84px] z-[400] flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleLocateAndCheckin(false)}
              disabled={locating}
              className="w-11 h-11 rounded-2xl bg-white/95 backdrop-blur-md shadow-[0_8px_22px_rgba(0,0,0,0.14)] border border-black/[0.06] text-[#007AFF] flex items-center justify-center shrink-0 active:scale-95 transition-transform"
              aria-label="定位到当前位置"
            >
              {locating ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <LocateFixed className="w-5 h-5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleLocateAndCheckin(true)}
              disabled={locating}
              className="flex-1 py-3 rounded-2xl bg-[linear-gradient(135deg,#FF746C_0%,#FF5E62_100%)] text-white text-[14px] font-semibold shadow-[0_10px_24px_rgba(255,94,98,0.34)] flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
            >
              <Camera className="w-4 h-4" />
              <span>{locating ? '正在精准定位…' : '定位当前位置打卡存照片'}</span>
            </button>
          </div>
        </div>

        {/* 照片足迹墙列表视图 */}
        {viewMode === 'gallery' && (
          <div className="absolute inset-0 overflow-y-auto no-scrollbar px-3.5 pb-28 space-y-3">
            <button
              type="button"
              onClick={() => handleLocateAndCheckin(true)}
              className="w-full py-3 rounded-2xl bg-[#FF5E62] text-white text-[13.5px] font-semibold shadow-[0_8px_20px_rgba(255,94,98,0.26)] flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
            >
              <Plus className="w-4 h-4" />
              新建地图地点打卡并存照片
            </button>

            {checkins.length === 0 ? (
              <div className="apple-card rounded-3xl p-8 text-center space-y-2">
                <div className="text-[28px]">🗺️</div>
                <div className="text-[14px] font-semibold text-[#1C1C1E]">还没有地图打卡足迹</div>
                <p className="text-[12px] text-[#8E8E93]">
                  切回地图轻点任意去过的地方，把照片定格在专属坐标上吧
                </p>
              </div>
            ) : (
              checkins.map((item) => {
                const cat = CATEGORY_META[item.category] || CATEGORY_META.date;
                const creator = config.profiles[item.creator];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveCheckinId(item.id)}
                    className="w-full apple-card rounded-[24px] overflow-hidden text-left active:scale-[0.99] transition-transform"
                  >
                    {item.photos.length > 0 && (
                      <div
                        className={`grid gap-0.5 bg-white ${
                          item.photos.length === 1
                            ? 'grid-cols-1'
                            : item.photos.length === 2
                            ? 'grid-cols-2'
                            : 'grid-cols-3'
                        }`}
                      >
                        {item.photos.slice(0, 3).map((p, idx) => (
                          <div key={idx} className="relative h-[142px] overflow-hidden bg-[#F2F2F7]">
                            <img
                              src={p}
                              alt={item.title}
                              className="w-full h-full object-cover"
                            />
                            {idx === 2 && item.photos.length > 3 && (
                              <div className="absolute inset-0 bg-black/45 text-white text-[15px] font-bold flex items-center justify-center">
                                +{item.photos.length - 3}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          style={{ backgroundColor: cat.bg, color: cat.color }}
                          className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full"
                        >
                          {cat.emoji} {cat.label}
                        </span>
                        <span className="text-[11px] text-[#8E8E93] tabular-nums">
                          {item.date} · {item.photos.length} 张照片
                        </span>
                      </div>
                      <h3 className="text-[15px] font-bold text-[#1C1C1E]">{item.title}</h3>
                      <div className="text-[11.5px] text-[#8E8E93] flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 shrink-0 text-[#FF5E62]" />
                        <span className="truncate">{item.address}</span>
                      </div>
                      {item.note && (
                        <p className="text-[12.5px] text-[#3A3A3C] line-clamp-2 leading-relaxed">
                          {item.note}
                        </p>
                      )}
                      <div className="text-[10.5px] text-[#8E8E93] pt-0.5">
                        由 {creator?.nickname || '我'} 打卡记录
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* 新建地图打卡抽屉（支持存入多张照片） */}
      <SheetModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="新建地图打卡"
        subtitle="把珍贵的照片与故事永久存在这个打卡坐标里"
      >
        <form onSubmit={handleSubmitCheckin} className="space-y-3.5">
          {/* 多图上传预览网格 */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[12px] font-medium text-[#636366]">
                打卡照片（{formPhotos.length}/9）
              </label>
              <span className="text-[11px] text-[#8E8E93]">支持一次多选存入该地点</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {formPhotos.map((url, idx) => (
                <div
                  key={idx}
                  className="relative aspect-square rounded-2xl overflow-hidden bg-[#F2F2F7] border border-black/[0.06]"
                >
                  <img src={url} alt="待上传照片" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() =>
                      setFormPhotos((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="absolute top-1 right-1 w-5.5 h-5.5 rounded-full bg-black/65 text-white flex items-center justify-center"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}

              {formPhotos.length < 9 && (
                <button
                  type="button"
                  disabled={uploadingPhotos}
                  onClick={() => createPhotoInputRef.current?.click()}
                  className="aspect-square rounded-2xl border-2 border-dashed border-[#D1D1D6] bg-white flex flex-col items-center justify-center gap-1 text-[#8E8E93] active:scale-95 transition-transform"
                >
                  {uploadingPhotos ? (
                    <Loader2 className="w-5 h-5 animate-spin text-[#FF5E62]" />
                  ) : (
                    <ImagePlus className="w-5 h-5 text-[#FF5E62]" />
                  )}
                  <span className="text-[11px] font-medium">
                    {uploadingPhotos ? '处理中…' : '添加照片'}
                  </span>
                </button>
              )}
            </div>
            <input
              ref={createPhotoInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handlePickCreatePhotos}
            />
          </div>

          <div>
            <label className="block text-[12px] text-[#8E8E93] mb-1">打卡地点名称</label>
            <input
              type="text"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="例如：西湖断桥日落 / 校门口奶茶铺"
              className="w-full rounded-xl bg-white border border-black/[0.08] px-3.5 py-2.5 text-[14.5px] outline-none focus:border-[#FF5E62]"
            />
          </div>

          <div>
            <label className="block text-[12px] text-[#8E8E93] mb-1">详细地址</label>
            <input
              type="text"
              value={formAddress}
              onChange={(e) => setFormAddress(e.target.value)}
              placeholder="自动定位或手动填写街道/城市"
              className="w-full rounded-xl bg-white border border-black/[0.08] px-3.5 py-2 text-[13.5px] outline-none"
            />
            <div className="text-[10px] text-[#AEAEB2] mt-1 tabular-nums">
              坐标：{formLat.toFixed(5)}, {formLng.toFixed(5)}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[12px] text-[#8E8E93] mb-1">打卡日期</label>
              <input
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full rounded-xl bg-white border border-black/[0.08] px-3 py-2 text-[13.5px] outline-none"
              />
            </div>
            <div>
              <label className="block text-[12px] text-[#8E8E93] mb-1">地点分类</label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as CheckinCategory)}
                className="w-full rounded-xl bg-white border border-black/[0.08] px-3 py-2 text-[13.5px] outline-none"
              >
                {(Object.keys(CATEGORY_META) as CheckinCategory[]).map((k) => (
                  <option key={k} value={k}>
                    {CATEGORY_META[k].emoji} {CATEGORY_META[k].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[12px] text-[#8E8E93] mb-1">此刻心情与小故事</label>
            <textarea
              rows={3}
              value={formNote}
              onChange={(e) => setFormNote(e.target.value)}
              placeholder="写下在这个地方发生的难忘瞬间吧…"
              className="w-full rounded-2xl bg-white border border-black/[0.08] px-3.5 py-2.5 text-[14px] outline-none resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || uploadingPhotos}
            className="w-full py-3.5 rounded-2xl bg-[#FF5E62] text-white font-semibold text-[15px] shadow-[0_8px_22px_rgba(255,94,98,0.3)] flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <MapPin className="w-4 h-4" />}
            <span>{submitting ? '正在保存打卡…' : '把照片存进这个打卡地点'}</span>
          </button>
        </form>
      </SheetModal>

      {/* 打卡地点详情与照片相册抽屉（支持继续追加照片、导航、分享） */}
      <SheetModal
        open={Boolean(activeCheckin)}
        onClose={() => setActiveCheckinId(null)}
        title={activeCheckin?.title || '打卡地点'}
        subtitle={
          activeCheckin
            ? `${activeCheckin.date} · ${activeCheckin.address}`
            : undefined
        }
      >
        {activeCheckin && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span
                style={{
                  backgroundColor: (CATEGORY_META[activeCheckin.category] || CATEGORY_META.date).bg,
                  color: (CATEGORY_META[activeCheckin.category] || CATEGORY_META.date).color,
                }}
                className="text-[11.5px] font-semibold px-2.5 py-1 rounded-full"
              >
                {(CATEGORY_META[activeCheckin.category] || CATEGORY_META.date).emoji}{' '}
                {(CATEGORY_META[activeCheckin.category] || CATEGORY_META.date).label}
              </span>
              <span className="text-[11.5px] text-[#8E8E93]">
                {config.profiles[activeCheckin.creator]?.nickname || '我'} 打卡 · 共{' '}
                {activeCheckin.photos.length} 张照片
              </span>
            </div>

            {activeCheckin.note && (
              <div className="rounded-2xl bg-white border border-black/[0.06] p-3.5 text-[13.5px] text-[#3A3A3C] leading-relaxed whitespace-pre-wrap">
                {activeCheckin.note}
              </div>
            )}

            {/* 地点照片墙 + 追加照片按钮 */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-[#1C1C1E]">
                  存在此地点的照片
                </span>
                <button
                  type="button"
                  disabled={appendingPhotos}
                  onClick={() => appendPhotoInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFF1F0] text-[#FF5E62] text-[11.5px] font-semibold active:scale-95 transition-transform"
                >
                  {appendingPhotos ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ImagePlus className="w-3.5 h-3.5" />
                  )}
                  {appendingPhotos ? '存入中…' : '继续存照片'}
                </button>
                <input
                  ref={appendPhotoInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handleAppendPhotos}
                />
              </div>

              {activeCheckin.photos.length === 0 ? (
                <button
                  type="button"
                  onClick={() => appendPhotoInputRef.current?.click()}
                  className="w-full py-8 rounded-2xl border-2 border-dashed border-[#D1D1D6] bg-white flex flex-col items-center gap-1.5 text-[#8E8E93]"
                >
                  <Camera className="w-6 h-6 text-[#FF5E62]" />
                  <span className="text-[12px]">这个地点还没有照片，点此上传珍藏</span>
                </button>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {activeCheckin.photos.map((photo, idx) => (
                    <div
                      key={`${photo.slice(0, 24)}-${idx}`}
                      className="relative aspect-square rounded-2xl overflow-hidden bg-[#F2F2F7] border border-black/[0.06]"
                    >
                      <button
                        type="button"
                        onClick={() => setLightboxImg(photo)}
                        className="w-full h-full block"
                      >
                        <img
                          src={photo}
                          alt={`${activeCheckin.title} 照片 ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCheckinPhoto(activeCheckin.id, idx)}
                        aria-label="删除这张照片"
                        className="absolute top-1 right-1 w-5.5 h-5.5 rounded-full bg-black/55 text-white flex items-center justify-center"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 底部操作：分享聊天、高德导航、删除打卡点 */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleShareCheckinToChat(activeCheckin)}
                className="py-2.5 rounded-2xl bg-[#1C1C1E] text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
              >
                <MessageCircle className="w-4 h-4" />
                发到聊天回味
              </button>
              <a
                href={`https://uri.amap.com/marker?position=${activeCheckin.lng},${
                  activeCheckin.lat
                }&name=${encodeURIComponent(activeCheckin.title)}`}
                target="_blank"
                rel="noreferrer"
                className="py-2.5 rounded-2xl bg-[#007AFF] text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
              >
                <Navigation className="w-4 h-4" />
                高德地图导航
              </a>
            </div>

            <button
              type="button"
              onClick={async () => {
                const id = activeCheckin.id;
                setActiveCheckinId(null);
                await deleteCheckin(id);
              }}
              className="w-full py-2.5 rounded-2xl bg-white border border-black/[0.06] text-[#FF3B30] text-[12.5px] font-medium flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
            >
              <Trash2 className="w-3.5 h-3.5" />
              删除此打卡地点
            </button>
          </div>
        )}
      </SheetModal>

      {/* 打卡照片全屏灯箱预览（支持一键转成聊天表情） */}
      <AnimatePresence>
        {lightboxImg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxImg(null)}
            className="absolute inset-0 z-[94] bg-black/92 flex flex-col items-center justify-center p-4 gap-4"
          >
            <button
              type="button"
              onClick={() => setLightboxImg(null)}
              aria-label="关闭大图"
              className="absolute right-4 top-12 w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxImg}
              alt="打卡照片放大预览"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[72%] rounded-2xl object-contain"
            />
            <button
              type="button"
              disabled={savingSticker}
              onClick={async (e) => {
                e.stopPropagation();
                setSavingSticker(true);
                await saveImageAsSticker(lightboxImg);
                setSavingSticker(false);
              }}
              className="px-5 py-2.5 rounded-full bg-white/18 text-white text-[13px] font-semibold flex items-center gap-2 border border-white/20"
            >
              {savingSticker ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : stickerUrlSet.has(lightboxImg) ? (
                <Check className="w-4 h-4 text-[#34C759]" />
              ) : (
                <Sticker className="w-4 h-4 text-[#FF8A80]" />
              )}
              <span>
                {stickerUrlSet.has(lightboxImg) ? '已存入聊天表情库' : '转成聊天表情'}
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
