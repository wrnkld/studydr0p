import { createContext, ReactNode, useContext, useEffect, useRef } from "react";

type SaveFn = () => Promise<boolean>;
type Registry = Map<string, SaveFn>;

const Ctx = createContext<{ registry: Registry; onDirty: (blockId: string) => void } | null>(null);

/** Lets each block editor register its save and report edits; the study page autosaves them. */
export function BlockSaveProvider({
  registry,
  onDirty,
  children,
}: {
  registry: Registry;
  onDirty: (blockId: string) => void;
  children: ReactNode;
}) {
  return <Ctx.Provider value={{ registry, onDirty }}>{children}</Ctx.Provider>;
}

/**
 * Registers a block's save. `snapshot` is the editor's content (undefined while
 * it is still loading); every change to it after the first marks the study dirty.
 */
export function useRegisterBlockSave(blockId: string, save: SaveFn, snapshot?: unknown) {
  const ctx = useContext(Ctx);
  const ref = useRef(save);
  ref.current = save;
  useEffect(() => {
    if (!ctx) return;
    ctx.registry.set(blockId, () => ref.current());
    return () => {
      ctx.registry.delete(blockId);
    };
  }, [ctx, blockId]);

  const key = snapshot === undefined ? undefined : JSON.stringify(snapshot, (k, v) => (k === "persisted" ? undefined : v));
  const baseline = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (key === undefined) return;
    if (baseline.current === undefined) {
      baseline.current = key;
      return;
    }
    if (baseline.current !== key) {
      baseline.current = key;
      ctx?.onDirty(blockId);
    }
  }, [key, ctx, blockId]);
}
