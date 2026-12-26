"use client";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import CopyButton from "../CopyButton";
import {
  MAX_IMAGE_BYTES,
  MAX_IMAGE_MB,
  canvasToBlob,
  decodeImage,
  downloadBlob,
  formatBytes,
  getAnalysisImageData,
  isImageFile,
  extractPalette,
  rgbToHex,
  samplePixel,
  yieldToUi,
  type DecodedImage,
  type PaletteColor,
} from "@/lib/image-tools";

interface SourceMeta {
  name: string;
  width: number;
  height: number;
  size: number;
}

interface PickedColor {
  hex: string;
  r: number;
  g: number;
  b: number;
  x: number;
  y: number;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

async function buildPaletteCard(palette: PaletteColor[]): Promise<Blob> {
  const n = palette.length;
  const cols = n <= 4 ? n : n === 5 ? 5 : n === 6 ? 3 : 4;
  const W = 1200;
  const pad = 64;
  const gap = 20;
  const headerH = 150;
  const colorH = 180;
  const labelH = 78;
  const cardH = colorH + labelH;
  const rows = Math.ceil(n / cols);
  const H = pad + headerH + rows * cardH + (rows - 1) * gap + 64 + pad;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("ctx");

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#111c33");
  bg.addColorStop(1, "#0b1220");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.direction = "rtl";
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#f8fafc";
  ctx.font = "800 56px Cairo, system-ui, sans-serif";
  ctx.fillText("لوحة الألوان", W - pad, pad + 58);
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "400 24px Cairo, system-ui, sans-serif";
  ctx.fillText("مستخرجة من صورتك — أدوات عربية", W - pad, pad + 104);
  ctx.restore();

  const sw = (W - pad * 2 - gap * (cols - 1)) / cols;
  const startY = pad + headerH;

  palette.forEach((c, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = pad + col * (sw + gap);
    const y = startY + row * (cardH + gap);

    ctx.save();
    roundRectPath(ctx, x, y, sw, cardH, 18);
    ctx.clip();
    ctx.fillStyle = c.hex;
    ctx.fillRect(x, y, sw, colorH);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(x, y + colorH, sw, labelH);
    ctx.restore();

    ctx.save();
    roundRectPath(ctx, x + 0.75, y + 0.75, sw - 1.5, cardH - 1.5, 18);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(255,255,255,.16)";
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.direction = "ltr";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 26px ui-monospace, Consolas, monospace";
    ctx.fillText(c.hex, x + 16, y + colorH + 34);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "400 20px Cairo, system-ui, sans-serif";
    ctx.fillText(`RGB ${c.r}, ${c.g}, ${c.b}`, x + 16, y + colorH + 64);
    ctx.restore();
  });

  ctx.save();
  ctx.direction = "rtl";
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "400 20px Cairo, system-ui, sans-serif";
  ctx.fillText("أُنشئت داخل متصفحك", W - pad, H - pad + 8);
  ctx.restore();

  return canvasToBlob(canvas, "image/png");
}

export default function ColorExtractorTool() {
  const [count, setCount] = useState(6);
  const [meta, setMeta] = useState<SourceMeta | null>(null);
  const [sourceVersion, setSourceVersion] = useState(0);
  const [analysisVersion, setAnalysisVersion] = useState(0);
  const [palette, setPalette] = useState<PaletteColor[]>([]);
  const [paletteBusy, setPaletteBusy] = useState(false);
  const [picked, setPicked] = useState<PickedColor | null>(null);
  const [pickError, setPickError] = useState("");
  const [busy, setBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [error, setError] = useState("");

  const sourceRef = useRef<DecodedImage | null>(null);
  const analysisRef = useRef<ImageData | null>(null);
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

  function clearImage() {
    sourceRef.current?.close();
    sourceRef.current = null;
    analysisRef.current = null;
    setMeta(null);
    setPalette([]);
    setPaletteBusy(false);
    setPicked(null);
    setPickError("");
    setError("");
  }

  // استخراج اللوحة من النسخة المصغرة، ويعاد الحساب عند تغيير عدد الألوان.
  useEffect(() => {
    const data = analysisRef.current;
    if (!meta || !data) {
      setPalette([]);
      setPaletteBusy(false);
      return;
    }
    setPaletteBusy(true);
    const timer = window.setTimeout(() => {
      try {
        const next = extractPalette(data, count);
        if (mountedRef.current) setPalette(next);
      } catch {
        if (mountedRef.current) setPalette([]);
      } finally {
        if (mountedRef.current) setPaletteBusy(false);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [meta, analysisVersion, count]);

  // رسم المعاينة (مصغّرة للعرض فقط) مع علامة اللون المحدد.
  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const src = sourceRef.current;
    if (!meta || !src) {
      canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    const maxW = 720;
    const maxH = 520;
    const scale = Math.min(1, maxW / src.width, maxH / src.height);
    const pw = Math.max(1, Math.round(src.width * scale));
    const ph = Math.max(1, Math.round(src.height * scale));
    canvas.width = pw;
    canvas.height = ph;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, pw, ph);
    ctx.drawImage(src.source, 0, 0, pw, ph);

    if (picked) {
      const cx = picked.x * pw;
      const cy = picked.y * ph;
      const r = Math.max(8, Math.round(Math.min(pw, ph) * 0.025));
      ctx.beginPath();
      ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(0,0,0,.8)";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(2, r - 3), 0, Math.PI * 2);
      ctx.fillStyle = picked.hex;
      ctx.fill();
    }
  }, [meta, sourceVersion, picked]);

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    clearImage();
    if (!isImageFile(file)) {
      setError("اختر ملف صورة (JPG أو PNG أو WebP وغيرها).");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError(`حجم الصورة أكبر من ${MAX_IMAGE_MB} ميجابايت. اختر صورة أصغر.`);
      return;
    }

    setBusy(true);
    try {
      const decoded = await decodeImage(file);
      if (!mountedRef.current) {
        decoded.close();
        return;
      }
      sourceRef.current = decoded;
      setMeta({ name: file.name, width: decoded.width, height: decoded.height, size: file.size });
      setSourceVersion((v) => v + 1);
      await yieldToUi();
      const data = getAnalysisImageData(decoded.source, decoded.width, decoded.height, 160);
      if (!data) throw new Error("analysis");
      if (!mountedRef.current) return;
      analysisRef.current = data;
      setAnalysisVersion((v) => v + 1);
    } catch {
      if (mountedRef.current) {
        setError("تعذّر قراءة الصورة أو تحليلها. جرّب صورة بصيغة JPG أو PNG أو WebP.");
      }
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  }

  function sampleAt(nx: number, ny: number) {
    const src = sourceRef.current;
    if (!src) return;
    const cx = Math.min(0.9999, Math.max(0, nx));
    const cy = Math.min(0.9999, Math.max(0, ny));
    const x = Math.min(src.width - 1, Math.max(0, Math.floor(cx * src.width)));
    const y = Math.min(src.height - 1, Math.max(0, Math.floor(cy * src.height)));
    const px = samplePixel(src.source, x, y);
    if (!px || px.a < 1) {
      setPicked(null);
      setPickError("هذه النقطة شفافة تمامًا. جرّب نقطة أخرى.");
      return;
    }
    setPickError("");
    setPicked({
      r: px.r,
      g: px.g,
      b: px.b,
      hex: rgbToHex(px.r, px.g, px.b),
      x: (x + 0.5) / src.width,
      y: (y + 0.5) / src.height,
    });
  }

  function onPreviewClick(e: MouseEvent<HTMLCanvasElement>) {
    const canvas = previewRef.current;
    if (!canvas || !meta) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    sampleAt((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
  }

  function onPreviewKeyDown(e: KeyboardEvent<HTMLCanvasElement>) {
    const dirs: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const d = dirs[e.key];
    if (!d || !meta) return;
    e.preventDefault();
    const base = picked ?? { x: 0.5, y: 0.5 };
    const step = e.shiftKey ? 0.05 : 0.01;
    sampleAt(base.x + d[0] * step, base.y + d[1] * step);
  }

  async function exportPalette() {
    if (!palette.length || exportBusy || paletteBusy) return;
    setExportBusy(true);
    setError("");
    try {
      try {
        await document.fonts.ready;
      } catch {
        // نكمل بالخط الاحتياطي إن لم يتوفر خط Cairo.
      }
      const blob = await buildPaletteCard(palette);
      if (mountedRef.current) downloadBlob(blob, "color-palette.png");
    } catch {
      if (mountedRef.current) setError("تعذّر إنشاء بطاقة الألوان. جرّب مرة أخرى.");
    } finally {
      if (mountedRef.current) setExportBusy(false);
    }
  }

  return (
    <>
      <div>
        <label htmlFor="col-file">اختر صورة</label>
        <input
          id="col-file"
          className="file"
          type="file"
          accept="image/*"
          onChange={onPick}
          disabled={busy || exportBusy}
        />
      </div>
      <p className="note">
        الحد الأقصى {MAX_IMAGE_MB} ميجابايت. تُحلَّل نسخة صغيرة من الصورة داخل متصفحك، ولا تُرفع الصورة إلى أي خادم.
      </p>
      {meta && (
        <p className="note">
          {meta.name} — {meta.width}×{meta.height} بكسل — {formatBytes(meta.size)}
        </p>
      )}
      {error && <div className="err" role="alert">{error}</div>}

      <div className="row" style={{ marginTop: 12 }}>
        <div>
          <label htmlFor="col-count">عدد الألوان</label>
          <select
            id="col-count"
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            disabled={busy}
          >
            {[5, 6, 7, 8].map((n) => (
              <option key={n} value={n}>{n} ألوان</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="col-export">بطاقة اللوحة</label>
          <button
            id="col-export"
            type="button"
            className="btn"
            onClick={exportPalette}
            disabled={!palette.length || paletteBusy || busy || exportBusy}
            style={{ margin: 0 }}
          >
            {exportBusy ? "جارٍ إنشاء البطاقة..." : "تنزيل بطاقة اللوحة PNG"}
          </button>
        </div>
      </div>

      {busy && <p className="note" role="status">جارٍ قراءة الصورة وتحليلها...</p>}
      {paletteBusy && !busy && <p className="note" role="status">جارٍ استخراج الألوان...</p>}

      {!meta && !busy && (
        <p className="note">ارفع صورة لتظهر المعاينة ولوحة الألوان. جرّب صورة فيها ألوان متعددة لنتيجة أوضح.</p>
      )}

      {meta && (
        <>
          <div className="img-preview">
            <canvas
              ref={previewRef}
              className="img-canvas"
              style={{ cursor: "crosshair" }}
              tabIndex={0}
              role="application"
              aria-label="معاينة الصورة لاختيار لون منها. انقر على أي نقطة، أو استخدم الأسهم لتحريك نقطة الاختيار."
              onClick={onPreviewClick}
              onKeyDown={onPreviewKeyDown}
            >
              معاينة الصورة
            </canvas>
          </div>
          <p className="note">
            انقر على أي نقطة في الصورة لاختيار لونها، أو ركّز على الصورة واستخدم الأسهم (مع Shift لخطوة أكبر).
          </p>
          {pickError && <div className="err" role="alert">{pickError}</div>}

          {picked && (
            <div className="result" style={{ marginTop: 12 }}>
              <div className="picked-row">
                <span className="picked-swatch" style={{ background: picked.hex }} aria-hidden="true" />
                <div>
                  <b>اللون المحدد من الصورة</b>
                  <div className="ltr" style={{ fontWeight: 700 }}>{picked.hex}</div>
                  <div className="img-meta ltr">RGB {picked.r}, {picked.g}, {picked.b}</div>
                </div>
                <div className="img-actions" style={{ marginTop: 0 }}>
                  <CopyButton
                    text={picked.hex}
                    label="نسخ HEX"
                    ariaLabel={`نسخ كود HEX للون المحدد ${picked.hex}`}
                    className="btn alt copy-sm"
                  />
                  <CopyButton
                    text={`rgb(${picked.r}, ${picked.g}, ${picked.b})`}
                    label="نسخ RGB"
                    ariaLabel="نسخ قيمة RGB للون المحدد"
                    className="btn alt copy-sm"
                  />
                </div>
              </div>
            </div>
          )}

          <h2 style={{ fontSize: "1.05rem", margin: "16px 0 4px" }}>لوحة الألوان</h2>
          {palette.length > 0 && (
            <div className="palette-grid">
              {palette.map((c, i) => (
                <div className="palette-card" key={`${c.hex}-${i}`}>
                  <div className="palette-swatch" style={{ background: c.hex }} />
                  <div className="palette-body">
                    <span className="ltr" style={{ fontWeight: 700 }}>{c.hex}</span>
                    <span className="img-meta ltr">RGB {c.r}, {c.g}, {c.b}</span>
                    <div className="img-actions" style={{ marginTop: 2, gap: 6 }}>
                      <CopyButton
                        text={c.hex}
                        label="نسخ HEX"
                        ariaLabel={`نسخ كود HEX للون ${c.hex}`}
                        className="btn alt copy-sm"
                      />
                      <CopyButton
                        text={`rgb(${c.r}, ${c.g}, ${c.b})`}
                        label="نسخ RGB"
                        ariaLabel={`نسخ قيمة RGB للون ${c.hex}`}
                        className="btn alt copy-sm"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {!paletteBusy && palette.length === 0 && (
            <p className="note">لم نعثر على ألوان واضحة في هذه الصورة. قد تكون شفافة بالكامل أو لا تحتوي بكسلات كافية.</p>
          )}
          {!paletteBusy && palette.length > 0 && palette.length < count && (
            <p className="note">ظهرت {palette.length} ألوان فقط لأن ألوان الصورة متقاربة جدًا.</p>
          )}
        </>
      )}

      <p className="note">
        الألوان المستخرجة تقريبية لأن التحليل يجري على نسخة مصغّرة من الصورة، وقد تتأثر بالإضاءة وجودة الضغط.
        تُستبعد البكسلات الشفافة، وتُنشأ بطاقة PNG داخل متصفحك دون إرسال الصورة أو النتائج إلى أي جهة.
      </p>
    </>
  );
}
