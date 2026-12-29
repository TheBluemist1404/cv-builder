import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const {
  BadGatewayException,
  BadRequestException,
  ValidationPipe,
} = require('@nestjs/common');
const { Types } = require('mongoose');

const {
  AiAssistantService,
  AiController,
  AiImproveTextDto,
  AiRefreshRequestDto,
  AiRuntimeService,
  TestAiConfigDto,
  UpdateAiConfigDto,
  buildCliInvocationSpec,
  parseAgyModelsOutput,
  parseGrokModelsOutput,
  parseImproveTextResponse,
  probeCliModels,
} = require('../dist/ai/index.js');
const { CvImportService } = require('../dist/cv-builder/import/index.js');
const { CvService } = require('../dist/cv-builder/services/cv.service.js');

const validationPipe = new ValidationPipe({
  whitelist: true,
  transform: true,
});

function makeAppSettingModelMock(initialDoc = null) {
  let stored = initialDoc ? { ...initialDoc } : null;
  const calls = { findOne: 0, upsert: [] };

  const model = {
    findOne: () => ({
      exec: async () => {
        calls.findOne += 1;
        return stored;
      },
    }),
    findOneAndUpdate: (_filter, update) => ({
      exec: async () => {
        const setPayload = update?.$set ?? {};
        calls.upsert.push(setPayload);
        stored = {
          ...(stored ?? {}),
          ...setPayload,
          updatedAt: new Date('2026-12-29T10:00:00.000Z'),
        };
        return stored;
      },
    }),
  };

  return { model, calls, getStored: () => stored };
}

test('AiRuntimeService returns env defaults, persists updates, and rejects non-http(s) Ollama URLs', async () => {
  const prevExtractor = process.env.CV_IMPORT_EXTRACTOR;
  const prevUrl = process.env.CV_IMPORT_OLLAMA_URL;
  const prevModel = process.env.CV_IMPORT_OLLAMA_MODEL;
  delete process.env.CV_IMPORT_EXTRACTOR;
  delete process.env.CV_IMPORT_OLLAMA_URL;
  delete process.env.CV_IMPORT_OLLAMA_MODEL;

  try {
    const { model, calls } = makeAppSettingModelMock();
    const service = new AiRuntimeService(model);

    const defaults = await service.getConfig();
    assert.deepEqual(defaults, {
      provider: 'ollama',
      ollamaUrl: 'http://127.0.0.1:11434',
      ollamaModel: 'qwen3:4b',
      cliModel: '',
      timeoutMs: 45000,
      fallbackToHeuristic: true,
    });

    await assert.rejects(
      service.updateConfig({ ollamaUrl: 'ftp://127.0.0.1:11434' }),
      BadRequestException,
    );
    await assert.rejects(
      service.updateConfig({ ollamaUrl: 'javascript:alert(1)' }),
      BadRequestException,
    );
    await assert.rejects(
      service.updateConfig({ ollamaUrl: 'not-a-valid-url' }),
      BadRequestException,
    );

    const updated = await service.updateConfig({
      provider: 'claude',
      ollamaUrl: 'http://127.0.0.1:11435///',
      ollamaModel: 'llama3.2:3b',
      cliModel: 'claude-sonnet-4-5',
      timeoutMs: 60000,
      fallbackToHeuristic: false,
    });

    assert.equal(calls.upsert.length, 1);
    assert.equal(updated.provider, 'claude');
    assert.equal(updated.ollamaUrl, 'http://127.0.0.1:11435');
    assert.equal(updated.ollamaModel, 'llama3.2:3b');
    assert.equal(updated.cliModel, 'claude-sonnet-4-5');
    assert.equal(updated.timeoutMs, 60000);
    assert.equal(updated.fallbackToHeuristic, false);
    assert.equal(updated.updatedAt, '2026-12-29T10:00:00.000Z');

    // ValidationPipe enforces DTO constraints
    await assert.rejects(
      validationPipe.transform(
        { provider: 'unknown-provider' },
        { type: 'body', metatype: UpdateAiConfigDto },
      ),
      BadRequestException,
    );
    await assert.rejects(
      validationPipe.transform(
        { timeoutMs: 1000 },
        { type: 'body', metatype: UpdateAiConfigDto },
      ),
      BadRequestException,
    );
    const validTestDto = await validationPipe.transform(
      { provider: 'codex', timeoutMs: 15000 },
      { type: 'body', metatype: TestAiConfigDto },
    );
    assert.equal(validTestDto.provider, 'codex');
    assert.equal(validTestDto.timeoutMs, 15000);

    const validRefreshDto = await validationPipe.transform(
      { provider: 'agy', ollamaUrl: 'http://127.0.0.1:11434' },
      { type: 'body', metatype: AiRefreshRequestDto },
    );
    assert.equal(validRefreshDto.provider, 'agy');
  } finally {
    if (prevExtractor === undefined) delete process.env.CV_IMPORT_EXTRACTOR;
    else process.env.CV_IMPORT_EXTRACTOR = prevExtractor;
    if (prevUrl === undefined) delete process.env.CV_IMPORT_OLLAMA_URL;
    else process.env.CV_IMPORT_OLLAMA_URL = prevUrl;
    if (prevModel === undefined) delete process.env.CV_IMPORT_OLLAMA_MODEL;
    else process.env.CV_IMPORT_OLLAMA_MODEL = prevModel;
  }
});

