"use client";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  MAX_IMAGE_BYTES,
  MAX_IMAGE_MB,
  baseName,
  canEncodeWebp,
  canvasToBlob,
  decodeImage,
  downloadBlob,
  fitWithin,
  formatBytes,
  isImageFile,
  uniqueFileName,
  yieldToUi,
  type DecodedImage,
} from "@/lib/image-tools";

type OutputFormat = "image/webp" | "image/jpeg" | "image/png";

const FORMATS: { value: OutputFormat; label: string; ext: string; name: string }[] = [
  { value: "image/webp", label: "WebP (الأصغر عادةً)", ext: "webp", name: "WebP" },
  { value: "image/jpeg", label: "JPEG (متوافق مع معظم الأجهزة)", ext: "jpg", name: "JPEG" },
  { value: "image/png", label: "PNG (بدون فقدان)", ext: "png", name: "PNG" },
];

const MAX_FILES = 20;

interface CompressResult {
  id: string;
  name: string;
  originalSize: number;
  outputSize?: number;
  width?: number;
  height?: number;
  blob?: Blob;
  outName?: string;
  actualFormat?: OutputFormat;
  error?: string;
}

const formatName = (value?: OutputFormat) =>
  FORMATS.find((f) => f.value === value)?.name ?? "";

export default function ImageCompressorTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [format, setFormat] = useState<OutputFormat>("image/webp");
  const [quality, setQuality] = useState(0.8);
  const [maxW, setMaxW] = useState("");
  const [maxH, setMaxH] = useState("");
  const [results, setResults] = useState<CompressResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [current, setCurrent] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [webpOk, setWebpOk] = useState<boolean | null>(null);
  const [zipBusy, setZipBusy] = useState(false);
  const [zipProgress, setZipProgress] = useState<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    canEncodeWebp().then((ok) => {
      if (!alive) return;
      setWebpOk(ok);
      if (!ok) setFormat((f) => (f === "image/webp" ? "image/jpeg" : f));
    });
    return () => {
      alive = false;
    };
  }, []);

  const isPng = format === "image/png";
  const selectedTotal = useMemo(() => files.reduce((sum, f) => sum + f.size, 0), [files]);
  const done = useMemo(() => results.filter((r) => r.blob), [results]);
  const totalIn = done.reduce((sum, r) => sum + r.originalSize, 0);
  const totalOut = done.reduce((sum, r) => sum + (r.outputSize ?? 0), 0);
  const saved = totalIn - totalOut;
  const savedPct = totalIn > 0 ? (saved / totalIn) * 100 : 0;

  function clearOutput() {
    setResults([]);
    setError("");
    setNotice("");
    setProgress(0);
    setCurrent("");
    setZipProgress(null);
  }

  function onFormatChange(value: OutputFormat) {
    setFormat(value);
    clearOutput();
  }

  function onQualityChange(value: number) {
    setQuality(value);
    clearOutput();
  }

  function onMaxWChange(value: string) {
    setMaxW(value);
    clearOutput();
  }

  function onMaxHChange(value: string) {
    setMaxH(value);
    clearOutput();
  }

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    clearOutput();
    if (!picked.length) {
      setFiles([]);
      return;
    }

    const messages: string[] = [];
    let list = picked;
    if (list.length > MAX_FILES) {
      messages.push(`اخترت ${list.length} صورة، والحد الأقصى ${MAX_FILES}. أضفنا أول ${MAX_FILES} فقط.`);
      list = list.slice(0, MAX_FILES);
    }

    const valid: File[] = [];
    const tooBig: string[] = [];
    const notImage: string[] = [];
    for (const file of list) {
      if (!isImageFile(file)) {
        notImage.push(file.name);
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        tooBig.push(file.name);
        continue;
      }
      valid.push(file);
    }

    setFiles(valid);
    const errors: string[] = [];
    if (notImage.length) {
      errors.push(
        `هذه الملفات ليست صورًا: ${notImage.slice(0, 3).join("، ")}${notImage.length > 3 ? " وغيرها" : ""}.`,
      );
    }
    if (tooBig.length) {
      errors.push(
        `تتجاوز ${MAX_IMAGE_MB} ميجابايت: ${tooBig.slice(0, 3).join("، ")}${tooBig.length > 3 ? " وغيرها" : ""}. اختر صورًا أصغر.`,
      );
    }
    if (valid.length) {
      const total = valid.reduce((sum, f) => sum + f.size, 0);
      messages.push(`تم اختيار ${valid.length} صورة (${formatBytes(total)}).`);
    }
    if (errors.length) setError(errors.join(" "));
    setNotice(messages.join(" "));
  }

  async function runCompress() {
    if (!files.length || busy) return;

    const parseMax = (value: string) => (value.trim() === "" ? undefined : Math.floor(Number(value)));
    const maxWidth = parseMax(maxW);
    const maxHeight = parseMax(maxH);
    if (
      (maxWidth !== undefined && (!Number.isFinite(maxWidth) || maxWidth < 1)) ||
      (maxHeight !== undefined && (!Number.isFinite(maxHeight) || maxHeight < 1))
    ) {
      setError("أقصى عرض أو ارتفاع يجب أن يكون رقمًا أكبر من صفر، أو اتركه فارغًا بدون حد.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    setResults([]);
    setProgress(0);
    setCurrent("");
    setZipProgress(null);

    let effectiveFormat: OutputFormat =
      format === "image/webp" && webpOk === false ? "image/jpeg" : format;
    let fallbackToJpeg = false;
    const canvas = document.createElement("canvas");
    const out: CompressResult[] = [];

    for (let i = 0; i < files.length; i += 1) {
      if (!mountedRef.current) break;
      const file = files[i];
      setCurrent(file.name);
      setProgress(Math.round((i / files.length) * 100));
      await yieldToUi();
      if (!mountedRef.current) break;

      let decoded: DecodedImage | null = null;
      try {
        decoded = await decodeImage(file);
        const src = decoded.source;
        const dims = fitWithin(decoded.width, decoded.height, maxWidth, maxHeight);
        canvas.width = dims.width;
        canvas.height = dims.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("ctx");
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";

        const draw = (asJpeg: boolean) => {
          ctx.clearRect(0, 0, dims.width, dims.height);
          if (asJpeg) {
            // JPEG لا يدعم الشفافية: نملأ الخلفية بالأبيض قبل رسم الصورة.
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, dims.width, dims.height);
          }
          ctx.drawImage(src, 0, 0, dims.width, dims.height);
        };

        draw(effectiveFormat === "image/jpeg");
        let actualFormat: OutputFormat = effectiveFormat;
        let blob =
          effectiveFormat === "image/png"
            ? await canvasToBlob(canvas, "image/png")
            : await canvasToBlob(canvas, effectiveFormat, quality);

        if (effectiveFormat === "image/webp" && blob.type !== "image/webp") {
          // بعض المتصفحات تعيد PNG بدل WebP بصمت؛ نرسم فوق خلفية بيضاء ونحوّل إلى JPEG.
          actualFormat = "image/jpeg";
          fallbackToJpeg = true;
          effectiveFormat = "image/jpeg";
          draw(true);
          blob = await canvasToBlob(canvas, "image/jpeg", quality);
        }
        if (!blob.size) throw new Error("empty");

        const meta = FORMATS.find((f) => f.value === actualFormat) ?? FORMATS[1];
        out.push({
          id: `${Date.now()}-${i}`,
          name: file.name,
          originalSize: file.size,
          outputSize: blob.size,
          width: dims.width,
          height: dims.height,
          blob,
          outName: `${baseName(file.name)}-compressed.${meta.ext}`,
          actualFormat,
        });
      } catch {
        out.push({
          id: `${Date.now()}-${i}`,
          name: file.name,
          originalSize: file.size,
          error: "تعذّر قراءة هذه الصورة أو ضغطها. قد تكون بصيغة لا يدعمها متصفحك.",
        });
      } finally {
        decoded?.close();
      }

      if (!mountedRef.current) break;
      setResults([...out]);
      setProgress(Math.round(((i + 1) / files.length) * 100));
      await yieldToUi();
    }

    canvas.width = 1;
    canvas.height = 1;
    if (!mountedRef.current) return;

    if (fallbackToJpeg) {
      setWebpOk(false);
      setFormat((f) => (f === "image/webp" ? "image/jpeg" : f));
    }
    const okCount = out.filter((r) => r.blob).length;
    if (!okCount) {
      setError("لم نتمكن من ضغط أي صورة. تأكد من أن الملفات صور مدعومة في متصفحك.");
      setProgress(0);
    } else if (okCount < files.length) {
      setNotice(`تم ضغط ${okCount} من ${files.length} صورة. راجع الصور التي تعذّرت أدناه.`);
    }
    setBusy(false);
    setCurrent("");
  }

  async function downloadAll() {
    if (!done.length || zipBusy || busy) return;
    setZipBusy(true);
    setZipProgress(0);
    setError("");
    try {
      await yieldToUi();
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      const used = new Set<string>();
      for (const r of done) {
        if (!r.blob || !r.outName) continue;
        zip.file(uniqueFileName(r.outName, used), r.blob);
      }
      const blob = await zip.generateAsync(
        { type: "blob", compression: "STORE" },
        (meta) => {
          if (mountedRef.current) setZipProgress(Math.round(meta.percent));
        },
      );
      if (mountedRef.current) downloadBlob(blob, "images-compressed.zip");
    } catch {
      if (mountedRef.current) setError("تعذّر إنشاء ملف ZIP. جرّب تنزيل الصور فرديًا.");
    } finally {
      if (mountedRef.current) {
        setZipBusy(false);
        setZipProgress(null);
      }
    }
  }

  return (
    <>
      <div>
        <label htmlFor="cmp-files">اختر الصور (يمكن تحديد أكثر من صورة)</label>
        <input
          id="cmp-files"
          className="file"
          type="file"
          accept="image/*"
          multiple
          onChange={onPick}
          disabled={busy}
        />
      </div>
      <p className="note">
        الحد الأقصى: {MAX_FILES} صورة، وحتى {MAX_IMAGE_MB} ميجابايت للصورة الواحدة. تُعالج الصور واحدة تلو الأخرى على جهازك.
      </p>
      {notice && <p className="note" role="status">{notice}</p>}
      {error && <div className="err" role="alert">{error}</div>}

      <div className="row" style={{ marginTop: 12 }}>
        <div>
          <label htmlFor="cmp-format">صيغة الإخراج</label>
          <select
            id="cmp-format"
            value={format}
            onChange={(e) => onFormatChange(e.target.value as OutputFormat)}
            disabled={busy}
          >
            {FORMATS.map((f) => (
              <option key={f.value} value={f.value} disabled={f.value === "image/webp" && webpOk === false}>
                {f.label}{f.value === "image/webp" && webpOk === false ? " — غير مدعوم هنا" : ""}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="cmp-quality">الجودة: {Math.round(quality * 100)}%</label>
          <input
            id="cmp-quality"
            className="range"
            type="range"
            min={0.3}
            max={0.95}
            step={0.05}
            value={quality}
            onChange={(e) => onQualityChange(Number(e.target.value))}
            disabled={busy || isPng}
            aria-describedby="cmp-quality-note"
          />
        </div>
        <div>
          <label htmlFor="cmp-max-w">أقصى عرض (بكسل)</label>
          <input
            id="cmp-max-w"
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            value={maxW}
            onChange={(e) => onMaxWChange(e.target.value)}
            placeholder="بدون حد"
            disabled={busy}
          />
        </div>
        <div>
          <label htmlFor="cmp-max-h">أقصى ارتفاع (بكسل)</label>
          <input
            id="cmp-max-h"
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            value={maxH}
            onChange={(e) => onMaxHChange(e.target.value)}
            placeholder="بدون حد"
            disabled={busy}
          />
        </div>
      </div>

      <p id="cmp-quality-note" className="note">
        {isPng
          ? "صيغة PNG لا تدعم ضبط الجودة لأنها بلا فقدان؛ يمكنك فقط تصغيرها بالأبعاد. اختر WebP أو JPEG للحصول على ملفات أصغر عادةً."
          : "كلما انخفضت الجودة صغر الحجم وقلّت التفاصيل. ابدأ من 80% وجرّب القيم الأقل إن أردت حجمًا أصغر."}
      </p>
      {format === "image/jpeg" && (
        <p className="note">عند الحفظ بصيغة JPEG تُملأ المناطق الشفافة في الصورة باللون الأبيض.</p>
      )}
      {webpOk === false && (
        <p className="warn" role="status">
          هذا المتصفح لا يدعم إنشاء صور WebP؛ سنستخدم JPEG تلقائيًا عند اختيار WebP.
        </p>
      )}
      <p className="note">
        لا نكبّر الصور: إذا كان العرض أو الارتفاع الأقصى أكبر من أبعاد الصورة الأصلية تبقى أبعادها كما هي.
      </p>

      <div className="img-actions">
        <button type="button" className="btn" onClick={runCompress} disabled={busy || !files.length}>
          {busy ? "جارٍ الضغط..." : "ابدأ الضغط"}
        </button>
        {files.length > 0 && (
          <span className="img-meta">
            {files.length} صورة · {formatBytes(selectedTotal)}
          </span>
        )}
      </div>

      {busy && (
        <div style={{ marginTop: 10 }} role="status" aria-live="polite">
          <div className="img-meta">
            جارٍ معالجة {current || "الصور"}... {progress}%
          </div>
          <div
            className="meter"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            aria-label="تقدم ضغط الصور"
          >
            <i style={{ width: `${progress}%`, background: "var(--brand)" }} />
          </div>
        </div>
      )}

      {results.length > 0 && (
        <>
          {done.length > 0 && (
            <>
              <div className="stats">
                <div className="stat"><b>{formatBytes(totalIn)}</b>الحجم قبل</div>
                <div className="stat"><b>{formatBytes(totalOut)}</b>الحجم بعد</div>
                <div className="stat">
                  <b>{saved >= 0 ? `${Math.round(savedPct)}%` : `+${Math.round(Math.abs(savedPct))}%`}</b>
                  {saved >= 0 ? "نسبة التوفير" : "نسبة الزيادة"}
                </div>
              </div>
              <p className="note">
                {saved >= 0
                  ? `وفّرت ${formatBytes(saved)} من إجمالي حجم الصور الناجحة (${Math.round(savedPct)}%).`
                  : `زاد الحجم بمقدار ${formatBytes(Math.abs(saved))} (${Math.round(Math.abs(savedPct))}%). جرّب جودة أقل أو WebP أو تصغير الأبعاد.`}
              </p>
              <div className="img-actions">
                <button type="button" className="btn" onClick={downloadAll} disabled={zipBusy || busy}>
                  {zipBusy ? `جارٍ تجهيز ZIP... ${zipProgress ?? 0}%` : "تنزيل الكل ZIP"}
                </button>
              </div>
            </>
          )}

          <ul className="img-list">
            {results.map((r) => {
              if (r.error) {
                return (
                  <li key={r.id} className="img-item">
                    <div className="img-item-head">
                      <span className="img-item-name">{r.name}</span>
                      <span className="img-meta">{formatBytes(r.originalSize)}</span>
                    </div>
                    <div className="err" role="alert">{r.error}</div>
                  </li>
                );
              }
              const outSize = r.outputSize ?? 0;
              const changePct = r.originalSize > 0 ? Math.round((outSize / r.originalSize - 1) * 100) : 0;
              return (
                <li key={r.id} className="img-item">
                  <div className="img-item-head">
                    <span className="img-item-name">{r.name}</span>
                    <span className="img-meta">
                      {r.width}×{r.height} بكسل · {formatName(r.actualFormat)}
                    </span>
                  </div>
                  <div className="img-meta">
                    قبل: {formatBytes(r.originalSize)} — بعد: {formatBytes(outSize)} ·{" "}
                    {changePct <= 0 ? `توفير ${Math.abs(changePct)}%` : `زيادة ${changePct}%`}
                  </div>
                  <button
                    type="button"
                    className="btn alt copy-sm"
                    style={{ marginTop: 8 }}
                    onClick={() => {
                      if (r.blob && r.outName) downloadBlob(r.blob, r.outName);
                    }}
                  >
                    تنزيل
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <p className="note">
        تُعالج الصور داخل متصفحك فقط ولا تُرفع إلى أي خادم. عند إعادة حفظ الصورة تُزال بياناتها الوصفية (EXIF) مثل
        موقع التصوير (GPS) وطراز الكاميرا، وهذه فائدة إضافية للخصوصية، مع أن اتجاه الصورة يُطبَّق قبل الحفظ.
      </p>
    </>
  );
}
