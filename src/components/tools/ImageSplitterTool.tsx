"use client";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  MAX_IMAGE_BYTES,
  MAX_IMAGE_MB,
  canvasToBlob,
  decodeImage,
  downloadBlob,
  formatBytes,
  isImageFile,
  yieldToUi,
  type DecodedImage,
} from "@/lib/image-tools";

type FitMode = "cover" | "contain";
type TileRatio = "1:1" | "3:4";
type PresetId = "3x1" | "3x2" | "3x3" | "3x4" | "custom";

const PRESETS: { id: Exclude<PresetId, "custom">; label: string; cols: number; rows: number }[] = [
  { id: "3x1", label: "3 × 1 (3 أعمدة، صف واحد)", cols: 3, rows: 1 },
  { id: "3x2", label: "3 × 2 (3 أعمدة، صفان)", cols: 3, rows: 2 },
  { id: "3x3", label: "3 × 3 (3 أعمدة، 3 صفوف)", cols: 3, rows: 3 },
  { id: "3x4", label: "3 × 4 (3 أعمدة، 4 صفوف)", cols: 3, rows: 4 },
];

const MAX_TILES = 30;
const MAX_OUTPUT_PIXELS = 80_000_000;

interface SourceMeta {
  name: string;
  width: number;
  height: number;
  size: number;
}

interface GridGeometry {
  tileW: number;
  tileH: number;
  gridW: number;
  gridH: number;
  drawW: number;
  drawH: number;
  ox: number;
  oy: number;
  scale: number;
}

interface GridInfo {
  geo?: GridGeometry;
  error?: string;
}

interface TileResult {
  name: string;
  posting: number;
  row: number;
  col: number;
  blob: Blob;
}

function computeGrid(
  W: number,
  H: number,
  cols: number,
  rows: number,
  rw: number,
  rh: number,
  mode: FitMode,
): GridInfo {
  if (cols < 1 || rows < 1 || cols > 10 || rows > 10) {
    return { error: "اختر عدد أعمدة وصفوف بين 1 و10." };
  }
  if (cols * rows > MAX_TILES) {
    return { error: `الحد الأقصى ${MAX_TILES} قسمًا في التقسيم الواحد. قلّل عدد الأعمدة أو الصفوف.` };
  }

  if (mode === "cover") {
    // نختار أصغر مضاعف صحيح للوحدة يحقق تغطية الشبكة دون تكبير الصورة.
    const unit = Math.min(Math.floor(W / (cols * rw)), Math.floor(H / (rows * rh)));
    if (unit < 1) {
      return { error: "الصورة صغيرة جدًا لهذا التقسيم. قلّل عدد الأعمدة أو الصفوف أو غيّر نسبة القسم." };
    }
    const tileW = rw * unit;
    const tileH = rh * unit;
    const gridW = cols * tileW;
    const gridH = rows * tileH;
    if (gridW * gridH > MAX_OUTPUT_PIXELS || tileW > 12000 || tileH > 12000) {
      return { error: "أبعاد الشبكة الناتجة كبيرة جدًا لهذا الجهاز. قلّل عدد الأعمدة أو الصفوف أو استخدم صورة أصغر." };
    }
    const scale = Math.max(gridW / W, gridH / H);
    const drawW = W * scale;
    const drawH = H * scale;
    const ox = (gridW - drawW) / 2;
    const oy = (gridH - drawH) / 2;
    return { geo: { tileW, tileH, gridW, gridH, drawW, drawH, ox, oy, scale } };
  }

  // الاحتواء: نجعل الشبكة أكبر من الصورة أو مساوية لها ثم نضع الصورة في المنتصف.
  const unit = Math.max(1, Math.ceil(W / (cols * rw)), Math.ceil(H / (rows * rh)));
  const tileW = rw * unit;
  const tileH = rh * unit;
  const gridW = cols * tileW;
  const gridH = rows * tileH;
  if (gridW * gridH > MAX_OUTPUT_PIXELS || tileW > 12000 || tileH > 12000) {
    return {
      error:
        "أبعاد الشبكة الناتجة كبيرة جدًا لهذا الجهاز. جرّب وضع التغطية أو قلّل عدد الأعمدة والصفوف أو استخدم صورة أصغر.",
    };
  }
  const ox = Math.floor((gridW - W) / 2);
  const oy = Math.floor((gridH - H) / 2);
  return { geo: { tileW, tileH, gridW, gridH, drawW: W, drawH: H, ox, oy, scale: 1 } };
}

