"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useStore } from "zustand";
import type {
  EditorState,
  FormEditorStore,
} from "@/features/builder/store";

const EditorStoreContext = createContext<FormEditorStore | null>(null);

export function EditorStoreProvider({
  store,
  children,
}: {
  store: FormEditorStore;
  children: ReactNode;
}) {
  return (
    <EditorStoreContext.Provider value={store}>
      {children}
    </EditorStoreContext.Provider>
  );
}

export function useEditorState<T>(selector: (state: EditorState) => T): T {
  const store = useContext(EditorStoreContext);
  if (!store) {
    throw new Error("Form editor state is unavailable outside its provider.");
  }
  return useStore(store, selector);
}
