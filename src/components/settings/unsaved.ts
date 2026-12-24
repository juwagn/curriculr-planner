import { createContext, useContext, useEffect } from 'react';

/** Lets the settings dialog know that the open tab holds unsaved input. */
export const UnsavedContext = createContext<(unsaved: boolean) => void>(() => {});

export function useReportUnsaved(unsaved: boolean): void {
  const report = useContext(UnsavedContext);
  useEffect(() => {
    report(unsaved);
    return () => report(false);
  }, [report, unsaved]);
}
