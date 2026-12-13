import { useEffect, useRef, useState, type RefObject } from "react";
import { BLOCK_META, type StudyBlock } from "@/lib/blocks";
import { blockPrompts } from "@/lib/blockPrompts";
import { cn } from "@/lib/utils";

/** Read the mounted editors without changing their autosave lifecycle or copying editor state. */
export function BuildOutline({ blocks, container, visible }: {
  blocks: StudyBlock[];
  container: RefObject<HTMLDivElement>;
  visible: boolean;
}) {
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [active, setActive] = useState<string>();
  const [offset, setOffset] = useState(136);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = container.current;
    if (!root || !visible || !blocks.length) return;
    const sections = () => blocks.map(block => root.querySelector<HTMLElement>(`[data-block-id="${block.id}"]`));
    const toolbar = root.closest("main")?.previousElementSibling;
    let frame = 0;
    const readTitles = () => {
      const next: Record<string, string> = {};
      sections().forEach((section, i) => {
        const prompt = section?.querySelector<HTMLTextAreaElement>("textarea.document-text")?.value.trim();
        next[blocks[i].id] = prompt || blockPrompts(blocks[i])[0]?.title || BLOCK_META[blocks[i].kind].label;
      });
      setTitles(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
    };
    const track = () => {
      frame = 0;
      const top = (toolbar?.getBoundingClientRect().bottom ?? 120) + 16;
      setOffset(top);
      const line = top + (window.innerWidth < 768 ? (nav.current?.offsetHeight ?? 0) + 16 : 0);
      const elements = sections();
      let current = blocks[0].id;
      elements.forEach((element, i) => {
        if (element && element.getBoundingClientRect().top <= line + 1) current = blocks[i].id;
      });
      if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
        current = blocks[blocks.length - 1].id;
      }
      setActive(current);
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(track); };
    const mutation = new MutationObserver(() => { readTitles(); schedule(); });
    sections().forEach(section => { if (section) mutation.observe(section, { childList: true, subtree: true }); });
    const resize = new ResizeObserver(schedule);
    if (toolbar) resize.observe(toolbar);
    sections().forEach(section => { if (section) resize.observe(section); });
    root.addEventListener("input", readTitles);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    readTitles();
    track();
    return () => {
      window.cancelAnimationFrame(frame);
      mutation.disconnect();
      resize.disconnect();
      root.removeEventListener("input", readTitles);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [blocks, container, visible]);

  if (!blocks.length) return null;
  return <nav ref={nav} aria-label="Study block outline"
    className="sticky z-20 flex gap-1 overflow-auto border-b border-border bg-background py-2 md:block md:space-y-1 md:border-b-0 md:py-0"
    style={{ top: offset, maxHeight: `calc(100dvh - ${offset + 24}px)` }}>
    {blocks.map((block, i) => <a key={block.id} href={`#block-${block.id}`}
      aria-current={active === block.id ? "location" : undefined}
      className={cn("flex shrink-0 items-start gap-2 px-2 py-2 text-base text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:w-full",
        active === block.id && "bg-accent text-foreground font-medium")}
      onClick={event => {
        event.preventDefault();
        const section = container.current?.querySelector<HTMLElement>(`[data-block-id="${block.id}"]`);
        if (!section) return;
        const clearance = window.innerWidth < 768 ? (nav.current?.offsetHeight ?? 0) + 16 : 0;
        window.scrollTo({ top: window.scrollY + section.getBoundingClientRect().top - offset - clearance,
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      }}>
      <span className="tabular-nums">{i + 1}.</span>
      <span className="max-w-48 break-words md:min-w-0 md:max-w-none">{titles[block.id] || blockPrompts(block)[0]?.title || BLOCK_META[block.kind].label}</span>
    </a>)}
  </nav>;
}