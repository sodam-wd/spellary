import { LIMITS, type NodeIndex, type Stroke } from '../domain/types';

/**
 * Pure 9-point rune editor state. History is recorded per finished stroke /
 * per whole-glyph operation (transform, clear, load), so undo/redo step
 * through strokes.
 */
export interface RuneEditorState {
  strokes: Stroke[];
  /** Stroke being drawn; not yet committed. */
  current: NodeIndex[];
  past: Stroke[][];
  future: Stroke[][];
}

export type RuneEditorAction =
  | { type: 'node'; node: NodeIndex }
  | { type: 'endStroke' }
  | { type: 'cancelStroke' }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'clear' }
  | { type: 'set'; strokes: Stroke[] }
  | { type: 'load'; strokes: Stroke[] };

export const emptyEditor = (strokes: Stroke[] = []): RuneEditorState => ({
  strokes: cloneStrokes(strokes),
  current: [],
  past: [],
  future: [],
});

export function cloneStrokes(strokes: Stroke[]): Stroke[] {
  return strokes.map((s) => [...s]);
}

function commit(state: RuneEditorState, next: Stroke[]): RuneEditorState {
  return { strokes: next, current: [], past: [...state.past, state.strokes], future: [] };
}

export function runeEditorReducer(state: RuneEditorState, action: RuneEditorAction): RuneEditorState {
  switch (action.type) {
    case 'node': {
      const last = state.current[state.current.length - 1];
      if (last === action.node) return state;
      if (state.current.length >= LIMITS.nodesPerStroke) return state;
      if (state.current.length === 0 && state.strokes.length >= LIMITS.strokesPerRune) return state;
      return { ...state, current: [...state.current, action.node] };
    }
    case 'endStroke': {
      if (state.current.length === 0) return state;
      return commit(state, [...state.strokes, [...state.current]]);
    }
    case 'cancelStroke':
      return state.current.length ? { ...state, current: [] } : state;
    case 'undo': {
      if (state.current.length) return { ...state, current: [] };
      const prev = state.past[state.past.length - 1];
      if (!prev) return state;
      return { strokes: prev, current: [], past: state.past.slice(0, -1), future: [state.strokes, ...state.future] };
    }
    case 'redo': {
      const nxt = state.future[0];
      if (!nxt) return state;
      return { strokes: nxt, current: [], past: [...state.past, state.strokes], future: state.future.slice(1) };
    }
    case 'clear':
      if (!state.strokes.length && !state.current.length) return state;
      return commit(state, []);
    case 'set':
      return commit(state, cloneStrokes(action.strokes));
    case 'load':
      return emptyEditor(action.strokes);
    default:
      return state;
  }
}

export const canUndo = (s: RuneEditorState) => s.current.length > 0 || s.past.length > 0;
export const canRedo = (s: RuneEditorState) => s.future.length > 0;
