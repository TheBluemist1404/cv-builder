import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      !/\.[a-z]+$/i.test(specifier) &&
      context.parentURL
    ) {
      const candidateUrl = new URL(`${specifier}.ts`, context.parentURL);
      if (fs.existsSync(fileURLToPath(candidateUrl))) {
        return nextResolve(candidateUrl.href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

const { buildVersionDiffSections } = await import(
  '../src/cv/editor/history/version-diff.ts'
);

function makeSnapshot(overrides = {}) {
  return {
    templateId: 'tpl-1',
    title: 'Staff Engineer CV',
    description: 'Backend focused',
    style: { accentColor: '', fontFamily: '', pageMargin: '' },
    personalDetails: {
      jobTitle: 'Staff Engineer',
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
      phoneNumber: '+1 555 0100',
    },
    professionalSummary: {
      summary: 'Distributed systems engineer with 8+ years of experience.',
    },
    education: [],
    workExperience: [
      {
        id: 'w1',
        jobTitle: 'Senior Engineer',
        employer: 'Acme',
        startDate: '2022-01',
        endDate: null,
        address: 'Remote',
        description: '- Built APIs\n- Improved p99 latency by 30%',
      },
    ],
    socialLinks: [{ id: 's1', label: 'GitHub', link: 'https://github.com/ada' }],
    skills: [{ id: 'k1', skill: 'Go', description: 'gRPC, Postgres' }],
    projects: [],
    customSections: [],
    ...overrides,
  };
}

function makeCv(overrides = {}) {
  return {
    id: 'cv-1',
    ...makeSnapshot(overrides),
  };
}

test('buildVersionDiffSections returns empty array for identical snapshots', () => {
  const snapshot = makeSnapshot();
  const current = makeCv();

  assert.deepEqual(buildVersionDiffSections(snapshot, current), []);
});

test('buildVersionDiffSections emits removed from current CV and added from version snapshot', () => {
  const olderVersion = makeSnapshot({
    title: 'Principal Engineer CV',
    professionalSummary: {
      summary: 'Systems architect leading platform reliability.',
    },
    workExperience: [
      {
        id: 'w1',
        jobTitle: 'Senior Engineer',
        employer: 'Acme',
        startDate: '2022-01',
        endDate: null,
        address: 'Remote',
        description: '- Built APIs\n- Led 5-person platform squad',
      },
    ],
  });

  const currentCv = makeCv();
  const sections = buildVersionDiffSections(olderVersion, currentCv);

  assert.deepEqual(
    sections.map((s) => s.id),
    ['details', 'summary', 'workExperience'],
  );

  const details = sections[0];
  assert.ok(
    details.diffLines.some(
      (line) =>
        line.type === 'removed' && line.text === 'Title: Staff Engineer CV',
    ),
  );
  assert.ok(
    details.diffLines.some(
      (line) =>
        line.type === 'added' && line.text === 'Title: Principal Engineer CV',
    ),
  );

  const work = sections[2];
  assert.ok(
    work.diffLines.some(
      (line) =>
        line.type === 'removed' &&
        line.text === '- Improved p99 latency by 30%',
    ),
  );
  assert.ok(
    work.diffLines.some(
      (line) =>
        line.type === 'added' && line.text === '- Led 5-person platform squad',
    ),
  );
});
