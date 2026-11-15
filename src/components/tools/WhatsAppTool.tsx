"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import CopyButton from "../CopyButton";

const CODES: [string, string][] = [
  ["مصر", "20"], ["السعودية", "966"], ["الإمارات", "971"], ["الكويت", "965"], ["قطر", "974"], ["البحرين", "973"],
  ["عُمان", "968"], ["الأردن", "962"], ["العراق", "964"], ["لبنان", "961"], ["سوريا", "963"], ["فلسطين", "970"],
  ["اليمن", "967"], ["السودان", "249"], ["ليبيا", "218"], ["تونس", "216"], ["الجزائر", "213"], ["المغرب", "212"],
  ["تركيا", "90"], ["بريطانيا", "44"], ["أمريكا وكندا", "1"], ["ألمانيا", "49"], ["فرنسا", "33"],
];
const TEMPLATES = ["مرحبًا، أودّ الاستفسار عن خدماتكم.", "السلام عليكم، هل هذا المنتج متوفر؟", "مرحبًا، أريد حجز موعد."];

export default function WhatsAppTool() {
  const [code, setCode] = useState("20");
  const [custom, setCustom] = useState("");
  const [num, setNum] = useState("");
  const [msg, setMsg] = useState("");
  const [png, setPng] = useState("");

  const cc = code === "other" ? custom.replace(/\D/g, "") : code;
  const d = num.replace(/\D/g, "").replace(/^00/, "");
  const full = !d ? "" : cc && d.startsWith(cc) && d.length >= cc.length + 7 ? d : cc + d.replace(/^0+/, "");
  const valid = full.length >= 8 && full.length <= 15;
  const link = valid ? `https://wa.me/${full}${msg.trim() ? `?text=${encodeURIComponent(msg.trim())}` : ""}` : "";

  useEffect(() => {
    let alive = true;
    if (!link) { setPng(""); return; }
    QRCode.toDataURL(link, { width: 280, margin: 2, errorCorrectionLevel: "M" }).then((u) => { if (alive) setPng(u); }).catch(() => { if (alive) setPng(""); });
    return () => { alive = false; };
  }, [link]);

  return (
    <>
      <div className="row">
        <div><label>الدولة</label>
          <select value={code} onChange={(e) => setCode(e.target.value)}>
            {CODES.map(([n, c]) => <option key={n} value={c}>{n} (+{c})</option>)}
            <option value="other">دولة أخرى...</option>
          </select></div>
        {code === "other" && <div><label>رمز الدولة (بدون +)</label><input type="text" inputMode="numeric" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="مثال: 39" /></div>}
        <div><label>رقم الهاتف</label><input type="text" inputMode="tel" value={num} onChange={(e) => setNum(e.target.value)} placeholder="مثال: 01001234567" /></div>
      </div>
      <label style={{ marginTop: 8 }}>رسالة جاهزة (اختياري)</label>
      <textarea value={msg} onChange={(e) => setMsg(e.target.value)} style={{ minHeight: 80 }} placeholder="تظهر في خانة الكتابة عند فتح المحادثة" />
      <div>{TEMPLATES.map((t) => <button key={t} className="btn alt" onClick={() => setMsg(t)} style={{ fontSize: ".85rem" }}>{t}</button>)}</div>
      {num && !valid && <div className="err">الرقم غير صحيح. اكتب الرقم دون رموز، وتأكد من رمز الدولة.</div>}
      {link ? (
        <div style={{ marginTop: 12 }}>
          <div className="result" style={{ direction: "ltr", textAlign: "left", wordBreak: "break-all" }}>{link}</div>
          <CopyButton text={link} />
          <a className="btn alt" href={link} target="_blank" rel="noopener noreferrer">جرّب الرابط</a>
          {png && (
            <div style={{ textAlign: "center", marginTop: 10 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={png} alt="رمز QR لرابط واتساب" width={200} height={200} />
              <div><a className="btn" href={png} download="whatsapp-qr.png">تنزيل رمز QR</a></div>
            </div>
          )}
        </div>
      ) : (!num && <p className="note">اكتب الرقم ليظهر الرابط.</p>)}
      <p className="note">يُنشأ الرابط ورمز QR داخل متصفحك دون إرسال الرقم إلى أي خادم. شارك رابطك مع من تثق به فقط، فكل من يملكه يستطيع مراسلتك.</p>
    </>
  );
}