export default function ImageSplitterTool() {
  const [presetId, setPresetId] = useState<PresetId>("3x3");
  const [customCols, setCustomCols] = useState(3);
  const [customRows, setCustomRows] = useState(3);
  const [ratio, setRatio] = useState<TileRatio>("1:1");
  const [mode, setMode] = useState<FitMode>("cover");
  const [bg, setBg] = useState("#ffffff");
  const [meta, setMeta] = useState<SourceMeta | null>(null);
  const [sourceVersion, setSourceVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<"" | "read" | "tiles" | "zip">("");
  const [progress, setProgress] = useState(0);
  const [zipProgress, setZipProgress] = useState<number | null>(null);
  const [tiles, setTiles] = useState<TileResult[]>([]);
  const [tilesKey, setTilesKey] = useState("");
  const [error, setError] = useState("");
  const [exportError, setExportError] = useState("");

  const sourceRef = useRef<DecodedImage | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      sourceRef.current?.close();
      sourceRef.current = null;
    };
  }, []);

  const preset = PRESETS.find((p) => p.id === presetId);
  const cols = presetId === "custom" ? customCols : preset?.cols ?? 3;
  const rows = presetId === "custom" ? customRows : preset?.rows ?? 3;
  const rw = ratio === "1:1" ? 1 : 3;
  const rh = ratio === "1:1" ? 1 : 4;
  const settingsKey = `${cols}|${rows}|${ratio}|${mode}|${bg}`;

  const geoInfo = useMemo<GridInfo>(() => {
    if (!meta) return {};
    return computeGrid(meta.width, meta.height, cols, rows, rw, rh, mode);
  }, [meta, cols, rows, rw, rh, mode]);

  function clearImage() {
    sourceRef.current?.close();
    sourceRef.current = null;
    setMeta(null);
    setTiles([]);
    setTilesKey("");
    setProgress(0);
    setZipProgress(null);
    setExportError("");
    setStage("");
  }

  // عند تغيير أي إعداد تصبح الأقسام القديمة غير صالحة.
  useEffect(() => {
    setTiles([]);
    setTilesKey("");
    setProgress(0);
    setExportError("");
  }, [settingsKey]);

  // المعاينة المباشرة: الصورة النهائية بعد القص أو الاحتواء + خطوط الشبكة + أرقام النشر.
  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const src = sourceRef.current;
    const g = geoInfo.geo;
    if (!meta || !src || !g) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const maxSide = 640;
    const previewScale = Math.min(maxSide / g.gridW, maxSide / g.gridH);
    const pw = Math.max(1, Math.round(g.gridW * previewScale));
    const ph = Math.max(1, Math.round(g.gridH * previewScale));
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    const s = pw / g.gridW;

    ctx.clearRect(0, 0, pw, ph);
    ctx.fillStyle = mode === "contain" ? bg : "#ffffff";
    ctx.fillRect(0, 0, pw, ph);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(src.source, g.ox * s, g.oy * s, g.drawW * s, g.drawH * s);

    const line = (x1: number, y1: number, x2: number, y2: number, color: string, width: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };

    for (let c = 1; c < cols; c += 1) {
      const x = c * g.tileW * s;
      line(x, 0, x, ph, "rgba(0,0,0,.6)", 3);
      line(x, 0, x, ph, "rgba(255,255,255,.95)", 1.5);
    }
    for (let r = 1; r < rows; r += 1) {
      const y = r * g.tileH * s;
      line(0, y, pw, y, "rgba(0,0,0,.6)", 3);
      line(0, y, pw, y, "rgba(255,255,255,.95)", 1.5);
    }

    // رقم كل قسم = ترتيب النشر المقترح (آخر قسم في القراءة يحمل الرقم 01).
    const total = cols * rows;
    const fontSize = Math.max(10, Math.min(15, Math.round(pw / 38)));
    ctx.font = `700 ${fontSize}px Cairo, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const posting = total - (r * cols + c);
        const tw = g.tileW * s;
        const th = g.tileH * s;
        const bw = fontSize * 2.1;
        const bh = fontSize * 1.55;
        if (tw < bw + 10 || th < bh + 10) continue;
        const tx = c * tw;
        const ty = r * th;
        const bx = tx + tw - bw - 5;
        const by = ty + 5;
        ctx.fillStyle = "rgba(15,23,42,.82)";
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(String(posting).padStart(2, "0"), bx + bw / 2, by + bh / 2 + 0.5);
      }
    }
  }, [meta, sourceVersion, geoInfo, cols, rows, mode, bg]);

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    clearImage();
    setError("");
    if (!isImageFile(file)) {
      setError("اختر ملف صورة (JPG أو PNG أو WebP وغيرها).");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError(`حجم الصورة أكبر من ${MAX_IMAGE_MB} ميجابايت. اختر صورة أصغر.`);
      return;
    }

    setBusy(true);
    setStage("read");
    try {
      const decoded = await decodeImage(file);
      if (!mountedRef.current) {
        decoded.close();
        return;
      }
      sourceRef.current = decoded;
      setMeta({ name: file.name, width: decoded.width, height: decoded.height, size: file.size });
      setSourceVersion((v) => v + 1);
    } catch {
      if (mountedRef.current) {
        setError("تعذّر قراءة الصورة. جرّب صورة بصيغة JPG أو PNG أو WebP، أو أعد حفظها ثم ارفعها.");
      }
    } finally {
      if (mountedRef.current) {
        setBusy(false);
        setStage("");
      }
    }
  }

  async function generateTiles(): Promise<TileResult[]> {
    const src = sourceRef.current;
    const g = geoInfo.geo;
    if (!src || !g) throw new Error("no-source");

    const total = cols * rows;
    const out: TileResult[] = [];
    for (let posting = 1; posting <= total; posting += 1) {
      if (!mountedRef.current) return out;
      // نبدأ من آخر قسم في ترتيب القراءة (أسفل اليمين) ثم نتقدم للخلف.
      const reading = total - posting;
      const row = Math.floor(reading / cols);
      const col = reading % cols;

      const tile = document.createElement("canvas");
      tile.width = g.tileW;
      tile.height = g.tileH;
      const ctx = tile.getContext("2d");
      if (!ctx) throw new Error("ctx");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.fillStyle = mode === "contain" ? bg : "#ffffff";
      ctx.fillRect(0, 0, g.tileW, g.tileH);

      const tx = col * g.tileW;
      const ty = row * g.tileH;

      if (mode === "cover") {
        const sx = (tx - g.ox) / g.scale;
        const sy = (ty - g.oy) / g.scale;
        const sw = g.tileW / g.scale;
        const sh = g.tileH / g.scale;
        ctx.drawImage(src.source, sx, sy, sw, sh, 0, 0, g.tileW, g.tileH);
      } else {
        const ix0 = Math.max(tx, g.ox);
        const iy0 = Math.max(ty, g.oy);
        const ix1 = Math.min(tx + g.tileW, g.ox + src.width);
        const iy1 = Math.min(ty + g.tileH, g.oy + src.height);
        if (ix1 > ix0 && iy1 > iy0) {
          ctx.drawImage(
            src.source,
            ix0 - g.ox,
            iy0 - g.oy,
            ix1 - ix0,
            iy1 - iy0,
            ix0 - tx,
            iy0 - ty,
            ix1 - ix0,
            iy1 - iy0,
          );
        }
      }

      const blob = await canvasToBlob(tile, "image/jpeg", 0.92);
      tile.width = 1;
      tile.height = 1;
      if (!mountedRef.current) return out;
      out.push({
        name: `instagram-tile-${String(posting).padStart(2, "0")}.jpg`,
        posting,
        row,
        col,
        blob,
      });
      setProgress(Math.round((posting / total) * 80));
      await yieldToUi();
    }
    return out;
  }

  async function downloadZip() {
    if (busy || !meta || !geoInfo.geo) return;
    setBusy(true);
    setStage("tiles");
    setExportError("");
    setProgress(0);
    setZipProgress(null);
    try {
      await yieldToUi();
      let list = tiles;
      if (!list.length || tilesKey !== settingsKey) {
        list = await generateTiles();
        if (!mountedRef.current) return;
        if (!list.length) throw new Error("tiles");
        setTiles(list);
        setTilesKey(settingsKey);
      }

      setProgress(80);
      setZipProgress(0);
      setStage("zip");
      await yieldToUi();

      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      for (const tile of list) zip.file(tile.name, tile.blob);
      const readme = [
        "ملفات شبكة إنستغرام — أدوات عربية",
        "",
        "ترتيب النشر المقترح (عادةً): ابدأ بالملف 01 ثم 02 وهكذا حتى آخر ملف.",
        "ارفع كل قسم كمنشور منفصل، ولا ترفعها كلها في منشور واحد.",
        "طريقة عرض إنستغرام للشبكات قد تتغير؛ راجع المعاينة داخل التطبيق قبل النشر.",
      ].join("\r\n");
      zip.file("README.txt", `\uFEFF${readme}`);

      const blob = await zip.generateAsync(
        { type: "blob", compression: "STORE" },
        (m) => {
          if (mountedRef.current) setZipProgress(Math.round(m.percent));
        },
      );
      if (!mountedRef.current) return;
      setProgress(100);
      downloadBlob(blob, "instagram-grid-tiles.zip");
    } catch {
      if (mountedRef.current) {
        setExportError("تعذّر تجهيز الملفات. جرّب إعادة المحاولة أو تقليل عدد الأعمدة والصفوف.");
      }
    } finally {
      if (mountedRef.current) {
        setBusy(false);
        setStage("");
        setZipProgress(null);
      }
    }
  }

  const combinedProgress =
    zipProgress !== null ? 80 + Math.round(zipProgress * 0.2) : progress;

  return (
    <>
      <div>
        <label htmlFor="spl-file">اختر صورة واحدة</label>
        <input
          id="spl-file"
          className="file"
          type="file"
          accept="image/*"
          onChange={onPick}
          disabled={busy}
        />
      </div>
      <p className="note">
        الحد الأقصى {MAX_IMAGE_MB} ميجابايت للصورة. ارفع صورة واحدة فقط؛ تُقسَّم داخل متصفحك دون رفعها إلى أي خادم.
      </p>
      {meta && (
        <p className="note">
          {meta.name} — {meta.width}×{meta.height} بكسل — {formatBytes(meta.size)}
        </p>
      )}
      {error && <div className="err" role="alert">{error}</div>}

      <div className="row" style={{ marginTop: 12 }}>
        <div>
          <label htmlFor="spl-preset">الشبكة</label>
          <select
            id="spl-preset"
            value={presetId}
            onChange={(e) => setPresetId(e.target.value as PresetId)}
            disabled={busy}
          >
            {PRESETS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
            <option value="custom">مخصص (أعمدة وصفوف)</option>
          </select>
        </div>
        <div>
          <label htmlFor="spl-ratio">نسبة كل قسم</label>
          <select
            id="spl-ratio"
            value={ratio}
            onChange={(e) => setRatio(e.target.value as TileRatio)}
            disabled={busy}
          >
            <option value="1:1">1:1 (مربع)</option>
            <option value="3:4">3:4 (عمودي)</option>
          </select>
        </div>
        <div>
          <label htmlFor="spl-mode">طريقة الملاءمة</label>
          <select
            id="spl-mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as FitMode)}
            disabled={busy}
          >
            <option value="cover">تغطية (قص الحواف من المنتصف)</option>
            <option value="contain">احتواء (الصورة كاملة مع خلفية)</option>
          </select>
        </div>
        <div>
          <label htmlFor="spl-bg">لون الخلفية (وضع الاحتواء)</label>
          <input
            id="spl-bg"
            type="color"
            value={bg}
            onChange={(e) => setBg(e.target.value)}
            disabled={busy || mode !== "contain"}
            style={{ width: "100%", height: 38 }}
          />
        </div>
      </div>

      {presetId === "custom" && (
        <div className="row">
          <div>
            <label htmlFor="spl-cols">عدد الأعمدة (1–10)</label>
            <input
              id="spl-cols"
              type="number"
              min={1}
              max={10}
              step={1}
              inputMode="numeric"
              value={customCols}
              onChange={(e) => {
                const n = Math.floor(Number(e.target.value));
                setCustomCols(Number.isFinite(n) ? Math.min(10, Math.max(1, n)) : 1);
              }}
              disabled={busy}
            />
          </div>
          <div>
            <label htmlFor="spl-rows">عدد الصفوف (1–10)</label>
            <input
              id="spl-rows"
              type="number"
              min={1}
              max={10}
              step={1}
              inputMode="numeric"
              value={customRows}
              onChange={(e) => {
                const n = Math.floor(Number(e.target.value));
                setCustomRows(Number.isFinite(n) ? Math.min(10, Math.max(1, n)) : 1);
              }}
              disabled={busy}
            />
          </div>
        </div>
      )}

      {meta && geoInfo.geo && (
        <p className="note">
          عدد الملفات: {cols * rows} · حجم كل قسم: {geoInfo.geo.tileW}×{geoInfo.geo.tileH} بكسل · حجم الشبكة:{" "}
          {geoInfo.geo.gridW}×{geoInfo.geo.gridH} بكسل
        </p>
      )}
      {meta && geoInfo.error && <div className="err" role="alert">{geoInfo.error}</div>}

      {meta && geoInfo.geo && (
        <div className="img-preview">
          <canvas
            ref={previewRef}
            className="img-canvas"
            role="img"
            aria-label="معاينة الصورة بعد تقسيمها إلى شبكة مع خطوط الشبكة وأرقام ترتيب النشر المقترح"
          >
            معاينة التقسيم
          </canvas>
        </div>
      )}

      {meta && geoInfo.geo && (
        <p className="note">
          الأرقام الظاهرة داخل الأقسام هي ترتيب النشر المقترح: الملف 01 أولًا. وضع التغطية يقص الحواف الزائدة من
          المنتصف، ووضع الاحتواء يعرض الصورة كاملة على خلفية بلون تختاره.
        </p>
      )}

      <div className="img-actions">
        <button
          type="button"
          className="btn"
          onClick={downloadZip}
          disabled={busy || !meta || !geoInfo.geo}
        >
          {busy && stage !== "read" ? "جارٍ التجهيز..." : "تنزيل الشبكة ZIP"}
        </button>
      </div>

      {busy && (
        <div style={{ marginTop: 10 }} role="status" aria-live="polite">
          <div className="img-meta">
            {stage === "zip"
              ? `جارٍ إنشاء ملف ZIP... ${zipProgress ?? 0}%`
              : stage === "tiles"
                ? `جارٍ تجهيز الأقسام... ${progress}%`
                : "جارٍ قراءة الصورة..."}
          </div>
          {stage !== "read" && (
            <div
              className="meter"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={combinedProgress}
              aria-label="تقدم تجهيز الأقسام"
            >
              <i style={{ width: `${combinedProgress}%`, background: "var(--brand)" }} />
            </div>
          )}
        </div>
      )}

      {exportError && <div className="err" role="alert">{exportError}</div>}

      {tiles.length > 0 && (
        <>
          <h2 style={{ fontSize: "1.05rem" }}>الأقسام جاهزة ({tiles.length})</h2>
          <p className="note">نزّل الملفات بالترتيب 01 ثم 02... أو استخدم ملف ZIP الذي نزّلته.</p>
          <ul className="img-list">
            {tiles.map((t) => (
              <li key={t.name} className="img-item">
                <div className="img-item-head">
                  <span className="img-item-name">ملف {String(t.posting).padStart(2, "0")}</span>
                  <span className="img-meta">الصف {t.row + 1}، العمود {t.col + 1}</span>
                </div>
                <div className="img-actions" style={{ marginTop: 6 }}>
                  <button
                    type="button"
                    className="btn alt copy-sm"
                    onClick={() => downloadBlob(t.blob, t.name)}
                  >
                    تنزيل
                  </button>
                  <span className="img-meta">{t.name} · {formatBytes(t.blob.size)}</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <p className="note">
        <b>ترتيب النشر:</b> عادةً تُرفع أقسام الشبكة من آخر قسم إلى أول واحد، لذلك يبدأ الملف 01 من آخر قسم في
        ترتيب القراءة (أسفل اليمين عادةً) وينتهي آخر ملف عند أول قسم (أعلى اليسار عادةً). ارفع كل قسم كمنشور
        منفصل بهذا الترتيب. طريقة عرض إنستغرام للشبكات قد تتغير، لذا راجع المعاينة داخل التطبيق قبل النشر.
      </p>
      <p className="note">
        تُحفظ الأقسام بصيغة JPEG بجودة عالية. كل المعالجة تتم داخل متصفحك ولا تُرفع الصورة إلى أي خادم. إذا كانت
        الصورة صغيرة جدًا لهذا التقسيم فقلّل الأعمدة أو الصفوف.
      </p>
    </>
  );
}
