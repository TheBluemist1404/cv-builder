import { create } from 'zustand';

import { createEmptyCv } from '@/hooks/cv-builder';
import type { CvType } from '@/types/cv-builder';

import {
  type CvEditorState,
  type CvServerSyncFields,
  initialCvEditorState,
  reduceHydrateCv,
  reduceInitCv,
  reduceMarkSaveError,
  reduceMarkSaved,
  reduceMarkSaving,
  reduceReplaceCv,
  reduceSyncCvServerFields,
  reduceUpdateCvField,
} from './cv-editor-state';

type CvEditorStore = CvEditorState & {
  initCv: (cvId: string) => void;
  hydrateCv: (cvId: string, cv: CvType) => void;
  replaceCv: (cvId: string, cv: CvType) => void;
  resetCv: () => void;

  updateCvField: <K extends keyof CvType>(key: K, value: CvType[K]) => void;
  syncCvServerFields: (patch: CvServerSyncFields) => void;
  markSaving: (revision: number) => void;
  markSaved: (revision: number) => void;
  markSaveError: (message: string) => void;
};

export const useCvEditorStore = create<CvEditorStore>((set) => ({
  ...initialCvEditorState,

  initCv: (cvId) => set(reduceInitCv(cvId, createEmptyCv(cvId))),

  hydrateCv: (cvId, cv) => set((state) => reduceHydrateCv(state, cvId, cv)),

  replaceCv: (cvId, cv) => set((state) => reduceReplaceCv(state, cvId, cv)),

  resetCv: () => set(initialCvEditorState),

  updateCvField: (key, value) =>
    set((state) => reduceUpdateCvField(state, key, value)),

  syncCvServerFields: (patch) =>
    set((state) => reduceSyncCvServerFields(state, patch)),

  markSaving: (revision) => set((state) => reduceMarkSaving(state, revision)),

  markSaved: (revision) => set((state) => reduceMarkSaved(state, revision)),

  markSaveError: (message) =>
    set((state) => reduceMarkSaveError(state, message)),
}));
