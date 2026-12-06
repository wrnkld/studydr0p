import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

type ExportCallback = (() => void) | null;
const StudyToolbarCtx = createContext<{
  exportCsv: ExportCallback;
  setExportCsv: React.Dispatch<React.SetStateAction<ExportCallback>>;
} | null>(null);

/** Only the active study's export callback crosses from results into its local header. */
export function StudyToolbarProvider({ children }: { children: ReactNode }) {
  const [exportCsv, setExportCsv] = useState<ExportCallback>(null);
  const value = useMemo(() => ({ exportCsv, setExportCsv }), [exportCsv]);
  return <StudyToolbarCtx.Provider value={value}>{children}</StudyToolbarCtx.Provider>;
}

export function useStudyToolbar() {
  const ctx = useContext(StudyToolbarCtx);
  if (!ctx) throw new Error("useStudyToolbar must be used inside StudyToolbarProvider");
  return ctx;
}
