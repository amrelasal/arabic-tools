import type { Metadata } from "next";
import ToolShell from "@/components/ToolShell";
import ClientOnly from "@/components/ClientOnly";
import HabitTool from "@/components/tools/HabitTool";

export const metadata: Metadata = {
  title: "جدول تتبع العادات للطباعة: شهري أو لرمضان",
  description: "اصنع جدول تتبع عادات للطباعة بحجم A4: اكتب عاداتك واختر شهرًا ميلاديًا أو رمضان، واطبعه لتعلّم إنجازك كل يوم.",
  alternates: { canonical: "/habit-tracker" },
};

export default function Page() {
  return (
    <ToolShell
      slug="habit-tracker"
      title="جدول تتبع العادات"
      intro="اكتب عاداتك واختر الشهر أو رمضان، ثم اطبع الجدول وعلّم إنجازك يوميًا."
      faq={[
        {
                "q": "كم عادة أضع في الجدول؟",
                "a": "الأفضل أن تبدأ بعدد قليل (من ثلاث إلى خمس) لتستطيع المداومة، وتتسع الأداة لأربع عشرة عادة."
        },
        {
                "q": "ما قالب رمضان؟",
                "a": "قائمة مقترحة بعبادات وعادات شائعة في رمضان، يمكنك تعديلها أو حذفها بالكامل."
        },
        {
                "q": "هل أستطيع استخدامه شهرًا ميلاديًا؟",
                "a": "نعم، اختر الشهر والسنة، فتظهر أيام الشهر مع أسماء الأيام المختصرة."
        }
]}
    >
      <ClientOnly><HabitTool /></ClientOnly>
    </ToolShell>
  );
}
