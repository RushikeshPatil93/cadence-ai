"use client";

import { create } from "zustand";
import type { OutreachOutput, AppSettings, GenerateRequest } from "@/types/outreach";
import { DEFAULT_SETTINGS } from "@/types/outreach";

interface AppStore {
  // Generation state
  isGenerating: boolean;
  currentResult: OutreachOutput | null;
  currentResultId: string | null;
  error: string | null;

  // Voice state
  isVoiceMode: boolean;
  priorUserMessage: string | null;
  priorAssistantResponse: unknown;

  // Settings (loaded from localStorage on init)
  settings: AppSettings;

  // Actions
  setGenerating: (v: boolean) => void;
  setResult: (result: OutreachOutput, id: string) => void;
  setError: (msg: string | null) => void;
  clearResult: () => void;
  setVoiceMode: (v: boolean) => void;
  setPriorTurn: (userMsg: string, assistantResp: unknown) => void;
  clearPriorTurn: () => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  loadSettings: () => void;
}

export const useAppStore = create<AppStore>((set, get) => ({
  isGenerating: false,
  currentResult: null,
  currentResultId: null,
  error: null,
  isVoiceMode: false,
  priorUserMessage: null,
  priorAssistantResponse: null,
  settings: DEFAULT_SETTINGS,

  setGenerating: (v) => set({ isGenerating: v }),

  setResult: (result, id) =>
    set({ currentResult: result, currentResultId: id, error: null }),

  // NOTE: isGenerating is NOT reset here — finally blocks in handlers own that lifecycle.
  // Previously setError reset isGenerating: false, which caused an immediate reset when
  // setError(null) was called at the START of a generation (right after setGenerating(true)).
  setError: (msg) => set({ error: msg }),

  clearResult: () =>
    set({ currentResult: null, currentResultId: null, error: null }),

  setVoiceMode: (v) => set({ isVoiceMode: v }),

  setPriorTurn: (userMsg, assistantResp) =>
    set({ priorUserMessage: userMsg, priorAssistantResponse: assistantResp }),

  clearPriorTurn: () =>
    set({ priorUserMessage: null, priorAssistantResponse: null }),

  updateSettings: (patch) => {
    const next = { ...get().settings, ...patch };
    set({ settings: next });
    try {
      localStorage.setItem("crave_settings", JSON.stringify(next));
    } catch {
      // localStorage unavailable (SSR)
    }
  },

  loadSettings: () => {
    try {
      const raw = localStorage.getItem("crave_settings");
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppSettings>;
        set({ settings: { ...DEFAULT_SETTINGS, ...parsed } });
      }
    } catch {
      // ignore parse errors
    }
  },
}));
