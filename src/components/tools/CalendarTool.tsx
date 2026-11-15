"use client";
import { useMemo, useState } from "react";
import { GREG_MONTHS, HIJRI_MONTHS, toHijri } from "@/lib/hijri";
import { printFlow } from "@/lib/print";

const DOW = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const WEEKENDS: Record<string, number[]> = { fri: [5], friSat: [5, 6], satSun: [6, 0], none: [] };

export default function CalendarTool() {
  const now = new Date();
  const [year, setYear] = useState(String(now.getFullYear() + (now.getMonth() >= 9 ? 1 : 0)));
  const [month, setMonth] = useState(1);
  const [ws, setWs] = useState(6);
  const [we, setWe] = useState("fri");
  const [showH, setShowH] = useState(true);

  const y = Math.min(2100, Math.max(1950, parseInt(year, 10) || now.getFullYear()));
  const hm = useMemo(() => {
    const out: { y: number; m: number; d: number }[][] = [];
    for (let m = 1; m <= 12; m++) {
      const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
      out[m] = Array.from({ length: dim + 1 }, (_, d) => (d === 0 ? { y: 0, m: 0, d: 0 } : toHijri(y, m, d)));
    }
    return out;
  }, [y]);

  const span = (m: number) => {
    const a = hm[m][1], b = hm[m][hm[m].length - 1];
    if (a.y === b.y && a.m === b.m) return `${HIJRI_MONTHS[a.m - 1]} ${a.y} هـ`;
    if (a.y === b.y) return `${HIJRI_MONTHS[a.m - 1]} – ${HIJRI_MONTHS[b.m - 1]} ${a.y} هـ`;
    return `${HIJRI_MONTHS[a.m - 1]} ${a.y} – ${HIJRI_MONTHS[b.m - 1]} ${b.y} هـ`;
  };

  const pages = Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
    const dim = hm[m].length - 1;
    const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() - ws + 7) % 7;
    const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: dim }, (_, i) => i + 1)];
    while (cells.length % 7) cells.push(null);
    return (
      <div key={m} className={`cal-page ${m === month ? "is-current" : "screen-hide"}`}>
        <div className="cal-title">{GREG_MONTHS[m - 1]} {y} م</div>
        {showH && <div className="cal-sub">{span(m)}</div>}
        <div className="cal-grid">
          {Array.from({ length: 7 }, (_, i) => <div key={i} className="cal-hd">{DOW[(ws + i) % 7]}</div>)}
          {cells.map((d, i) => {
            if (d === null) return <div key={i} className="cal-c empty" />;
            const h = hm[m][d];
            const dow = (ws + (i % 7)) % 7;
            return (
              <div key={i} className={`cal-c ${WEEKENDS[we].includes(dow) ? "we" : ""}`}>
                <span className="g">{d}</span>
                {showH && <span className="h">{h.d === 1 ? `1 ${HIJRI_MONTHS[h.m - 1]}` : h.d}</span>}
              </div>
            );
          })}
        </div>
      </div>
    );
  });

  return (
    <>
      <div className="noprint">
        <div className="row">
          <div><label>السنة الميلادية</label><input type="number" min={1950} max={2100} value={year} onChange={(e) => setYear(e.target.value)} /></div>
          <div><label>الشهر (للمعاينة والطباعة)</label>
            <select value={month} onChange={(e) => setMonth(+e.target.value)}>{GREG_MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select></div>
          <div><label>بداية الأسبوع</label>
            <select value={ws} onChange={(e) => setWs(+e.target.value)}><option value={6}>السبت</option><option value={0}>الأحد</option><option value={1}>الاثنين</option></select></div>
          <div><label>أيام العطلة المظللة</label>
            <select value={we} onChange={(e) => setWe(e.target.value)}>
              <option value="fri">الجمعة</option><option value="friSat">الجمعة والسبت</option><option value="satSun">السبت والأحد</option><option value="none">بدون تظليل</option>
            </select></div>
        </div>
        <div className="opts"><label><input type="checkbox" checked={showH} onChange={(e) => setShowH(e.target.checked)} /> إظهار التاريخ الهجري</label></div>
        <button className="btn" onClick={() => printFlow("landscape", "print-one")}>طباعة هذا الشهر</button>
        <button className="btn alt" onClick={() => printFlow("landscape", "print-year")}>طباعة السنة كاملة (12 صفحة)</button>
      </div>
      <div style={{ marginTop: 12 }}>{pages}</div>
      <p className="note noprint">التاريخ الهجري بتقويم أم القرى، وقد يختلف يومًا عن إعلان بلدك. اختر «الحفظ كملف PDF» من نافذة الطباعة، والاتجاه أفقي، وأزل «الرأس والتذييل». لم تُدرَج العطلات الرسمية لأنها تتغير من بلد لآخر ومن سنة لأخرى.</p>
    </>
  );
}
