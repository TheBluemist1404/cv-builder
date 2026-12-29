import type { CvType } from '../../types/cv-builder';

export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

export type CvEditorState = {
  cv: CvType | null;
  cvId: string | null;
  isHydrated: boolean;
  isDirty: boolean;
  revision: number;
  savedRevision: number;
  inFlightRevision: number | null;
  saveStatus: SaveStatus;
  saveError: string | null;
  lastSavedAt: string | null;
};

function formatTimeHHmm(date = new Date()): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export const initialCvEditorState: CvEditorState = {
  cv: null,
  cvId: null,
  isHydrated: false,
  isDirty: false,
  revision: 0,
  savedRevision: 0,
  inFlightRevision: null,
  saveStatus: 'idle',
  saveError: null,
  lastSavedAt: null,
};

export function reduceInitCv(cvId: string, emptyCv: CvType): CvEditorState {
  return {
    cvId,
    cv: emptyCv,
    isHydrated: false,
    isDirty: false,
    revision: 0,
    savedRevision: 0,
    inFlightRevision: null,
    saveStatus: 'idle',
    saveError: null,
    lastSavedAt: null,
  };
}

export function reduceHydrateCv(
  state: CvEditorState,
  cvId: string,
  cv: CvType,
): CvEditorState {
  if (state.cvId !== cvId || state.isDirty || state.isHydrated) {
    return state;
  }

  return {
    ...state,
    cv: {
      ...cv,
      customSections: cv.customSections ?? [],
    },
    isHydrated: true,
    isDirty: false,
    revision: 0,
    savedRevision: 0,
    inFlightRevision: null,
    saveStatus: 'saved',
    saveError: null,
    lastSavedAt: null,
  };
}

export function reduceReplaceCv(
  state: CvEditorState,
  cvId: string,
  cv: CvType,
  savedAt: string = formatTimeHHmm(),
): CvEditorState {
  if (state.cvId !== cvId) {
    return state;
  }

  return {
    ...state,
    cv: {
      ...cv,
      customSections: cv.customSections ?? [],
    },
    isHydrated: true,
    isDirty: false,
    savedRevision: state.revision,
    inFlightRevision: null,
    saveStatus: 'saved',
    saveError: null,
    lastSavedAt: savedAt,
  };
}

export function reduceUpdateCvField<K extends keyof CvType>(
  state: CvEditorState,
  key: K,
  value: CvType[K],
): CvEditorState {
  if (!state.isHydrated || !state.cv || Object.is(state.cv[key], value)) {
    return state;
  }

  const nextRevision = state.revision + 1;

  return {
    ...state,
    cv: {
      ...state.cv,
      [key]: value,
    },
    isDirty: true,
    revision: nextRevision,
    saveStatus: state.saveStatus === 'saving' ? 'saving' : 'dirty',
    saveError: null,
  };
}

export type CvServerSyncFields = Partial<
  Pick<CvType, 'thumbnailKey' | 'photoKey'>
>;

export function reduceSyncCvServerFields(
  state: CvEditorState,
  patch: CvServerSyncFields,
): CvEditorState {
  if (!state.cv) {
    return state;
  }

  return {
    ...state,
    cv: {
      ...state.cv,
      ...patch,
    },
  };
}

export function reduceMarkSaving(
  state: CvEditorState,
  targetRevision: number,
): CvEditorState {
  if (!state.isHydrated || state.saveStatus === 'saving') {
    return state;
  }

  return {
    ...state,
    inFlightRevision: targetRevision,
    saveStatus: 'saving',
    saveError: null,
  };
}

export function reduceMarkSaved(
  state: CvEditorState,
  savedRevision: number,
  savedAt: string = formatTimeHHmm(),
): CvEditorState {
  const nextSavedRevision = Math.max(state.savedRevision, savedRevision);
  const hasNewerEdits = state.revision > nextSavedRevision;

  return {
    ...state,
    savedRevision: nextSavedRevision,
    inFlightRevision: null,
    isDirty: hasNewerEdits,
    saveStatus: hasNewerEdits ? 'dirty' : 'saved',
    saveError: null,
    lastSavedAt: savedAt,
  };
}

export function reduceMarkSaveError(
  state: CvEditorState,
  message: string,
): CvEditorState {
  return {
    ...state,
    inFlightRevision: null,
    isDirty: state.revision > state.savedRevision,
    saveStatus: 'error',
    saveError: message,
  };
}

export function shouldScheduleAutosave(state: CvEditorState): boolean {
  return Boolean(
    state.cvId &&
      state.cv &&
      state.isHydrated &&
      state.revision > state.savedRevision &&
      state.saveStatus !== 'saving' &&
      state.saveStatus !== 'error',
  );
}

export function stripCvClientFields(
  cv: CvType,
): Omit<
  CvType,
  | 'id'
  | 'thumbnailKey'
  | 'photoKey'
  | 'createdAt'
  | 'updatedAt'
> {
  const {
    id: _id,
    thumbnailKey: _thumbnailKey,
    photoKey: _photoKey,
    createdAt: _createdAt,
    updatedAt: _updatedAt,
    ...payload
  } = cv;
  return payload;
}
