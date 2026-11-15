"use client";
import { useState } from "react";
import { printFlow } from "@/lib/print";

const SETS: Record<string, string[]> = {
  sunThu: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"],
  satThu: ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"],
  satWed: ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء"],
  monFri: ["الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"],
};
const COLORS: Record<string, string> = { "#e6f4f1": "أخضر فاتح", "#e3edfb": "أزرق فاتح", "#fdebd8": "برتقالي فاتح", "#ece6f7": "بنفسجي فاتح", "#f1f3f5": "رمادي" };

export default function TimetableTool() {
  const [set, setSet] = useState("sunThu");
  const [periods, setPeriods] = useState(7);
  const [title, setTitle] = useState("جدول الحصص الأسبوعي");
  const [color, setColor] = useState("#e6f4f1");
  const days = SETS[set];

  return (
    <>
      <div className="noprint">
        <div className="row">
          <div><label>أيام الدراسة</label>
            <select value={set} onChange={(e) => setSet(e.target.value)}>
              <option value="sunThu">الأحد إلى الخميس</option><option value="satThu">السبت إلى الخميس</option>
              <option value="satWed">السبت إلى الأربعاء</option><option value="monFri">الاثنين إلى الجمعة</option>
            </select></div>
          <div><label>عدد الحصص</label><input type="number" min={3} max={10} value={periods} onChange={(e) => setPeriods(Math.min(10, Math.max(3, +e.target.value || 7)))} /></div>
          <div><label>لون الترويسة</label>
            <select value={color} onChange={(e) => setColor(e.target.value)}>{Object.entries(COLORS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        </div>
        <p className="note">اكتب مباشرة داخل الجدول: اسم المادة في كل خانة، ووقت الحصة في العمود الأول إن أردت.</p>
        <button className="btn" onClick={() => printFlow("landscape")}>طباعة الجدول</button>
      </div>
      <div style={{ overflowX: "auto", marginTop: 10 }}>
        <input className="tt-title" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="عنوان الجدول" />
        <table className="tt">
          <thead>
            <tr><th style={{ background: color, width: 110 }}>الحصة</th>{days.map((d) => <th key={d} style={{ background: color }}>{d}</th>)}</tr>
          </thead>
          <tbody>
            {Array.from({ length: periods }, (_, p) => (
              <tr key={p}>
                <th style={{ background: color }}>
                  <div>الحصة {p + 1}</div>
                  <input placeholder="الوقت" aria-label={`وقت الحصة ${p + 1}`} style={{ fontSize: ".8rem" }} />
                </th>
                {days.map((d) => <td key={d}><input aria-label={`${d} الحصة ${p + 1}`} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note noprint">اضغط «طباعة الجدول» ثم اختر A4 أفقيًا، وأزل «الرأس والتذييل». وللنسخ الاحتياطي احفظ الجدول PDF من نافذة الطباعة.</p>
    </>
  );
}
