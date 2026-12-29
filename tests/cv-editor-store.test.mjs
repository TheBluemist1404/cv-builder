import assert from 'node:assert/strict';
import test from 'node:test';

import {
  initialCvEditorState,
  reduceHydrateCv,
  reduceInitCv,
  reduceMarkSaveError,
  reduceMarkSaved,
  reduceMarkSaving,
  reduceReplaceCv,
  reduceSyncCvServerFields,
  reduceUpdateCvField,
  shouldScheduleAutosave,
  stripCvClientFields,
} from '../src/cv/editor/cv-editor-state.ts';

function makeCv(overrides = {}) {
  return {
    id: 'cv-1',
    templateId: '6970e7f360ca813431fafbcb',
    title: 'Initial Title',
    description: '',
    personalDetails: {
      jobTitle: 'Engineer',
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
      phoneNumber: '',
    },
    professionalSummary: { summary: 'Summary' },
    education: [],
    workExperience: [],
    socialLinks: [],
    skills: [],
    projects: [],
    customSections: [],
    ...overrides,
  };
}

test('editor state ignores pre-hydration edits and hydrates once per CV', () => {
  const emptyCv = makeCv({ title: 'Empty', customSections: [] });
  let state = reduceInitCv('cv-1', emptyCv);

  assert.equal(state.isHydrated, false);
  assert.equal(state.saveStatus, 'idle');
  assert.equal(shouldScheduleAutosave(state), false);

  // Edit before hydration must be ignored
  const beforeHydrate = reduceUpdateCvField(state, 'title', 'Premature Edit');
  assert.equal(beforeHydrate, state);

  // Stale CV hydration for another ID must be ignored
  const staleHydrate = reduceHydrateCv(
    state,
    'cv-other',
    makeCv({ id: 'cv-other', title: 'Wrong' }),
  );
  assert.equal(staleHydrate, state);

  // Valid hydration initializes customSections fallback and starts saved
  const serverCv = makeCv();
  delete serverCv.customSections;
  state = reduceHydrateCv(state, 'cv-1', serverCv);

  assert.equal(state.isHydrated, true);
  assert.equal(state.isDirty, false);
  assert.equal(state.saveStatus, 'saved');
  assert.deepEqual(state.cv?.customSections, []);
  assert.equal(shouldScheduleAutosave(state), false);

  // Re-hydrating an already hydrated store does not clobber local state
  const secondHydrate = reduceHydrateCv(
    state,
    'cv-1',
    makeCv({ title: 'Server Overwrite' }),
  );
  assert.equal(secondHydrate, state);
});

test('single edit completes saving without re-triggering autosave loop', () => {
  let state = reduceInitCv('cv-1', makeCv({ title: '' }));
  state = reduceHydrateCv(state, 'cv-1', makeCv());

  state = reduceUpdateCvField(state, 'title', 'Updated Title');
  assert.equal(state.revision, 1);
  assert.equal(state.savedRevision, 0);
  assert.equal(state.isDirty, true);
  assert.equal(state.saveStatus, 'dirty');
  assert.equal(shouldScheduleAutosave(state), true);

  state = reduceMarkSaving(state, 1);
  assert.equal(state.saveStatus, 'saving');
  assert.equal(state.inFlightRevision, 1);
  assert.equal(shouldScheduleAutosave(state), false);

  state = reduceMarkSaved(state, 1, '14:35');
  assert.equal(state.savedRevision, 1);
  assert.equal(state.isDirty, false);
  assert.equal(state.saveStatus, 'saved');
  assert.equal(state.lastSavedAt, '14:35');
  assert.equal(shouldScheduleAutosave(state), false);
});

