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

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

// Porter-Duff Source-Over RGBA 合成
function compositeOver(dst, srcR, srcG, srcB, srcA) {
  const sa = clamp01(srcA);
  if (sa <= 0) return dst;
  const da = clamp01(dst[3]);
  const outA = sa + da * (1 - sa);
  if (outA <= 1e-6) return [0, 0, 0, 0];
  const r = (srcR * sa + dst[0] * da * (1 - sa)) / outA;
  const g = (srcG * sa + dst[1] * da * (1 - sa)) / outA;
  const b = (srcB * sa + dst[2] * da * (1 - sa)) / outA;
  return [r, g, b, outA];
}

// 圆角胶囊线段有向距离场（SDF）
function sdCapsule(px, py, ax, ay, bx, by, r) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = clamp01((pax * bax + pay * bay) / (bax * bax + bay * bay));
  return Math.hypot(pax - bax * h, pay - bay * h) - r;
}

// 现代四芒拾光星有向距离近似
function sdFourPointStar(px, py, cx, cy, size) {
  const x = Math.abs(px - cx) / size;
  const y = Math.abs(py - cy) / size;
  // 超椭圆 p = 0.56 勾勒出优雅锋利的四芒星弧线
  const p = 0.56;
  const val = Math.pow(x + 1e-6, p) + Math.pow(y + 1e-6, p);
  return (Math.pow(val, 1 / p) - 1) * size * 0.42;
}

/**
 * 拾光小窝 v3.0 现代极简流体玻璃几何图标采样器
 * 视觉意象：「拾光双翼 · 星芒栖居」
 * - 晴空蔚蓝光翼 + 朝霞玫瑰光翼柔和交叠，构成温暖现代的抽象小窝双弧
 * - 上方悬浮璀璨四芒拾光星，象征双人拾起时光里的微光
 */
