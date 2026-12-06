import ts from "typescript";

/**
 * the rules of code for the files of a page: no long dash and no address to the reader in any file; in a scene
 * file also no timer, no value kept from an earlier frame, and no tuning number in the body of a function
 */
const LONG_DASH = /[–—]/;
const ADDRESS = /(^|[^\p{L}])(you|we|вы|мы)([^\p{L}]|$)/iu;
const TIMERS = new Set(["setTimeout", "setInterval", "requestAnimationFrame"]);
const KEPT = /^(prev|previous|last|was)([A-Z_]|$)/;
// the numbers a body may use without naming them
const PLAIN = new Set([0, 1, 2]);

export type Kind = "scene" | "story" | "route";

function lineOf(file: ts.SourceFile, node: ts.Node): number {
  return file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1;
}

const inBody = (node: ts.Node): boolean => {
  for (let up = node.parent; up; up = up.parent) if (ts.isFunctionLike(up)) return true;
  return false;
};

export function ruleProblems(name: string, text: string, kind: Kind): string[] {
  const out: string[] = [];
  const file = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, name.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  text.split("\n").forEach((line, i) => {
    if (LONG_DASH.test(line)) out.push(`${name} line ${i + 1}: a long dash`);
  });
  const visit = (node: ts.Node) => {
    const words = ts.isStringLiteralLike(node) ? node.text : ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) ? node.text : ts.isJsxText(node) ? node.text : null;
    if (words !== null && ADDRESS.test(words)) out.push(`${name} line ${lineOf(file, node)}: the text addresses the reader`);
    if (kind === "scene") {
      if (ts.isIdentifier(node) && TIMERS.has(node.text)) out.push(`${name} line ${lineOf(file, node)}: a timer, ${node.text}`);
      if (ts.isPropertyAccessExpression(node) && /^(performance\.now|Date\.now)$/.test(node.getText(file))) out.push(`${name} line ${lineOf(file, node)}: the clock is read, ${node.getText(file)}`);
      if (ts.isVariableDeclarationList(node) && !(node.flags & ts.NodeFlags.Const) && ts.isSourceFile(node.parent?.parent ?? node)) out.push(`${name} line ${lineOf(file, node)}: a value kept between frames, a module-level let`);
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && KEPT.test(node.name.text)) out.push(`${name} line ${lineOf(file, node)}: a value kept from before, ${node.name.text}`);
      if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier) && node.moduleSpecifier.text.endsWith("/hold")) out.push(`${name} line ${lineOf(file, node)}: the holding of values is the engine's`);
      if (ts.isNumericLiteral(node) && inBody(node) && !PLAIN.has(Number(node.text))) out.push(`${name} line ${lineOf(file, node)}: a tuning number ${node.text} in a function body`);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return out;
}
