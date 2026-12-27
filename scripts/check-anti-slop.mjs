import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function collectFiles(dir, matcher) {
  const fullDir = path.join(ROOT, dir);
  if (!fs.existsSync(fullDir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(rel, matcher));
    } else if (!matcher || matcher(entry.name)) {
      results.push(rel);
    }
  }
  return results;
}

const targets = [
  ...(fs.existsSync(path.join(ROOT, "index.html")) ? ["index.html"] : []),
  ...collectFiles("src/components/paid-webinar"),
  ...collectFiles("src/components/webinar"),
  ...collectFiles("src/routes", (name) => /^webinar.*\.tsx$/.test(name)),
];

const errors = [];
const warnings = [];

for (const rel of targets) {
  const full = path.join(ROOT, rel);
  const raw = fs.readFileSync(full, "utf8");
  const isCss = rel.endsWith(".css");
  const lines = raw.split(/\r?\n/);

  let inBlockComment = false;
  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const rawLine = lines[i];

    // Skip single-line and multi-line comments
    let line = rawLine;
    if (inBlockComment) {
      const closeIdx = line.indexOf("*/");
      if (closeIdx === -1) continue;
      line = line.slice(closeIdx + 2);
      inBlockComment = false;
    }
    line = line.replace(/\/\*[\s\S]*?\*\//g, "");
    const openBlock = line.indexOf("/*");
    if (openBlock !== -1) {
      line = line.slice(0, openBlock);
      inBlockComment = true;
    }
    if (!isCss) {
      const slashIdx = line.indexOf("//");
      if (slashIdx !== -1 && !/https?:\/\//.test(line.slice(Math.max(0, slashIdx - 6), slashIdx + 2))) {
        line = line.slice(0, slashIdx);
      }
    }
    const trimmed = line.trim();
    if (!trimmed) continue;

    // 1. Em-dashes or en-dashes in JSX/meta copy (ignore pure CSS comments)
    if (!isCss && (/[\u2014\u2013]/.test(line))) {
      errors.push(`${rel}:${lineNum}: Disallowed em-dash or en-dash in visible copy/meta`);
    }

    // 2. Spaced hyphen prose (` - `) in string literals or JSX prose (skip JS {expressions})
    if (!isCss) {
      const quoteHyphen = /(["'`])[^"'`\n]*\s-\s[^"'`\n]*\1/.test(line);
      const jsxProseOnly = line.replace(/\{[^}]*\}/g, "");
      const jsxHyphen = />[^<\n]*\s-\s[^<\n]*</.test(jsxProseOnly);
      if (quoteHyphen || jsxHyphen) {
        errors.push(`${rel}:${lineNum}: Disallowed spaced hyphen (" - ") in copy`);
      }
    }

    // 3. `Missed Day 1` in Paid Day 2 files
    const isPaidFile = rel.includes("paid-webinar") || rel.includes("paid.tsx");
    if (isPaidFile && /missed day 1/i.test(line)) {
      errors.push(`${rel}:${lineNum}: Disallowed "Missed Day 1" copy in Paid Day 2 file`);
    }

    // 4. Harsh pure-black utility bloat or pink/magenta/neon classes (ignore mask-image)
    const withoutMask = line.replace(/mask-image\s*:[^;]+;/g, "");
    if (
      /\bbg-black\b|#000000\b|(?:^|[^0-9a-fA-F])#000(?![0-9a-fA-F])/i.test(withoutMask) ||
      /\b(?:bg-pink-|from-pink-|to-pink-|bg-fuchsia-|bg-lime-)|magenta|#fde6|#e9e8fd/i.test(
        withoutMask,
      )
    ) {
      errors.push(`${rel}:${lineNum}: Disallowed pure-black (#000/bg-black) or pink/magenta/neon style`);
    }

    // 5. Low-contrast white text on solid #F97316 pill/badge
    if (
      /(?:badge|pill|stepPill)/i.test(line) &&
      /bg-\[#f97316\]|var\(--pw-orange\)|#f97316/i.test(line) &&
      /text-white|#fff\b|#ffffff\b/i.test(line)
    ) {
      warnings.push(
        `${rel}:${lineNum}: Verify contrast on #F97316 badge/pill (prefer #111827 text instead of white)`,
      );
    }

    // 6. Unclosed parentheses inside quoted string literals
    if (!isCss) {
      const quoteMatches = line.matchAll(/(["'])(?:(?!\1|\\).|\\.)*\1/g);
      for (const m of quoteMatches) {
        const str = m[0].slice(1, -1);
        let depth = 0;
        let unbalanced = false;
        for (const ch of str) {
          if (ch === "(") depth++;
          else if (ch === ")") {
            depth--;
            if (depth < 0) {
              unbalanced = true;
              break;
            }
          }
        }
        if (depth !== 0 || unbalanced) {
          errors.push(`${rel}:${lineNum}: Unclosed parenthesis in string literal (${m[0]})`);
        }
      }
    }
  }
}

for (const w of warnings) {
  console.warn(`WARN  ${w}`);
}

if (errors.length > 0) {
  for (const e of errors) {
    console.error(`ERROR ${e}`);
  }
  console.error(`\ncheck-anti-slop failed with ${errors.length} error(s).`);
  process.exit(1);
}

console.log(`check-anti-slop passed (${targets.length} files scanned, ${warnings.length} warning(s)).`);
