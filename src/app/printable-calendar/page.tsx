import type { Metadata } from "next";
import ToolShell from "@/components/ToolShell";
import ClientOnly from "@/components/ClientOnly";
import CalendarTool from "@/components/tools/CalendarTool";

export const metadata: Metadata = {
  title: "تقويم هجري وميلادي للطباعة: شهري أو سنوي بصيغة A4",
  description: "اصنع تقويمًا هجريًا وميلاديًا للطباعة لأي سنة، شهريًا أو كاملًا في 12 صفحة، مع اختيار بداية الأسبوع وتظليل العطلة، واحفظه PDF بصيغة A4 أفقي.",
  alternates: { canonical: "/printable-calendar" },
};

export default function Page() {
  return (
    <ToolShell
      slug="printable-calendar"
      title="تقويم هجري وميلادي للطباعة"
      intro="اختر السنة وبداية الأسبوع وأيام العطلة، ثم اطبع الشهر أو السنة كاملة بحجم A4."
      faq={[
        {
                "q": "هل التقويم الهجري دقيق؟",
                "a": "يعتمد تقويم أم القرى، وقد يختلف يومًا عن إعلان بلدك في بعض الأشهر."
        },
        {
                "q": "كيف أحفظه PDF؟",
                "a": "اضغط زر الطباعة ثم اختر «حفظ كملف PDF»، والاتجاه أفقي، وأزل الرأس والتذييل."
        },
        {
                "q": "لماذا لا تظهر العطلات الرسمية؟",
                "a": "لأنها تتغير من بلد لآخر ومن سنة لأخرى، فيمكنك إضافتها بالقلم بعد الطباعة."
        }
]}
    >
      <ClientOnly><CalendarTool /></ClientOnly>
    </ToolShell>
  );
}
