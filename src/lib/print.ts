// طباعة بالاتجاه المطلوب (أفقي للشهادات، رأسي للأوراق)
export function printPage(orientation: "landscape" | "portrait") {
  const style = document.createElement("style");
  style.textContent = `@page{size:A4 ${orientation};margin:${orientation === "landscape" ? "0" : "10mm"}}`;
  document.head.appendChild(style);
  const cleanup = () => { style.remove(); window.removeEventListener("afterprint", cleanup); };
  window.addEventListener("afterprint", cleanup);
  window.print();
}

// طباعة متدفقة (عدة صفحات): تُخفى عناصر الموقع الأخرى بصنف على body
export function printFlow(orientation: "landscape" | "portrait", cls?: string) {
  const style = document.createElement("style");
  style.textContent = `@page{size:A4 ${orientation};margin:10mm}`;
  document.head.appendChild(style);
  document.body.classList.add("flow-print");
  if (cls) document.body.classList.add(cls);
  const cleanup = () => {
    style.remove();
    document.body.classList.remove("flow-print");
    if (cls) document.body.classList.remove(cls);
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
}
