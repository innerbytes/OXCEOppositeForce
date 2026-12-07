import { createContext, useContext } from 'react';
import { useStore } from 'zustand';

export const EditorContext = createContext(null);

export function useEditor(selector) {
  const store = useContext(EditorContext);
  if (!store) {
    throw new Error('Editor components require an editor store.');
  }

  return useStore(store, selector);
}
