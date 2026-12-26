import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const rootDir = path.resolve(process.cwd());

// 标准 CRC32 表
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp(v, min = 0, max = 255) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function blendOver(dstR, dstG, dstB, srcR, srcG, srcB, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    dstR * (1 - a) + srcR * a,
    dstG * (1 - a) + srcG * a,
    dstB * (1 - a) + srcB * a,
  ];
}

// 经典平滑心形隐式函数：f(x, y) <= 0 在心形内部
function isInsideHeart(nx, ny) {
  // 将 y 翻转使心尖朝下
  const x = nx;
  const y = -ny;
  const v = x * x + y * y - 1;
  return v * v * v - x * x * y * y * y <= 0;
}

function sampleIconPixel(u, v) {
  // 暖奶油纸渐变底色 #FFFDF9 -> #F4E6D8
  const t = (u + v) * 0.5;
  let r = lerp(255, 244, t);
  let g = lerp(253, 230, t);
  let b = lerp(249, 216, t);

  // 右上浅樱桃粉柔光晕 #E5989B
  const dPink = Math.hypot(u - 0.78, v - 0.22);
  if (dPink < 0.42) {
    const a = (1 - dPink / 0.42) ** 2 * 0.22;
    [r, g, b] = blendOver(r, g, b, 229, 152, 155, a);
  }

  // 左下雾霾蓝柔光晕 #7CA5C8
  const dBlue = Math.hypot(u - 0.22, v - 0.8);
  if (dBlue < 0.44) {
    const a = (1 - dBlue / 0.44) ** 2 * 0.2;
    [r, g, b] = blendOver(r, g, b, 124, 165, 200, a);
  }

  // 中央柔珊瑚暖橘爱心 (#F1A58C -> #DF785C)
  const hx = (u - 0.5) / 0.255;
  const hy = (v - 0.515) / 0.255;
  if (isInsideHeart(hx, hy)) {
    const ht = clamp((u - 0.25 + v - 0.25) / 1.0, 0, 1);
    r = lerp(242, 224, ht);
    g = lerp(164, 122, ht);
    b = lerp(138, 96, ht);

    // 爱心上两颗可爱温暖小白点（呼应双人）
    const dot1 = Math.hypot(u - 0.415, v - 0.43);
    const dot2 = Math.hypot(u - 0.585, v - 0.43);
    if (dot1 < 0.032 || dot2 < 0.032) {
      [r, g, b] = blendOver(r, g, b, 255, 253, 249, 0.9);
    }
  }

  return [Math.round(clamp(r)), Math.round(clamp(g)), Math.round(clamp(b)), 255];
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // 2x2 超采样抗锯齿
      let rr = 0, gg = 0, bb = 0;
      for (const oy of [0.25, 0.75]) {
        for (const ox of [0.25, 0.75]) {
          const [r, g, b] = sampleIconPixel((x + ox) / size, (y + oy) / size);
          rr += r;
          gg += g;
          bb += b;
        }
      }
      const idx = (y * size + x) * 4;
      rgba[idx] = Math.round(rr / 4);
      rgba[idx + 1] = Math.round(gg / 4);
      rgba[idx + 2] = Math.round(bb / 4);
      rgba[idx + 3] = 255;
    }
  }
  return encodePNG(size, size, rgba);
}

function renderSplash(width, height) {
  const rgba = Buffer.alloc(width * height * 4);
  const scale = Math.min(width, height) * 0.145;
  const cx = width * 0.5;
  const cy = height * 0.47;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 250, g = 248, b = 245; // #FAF8F5 暖米白
      const dx = (x - cx) / scale;
      const dy = (y - cy) / scale;
      if (Math.abs(dx) <= 1.3 && Math.abs(dy) <= 1.3 && isInsideHeart(dx, dy)) {
        r = 232;
        g = 141;
        b = 114; // #E88D72
      }
      const idx = (y * width + x) * 4;
      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = 255;
    }
  }
  return encodePNG(width, height, rgba);
}

function writeOut(relPath, buf) {
  const full = path.join(rootDir, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, buf);
  console.log(`Generated ${relPath} (${Math.round(buf.length / 1024)} KB)`);
}

// 1. 生成 Web / iOS PWA / Capacitor 源图标与启动页
const png180 = renderIcon(180);
const png192 = renderIcon(192);
const png512 = renderIcon(512);
const png1024 = renderIcon(1024);
const splashPng = renderSplash(1080, 1920);

writeOut('public/apple-touch-icon.png', png180);
writeOut('public/icon-192.png', png192);
writeOut('public/icon-512.png', png512);
writeOut('resources/icon.png', png1024);
writeOut('resources/splash.png', splashPng);

// 2. 若已存在 Android 原生目录，同步覆盖各分辨率桌面图标与启动图
const androidRes = path.join(rootDir, 'android', 'app', 'src', 'main', 'res');
if (fs.existsSync(androidRes)) {
  const mipmaps = [
    { dir: 'mipmap-mdpi', size: 48 },
    { dir: 'mipmap-hdpi', size: 72 },
    { dir: 'mipmap-xhdpi', size: 96 },
    { dir: 'mipmap-xxhdpi', size: 144 },
    { dir: 'mipmap-xxxhdpi', size: 192 },
  ];
  for (const m of mipmaps) {
    const buf = m.size === 192 ? png192 : renderIcon(m.size);
    const targetDir = path.join('android', 'app', 'src', 'main', 'res', m.dir);
    writeOut(path.join(targetDir, 'ic_launcher.png'), buf);
    writeOut(path.join(targetDir, 'ic_launcher_round.png'), buf);
    writeOut(path.join(targetDir, 'ic_launcher_foreground.png'), buf);
  }
  writeOut('android/app/src/main/res/drawable/splash.png', splashPng);
}

// 3. 若已存在 iOS 原生目录，同步覆盖 AppIcon-512@2x.png
const iosIconPath = path.join(
  rootDir,
  'ios',
  'App',
  'App',
  'Assets.xcassets',
  'AppIcon.appiconset',
  'AppIcon-512@2x.png'
);
if (fs.existsSync(path.dirname(iosIconPath))) {
  writeOut(
    'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',
    png1024
  );
}
