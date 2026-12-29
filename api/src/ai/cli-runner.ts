import { execFile as execFileCallback, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import type {
  CliAiProviderId,
  CliBinaryInfo,
  CliCompletionInput,
  CliModelProbeResult,
  CliRunner,
  DetectedAiModel,
} from './ai.types';

const execFile = promisify(execFileCallback);

const DETECT_TIMEOUT_MS = 2000;
const VERSION_TIMEOUT_MS = 2500;
const AGY_MODELS_TIMEOUT_MS = 12_000;
const GROK_MODELS_TIMEOUT_MS = 6_000;
const MAX_OUTPUT_BYTES = 2 * 1024 * 1024;
const WINDOWS_SCRIPT_EXT = /\.(cmd|bat)$/i;
const WINDOWS_EXECUTABLE_EXT = /\.(exe|cmd|bat)$/i;
const AUTH_ERROR_REGEX = /not authenticated|login required|sign in/i;

export interface CliInvocationSpec {
  args: string[];
  stdinText?: string;
}

export function buildCliInvocationSpec(
  provider: CliAiProviderId,
  prompt: string,
  model?: string,
): CliInvocationSpec {
  const cleanModel = model?.trim() || undefined;
  switch (provider) {
    case 'agy':
      // agy uses Go flag.String: -p requires the prompt argument directly (stdin is ignored).
      return {
        args: [
          '--output-format',
          'text',
          '--disable-slash-commands',
          ...(cleanModel ? ['--model', cleanModel] : []),
          '-p',
          prompt,
        ],
      };
    case 'claude':
      // Place -p last so it never consumes another flag, and pipe prompt via stdin.
      return {
        args: [
          '--output-format',
          'text',
          ...(cleanModel ? ['--model', cleanModel] : []),
          '-p',
        ],
        stdinText: prompt,
      };
    case 'grok':
      // Place -p last so optional [<PROMPT>] never consumes --output-format; pipe via stdin.
      return {
        args: [
          '--output-format',
          'plain',
          '--no-plan',
          '--disable-web-search',
          ...(cleanModel ? ['--model', cleanModel] : []),
          '-p',
        ],
        stdinText: prompt,
      };
    case 'codex':
      return {
        args: ['exec', ...(cleanModel ? ['--model', cleanModel] : []), '-'],
        stdinText: prompt,
      };
    case 'gemini':
      return {
        args: [...(cleanModel ? ['--model', cleanModel] : []), '-p', ''],
        stdinText: prompt,
      };
  }
}

function spawnInvocation(binaryPath: string, args: string[]): {
  command: string;
  args: string[];
} {
  if (process.platform === 'win32' && WINDOWS_SCRIPT_EXT.test(binaryPath)) {
    return {
      command: 'cmd.exe',
      args: ['/d', '/s', '/c', binaryPath, ...args],
    };
  }
  return { command: binaryPath, args };
}

function firstNonEmptyLine(text: string | undefined, maxLen = 120): string | undefined {
  if (!text) return undefined;
  const line = text
    .split(/\r?\n/)
    .map((entry) => entry.trim())
    .find(Boolean);
  return line ? line.slice(0, maxLen) : undefined;
}

export async function detectCliBinary(command: string): Promise<CliBinaryInfo> {
  if (!/^[a-zA-Z0-9_-]+$/.test(command)) {
    return { found: false };
  }

  const locator = process.platform === 'win32' ? 'where.exe' : 'which';
  let candidates: string[] = [];

  try {
    const { stdout } = await execFile(locator, [command], {
      shell: false,
      timeout: DETECT_TIMEOUT_MS,
      windowsHide: true,
    });
    candidates = stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  } catch {
    return { found: false };
  }

  if (candidates.length === 0) {
    return { found: false };
  }

  const binaryPath =
    process.platform === 'win32'
      ? (candidates.find((item) => WINDOWS_EXECUTABLE_EXT.test(item)) ?? candidates[0])
      : candidates[0];

  let version: string | undefined;
  try {
    const inv = spawnInvocation(binaryPath, ['--version']);
    const { stdout, stderr } = await execFile(inv.command, inv.args, {
      shell: false,
      timeout: VERSION_TIMEOUT_MS,
      windowsHide: true,
    });
    version = firstNonEmptyLine(stdout) ?? firstNonEmptyLine(stderr);
  } catch {
    version = undefined;
  }

  return {
    found: true,
    binaryPath,
    version,
  };
}

async function execModelsOutput(
  binaryPath: string,
  timeoutMs: number,
): Promise<string> {
  const inv = spawnInvocation(binaryPath, ['models']);
  try {
    const { stdout, stderr } = await execFile(inv.command, inv.args, {
      shell: false,
      timeout: timeoutMs,
      windowsHide: true,
    });
    return `${stdout ?? ''}\n${stderr ?? ''}`;
  } catch (error) {
    const err = error as { stdout?: string; stderr?: string; message?: string };
    return `${err.stdout ?? ''}\n${err.stderr ?? ''}\n${err.message ?? ''}`;
  }
}

export function parseAgyModelsOutput(combined: string): CliModelProbeResult {
  const needsAuth = AUTH_ERROR_REGEX.test(combined);
  const models: DetectedAiModel[] = [];

  for (const rawLine of combined.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || /^fetching available models/i.test(line)) continue;
    const match = /^([a-zA-Z0-9._:-]+)\t(.+)$/.exec(line);
    if (match) {
      models.push({
        name: match[1].trim(),
        label: match[2].trim(),
      });
    }
  }

  return { authenticated: !needsAuth, models };
}

