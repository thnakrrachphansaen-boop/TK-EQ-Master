import { useState, useRef, useCallback } from 'react';
import { ConsoleTuningState } from '../types/dsp';

const MAX_HISTORY_STEPS = 30;

export function useConsoleHistory(initialState: ConsoleTuningState) {
  const historyRef = useRef<ConsoleTuningState[]>([JSON.parse(JSON.stringify(initialState))]);
  const currentIndexRef = useRef<number>(0);
  const debounceTimerRef = useRef<number | null>(null);

  const [canUndo, setCanUndo] = useState<boolean>(false);
  const [canRedo, setCanRedo] = useState<boolean>(false);
  const [stepInfo, setStepInfo] = useState<{ current: number; total: number }>({ current: 1, total: 1 });

  const updateFlags = useCallback(() => {
    setCanUndo(currentIndexRef.current > 0);
    setCanRedo(currentIndexRef.current < historyRef.current.length - 1);
    setStepInfo({
      current: currentIndexRef.current + 1,
      total: historyRef.current.length
    });
  }, []);

  const recordSnapshot = useCallback((state: ConsoleTuningState, immediate = false) => {
    const doRecord = () => {
      const clonedState = JSON.parse(JSON.stringify(state));

      // Discard future redo history if we are in the middle of the stack
      const truncated = historyRef.current.slice(0, currentIndexRef.current + 1);

      // Avoid duplicate consecutive identical state snapshots
      const lastState = truncated[truncated.length - 1];
      if (lastState && JSON.stringify(lastState) === JSON.stringify(clonedState)) {
        return;
      }

      truncated.push(clonedState);

      // Clamp to MAX_HISTORY_STEPS
      if (truncated.length > MAX_HISTORY_STEPS) {
        truncated.shift();
      }

      historyRef.current = truncated;
      currentIndexRef.current = truncated.length - 1;
      updateFlags();
    };

    if (immediate) {
      if (debounceTimerRef.current !== null) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      doRecord();
    } else {
      if (debounceTimerRef.current !== null) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        doRecord();
        debounceTimerRef.current = null;
      }, 400);
    }
  }, [updateFlags]);

  const undo = useCallback((): ConsoleTuningState | null => {
    if (currentIndexRef.current > 0) {
      currentIndexRef.current -= 1;
      updateFlags();
      return JSON.parse(JSON.stringify(historyRef.current[currentIndexRef.current]));
    }
    return null;
  }, [updateFlags]);

  const redo = useCallback((): ConsoleTuningState | null => {
    if (currentIndexRef.current < historyRef.current.length - 1) {
      currentIndexRef.current += 1;
      updateFlags();
      return JSON.parse(JSON.stringify(historyRef.current[currentIndexRef.current]));
    }
    return null;
  }, [updateFlags]);

  return {
    canUndo,
    canRedo,
    undo,
    redo,
    recordSnapshot,
    stepInfo
  };
}
