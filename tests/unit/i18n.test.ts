// Every English string used with t()/tx()/tp() must have a Polish translation,
// plurals need three forms, and placeholders like {0} or {n} must survive translation.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript5';
import { pl } from '../../src/lib/i18n/pl';

const ROOT = join(import.meta.dirname, '../../src');
const files = (d: string): string[] =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? (n === 'i18n' ? [] : files(p)) : /\.tsx?$/.test(n) ? [p] : [];
  });

const keys = new Map<string, { at: string; plural: boolean }>();
for (const f of files(ROOT)) {
  const src = readFileSync(f, 'utf8');
  const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const visit = (n: ts.Node) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && ['t', 'tx', 'tp'].includes(n.expression.text)) {
      const at = `${f.slice(ROOT.length + 1)}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1}`;
      const a = n.arguments;
      if (n.expression.text === 'tp') {
        if (a[1] && a[2] && ts.isStringLiteral(a[1]) && ts.isStringLiteral(a[2])) keys.set(`${a[1].text}|${a[2].text}`, { at, plural: true });
      } else {
        const lits: string[] = [];
        const collect = (e: ts.Expression | undefined): void => {
          if (!e) return;
          if (ts.isParenthesizedExpression(e)) return collect(e.expression);
          if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) lits.push(e.text);
          else if (ts.isConditionalExpression(e)) (collect(e.whenTrue), collect(e.whenFalse));
        };
        collect(a[0]);
        for (const l of lits) keys.set(l, { at, plural: false });
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}

const holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
const problems: string[] = [];
for (const [key, { at, plural }] of keys) {
  const v = pl[key];
  if (v === undefined) problems.push(`missing: ${JSON.stringify(key)} (${at})`);
  else if (plural) {
    if (!Array.isArray(v) || v.length < 3) problems.push(`plural needs [one, few, many]: ${JSON.stringify(key)} (${at})`);
    else {
      const [one, other] = key.split('|');
      for (const f of v) if (holes(f) !== holes(other) && holes(f) !== holes(one)) problems.push(`placeholders differ: ${JSON.stringify(key)} → ${JSON.stringify(f)}`);
    }
  } else if (typeof v !== 'string') problems.push(`should be a string: ${JSON.stringify(key)}`);
  else if (holes(v) !== holes(key)) problems.push(`placeholders differ: ${JSON.stringify(key)} → ${JSON.stringify(v)}`);
}
if (problems.length) console.log(problems.join('\n'));
assert.equal(problems.length, 0, `${problems.length} translation problem(s)`);
console.log(`All ${keys.size} strings have Polish translations.`);