export function parseGrokModelsOutput(combined: string): CliModelProbeResult {
  const needsAuth = AUTH_ERROR_REGEX.test(combined);
  const models: DetectedAiModel[] = [];

  for (const rawLine of combined.split(/\r?\n/)) {
    const match = /^\s*[*-]\s+([a-zA-Z0-9._:-]+)/.exec(rawLine);
    if (match) {
      models.push({ name: match[1].trim() });
    }
  }

  return { authenticated: !needsAuth, models };
}

export async function probeCliModels(
  provider: CliAiProviderId,
  binaryPath: string,
): Promise<CliModelProbeResult> {
  if (provider === 'claude') {
    return {
      authenticated: true,
      models: [
        { name: 'sonnet', label: 'Claude Sonnet' },
        { name: 'haiku', label: 'Claude Haiku' },
        { name: 'opus', label: 'Claude Opus' },
      ],
    };
  }

  if (provider === 'codex' || provider === 'gemini') {
    return { authenticated: true, models: [] };
  }

  if (provider === 'agy') {
    const combined = await execModelsOutput(binaryPath, AGY_MODELS_TIMEOUT_MS);
    return parseAgyModelsOutput(combined);
  }

  if (provider === 'grok') {
    const combined = await execModelsOutput(binaryPath, GROK_MODELS_TIMEOUT_MS);
    return parseGrokModelsOutput(combined);
  }

  return { authenticated: true, models: [] };
}

export async function runCliCompletion(input: CliCompletionInput): Promise<string> {
  const combinedPrompt = [input.systemPrompt.trim(), input.userPrompt.trim()]
    .filter(Boolean)
    .join('\n\n');
  const spec = buildCliInvocationSpec(input.provider, combinedPrompt, input.model);
  const inv = spawnInvocation(input.binaryPath, spec.args);

  return new Promise<string>((resolve, reject) => {
    let settled = false;
    let timedOut = false;
    let stdoutBytes = 0;
    let stderrBytes = 0;
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];

    const child = spawn(inv.command, inv.args, {
      shell: false,
      windowsHide: true,
      stdio: [
        spec.stdinText !== undefined ? 'pipe' : 'ignore',
        'pipe',
        'pipe',
      ] as ['pipe' | 'ignore', 'pipe', 'pipe'],
    });

    const finish = (err?: Error, value?: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) reject(err);
      else resolve(value ?? '');
    };

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
      finish(new Error(`${input.provider} CLI timed out after ${input.timeoutMs}ms.`));
    }, input.timeoutMs);

    child.stdout?.on('data', (chunk: Buffer) => {
      if (stdoutBytes >= MAX_OUTPUT_BYTES) return;
      const slice =
        stdoutBytes + chunk.length > MAX_OUTPUT_BYTES
          ? chunk.subarray(0, MAX_OUTPUT_BYTES - stdoutBytes)
          : chunk;
      stdoutBytes += slice.length;
      stdoutChunks.push(slice);
    });

    child.stderr?.on('data', (chunk: Buffer) => {
      if (stderrBytes >= MAX_OUTPUT_BYTES) return;
      const slice =
        stderrBytes + chunk.length > MAX_OUTPUT_BYTES
          ? chunk.subarray(0, MAX_OUTPUT_BYTES - stderrBytes)
          : chunk;
      stderrBytes += slice.length;
      stderrChunks.push(slice);
    });

    child.on('error', (error) => {
      finish(new Error(`Failed to start ${input.provider} CLI: ${error.message}`));
    });

    child.on('close', (code) => {
      if (timedOut) return;
      const stdoutText = Buffer.concat(stdoutChunks).toString('utf8').trim();
      const stderrText = Buffer.concat(stderrChunks).toString('utf8').trim();

      if (code !== 0) {
        const snippet = firstNonEmptyLine(stderrText, 240) ?? firstNonEmptyLine(stdoutText, 240);
        finish(
          new Error(
            snippet
              ? `${input.provider} CLI exited with code ${code}: ${snippet}`
              : `${input.provider} CLI exited with code ${code}.`,
          ),
        );
        return;
      }

      if (!stdoutText) {
        finish(new Error(`${input.provider} CLI returned an empty response.`));
        return;
      }

      finish(undefined, stdoutText);
    });

    if (spec.stdinText !== undefined && child.stdin) {
      child.stdin.on('error', () => {
        // Ignore EPIPE if process exits before reading all stdin; close handler reports exit code.
      });
      child.stdin.write(spec.stdinText, 'utf8');
      child.stdin.end();
    }
  });
}

export const defaultCliRunner: CliRunner = {
  detectCliBinary,
  probeCliModels,
  runCliCompletion,
};
