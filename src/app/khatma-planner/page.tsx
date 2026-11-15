import type { Metadata } from "next";
import ToolShell from "@/components/ToolShell";
import ClientOnly from "@/components/ClientOnly";
import KhatmaTool from "@/components/tools/KhatmaTool";

export const metadata: Metadata = {
  title: "خطة ختم القرآن: كم صفحة في اليوم؟ جدول جاهز لرمضان أو أي مدة",
  description: "احسب خطة ختم القرآن الكريم في 30 يومًا أو أي مدة: الصفحات اليومية والأجزاء والوقت التقريبي والتقسيم على الصلوات، مع جدول للطباعة بالتواريخ الهجرية والميلادية.",
  alternates: { canonical: "/khatma-planner" },
};

export default function Page() {
  return (
    <ToolShell
      slug="khatma-planner"
      title="خطة ختم القرآن الكريم"
      intro="اكتب عدد الأيام وتاريخ البداية، فتعرف كم صفحة تقرأ يوميًا وبعد كل صلاة، مع جدول كامل للطباعة."
      faq={[
        {
                "q": "كم صفحة أقرأ يوميًا لأختم في رمضان؟",
                "a": "إذا ختمت في 30 يومًا فالمعدل نحو 20 صفحة يوميًا (جزء واحد تقريبًا)، أي نحو 4 صفحات بعد كل صلاة من الخمس."
        },
        {
                "q": "ما ترقيم الصفحات الذي تعتمده الأداة؟",
                "a": "ترقيم المصحف المدني برواية حفص (604 صفحات). وتختلف الطبعات الأخرى، فاضبط خطتك بحسب مصحفك."
        },
        {
                "q": "هل أستطيع أن أختم أكثر من ختمة؟",
                "a": "نعم، حدد عدد الختمات من 1 إلى 10 فيعدّل الجدول عدد الصفحات اليومية تلقائيًا."
        }
]}
    >
      <ClientOnly><KhatmaTool /></ClientOnly>
    </ToolShell>
  );
}
