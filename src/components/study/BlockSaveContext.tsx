import { createContext, ReactNode, useContext, useEffect, useRef } from "react";

type SaveFn = () => Promise<boolean>;
type Registry = Map<string, SaveFn>;

const Ctx = createContext<Registry | null>(null);

/** Lets each block editor register its save; the study page saves them all at once. */
export function BlockSaveProvider({ registry, children }: { registry: Registry; children: ReactNode }) {
  return <Ctx.Provider value={registry}>{children}</Ctx.Provider>;
}

export function useRegisterBlockSave(blockId: string, save: SaveFn) {
  const registry = useContext(Ctx);
  const ref = useRef(save);
  ref.current = save;
  useEffect(() => {
    if (!registry) return;
    registry.set(blockId, () => ref.current());
    return () => {
      registry.delete(blockId);
    };
  }, [registry, blockId]);
}
