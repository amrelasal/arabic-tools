"use client";
import { useMemo, useState } from "react";
import { dayNumber, fromDayNumber, isoOf, parseISO, todayYMD } from "@/lib/dates";
import { fromHijri, GREG_MONTHS, HIJRI_MONTHS, toHijri, weekdayOf } from "@/lib/hijri";
import { printFlow } from "@/lib/print";

const PAGES = 604; // عدد صفحات المصحف المدني (رواية حفص)

const rangeText = (a: number, b: number) => {
  const pa = ((a - 1) % PAGES) + 1, pb = ((b - 1) % PAGES) + 1;
  return Math.floor((a - 1) / PAGES) === Math.floor((b - 1) / PAGES) ? `${pa} – ${pb}` : `${pa} – ${PAGES} ثم 1 – ${pb}`;
};
const nf = (x: number, d = 1) => x.toLocaleString("en-US", { maximumFractionDigits: d });

export default function KhatmaTool() {
  const t0 = todayYMD();
  const tomorrow = fromDayNumber(dayNumber(t0) + 1);
  const [days, setDays] = useState("30");
  const [k, setK] = useState("1");
  const [pace, setPace] = useState("3");
  const [start, setStart] = useState(isoOf(tomorrow));
  const [showPrayers, setShowPrayers] = useState(true);

  const kh = Math.min(10, Math.max(1, parseInt(k, 10) || 1));
  const total = PAGES * kh;
  const nd = Math.min(Math.min(365, total), Math.max(1, parseInt(days, 10) || 30));
  const s = parseISO(start) ?? tomorrow;
  const pc = Math.max(0.5, parseFloat(pace) || 3);

  const rows = useMemo(() => {
    let prev = 0;
    return Array.from({ length: nd }, (_, i) => {
      const end = Math.round((total * (i + 1)) / nd);
      const from = prev + 1, pages = end - prev;
      prev = end;
      const g = fromDayNumber(dayNumber(s) + i);
      return { i: i + 1, from, to: end, pages, g, h: toHijri(g.y, g.m, g.d), wd: weekdayOf(g.y, g.m, g.d) };
    });
  }, [nd, total, s.y, s.m, s.d]);

  const avg = total / nd;
  function ramadan() {
    const th = toHijri(t0.y, t0.m, t0.d);
    const g = fromHijri(th.m > 9 ? th.y + 1 : th.y, 9, 1);
    if (g) { setStart(isoOf(g)); setDays("30"); }
  }

  return (
    <>
      <div className="noprint">
        <div className="row">
          <div><label>عدد الأيام</label><input type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} /></div>
          <div><label>عدد الختمات</label><input type="number" min={1} max={10} value={k} onChange={(e) => setK(e.target.value)} /></div>
          <div><label>تاريخ البداية</label><input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></div>
          <div><label>دقائق قراءة الصفحة</label><input type="number" min={0.5} step={0.5} value={pace} onChange={(e) => setPace(e.target.value)} /></div>
        </div>
        <button className="btn alt" onClick={ramadan}>ابدأ من رمضان القادم (30 يومًا)</button>
        <div className="opts"><label><input type="checkbox" checked={showPrayers} onChange={(e) => setShowPrayers(e.target.checked)} /> اعرض التقسيم على الصلوات الخمس</label></div>
      </div>

      <div className="sum-box">
        <div>الصفحات يوميًا: <b>{nf(avg)}</b> صفحة تقريبًا (نحو <b>{nf(avg / 20)}</b> جزء)</div>
        <div>الوقت اليومي التقريبي: <b>{nf(avg * pc, 0)}</b> دقيقة بمعدل {nf(pc)} دقيقة للصفحة</div>
        {showPrayers && <div>بعد كل صلاة من الخمس: نحو <b>{nf(avg / 5)}</b> صفحة</div>}
        <div>الختمة تنتهي يوم {rows[rows.length - 1].wd} {rows[rows.length - 1].g.d} {GREG_MONTHS[rows[rows.length - 1].g.m - 1]} {rows[rows.length - 1].g.y}</div>
      </div>

      <div className="cal-title">خطة ختم القرآن الكريم في {nd} يومًا{kh > 1 ? ` (${kh} ختمات)` : ""}</div>
      <div style={{ overflowX: "auto" }}>
        <table className="ptable">
          <thead><tr><th>اليوم</th><th>التاريخ</th><th>الهجري</th><th>من صفحة – إلى صفحة</th><th>الصفحات</th><th>تم</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.i}>
                <td>{r.i}</td>
                <td>{r.wd} {r.g.d} {GREG_MONTHS[r.g.m - 1]}</td>
                <td>{r.h.d} {HIJRI_MONTHS[r.h.m - 1]}</td>
                <td>{rangeText(r.from, r.to)}</td>
                <td>{r.pages}</td>
                <td>☐</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="noprint">
        <button className="btn" onClick={() => printFlow("portrait")}>طباعة الخطة</button>
        <p className="note">يعتمد الحساب على ترقيم المصحف المدني (604 صفحات برواية حفص). تختلف أرقام الصفحات في طبعات أخرى، فاضبط خطتك بحسب مصحفك. وتحسب الأداة الصفحات فقط ولا تغني عن مراجعة أهل العلم في أحكام التلاوة والختم.</p>
      </div>
    </>
  );
}
