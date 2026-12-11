import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(import.meta.dirname, '..', 'src');
const violations = [];

const hexPattern = /#[0-9a-fA-F]{3,8}\b/g;
const nativeDialogPattern = /\bwindow\.(alert|confirm|prompt)\s*\(/g;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
    } else if (entry.isFile() && entry.name.endsWith('.tsx')) {
      checkFile(fullPath);
    }
  }
}

function checkFile(filePath) {
  const relPath = path.relative(process.cwd(), filePath).replaceAll('\\', '/');
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);

  lines.forEach((line, index) => {
    const lineNumber = index + 1;

    nativeDialogPattern.lastIndex = 0;
    const dialogMatch = nativeDialogPattern.exec(line);
    if (dialogMatch) {
      violations.push(
        `${relPath}:${lineNumber}: Forbidden native dialog "${dialogMatch[0].trim()}". Use ModalDialog or ConfirmDialog from @/ui.`,
      );
    }

    hexPattern.lastIndex = 0;
    let hexMatch;
    while ((hexMatch = hexPattern.exec(line)) !== null) {
      // Ignore fragment links like href="/#templates" or "/foo#bar"
      const before = line.slice(0, hexMatch.index);
      if (/href=["'`][^"'`]*$/.test(before)) {
        continue;
      }
      violations.push(
        `${relPath}:${lineNumber}: Raw hex literal "${hexMatch[0]}" in TSX. Use Tailwind design tokens from tailwind.config.cjs.`,
      );
    }
  });
}

walk(rootDir);

if (violations.length > 0) {
  console.error('UI guardrail violations found:');
  for (const issue of violations) {
    console.error(`  - ${issue}`);
  }
  process.exitCode = 1;
} else {
  console.log('UI guardrails passed (0 native dialogs, 0 raw hex literals in src/**/*.tsx).');
}
