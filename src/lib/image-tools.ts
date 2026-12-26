// أدوات مساعدة للصور تعمل في المتصفح فقط (Canvas / File API).

export const MAX_IMAGE_MB = 25;
export const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024;

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${Math.round(bytes)} بايت`;
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024;
    return `${kb.toFixed(kb < 10 ? 1 : 0)} كيلوبايت`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} ميجابايت`;
}

export function isImageFile(file: File): boolean {
  if (file.type.startsWith("image/")) return true;
  return /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name);
}

/** يحذف الامتداد ويظّف الاسم ليصلح لاسم ملف أو مدخل داخل ZIP. */
export function baseName(name: string): string {
  const clean = name
    .replace(/\.[^.]+$/, "")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return clean || "image";
}

export function uniqueFileName(name: string, used: Set<string>): string {
  if (!used.has(name)) {
    used.add(name);
    return name;
  }
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : "";
  let i = 2;
  let candidate = `${base}-${i}${ext}`;
  while (used.has(candidate)) {
    i += 1;
    candidate = `${base}-${i}${ext}`;
  }
  used.add(candidate);
  return candidate;
}

export interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}

/**
 * يفك ترميز الصورة مع احترام اتجاه EXIF.
 * نستخدم createImageBitmap أولًا، ثم عنصر <img> كبديل للمتصفحات التي لا تدعم الخيار.
 */
export async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      if (bitmap.width && bitmap.height) {
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          close: () => bitmap.close(),
        };
      }
      bitmap.close();
    } catch {
      // نجرّب العنصر العادي؛ بعض المتصفحات لا تدعم خيار اتجاه EXIF.
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("decode"));
      img.src = url;
    });
    if (!img.naturalWidth || !img.naturalHeight) throw new Error("empty");
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      close: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

export function fitWithin(width: number, height: number, maxWidth?: number, maxHeight?: number) {
  let scale = 1;
  if (maxWidth && maxWidth > 0) scale = Math.min(scale, maxWidth / width);
  if (maxHeight && maxHeight > 0) scale = Math.min(scale, maxHeight / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("toBlob"));
        },
        type,
        quality,
      );
    } catch (err) {
      reject(err);
    }
  });
}

export async function canEncodeWebp(): Promise<boolean> {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const blob = await canvasToBlob(canvas, "image/webp", 0.8);
    return blob.type === "image/webp";
  } catch {
    return false;
  }
}

