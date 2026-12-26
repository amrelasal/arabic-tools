"use client";
import { useState } from "react";

export default function CopyButton({
  text,
  label = "نسخ النتيجة",
  className = "btn",
  ariaLabel,
}: {
  text: string;
  label?: string;
  className?: string;
  ariaLabel?: string;
}) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={className}
      aria-label={ariaLabel}
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch {}
      }}
    >
      {done ? "تم النسخ ✓" : label}
    </button>
  );
}
