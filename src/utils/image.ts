/**
 * 将本地上传的头像或回忆照片压缩为小体积 JPEG DataURL，
 * 避免 LocalStorage 溢出并大幅加快云端上传速度。
 */
export function compressImageFile(
  file: File,
  maxDim = 720,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('解析图片失败'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('浏览器不支持画布压缩'));
          return;
        }
        ctx.fillStyle = '#FAF8F5';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

function drawToStickerCanvas(img: HTMLImageElement, maxDim = 220): string {
  let { width, height } = img;
  if (!width || !height) throw new Error('无效图片尺寸');
  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.max(32, Math.round(width * ratio));
    height = Math.max(32, Math.round(height * ratio));
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('画布初始化失败');
  // 保留透明通道不涂底色，适合透明贴纸/表情包
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  // 优先 WebP 保留透明通道且体积最小，不支持时回退 PNG/JPEG
  try {
    const webp = canvas.toDataURL('image/webp', 0.84);
    if (webp.startsWith('data:image/webp')) return webp;
  } catch {
    // ignore
  }
  return canvas.toDataURL('image/png');
}

/**
 * 将本地相册选中的图片转为小体积表情包 DataURL（支持透明通道）
 */
export function convertFileToStickerDataUrl(file: File, maxDim = 220): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('解析图片失败'));
      img.onload = () => {
        try {
          resolve(drawToStickerCanvas(img, maxDim));
        } catch (err) {
          reject(err);
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * 将聊天消息中的图片 URL / DataURL 转换为适合收藏发送的表情包 DataURL
 */
export async function convertImageUrlToStickerDataUrl(
  imageUrl: string,
  maxDim = 220
): Promise<string> {
  const loadFromSrc = (src: string, crossOrigin?: string) =>
    new Promise<string>((resolve, reject) => {
      const img = new Image();
      if (crossOrigin) img.crossOrigin = crossOrigin;
      img.onerror = () => reject(new Error('图片加载失败'));
      img.onload = () => {
        try {
          resolve(drawToStickerCanvas(img, maxDim));
        } catch (err) {
          reject(err);
        }
      };
      img.src = src;
    });

  if (imageUrl.startsWith('data:image/')) {
    return loadFromSrc(imageUrl);
  }

  try {
    const resp = await fetch(imageUrl, { mode: 'cors' });
    if (resp.ok) {
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      try {
        return await loadFromSrc(objUrl);
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    }
  } catch {
    // 回退直接尝试带 CORS 属性加载
  }

  try {
    return await loadFromSrc(imageUrl, 'anonymous');
  } catch {
    // 若远端禁止跨域绘制，直接复用原 URL 作为表情源（仍可正常预览与发送）
    return imageUrl;
  }
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export function isImageAvatar(avatar: string): boolean {
  return (
    avatar.startsWith('data:image/') ||
    avatar.startsWith('http://') ||
    avatar.startsWith('https://')
  );
}
