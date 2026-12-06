const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const projectRoot = process.cwd();
const sourceRoot = path.join(projectRoot, 'src');
const sourceExtensions = ['.ts', '.tsx', '.js', '.jsx'];

function listSourceFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return listSourceFiles(entryPath);
    if (
      entry.isFile() &&
      sourceExtensions.includes(path.extname(entry.name)) &&
      !entry.name.endsWith('.d.ts')
    ) {
      return [path.resolve(entryPath)];
    }
    return [];
  });
}

function resolveSourceImport(fromFile, specifier) {
  if (!specifier.startsWith('.')) return undefined;

  const basePath = path.resolve(path.dirname(fromFile), specifier);
  const candidates = [
    basePath,
    ...sourceExtensions.map(extension => `${basePath}${extension}`),
    ...sourceExtensions.map(extension => path.join(basePath, `index${extension}`)),
  ];
  return candidates.find(
    candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile(),
  );
}

function getDependencies(filePath) {
  const source = ts.createSourceFile(
    filePath,
    fs.readFileSync(filePath, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const dependencies = [];

  const visit = node => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const resolved = resolveSourceImport(filePath, node.moduleSpecifier.text);
      if (resolved) dependencies.push(resolved);
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      const resolved = resolveSourceImport(filePath, node.arguments[0].text);
      if (resolved) dependencies.push(resolved);
    }
    ts.forEachChild(node, visit);
  };

  visit(source);
  return dependencies;
}

const sourceFiles = listSourceFiles(sourceRoot);
const sourceFileSet = new Set(sourceFiles);
const dependencyGraph = new Map(
  sourceFiles.map(filePath => [
    filePath,
    getDependencies(filePath).filter(dependency => sourceFileSet.has(dependency)),
  ]),
);

function displayPath(filePath) {
  return path.relative(projectRoot, filePath).split(path.sep).join('/');
}

function findCycles() {
  const visiting = new Set();
  const visited = new Set();
  const cycles = new Set();

  const visit = (filePath, stack) => {
    if (visiting.has(filePath)) {
      const cycleStart = stack.indexOf(filePath);
      cycles.add(
        [...stack.slice(cycleStart), filePath].map(displayPath).join(' -> '),
      );
      return;
    }
    if (visited.has(filePath)) return;

    visiting.add(filePath);
    for (const dependency of dependencyGraph.get(filePath) ?? []) {
      visit(dependency, [...stack, filePath]);
    }
    visiting.delete(filePath);
    visited.add(filePath);
  };

  for (const filePath of sourceFiles) visit(filePath, []);
  return [...cycles];
}

function findBoundaryViolations() {
  const violations = [];

  for (const [source, dependencies] of dependencyGraph) {
    const sourceParts = path.relative(sourceRoot, source).split(path.sep);
    for (const dependency of dependencies) {
      const dependencyParts = path.relative(sourceRoot, dependency).split(path.sep);
      const isFeatureSource = sourceParts[0] === 'features';
      const isFeatureDependency = dependencyParts[0] === 'features';

      if (sourceParts[0] === 'shared' && isFeatureDependency) {
        violations.push(`${displayPath(source)} imports ${displayPath(dependency)}`);
      } else if (
        isFeatureSource &&
        isFeatureDependency &&
        sourceParts[1] !== dependencyParts[1]
      ) {
        violations.push(`${displayPath(source)} imports ${displayPath(dependency)}`);
      }
    }
  }

  return violations;
}

const boundaryViolations = findBoundaryViolations();
const cycles = findCycles();

if (boundaryViolations.length || cycles.length) {
  for (const violation of boundaryViolations) {
    console.error(`Dependency boundary violation: ${violation}`);
  }
  for (const cycle of cycles) console.error(`Circular dependency: ${cycle}`);
  process.exitCode = 1;
} else {
  console.log(
    `Architecture checks passed: ${sourceFiles.length} source modules; no forbidden dependencies or cycles.`,
  );
}
