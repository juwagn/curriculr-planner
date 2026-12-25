import { useState, type KeyboardEvent } from 'react';

/**
 * Text field whose value counts only once the user leaves it or presses Enter, for settings where
 * every half-typed state would have consequences.
 */
export function useCommittedInput(value: string, normalize: (text: string) => string, onCommit: (value: string) => void) {
  const [draft, setDraft] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    setDraft(value);
  }

  const commit = () => {
    const next = normalize(draft);
    setDraft(next);
    if (next !== value) onCommit(next);
  };

  return {
    draft,
    commit,
    inputProps: {
      value: draft,
      onChange: (e: { target: { value: string } }) => setDraft(e.target.value),
      onBlur: commit,
      onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter') commit(); },
    },
  };
}
