import { readFileSync } from "node:fs";
import ts from "typescript";

// Exercise the real TypeScript modules with dependency boundaries replaced;
// CommonJS transpilation avoids Next's runtime and webpack alias requirements.
export function loadActionModule(path, dependencies) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  const require = (name) => {
    if (!(name in dependencies)) throw new Error(`Unexpected dependency: ${name}`);
    return dependencies[name];
  };
  new Function("require", "exports", outputText)(require, exports);
  return exports;
}