test('mid-flight edit keeps isDirty true until newer revision is saved', () => {
  let state = reduceInitCv('cv-1', makeCv({ title: '' }));
  state = reduceHydrateCv(state, 'cv-1', makeCv());

  // Edit 1 starts saving
  state = reduceUpdateCvField(state, 'title', 'Draft 1');
  state = reduceMarkSaving(state, 1);

  // Edit 2 arrives before PATCH #1 resolves
  state = reduceUpdateCvField(state, 'title', 'Draft 2');
  assert.equal(state.revision, 2);
  assert.equal(state.saveStatus, 'saving');

  // PATCH #1 finishes -> revision 2 still unsaved!
  state = reduceMarkSaved(state, 1);
  assert.equal(state.savedRevision, 1);
  assert.equal(state.revision, 2);
  assert.equal(state.isDirty, true);
  assert.equal(state.saveStatus, 'dirty');
  assert.equal(shouldScheduleAutosave(state), true);

  // PATCH #2 finishes -> fully saved
  state = reduceMarkSaving(state, 2);
  state = reduceMarkSaved(state, 2);
  assert.equal(state.savedRevision, 2);
  assert.equal(state.isDirty, false);
  assert.equal(state.saveStatus, 'saved');
  assert.equal(shouldScheduleAutosave(state), false);
});

test('save failure pauses automatic retries until user edits or manually retries', () => {
  let state = reduceInitCv('cv-1', makeCv({ title: '' }));
  state = reduceHydrateCv(state, 'cv-1', makeCv());

  state = reduceUpdateCvField(state, 'title', 'Edited');
  state = reduceMarkSaving(state, 1);
  state = reduceMarkSaveError(state, 'Network offline');

  assert.equal(state.saveStatus, 'error');
  assert.equal(state.saveError, 'Network offline');
  assert.equal(state.isDirty, true);
  assert.equal(shouldScheduleAutosave(state), false);

  // Another edit clears error state and re-arms autosave
  state = reduceUpdateCvField(state, 'title', 'Edited again');
  assert.equal(state.saveStatus, 'dirty');
  assert.equal(state.saveError, null);
  assert.equal(shouldScheduleAutosave(state), true);
});

test('stripCvClientFields removes top-level server metadata and leaves PATCH fields intact', () => {
  const payload = stripCvClientFields(
    makeCv({
      title: 'Clean PATCH',
      thumbnailKey: 'cv-thumbnails/u/c/thumbnail',
      photoKey: 'cv-photos/u/c/photo',
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z',
    }),
  );
  assert.equal('id' in payload, false);
  assert.equal('thumbnailKey' in payload, false);
  assert.equal('photoKey' in payload, false);
  assert.equal('createdAt' in payload, false);
  assert.equal('updatedAt' in payload, false);
  assert.equal(payload.title, 'Clean PATCH');
  assert.equal(payload.templateId, '6970e7f360ca813431fafbcb');
  assert.equal(initialCvEditorState.cv, null);
});

test('reduceSyncCvServerFields updates server metadata without dirtying autosave revision', () => {
  let state = reduceInitCv('cv-1', makeCv({ title: '' }));
  state = reduceHydrateCv(state, 'cv-1', makeCv());

  state = reduceSyncCvServerFields(state, {
    photoKey: 'cv-photos/u/cv-1/photo',
  });

  assert.equal(state.cv?.photoKey, 'cv-photos/u/cv-1/photo');
  assert.equal(state.revision, 0);
  assert.equal(state.isDirty, false);
  assert.equal(state.saveStatus, 'saved');
  assert.equal(shouldScheduleAutosave(state), false);
});

test('reduceReplaceCv replaces hydrated CV cleanly without marking dirty or triggering autosave', () => {
  let state = reduceInitCv('cv-1', makeCv({ title: '' }));
  state = reduceHydrateCv(state, 'cv-1', makeCv({ title: 'Current Title' }));
  state = reduceUpdateCvField(state, 'title', 'Unsaved Draft');
  assert.equal(state.isDirty, true);

  const restored = makeCv({ title: 'Restored v1' });
  delete restored.customSections;

  // Mismatched cvId is ignored
  assert.equal(reduceReplaceCv(state, 'cv-other', restored, '15:10'), state);

  state = reduceReplaceCv(state, 'cv-1', restored, '15:10');
  assert.equal(state.cv?.title, 'Restored v1');
  assert.deepEqual(state.cv?.customSections, []);
  assert.equal(state.isHydrated, true);
  assert.equal(state.isDirty, false);
  assert.equal(state.savedRevision, state.revision);
  assert.equal(state.inFlightRevision, null);
  assert.equal(state.saveStatus, 'saved');
  assert.equal(state.saveError, null);
  assert.equal(state.lastSavedAt, '15:10');
  assert.equal(shouldScheduleAutosave(state), false);
});
