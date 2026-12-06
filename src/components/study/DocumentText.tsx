import { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/** Native text editing with document typography, wrapping and automatic height. */
export function DocumentText({ value, onChange, label, placeholder, title = false, className }: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  title?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const resize = () => {
      el.style.height = "0px";
      el.style.height = `${el.scrollHeight}px`;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [value]);
  return <textarea ref={ref} aria-label={label} rows={1} value={value}
    placeholder={placeholder} onChange={(e) => onChange(e.target.value)}
    className={cn("document-text block w-full resize-none overflow-hidden rounded-lg border-0 bg-transparent px-0 py-1 text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-0",
      title ? "font-serif text-document-title font-semibold" : "text-xl font-semibold", className)} />;
}