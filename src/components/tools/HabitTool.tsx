"use client";
import { useMemo, useState } from "react";
import { fromHijri, GREG_MONTHS, toHijri } from "@/lib/hijri";
import { printFlow } from "@/lib/print";

const SHORT = ["ح", "ن", "ث", "ر", "خ", "ج", "س"]; // الأحد..السبت
const RAMADAN = ["الصلاة في وقتها", "قراءة القرآن", "أذكار الصباح والمساء", "صدقة", "قيام الليل", "شرب الماء بين الإفطار والسحور"];

export default function HabitTool() {
  const now = new Date();
  const th = toHijri(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const [title, setTitle] = useState("جدول تتبع العادات");
  const [text, setText] = useState("القراءة 15 دقيقة\nممارسة الرياضة\nشرب الماء\nالنوم مبكرًا");
  const [mode, setMode] = useState<"greg" | "ramadan">("greg");
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [hy, setHy] = useState(String(th.m > 9 ? th.y + 1 : th.y));

  const habits = text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 14);
  const y = Math.min(2100, Math.max(1950, parseInt(year, 10) || now.getFullYear()));

  const cols = useMemo(() => {
    if (mode === "greg") {
      const dim = new Date(Date.UTC(y, month, 0)).getUTCDate();
      return Array.from({ length: dim }, (_, i) => ({ n: String(i + 1), sub: SHORT[new Date(Date.UTC(y, month - 1, i + 1)).getUTCDay()] }));
    }
    const g = fromHijri(parseInt(hy, 10) || th.y, 9, 1);
    return Array.from({ length: 30 }, (_, i) => {
      if (!g) return { n: String(i + 1), sub: "" };
      const dt = new Date(Date.UTC(g.y, g.m - 1, g.d + i));
      return { n: String(i + 1), sub: `${dt.getUTCDate()}/${dt.getUTCMonth() + 1}` };
    });
  }, [mode, y, month, hy, th.y]);

  function ramadanTemplate() { setMode("ramadan"); setText(RAMADAN.join("\n")); setTitle("جدول متابعة العبادات والعادات في رمضان"); }
  const sub = mode === "greg" ? `${GREG_MONTHS[month - 1]} ${y} م` : `رمضان ${hy} هـ`;

  return (
    <>
      <div className="noprint">
        <div className="tabs">
          <button className={`tab ${mode === "greg" ? "on" : ""}`} onClick={() => setMode("greg")}>شهر ميلادي</button>
          <button className={`tab ${mode === "ramadan" ? "on" : ""}`} onClick={() => setMode("ramadan")}>شهر رمضان</button>
        </div>
        <div className="row">
          <div><label>عنوان الجدول</label><input type="text" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          {mode === "greg" ? (
            <>
              <div><label>الشهر</label><select value={month} onChange={(e) => setMonth(+e.target.value)}>{GREG_MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select></div>
              <div><label>السنة</label><input type="number" min={1950} max={2100} value={year} onChange={(e) => setYear(e.target.value)} /></div>
            </>
          ) : (
            <div><label>السنة الهجرية</label><input type="number" min={1300} max={1600} value={hy} onChange={(e) => setHy(e.target.value)} /></div>
          )}
        </div>
        <label>العادات (عادة في كل سطر، حتى 14)</label>
        <textarea value={text} onChange={(e) => setText(e.target.value)} style={{ minHeight: 110 }} />
        <button className="btn alt" onClick={ramadanTemplate}>قالب رمضان</button>
        <button className="btn" onClick={() => printFlow("landscape")}>طباعة الجدول</button>
      </div>
      <div style={{ overflowX: "auto", marginTop: 12 }}>
        <div className="cal-title" style={{ color: "#1f2933" }}>{title}</div>
        <div className="cal-sub">{sub}</div>
        <table className="hb">
          <thead>
            <tr><th className="n">العادة</th>{cols.map((c) => <th key={c.n}>{c.n}<div style={{ fontWeight: 400, fontSize: ".65rem" }}>{c.sub}</div></th>)}</tr>
          </thead>
          <tbody>
            {habits.length === 0 && <tr><td className="n" colSpan={cols.length + 1}>اكتب عاداتك لتظهر هنا</td></tr>}
            {habits.map((h, i) => (<tr key={i}><td className="n">{h}</td>{cols.map((c) => <td key={c.n} />)}</tr>))}
          </tbody>
        </table>
      </div>
      <p className="note noprint">علّم المربع كل يوم عند إنجاز العادة. اختر الاتجاه الأفقي وA4 عند الطباعة، وأزل «الرأس والتذييل». ويُحسب بدء رمضان بتقويم أم القرى، فقد تختلف التواريخ الميلادية يومًا عن إعلان بلدك.</p>
    </>
  );
}
