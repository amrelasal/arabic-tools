import type { Metadata } from "next";
import ToolShell from "@/components/ToolShell";
import WhatsAppTool from "@/components/tools/WhatsAppTool";

export const metadata: Metadata = {
  title: "مولّد رابط واتساب مباشر مع رسالة جاهزة ورمز QR",
  description: "أنشئ رابط واتساب مباشرًا لرقمك مع رسالة جاهزة، وانسخه أو نزّل رمز QR له، لمتجرك أو حسابك أو بطاقتك، دون تسجيل.",
  alternates: { canonical: "/whatsapp-link" },
};

export default function Page() {
  return (
    <ToolShell
      slug="whatsapp-link"
      title="مولّد رابط واتساب"
      intro="اكتب رقمك واختر الدولة وأضف رسالة جاهزة، فتحصل على رابط محادثة مباشر ورمز QR."
      faq={[
        {
                "q": "كيف أكتب الرقم؟",
                "a": "اكتب الرقم دون صفر في أوله ودون علامة +، وسيضيف المولّد رمز الدولة. فالرقم 01001234567 في مصر يصبح 201001234567."
        },
        {
                "q": "هل أستطيع وضع رسالة جاهزة؟",
                "a": "نعم، تظهر في خانة الكتابة عند فتح المحادثة، ويُرمَّز النص العربي تلقائيًا."
        },
        {
                "q": "هل يُحفظ رقمي؟",
                "a": "لا، يُنشأ الرابط داخل متصفحك دون إرسال الرقم إلى أي خادم."
        }
]}
    >
      <WhatsAppTool />
    </ToolShell>
  );
}