function sampleLogoSymbol(u, v, pxSize, scale = 1.0, withBackground = true) {
  let pixel = [0, 0, 0, 0];

  // 1. 冰瓷丝绸渐变底板（仅完整图标绘制，Adaptive Icon 前景图保留透明）
  if (withBackground) {
    const bgT = clamp01(u * 0.25 + v * 0.75);
    let br = lerp(252, 236, bgT);
    let bg = lerp(253, 241, bgT);
    let bb = lerp(255, 250, bgT);
    pixel = [br, bg, bb, 1];

    // 左上晴空冰蓝柔和漫反射
    const dBlue = Math.hypot(u - 0.18, v - 0.2);
    if (dBlue < 0.62) {
      const a = Math.pow(1 - dBlue / 0.62, 2.2) * 0.14;
      pixel = compositeOver(pixel, 56, 189, 248, a);
    }

    // 右下朝霞珊瑚柔和漫反射
    const dRose = Math.hypot(u - 0.82, v - 0.82);
    if (dRose < 0.62) {
      const a = Math.pow(1 - dRose / 0.62, 2.2) * 0.14;
      pixel = compositeOver(pixel, 251, 113, 133, a);
    }

    // 底部中央极淡星云紫光
    const dViolet = Math.hypot(u - 0.5, v - 0.62);
    if (dViolet < 0.42) {
      const a = Math.pow(1 - dViolet / 0.42, 2.0) * 0.08;
      pixel = compositeOver(pixel, 129, 140, 248, a);
    }
  }

  // 2. 映射到主体坐标系（支持 Adaptive Icon 居中安全区缩放）
  const sx = (u - 0.5) / scale + 0.5;
  const sy = (v - 0.5) / scale + 0.5;
  const aa = 1.15 / (pxSize * scale);

  // 左翼与右翼胶囊参数（底端精准汇聚于 0.50，呈现丝滑无多余边角的流体交汇）
  const leftDist = sdCapsule(sx, sy, 0.315, 0.455, 0.5, 0.675, 0.118);
  const rightDist = sdCapsule(sx, sy, 0.685, 0.455, 0.5, 0.675, 0.118);

  // 底部轻微彩色环境投影（提升现代立体悬浮感）
  const shadowLeft = sdCapsule(sx, sy - 0.032, 0.315, 0.455, 0.5, 0.675, 0.118);
  const shadowRight = sdCapsule(sx, sy - 0.032, 0.685, 0.455, 0.5, 0.675, 0.118);
  const minShadow = Math.min(shadowLeft, shadowRight);
  if (minShadow < 0.09) {
    const sa = (1 - smoothstep(-0.02, 0.09, minShadow)) * 0.13;
    pixel = compositeOver(pixel, 79, 70, 229, sa);
  }

  // 3. 绘制左光翼（晴空蓝 #38BDF8 -> 湖水蓝 #3B82F6 -> 宝石靛蓝 #4F46E5）
  const leftAlpha = 1 - smoothstep(-aa, aa, leftDist);
  if (leftAlpha > 0) {
    const lt = clamp01((sx - 0.22) * 1.1 + (sy - 0.36) * 1.15);
    let lr, lg, lb;
    if (lt < 0.5) {
      const k = lt * 2;
      lr = lerp(56, 59, k);
      lg = lerp(196, 138, k);
      lb = lerp(250, 246, k);
    } else {
      const k = (lt - 0.5) * 2;
      lr = lerp(59, 79, k);
      lg = lerp(138, 70, k);
      lb = lerp(246, 229, k);
    }
    // 顶部玻璃边缘柔高光
    const edgeHighlight = smoothstep(-0.065, -0.008, leftDist) * clamp01(1 - lt * 1.1) * 0.26;
    lr = lerp(lr, 255, edgeHighlight);
    lg = lerp(lg, 255, edgeHighlight);
    lb = lerp(lb, 255, edgeHighlight);
    pixel = compositeOver(pixel, lr, lg, lb, leftAlpha);
  }

  // 4. 绘制右光翼（朝霞暖橘 #FB923C -> 樱花玫瑰 #FB7185 -> 绯红珊瑚 #E11D48）
  const rightAlpha = 1 - smoothstep(-aa, aa, rightDist);
  if (rightAlpha > 0) {
    const rt = clamp01((0.78 - sx) * 1.1 + (sy - 0.36) * 1.15);
    let rr, rg, rb;
    if (rt < 0.5) {
      const k = rt * 2;
      rr = lerp(253, 251, k);
      rg = lerp(154, 108, k);
      rb = lerp(102, 134, k);
    } else {
      const k = (rt - 0.5) * 2;
      rr = lerp(251, 225, k);
      rg = lerp(108, 45, k);
      rb = lerp(134, 92, k);
    }
    const edgeHighlight = smoothstep(-0.065, -0.008, rightDist) * clamp01(1 - rt * 1.1) * 0.26;
    rr = lerp(rr, 255, edgeHighlight);
    rg = lerp(rg, 255, edgeHighlight);
    rb = lerp(rb, 255, edgeHighlight);

    // 交叠区呈现通透流体玻璃混色感
    const overlap = leftAlpha * rightAlpha;
    if (overlap > 0.01) {
      pixel = compositeOver(pixel, rr, rg, rb, rightAlpha * 0.84);
      pixel = compositeOver(pixel, 148, 72, 238, overlap * 0.22);
    } else {
      pixel = compositeOver(pixel, rr, rg, rb, rightAlpha);
    }
  }

  // 5. 上方悬浮「拾光四芒星 ✦」与温柔光晕
  const starCx = 0.5;
  const starCy = 0.285;
  const starGlowDist = Math.hypot(sx - starCx, sy - starCy);
  if (starGlowDist < 0.22) {
    const ga = Math.pow(1 - starGlowDist / 0.22, 2.4) * 0.26;
    pixel = compositeOver(pixel, 251, 146, 60, ga);
  }

  const starDist = sdFourPointStar(sx, sy, starCx, starCy, 0.115);
  const starAlpha = 1 - smoothstep(-aa * 0.9, aa * 0.9, starDist);
  if (starAlpha > 0) {
    const st = clamp01((sy - (starCy - 0.11)) / 0.22);
    let sr = lerp(255, 249, st);
    let sg = lerp(196, 115, st);
    let sb = lerp(78, 122, st);
    // 星心纯白亮核
    const core = clamp01(1 - starGlowDist / 0.055);
    sr = lerp(sr, 255, core * 0.72);
    sg = lerp(sg, 252, core * 0.72);
    sb = lerp(sb, 245, core * 0.72);
    pixel = compositeOver(pixel, sr, sg, sb, starAlpha);
  }

  return pixel;
}

function renderIcon(size, options = { scale: 1.0, withBackground: true }) {
  const rgba = Buffer.alloc(size * size * 4);
  // 高清 4x4 超采样抗锯齿（小图标用 4x4，超大图用 3x3 兼顾速度与极致平滑）
  const samples = size >= 512 ? [0.167, 0.5, 0.833] : [0.125, 0.375, 0.625, 0.875];
  const n2 = samples.length * samples.length;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rr = 0, gg = 0, bb = 0, aa = 0;
      for (const oy of samples) {
        for (const ox of samples) {
          const [r, g, b, a] = sampleLogoSymbol(
            (x + ox) / size,
            (y + oy) / size,
            size,
            options.scale,
            options.withBackground
          );
          // 预乘累加防止透明边缘灰边
          rr += r * a;
          gg += g * a;
          bb += b * a;
          aa += a;
        }
      }
      const outA = aa / n2;
      const idx = (y * size + x) * 4;
      if (outA > 1e-5) {
        rgba[idx] = Math.round(clamp(rr / aa));
        rgba[idx + 1] = Math.round(clamp(gg / aa));
        rgba[idx + 2] = Math.round(clamp(bb / aa));
        rgba[idx + 3] = Math.round(clamp(outA * 255));
      } else {
        rgba[idx] = 0;
        rgba[idx + 1] = 0;
        rgba[idx + 2] = 0;
        rgba[idx + 3] = 0;
      }
    }
  }
  return encodePNG(size, size, rgba);
}

