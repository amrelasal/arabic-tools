import type { Metadata } from "next";
import ToolShell from "@/components/ToolShell";
import TimetableTool from "@/components/tools/TimetableTool";

export const metadata: Metadata = {
  title: "جدول حصص مدرسي للطباعة: صمّمه بنفسك وعدّله",
  description: "صمّم جدول حصص مدرسيًا جاهزًا للطباعة: اختر أيام الدراسة وعدد الحصص واللون، واكتب المواد والأوقات، ثم اطبعه A4 أفقيًا أو احفظه PDF.",
  alternates: { canonical: "/school-timetable" },
};

export default function Page() {
  return (
    <ToolShell
      slug="school-timetable"
      title="جدول حصص مدرسي للطباعة"
      intro="اختر أيام الدراسة وعدد الحصص، واكتب موادك في الخانات، ثم اطبع الجدول."
      faq={[
        {
                "q": "هل أستطيع تغيير أيام الدراسة؟",
                "a": "نعم، اختر من القائمة بين الأحد–الخميس أو السبت–الخميس أو السبت–الأربعاء أو الاثنين–الجمعة."
        },
        {
                "q": "هل يحفظ الموقع جدولي؟",
                "a": "لا، يبقى الجدول في صفحتك ويُمسح عند إغلاقها، فاحفظه PDF من نافذة الطباعة."
        },
        {
                "q": "كم حصة أستطيع إضافة؟",
                "a": "من 3 إلى 10 حصص في اليوم."
        }
]}
    >
      <TimetableTool />
    </ToolShell>
  );
}
