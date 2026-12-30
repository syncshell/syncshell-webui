import { useEffect, useRef, useState } from 'preact/hooks';
import { createConflictCounts } from './conflictCounts.mjs';

/** The number of conflicts by folder ID, kept up to date in the background. */
export function useConflictCounts(api, state) {
  const [counts, setCounts] = useState({});
  const counter = useRef();
  const { ready, config, model } = state;
  useEffect(() => {
    counter.current = createConflictCounts(api, setCounts);
    return () => counter.current.stop();
  }, [api]);
  useEffect(() => {
    if (ready)
      counter.current.update(
        config.folders.map((folder) => ({ folder, info: model[folder.id] })),
      );
  }, [api, ready, config, model]);
  return counts;
}