function renderSplash(width, height) {
  const rgba = Buffer.alloc(width * height * 4);
  const logoSize = Math.round(Math.min(width, height) * 0.28);
  const cx = width * 0.5;
  const cy = height * 0.46;
  const half = logoSize * 0.5;

  for (let y = 0; y < height; y++) {
    const bgT = y / height;
    const baseR = lerp(251, 239, bgT);
    const baseG = lerp(252, 243, bgT);
    const baseB = lerp(255, 250, bgT);

    for (let x = 0; x < width; x++) {
      let pixel = [baseR, baseG, baseB, 1];
      const dx = x - cx;
      const dy = y - cy;
      if (Math.abs(dx) <= half && Math.abs(dy) <= half) {
        const u = (dx + half) / logoSize;
        const v = (dy + half) / logoSize;
        const sym = sampleLogoSymbol(u, v, logoSize, 0.94, false);
        if (sym[3] > 0) {
          pixel = compositeOver(pixel, sym[0], sym[1], sym[2], sym[3]);
        }
      }
      const idx = (y * width + x) * 4;
      rgba[idx] = Math.round(clamp(pixel[0]));
      rgba[idx + 1] = Math.round(clamp(pixel[1]));
      rgba[idx + 2] = Math.round(clamp(pixel[2]));
      rgba[idx + 3] = 255;
    }
  }
  return encodePNG(width, height, rgba);
}

function writeOut(relPath, buf) {
  const full = path.join(rootDir, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, buf);
  console.log(`Generated ${relPath} (${Math.max(1, Math.round(buf.length / 1024))} KB)`);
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

// 2. 同步覆盖 Android 各分辨率桌面图标、自适应安全区透明前景图与全套横竖屏启动图
const androidRes = path.join(rootDir, 'android', 'app', 'src', 'main', 'res');
if (fs.existsSync(androidRes)) {
  const mipmaps = [
    { dir: 'mipmap-mdpi', size: 48, fgSize: 108 },
    { dir: 'mipmap-hdpi', size: 72, fgSize: 162 },
    { dir: 'mipmap-xhdpi', size: 96, fgSize: 216 },
    { dir: 'mipmap-xxhdpi', size: 144, fgSize: 324 },
    { dir: 'mipmap-xxxhdpi', size: 192, fgSize: 432 },
  ];
  for (const m of mipmaps) {
    const fullIcon = m.size === 192 ? png192 : renderIcon(m.size);
    const fgIcon = renderIcon(m.fgSize, { scale: 0.62, withBackground: false });
    const targetDir = path.join('android', 'app', 'src', 'main', 'res', m.dir);
    writeOut(path.join(targetDir, 'ic_launcher.png'), fullIcon);
    writeOut(path.join(targetDir, 'ic_launcher_round.png'), fullIcon);
    writeOut(path.join(targetDir, 'ic_launcher_foreground.png'), fgIcon);
  }

  writeOut('android/app/src/main/res/drawable/splash.png', splashPng);

  // 同步更新所有已存在的竖屏与横屏启动图，彻底消除旧版桃心残影
  const splashTargets = [
    { dir: 'drawable-port-mdpi', w: 320, h: 480 },
    { dir: 'drawable-port-hdpi', w: 480, h: 800 },
    { dir: 'drawable-port-xhdpi', w: 720, h: 1280 },
    { dir: 'drawable-port-xxhdpi', w: 960, h: 1600 },
    { dir: 'drawable-port-xxxhdpi', w: 1280, h: 1920 },
    { dir: 'drawable-land-mdpi', w: 480, h: 320 },
    { dir: 'drawable-land-hdpi', w: 800, h: 480 },
    { dir: 'drawable-land-xhdpi', w: 1280, h: 720 },
    { dir: 'drawable-land-xxhdpi', w: 1600, h: 960 },
    { dir: 'drawable-land-xxxhdpi', w: 1920, h: 1280 },
  ];
  for (const sp of splashTargets) {
    const targetDir = path.join(androidRes, sp.dir);
    if (fs.existsSync(targetDir)) {
      writeOut(
        path.join('android', 'app', 'src', 'main', 'res', sp.dir, 'splash.png'),
        renderSplash(sp.w, sp.h)
      );
    }
  }
}

// 3. 同步覆盖 iOS AppIcon-512@2x.png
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
