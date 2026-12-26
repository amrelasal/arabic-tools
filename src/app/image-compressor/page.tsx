import type { Metadata } from "next";
import ToolShell from "@/components/ToolShell";
import ImageCompressorTool from "@/components/tools/ImageCompressorTool";

export const metadata: Metadata = {
  title: "ضغط وتحويل الصور: WebP وJPEG وPNG داخل متصفحك",
  description: "اضغط عدة صور دفعة واحدة وحوّلها إلى WebP أو JPEG أو PNG، وقلّل أبعادها بجودة تختارها، ثم نزّلها فرديًا أو كملف ZIP. الصور لا تُرفع إلى أي خادم.",
  alternates: { canonical: "/image-compressor" },
};

export default function Page() {
  return (
    <ToolShell
      slug="image-compressor"
      title="ضغط وتحويل الصور"
      intro="اختر صورك واضغطها أو غيّر صيغتها إلى WebP أو JPEG أو PNG، مع خيار تصغير الأبعاد وتنزيل النتائج فرديًا أو في ملف ZIP."
      faq={[
        {
          q: "هل تُرفع صوري إلى موقعكم؟",
          a: "لا. تتم القراءة والضغط والتحويل بالكامل داخل متصفحك باستخدام Canvas، ولا تُرسل الصور إلى أي خادم. وعند إعادة الحفظ تُزال البيانات الوصفية (EXIF) مثل موقع التصوير وطراز الكاميرا، وهذه فائدة إضافية للخصوصية.",
        },
        {
          q: "لماذا لا يعمل شريط الجودة مع PNG؟",
          a: "صيغة PNG بلا فقدان، لذلك لا يؤثر فيها ضبط الجودة. يمكنك تصغير أبعادها بخياري العرض والارتفاع الأقصى، أو اختيار WebP أو JPEG للحصول على ملفات أصغر عادةً.",
        },
        {
          q: "أي صيغة أختار لصوري؟",
          a: "WebP عادةً الأصغر للويب مع دعم الشفافية، وJPEG مناسب للصور الفوتوغرافية والتوافق الواسع، وPNG مناسب للشفافية والرسومات الحادة. جرّب أكثر من صيغة وقارن الحجم الظاهر لكل ملف.",
        },
      ]}
    >
      <ImageCompressorTool />
    </ToolShell>
  );
}
