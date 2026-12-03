import { create } from 'zustand';
import type { CharId, GlyphKind, Language } from '../domain/types';

/**
 * UI-only state. Persistent data lives in IndexedDB via src/db/repository.ts.
 * Secrets (passwords / riddle answers) are never put in this store.
 */
export type AtelierPane = 'chars' | 'make' | 'book';

interface UiState {
  /** Last book the user worked with (used as default in Moon Post). */
  activeBookId: string | null;
  setActiveBookId: (id: string | null) => void;

  atelierLanguage: Language;
  setAtelierLanguage: (lang: Language) => void;
  selectedChar: CharId | null;
  setSelectedChar: (c: CharId | null) => void;
  editorKind: GlyphKind;
  setEditorKind: (k: GlyphKind) => void;
  atelierPane: AtelierPane;
  setAtelierPane: (p: AtelierPane) => void;

  /** Polite global announcement for screen readers. */
  announcement: { id: number; text: string };
  announce: (text: string) => void;
}

export const useUi = create<UiState>((set) => ({
  activeBookId: null,
  setActiveBookId: (id) => set({ activeBookId: id }),

  atelierLanguage: 'ko',
  setAtelierLanguage: (lang) => set({ atelierLanguage: lang }),
  selectedChar: null,
  setSelectedChar: (c) => set({ selectedChar: c }),
  editorKind: 'rune',
  setEditorKind: (k) => set({ editorKind: k }),
  atelierPane: 'make',
  setAtelierPane: (p) => set({ atelierPane: p }),

  announcement: { id: 0, text: '' },
  announce: (text) => set((s) => ({ announcement: { id: s.announcement.id + 1, text } })),
}));