/** ينزّل Blob ثم يحرّر رابط الكائن بعد وقت قصير. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** يترك المتصفح يرسم التحديثات قبل الانتقال إلى الملف التالي. */
export function yieldToUi(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

export function rgbToHex(r: number, g: number, b: number): string {
  const h = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0").toUpperCase();
  return `#${h(r)}${h(g)}${h(b)}`;
}

export interface PaletteColor {
  hex: string;
  r: number;
  g: number;
  b: number;
  share: number;
}

/** يصغّر الصورة إلى نسخة صغيرة للتحليل السريع ويعيد بيانات بكسلاتها. */
export function getAnalysisImageData(
  source: CanvasImageSource,
  width: number,
  height: number,
  maxSide = 160,
): ImageData | null {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}

export interface SampledPixel {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** يقرأ بكسلًا واحدًا من المصدر بإحداثياته الأصلية. */
export function samplePixel(source: CanvasImageSource, x: number, y: number): SampledPixel | null {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, x, y, 1, 1, 0, 0, 1, 1);
  const d = ctx.getImageData(0, 0, 1, 1).data;
  return { r: d[0], g: d[1], b: d[2], a: d[3] };
}

interface HistEntry {
  r: number;
  g: number;
  b: number;
  count: number;
}

interface ColorCenter {
  r: number;
  g: number;
  b: number;
  count: number;
}

/**
 * يستخرج الألوان السائدة من بيانات الصورة:
 * 1) يجمع البكسلات غير الشفافة في مجموعات صغيرة (5 بت لكل قناة) مع وزن كل مجموعة بعدد بكسلاتها.
 * 2) يختار بذور الألوان بطريقة k-means++ حتمية: أول مركز هو اللون الأكثر تكرارًا، ثم يُضاف في كل مرة
 *    اللون الأبعد عن المراكز الحالية مع ترجيح تكراره (التكرار × مربع المسافة).
 * 3) يحسّن المراكز بتكرار K-Means (توزيع البكسلات على أقرب مركز ثم إعادة حساب المتوسط المرجّح).
 * 4) يدمج الألوان المتقاربة جدًا ويرتّبها حسب نسبة حضورها. النتيجة تقريبية وبالترتيب حسب الحضور.
 */
export function extractPalette(imageData: ImageData, count: number, mergeThreshold = 24): PaletteColor[] {
  const data = imageData.data;
  const bins = new Map<number, { sr: number; sg: number; sb: number; count: number }>();
  let totalOpaque = 0;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    let bin = bins.get(key);
    if (!bin) {
      bin = { sr: 0, sg: 0, sb: 0, count: 0 };
      bins.set(key, bin);
    }
    bin.sr += r;
    bin.sg += g;
    bin.sb += b;
    bin.count += 1;
    totalOpaque += 1;
  }

  if (!bins.size || !totalOpaque) return [];

  const entries: HistEntry[] = [];
  bins.forEach((bin) => {
    entries.push({
      r: bin.sr / bin.count,
      g: bin.sg / bin.count,
      b: bin.sb / bin.count,
      count: bin.count,
    });
  });

  const distSq = (
    a: { r: number; g: number; b: number },
    b: { r: number; g: number; b: number },
  ) => {
    const dr = a.r - b.r;
    const dg = a.g - b.g;
    const db = a.b - b.b;
    return dr * dr + dg * dg + db * db;
  };

  const target = Math.max(1, Math.min(16, Math.round(count), entries.length));

  // اختيار البذور: اللون الأكثر تكرارًا أولًا، ثم الأعلى وزنًا في (التكرار × مربع المسافة لأقرب مركز).
  let first = 0;
  for (let i = 1; i < entries.length; i += 1) {
    if (entries[i].count > entries[first].count) first = i;
  }
  const centers: ColorCenter[] = [
    { r: entries[first].r, g: entries[first].g, b: entries[first].b, count: entries[first].count },
  ];
  const nearest = entries.map((e) => distSq(e, centers[0]));

  while (centers.length < target) {
    let pick = -1;
    let bestScore = 0;
    for (let i = 0; i < entries.length; i += 1) {
      const score = entries[i].count * nearest[i];
      if (score > bestScore) {
        bestScore = score;
        pick = i;
      }
    }
    if (pick < 0 || bestScore <= 0) break;
    const seed = entries[pick];
    centers.push({ r: seed.r, g: seed.g, b: seed.b, count: seed.count });
    for (let i = 0; i < entries.length; i += 1) {
      const d = distSq(entries[i], seed);
      if (d < nearest[i]) nearest[i] = d;
    }
  }

  // تحسين المراكز بتكرار K-Means (Lloyd) على المجموعات الموزونة.
  const k = centers.length;
  for (let iter = 0; iter < 20; iter += 1) {
    const accR = new Float64Array(k);
    const accG = new Float64Array(k);
    const accB = new Float64Array(k);
    const accCount = new Float64Array(k);
    for (let i = 0; i < entries.length; i += 1) {
      const e = entries[i];
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < k; c += 1) {
        const center = centers[c];
        const dr = e.r - center.r;
        const dg = e.g - center.g;
        const db = e.b - center.b;
        const d = dr * dr + dg * dg + db * db;
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      accR[best] += e.r * e.count;
      accG[best] += e.g * e.count;
      accB[best] += e.b * e.count;
      accCount[best] += e.count;
    }
    let moved = 0;
    for (let c = 0; c < k; c += 1) {
      const n = accCount[c];
      if (!n) continue;
      const nr = accR[c] / n;
      const ng = accG[c] / n;
      const nb = accB[c] / n;
      moved += Math.abs(nr - centers[c].r) + Math.abs(ng - centers[c].g) + Math.abs(nb - centers[c].b);
      centers[c].r = nr;
      centers[c].g = ng;
      centers[c].b = nb;
    }
    if (moved < 0.3) break;
  }

  // إعادة توزيع المجموعات على المراكز النهائية لحساب وزن كل لون فعليًا.
  const averaged: ColorCenter[] = centers.map((c) => ({ r: c.r, g: c.g, b: c.b, count: 0 }));
  for (let i = 0; i < entries.length; i += 1) {
    const e = entries[i];
    let best = 0;
    let bestD = Infinity;
    for (let c = 0; c < averaged.length; c += 1) {
      const d = distSq(e, averaged[c]);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    averaged[best].count += e.count;
  }

  averaged.sort((a, b) => b.count - a.count);

  // دمج الألوان المتقاربة جدًا حتى لا تتكرر درجات شبه متطابقة في اللوحة.
  const merged: typeof averaged = [];
  const thresholdSq = mergeThreshold * mergeThreshold;
  for (const color of averaged) {
    if (!color.count) continue;
    let matched = false;
    for (const m of merged) {
      const dr = m.r - color.r;
      const dg = m.g - color.g;
      const db = m.b - color.b;
      if (dr * dr + dg * dg + db * db <= thresholdSq) {
        const nextCount = m.count + color.count;
        m.r = (m.r * m.count + color.r * color.count) / nextCount;
        m.g = (m.g * m.count + color.g * color.count) / nextCount;
        m.b = (m.b * m.count + color.b * color.count) / nextCount;
        m.count = nextCount;
        matched = true;
        break;
      }
    }
    if (!matched) merged.push({ ...color });
  }

  merged.sort((a, b) => b.count - a.count);
  const all = merged.reduce((sum, c) => sum + c.count, 0) || 1;
  return merged.map((c) => {
    const r = Math.round(c.r);
    const g = Math.round(c.g);
    const b = Math.round(c.b);
    return { hex: rgbToHex(r, g, b), r, g, b, share: c.count / all };
  });
}