test('AiRuntimeService.detectProviders probes Ollama /api/tags, agy/claude/grok models, and caches per-category refreshes', async () => {
  const { model } = makeAppSettingModelMock();
  const requestedUrls = [];
  let ollamaModels = [
    {
      name: 'qwen3:4b',
      size: 2500000000,
      details: { parameter_size: '4.0B' },
    },
  ];
  const fetchImpl = async (url) => {
    requestedUrls.push(String(url));
    return new Response(JSON.stringify({ models: ollamaModels }), { status: 200 });
  };

  let cliDetectCalls = 0;
  const cliRunner = {
    detectCliBinary: async (cmd) => {
      cliDetectCalls += 1;
      if (cmd === 'agy') {
        return {
          found: true,
          binaryPath: 'C:\\Users\\dev\\bin\\agy.cmd',
          version: '1.4.2',
        };
      }
      if (cmd === 'claude') {
        return {
          found: true,
          binaryPath: 'C:\\Users\\dev\\AppData\\Roaming\\npm\\claude.cmd',
          version: '2.1.0 (Claude Code)',
        };
      }
      if (cmd === 'grok') {
        return {
          found: true,
          binaryPath: 'C:\\Users\\dev\\AppData\\Roaming\\npm\\grok.cmd',
          version: '0.9.0',
        };
      }
      return { found: false };
    },
    probeCliModels: async (provider, binaryPath) => {
      if (provider === 'agy') {
        return parseAgyModelsOutput(
          'Fetching available models...\ngemini-4-neon-medium\tGemini Neon (Medium)\nclaude-sonnet-4-5\tClaude Sonnet 4.5\n',
        );
      }
      if (provider === 'grok') {
        return parseGrokModelsOutput(
          'Error: Not authenticated. Run grok login first.\n- grok-3\n* grok-3-mini\n',
        );
      }
      return probeCliModels(provider, binaryPath);
    },
    runCliCompletion: async () => 'OK',
  };

  const service = new AiRuntimeService(model, fetchImpl, cliRunner);
  const controller = new AiController(service, new AiAssistantService(service));
  const state = await controller.getConfig('http://127.0.0.1:22434/');

  assert.equal(requestedUrls[0], 'http://127.0.0.1:22434/api/tags');
  assert.equal(state.providers.length, 7);

  const ollama = state.providers.find((p) => p.id === 'ollama');
  assert.equal(ollama.available, true);
  assert.equal(ollama.statusText, 'Available');
  assert.ok(ollama.checkedAt);
  assert.deepEqual(ollama.models, [
    { name: 'qwen3:4b', sizeBytes: 2500000000, parameterSize: '4.0B' },
  ]);

  const agy = state.providers.find((p) => p.id === 'agy');
  assert.equal(agy.label, 'Antigravity');
  assert.equal(agy.available, true);
  assert.equal(agy.statusText, 'Available');
  assert.deepEqual(agy.models, [
    { name: 'gemini-4-neon-medium', label: 'Gemini Neon (Medium)' },
    { name: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5' },
  ]);

  const claude = state.providers.find((p) => p.id === 'claude');
  assert.equal(claude.label, 'Claude');
  assert.equal(claude.available, true);
  assert.equal(claude.statusText, 'Available');
  assert.equal(claude.version, '2.1.0 (Claude Code)');
  assert.equal(claude.models.length, 3);

  const grok = state.providers.find((p) => p.id === 'grok');
  assert.equal(grok.available, false);
  assert.equal(grok.needsAuth, true);
  assert.equal(grok.statusText, 'Not signed in');
  assert.ok(grok.installHint.includes('Sign in to Grok'));
  assert.deepEqual(grok.models, [{ name: 'grok-3' }, { name: 'grok-3-mini' }]);

  const codex = state.providers.find((p) => p.id === 'codex');
  assert.equal(codex.available, false);
  assert.equal(codex.statusText, 'Unavailable');
  assert.equal(codex.installHint, undefined);

  const heuristic = state.providers.find((p) => p.id === 'heuristic');
  assert.equal(heuristic.label, 'Rule-based (Offline)');
  assert.equal(heuristic.available, true);
  assert.equal(heuristic.statusText, 'Always ready');
  assert.equal(heuristic.kind, 'offline');

  // Subsequent getConfig with same URL uses cache (zero extra probes)
  const detectCallsBeforeCached = cliDetectCalls;
  await controller.getConfig('http://127.0.0.1:22434/');
  assert.equal(cliDetectCalls, detectCallsBeforeCached);
  assert.equal(requestedUrls.length, 1);

  // Per-category refresh('ollama') re-probes ONLY Ollama and preserves other checkedAt timestamps
  const agyCheckedAtBefore = agy.checkedAt;
  await new Promise((resolve) => setTimeout(resolve, 10));
  ollamaModels = [
    { name: 'llama3.2:3b', size: 1900000000, details: { parameter_size: '3.2B' } },
  ];
  const refreshedOllamaState = await controller.refreshProviders({
    provider: 'ollama',
    ollamaUrl: 'http://127.0.0.1:22434',
  });
  assert.equal(cliDetectCalls, detectCallsBeforeCached);
  assert.equal(requestedUrls.length, 2);
  assert.equal(
    refreshedOllamaState.providers.find((p) => p.id === 'ollama').models[0].name,
    'llama3.2:3b',
  );
  assert.equal(
    refreshedOllamaState.providers.find((p) => p.id === 'agy').checkedAt,
    agyCheckedAtBefore,
  );

  // General refreshProviders() refreshes all providers
  await controller.refreshProviders({});
  assert.equal(cliDetectCalls, detectCallsBeforeCached + 5);
  assert.equal(requestedUrls.length, 3);
});

test('AiRuntimeService.testConnection and complete dispatch cleanly for heuristic, ollama, and CLI', async () => {
  const { model } = makeAppSettingModelMock();
  const chatCalls = [];
  const cliCalls = [];
  let ollamaReachable = true;
  let cliShouldFail = false;

  const fetchImpl = async (url, init) => {
    if (!ollamaReachable) {
      throw new Error('connect ECONNREFUSED 127.0.0.1:11434');
    }
    chatCalls.push({ url: String(url), body: JSON.parse(init.body) });
    return new Response(
      JSON.stringify({ message: { content: 'OK' } }),
      { status: 200 },
    );
  };

  const cliRunner = {
    detectCliBinary: async (cmd) =>
      cmd === 'claude'
        ? { found: true, binaryPath: '/usr/local/bin/claude', version: '2.1.0' }
        : { found: false },
    runCliCompletion: async (input) => {
      cliCalls.push(input);
      if (cliShouldFail) {
        throw new Error('claude CLI exited with code 1: not authenticated');
      }
      return 'OK';
    },
  };

  const service = new AiRuntimeService(model, fetchImpl, cliRunner);
  const controller = new AiController(service, new AiAssistantService(service));

  const heuristicTest = await controller.testConnection({ provider: 'heuristic' });
  assert.equal(heuristicTest.ok, true);
  assert.equal(heuristicTest.provider, 'heuristic');
  assert.equal(heuristicTest.latencyMs, 0);

  await assert.rejects(
    service.complete(
      { systemPrompt: 'sys', userPrompt: 'usr' },
      { provider: 'heuristic' },
    ),
    BadRequestException,
  );

  const ollamaOk = await controller.testConnection({
    provider: 'ollama',
    ollamaModel: 'qwen3:4b',
  });
  assert.equal(ollamaOk.ok, true);
  assert.equal(ollamaOk.provider, 'ollama');
  assert.equal(ollamaOk.model, 'qwen3:4b');
  assert.equal(ollamaOk.preview, 'OK');
  assert.equal(chatCalls[0].body.think, false);
  assert.equal(chatCalls[0].body.stream, false);
  assert.equal(chatCalls[0].body.options.temperature, 0);

  ollamaReachable = false;
  const ollamaFail = await controller.testConnection({ provider: 'ollama' });
  assert.equal(ollamaFail.ok, false);
  assert.ok(ollamaFail.error.includes('ECONNREFUSED'));

  const claudeOk = await controller.testConnection({
    provider: 'claude',
    cliModel: 'sonnet',
  });
  assert.equal(claudeOk.ok, true);
  assert.equal(claudeOk.provider, 'claude');
  assert.equal(claudeOk.model, 'sonnet');
  assert.equal(claudeOk.preview, 'OK');
  assert.equal(cliCalls[0].provider, 'claude');
  assert.equal(cliCalls[0].model, 'sonnet');

  cliShouldFail = true;
  const claudeFail = await controller.testConnection({ provider: 'claude' });
  assert.equal(claudeFail.ok, false);
  assert.ok(claudeFail.error.includes('not authenticated'));
});

test('CvImportService uses active Studio CLI provider with JSON sanitization and heuristic fallback', async () => {
  const prevExtractor = process.env.CV_IMPORT_EXTRACTOR;
  delete process.env.CV_IMPORT_EXTRACTOR;

  try {
    const userId = new Types.ObjectId('6970e7f360ca813431fafb01');
    const templateId = new Types.ObjectId('6970e7f360ca813431fafbcb');
    const { model: settingModel } = makeAppSettingModelMock({
      key: 'ai_config',
      provider: 'claude',
      ollamaUrl: 'http://127.0.0.1:11434',
      ollamaModel: 'qwen3:4b',
      cliModel: 'claude-sonnet-4-5',
      timeoutMs: 45000,
      fallbackToHeuristic: true,
    });

    let cliResponseText =
      '```json\n' +
      JSON.stringify({
        title: 'Ada Lovelace — Analytical Architect',
        personalDetails: {
          firstName: 'Ada',
          lastName: 'Lovelace',
          jobTitle: 'Analytical Architect',
          email: 'ada@example.com',
        },
        workExperience: [
          {
            jobTitle: 'Principal Mathematician',
            employer: 'Babbage Labs',
            startDate: 'Jan 2021',
            endDate: 'Present',
            description: ['- Authored algorithm notes', '- Verified engine specs'],
          },
        ],
      }) +
      '\n```';
    let cliShouldThrow = false;

    const cliRunner = {
      detectCliBinary: async () => ({
        found: true,
        binaryPath: '/usr/local/bin/claude',
        version: '2.1.0',
      }),
      runCliCompletion: async () => {
        if (cliShouldThrow) throw new Error('CLI crashed');
        return cliResponseText;
      },
    };

    const aiRuntime = new AiRuntimeService(settingModel, async () => {
      throw new Error('fetch should not be called for claude');
    }, cliRunner);

    const createdCvs = [];
    const cvModel = {
      create: async (doc) => {
        createdCvs.push(doc);
        return { _id: new Types.ObjectId(), ...doc };
      },
    };
    const cvTemplateModel = {
      exists: () => ({ exec: async () => ({ _id: templateId }) }),
    };

    const cvService = new CvService(cvModel, cvTemplateModel, {});
    const importService = new CvImportService(
      cvService,
      cvTemplateModel,
      undefined,
      undefined,
      aiRuntime,
    );

    const file = {
      fieldname: 'file',
      originalname: 'ada.txt',
      mimetype: 'text/plain',
      buffer: Buffer.from(
        'Ada Lovelace\nAnalytical Architect\nada@example.com\n\nSkills\nMathematics, Algorithms',
        'utf8',
      ),
      size: 90,
    };

    const okResult = await importService.importCvFromFile(file, userId);
    assert.equal(okResult.importMeta.parserEngine, 'claude');
    assert.equal(okResult.importMeta.model, 'claude-sonnet-4-5');
    assert.equal(createdCvs[0].workExperience[0].startDate, '2021-01');
    assert.equal(createdCvs[0].workExperience[0].endDate, '');
    assert.ok(createdCvs[0].workExperience[0].description.includes('- Authored algorithm notes'));
    assert.equal(createdCvs[0].skills.length, 2);

    // Malformed JSON falls back to heuristic when fallbackToHeuristic=true
    cliResponseText = 'not-json-at-all';
    const fallbackResult = await importService.importCvFromFile(file, userId);
    assert.equal(fallbackResult.importMeta.parserEngine, 'heuristic');
    assert.ok(
      fallbackResult.importMeta.warnings.some((w) => w.includes('claude refinement failed')),
    );

    // When fallbackToHeuristic=false, CLI failure throws BadGatewayException
    await aiRuntime.updateConfig({ fallbackToHeuristic: false });
    cliShouldThrow = true;
    await assert.rejects(
      importService.importCvFromFile(file, userId),
      BadGatewayException,
    );

    // Works with 'agy' provider as well
    cliShouldThrow = false;
    cliResponseText = JSON.stringify({
      title: 'Ada Lovelace — Analytical Architect',
      personalDetails: { firstName: 'Ada', lastName: 'Lovelace' },
    });
    await aiRuntime.updateConfig({
      provider: 'agy',
      cliModel: 'gemini-4-neon-medium',
    });
    const agyResult = await importService.importCvFromFile(file, userId);
    assert.equal(agyResult.importMeta.parserEngine, 'agy');
    assert.equal(agyResult.importMeta.model, 'gemini-4-neon-medium');
  } finally {
    if (prevExtractor === undefined) delete process.env.CV_IMPORT_EXTRACTOR;
    else process.env.CV_IMPORT_EXTRACTOR = prevExtractor;
  }
});

test('AiImproveTextDto validates sections, modes, lengths, and nested context', async () => {
  const valid = await validationPipe.transform(
    {
      section: 'workExperience',
      text: '- Built API endpoints\n- Wrote unit tests',
      mode: 'impact',
      instruction: 'Highlight reliability',
      context: {
        jobTitle: 'Backend Engineer',
        employer: 'Acme Corp',
        targetRole: 'Staff Engineer',
      },
    },
    { type: 'body', metatype: AiImproveTextDto },
  );

  assert.equal(valid.section, 'workExperience');
  assert.equal(valid.mode, 'impact');
  assert.equal(valid.context.jobTitle, 'Backend Engineer');

  await assert.rejects(
    validationPipe.transform(
      { section: 'skills', text: 'TypeScript' },
      { type: 'body', metatype: AiImproveTextDto },
    ),
    BadRequestException,
  );

  await assert.rejects(
    validationPipe.transform(
      { section: 'summary', text: 'Hello', mode: 'magic' },
      { type: 'body', metatype: AiImproveTextDto },
    ),
    BadRequestException,
  );

  await assert.rejects(
    validationPipe.transform(
      { section: 'summary', text: '' },
      { type: 'body', metatype: AiImproveTextDto },
    ),
    BadRequestException,
  );

  await assert.rejects(
    validationPipe.transform(
      {
        section: 'summary',
        text: 'Valid summary',
        instruction: 'x'.repeat(501),
      },
      { type: 'body', metatype: AiImproveTextDto },
    ),
    BadRequestException,
  );

  await assert.rejects(
    validationPipe.transform(
      {
        section: 'education',
        text: 'Studied CS',
        context: { school: 'U'.repeat(201) },
      },
      { type: 'body', metatype: AiImproveTextDto },
    ),
    BadRequestException,
  );
});

test('parseImproveTextResponse handles fenced JSON, prose prefix, array-to-bullet coercion, and rejects unusable payloads', () => {
  const parsed = parseImproveTextResponse(
    'Here is your refined text:\n```json\n' +
      JSON.stringify({
        improvedText: ['• Built API', '**Fast** sync', '* Wrote tests'],
        rationale: 'Improved action verbs\nand formatting.',
      }) +
      '\n```\nHope this helps!',
  );

  assert.equal(parsed.improvedText, '- Built API\nFast sync\n- Wrote tests');
  assert.equal(parsed.rationale, 'Improved action verbs and formatting.');

  const stringParsed = parseImproveTextResponse(
    JSON.stringify({
      improvedText: '* __Led__ migration\n\n\n\n  • Cut latency',
    }),
  );
  assert.equal(stringParsed.improvedText, '- Led migration\n\n  - Cut latency');
  assert.equal(stringParsed.rationale, 'Refined wording for clarity and impact.');

  assert.throws(() => parseImproveTextResponse('not json at all'), BadGatewayException);
  assert.throws(
    () => parseImproveTextResponse(JSON.stringify({ improvedText: '   ', rationale: 'Empty' })),
    BadGatewayException,
  );
});

test('AiAssistantService and AiController.improveText enforce validation, support ollama/claude, and map timeouts/failures', async () => {
  const { model } = makeAppSettingModelMock({
    key: 'ai_config',
    provider: 'heuristic',
    ollamaUrl: 'http://127.0.0.1:11434',
    ollamaModel: 'qwen3:4b',
    cliModel: '',
    timeoutMs: 45000,
    fallbackToHeuristic: true,
  });

  let ollamaBehavior = 'ok';
  let cliBehavior = 'ok';
  const ollamaPrompts = [];

  const fetchImpl = async (_url, init) => {
    if (ollamaBehavior === 'timeout') {
      const err = new Error('The operation was aborted');
      err.name = 'AbortError';
      throw err;
    }
    const body = JSON.parse(init.body);
    ollamaPrompts.push(body);
    return new Response(
      JSON.stringify({
        message: {
          content: JSON.stringify({
            improvedText: '- Architected fault-tolerant ingestion APIs\n- Authored automated unit test suite',
            rationale: 'Strengthened verbs while keeping original facts.',
          }),
        },
      }),
      { status: 200 },
    );
  };

  const cliRunner = {
    detectCliBinary: async (cmd) =>
      cmd === 'claude'
        ? { found: true, binaryPath: '/usr/local/bin/claude', version: '2.1.0' }
        : { found: false },
    runCliCompletion: async () => {
      if (cliBehavior === 'malformed') {
        return 'Sure! Here are some thoughts without JSON.';
      }
      if (cliBehavior === 'timeout') {
        const err = new Error('The operation was aborted');
        err.name = 'AbortError';
        throw err;
      }
      return '```json\n{"improvedText":"Delivered resilient payment microservices.","rationale":"Concise executive summary."}\n```';
    },
  };

  const runtime = new AiRuntimeService(model, fetchImpl, cliRunner);
  const assistant = new AiAssistantService(runtime);
  const controller = new AiController(runtime, assistant);

  // Heuristic provider rejection
  await assert.rejects(
    controller.improveText({ section: 'summary', text: 'Experienced engineer.' }),
    BadRequestException,
  );

  // Switch to ollama
  await runtime.updateConfig({ provider: 'ollama', ollamaModel: 'qwen3:4b' });

  // Blank text rejection
  await assert.rejects(
    controller.improveText({ section: 'summary', text: '   \r\n  ' }),
    BadRequestException,
  );

  // Custom mode missing instruction rejection
  await assert.rejects(
    controller.improveText({
      section: 'summary',
      text: 'Experienced engineer.',
      mode: 'custom',
      instruction: '   ',
    }),
    BadRequestException,
  );

  // Successful ollama completion via controller
  const ollamaRes = await controller.improveText({
    section: 'workExperience',
    text: 'Built ingestion APIs\r\nWrote unit tests',
    mode: 'impact',
    context: { jobTitle: 'Senior Engineer', employer: 'Acme' },
  });
  assert.equal(ollamaRes.originalText, 'Built ingestion APIs\nWrote unit tests');
  assert.equal(
    ollamaRes.improvedText,
    '- Architected fault-tolerant ingestion APIs\n- Authored automated unit test suite',
  );
  assert.equal(ollamaRes.rationale, 'Strengthened verbs while keeping original facts.');
  assert.equal(ollamaRes.provider, 'ollama');
  assert.equal(ollamaRes.model, 'qwen3:4b');
  assert.equal(typeof ollamaRes.latencyMs, 'number');
  assert.equal(ollamaPrompts[0].format, 'json');
  assert.ok(ollamaPrompts[0].messages[1].content.includes('Job Title: Senior Engineer'));

  // Timeout maps to BadGatewayException with timeout message
  ollamaBehavior = 'timeout';
  await assert.rejects(
    controller.improveText({ section: 'summary', text: 'Built scalable systems.' }),
    (err) =>
      err instanceof BadGatewayException &&
      err.message.includes('AI request timed out.'),
  );

  // Switch to claude CLI
  await runtime.updateConfig({ provider: 'claude', cliModel: 'sonnet' });
  const claudeRes = await controller.improveText({
    section: 'summary',
    text: 'Worked on payment microservices.',
    mode: 'custom',
    instruction: 'Make it crisp and formal.',
  });
  assert.equal(claudeRes.provider, 'claude');
  assert.equal(claudeRes.model, 'sonnet');
  assert.equal(claudeRes.improvedText, 'Delivered resilient payment microservices.');
  assert.equal(claudeRes.rationale, 'Concise executive summary.');

  // Malformed JSON from claude maps to BadGatewayException
  cliBehavior = 'malformed';
  await assert.rejects(
    controller.improveText({ section: 'summary', text: 'Worked on payment microservices.' }),
    BadGatewayException,
  );
});

test('buildCliInvocationSpec orders flags and delivers prompts safely across all 5 CLI providers', () => {
  const prompt = 'System instructions\n\nUser prompt text';

  // agy: --output-format text precedes -p, -p is followed directly by prompt, stdinText is undefined
  const agyDefault = buildCliInvocationSpec('agy', prompt);
  assert.equal(agyDefault.stdinText, undefined);
  assert.deepEqual(agyDefault.args, [
    '--output-format',
    'text',
    '--disable-slash-commands',
    '-p',
    prompt,
  ]);
  const agyWithModel = buildCliInvocationSpec('agy', prompt, '  gemini-4-neon-medium  ');
  assert.equal(agyWithModel.stdinText, undefined);
  assert.deepEqual(agyWithModel.args, [
    '--output-format',
    'text',
    '--disable-slash-commands',
    '--model',
    'gemini-4-neon-medium',
    '-p',
    prompt,
  ]);

  // claude: -p is last arg, prompt piped via stdin
  const claudeDefault = buildCliInvocationSpec('claude', prompt);
  assert.equal(claudeDefault.stdinText, prompt);
  assert.deepEqual(claudeDefault.args, ['--output-format', 'text', '-p']);
  const claudeWithModel = buildCliInvocationSpec('claude', prompt, 'sonnet');
  assert.equal(claudeWithModel.stdinText, prompt);
  assert.deepEqual(claudeWithModel.args, ['--output-format', 'text', '--model', 'sonnet', '-p']);

  // grok: -p is last arg so optional prompt never consumes --output-format, prompt piped via stdin
  const grokDefault = buildCliInvocationSpec('grok', prompt);
  assert.equal(grokDefault.stdinText, prompt);
  assert.deepEqual(grokDefault.args, [
    '--output-format',
    'plain',
    '--no-plan',
    '--disable-web-search',
    '-p',
  ]);
  const grokWithModel = buildCliInvocationSpec('grok', prompt, 'grok-3');
  assert.equal(grokWithModel.stdinText, prompt);
  assert.deepEqual(grokWithModel.args, [
    '--output-format',
    'plain',
    '--no-plan',
    '--disable-web-search',
    '--model',
    'grok-3',
    '-p',
  ]);

  // codex: exec ... - with prompt on stdin
  const codexDefault = buildCliInvocationSpec('codex', prompt);
  assert.equal(codexDefault.stdinText, prompt);
  assert.deepEqual(codexDefault.args, ['exec', '-']);
  const codexWithModel = buildCliInvocationSpec('codex', prompt, 'o3');
  assert.equal(codexWithModel.stdinText, prompt);
  assert.deepEqual(codexWithModel.args, ['exec', '--model', 'o3', '-']);

  // gemini: --model precedes -p '' with prompt on stdin
  const geminiDefault = buildCliInvocationSpec('gemini', prompt);
  assert.equal(geminiDefault.stdinText, prompt);
  assert.deepEqual(geminiDefault.args, ['-p', '']);
  const geminiWithModel = buildCliInvocationSpec('gemini', prompt, 'gemini-2.5-pro');
  assert.equal(geminiWithModel.stdinText, prompt);
  assert.deepEqual(geminiWithModel.args, ['--model', 'gemini-2.5-pro', '-p', '']);
});
