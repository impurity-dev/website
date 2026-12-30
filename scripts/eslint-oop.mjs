/**
 * The object-oriented rules of `docs/CODEQUALITY.md` and `AGENTS.md` that have a shape to match.
 * Existing breaks are a shrinking baseline (`eslint-suppressions.json`); new code fails.
 * Tests: `scripts/eslint-oop.test.ts`. Not here: "change things over the buses" (no shape).
 */

const EXEMPLAR = '`Hologram` / `HologramBatch` (docs/plan/12-instancing.md)';
const FUNCTION_TYPES = new Set(['FunctionExpression', 'ArrowFunctionExpression']);

/** The class a constructor belongs to. */
const className = (constructor) => {
    const klass = constructor.parent.parent;
    return klass.id?.name ?? 'Class';
};

const parameterName = (param) => {
    const inner = param.type === 'TSParameterProperty' ? param.parameter : param;
    const target = inner.type === 'AssignmentPattern' ? inner.left : inner;
    return { name: target.type === 'Identifier' ? target.name : undefined, target };
};

const typeName = (target) => {
    const reference = target.typeAnnotation?.typeAnnotation;
    return reference?.type === 'TSTypeReference' && reference.typeName.type === 'Identifier' ? reference.typeName.name : undefined;
};

const constructorProps = {
    meta: {
        type: 'problem',
        schema: [],
        messages: {
            shape: 'A constructor takes nothing, or one parameter `props: {{ expected }}` (a `private readonly props` is fine). Exemplar: ' + EXEMPLAR + '.'
        }
    },
    create(context) {
        return {
            "MethodDefinition[kind='constructor']"(node) {
                const params = node.value.params;
                if (params.length === 0) return;
                const expected = `${className(node)}Props`;
                const { name, target } = parameterName(params[0]);
                if (params.length === 1 && name === 'props' && typeName(target) === expected) return;
                context.report({ node, messageId: 'shape', data: { expected } });
            }
        };
    }
};

/** Whether a name in scope is a function: a `function` declaration or a `const` holding one. */
const isFunctionName = (scope, name) => {
    for (let s = scope; s; s = s.upper) {
        const variable = s.set.get(name);
        if (!variable) continue;
        return variable.defs.some((def) => def.node.type === 'FunctionDeclaration' || (def.node.type === 'VariableDeclarator' && FUNCTION_TYPES.has(def.node.init?.type)));
    }
    return false;
};

const objectOfFunctions = {
    meta: {
        type: 'problem',
        schema: [],
        messages: {
            shape:
                'A thing with ways to act on it is a class, not an exported function returning an object of functions. Write a class with those as methods. Exemplar: ' +
                EXEMPLAR +
                '.'
        }
    },
    create(context) {
        const source = context.sourceCode;
        // two or more: one callback in a record of data (`dirView` of a layout) is a hook, not a thing to act on
        const hasFunction = (object, scope) =>
            object.properties.filter((property) => {
                if (property.type !== 'Property') return false;
                if (property.method || property.kind !== 'init') return true;
                if (FUNCTION_TYPES.has(property.value.type)) return true;
                return property.value.type === 'Identifier' && isFunctionName(scope, property.value.name);
            }).length >= 2;
        const returned = (fn) => {
            if (fn.body.type !== 'BlockStatement') return [fn.body];
            const found = [];
            const walk = (node) => {
                if (!node || typeof node.type !== 'string') return;
                if (node.type === 'ReturnStatement' && node.argument) found.push(node.argument);
                if (node !== fn.body && (node.type.endsWith('Function') || node.type.endsWith('FunctionExpression') || node.type === 'ClassBody')) return;
                for (const key of Object.keys(node)) {
                    if (key === 'parent') continue;
                    const child = node[key];
                    if (Array.isArray(child)) child.forEach(walk);
                    else if (child && typeof child === 'object') walk(child);
                }
            };
            walk(fn.body);
            return found;
        };
        const check = (fn) => {
            // a table keyed by name is data, not a thing with ways to act on it (CODEQUALITY.md)
            const declared = fn.returnType?.typeAnnotation;
            if (declared?.type === 'TSTypeReference' && declared.typeName.name === 'Record') return;
            const scope = source.getScope(fn.body);
            for (const value of returned(fn)) {
                const object = value.type === 'TSAsExpression' || value.type === 'TSSatisfiesExpression' ? value.expression : value;
                if (object.type === 'ObjectExpression' && hasFunction(object, scope)) context.report({ node: fn, messageId: 'shape' });
            }
        };
        return {
            'ExportNamedDeclaration > FunctionDeclaration': check,
            'ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > ArrowFunctionExpression': check,
            'ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > FunctionExpression': check,
            'ExportDefaultDeclaration > FunctionDeclaration': check
        };
    }
};

const returnsVoid = (type) => type.type === 'TSVoidKeyword' || type.type === 'TSUndefinedKeyword' || type.type === 'TSNeverKeyword';

/** The function types a property type holds directly (`() => T`, `(() => T) | undefined`). */
const functionTypes = (type) => {
    if (!type) return [];
    if (type.type === 'TSFunctionType') return [type];
    if (type.type === 'TSUnionType') return type.types.flatMap(functionTypes);
    return [];
};

const closureProps = {
    meta: {
        type: 'problem',
        schema: [],
        messages: {
            shape: 'A property of `{{ owner }}` is a function returning a value: a service is a member of an object passed in, not a closure. A callback that returns `void` (`onLap`) is fine.'
        }
    },
    create(context) {
        const report = (node, owner) => context.report({ node, messageId: 'shape', data: { owner } });
        const check = (owner, members) => {
            for (const member of members) {
                if (member.type === 'TSMethodSignature') {
                    const result = member.returnType?.typeAnnotation;
                    if (result && !returnsVoid(result)) report(member, owner);
                } else if (member.type === 'TSPropertySignature') {
                    const result = functionTypes(member.typeAnnotation?.typeAnnotation).find((fn) => fn.returnType && !returnsVoid(fn.returnType.typeAnnotation));
                    if (result) report(member, owner);
                }
            }
        };
        return {
            'TSInterfaceDeclaration[id.name=/Props$/]'(node) {
                check(node.id.name, node.body.body);
            },
            'TSTypeAliasDeclaration[id.name=/Props$/]'(node) {
                if (node.typeAnnotation.type === 'TSTypeLiteral') check(node.id.name, node.typeAnnotation.members);
            }
        };
    }
};

export default {
    meta: { name: 'eslint-oop' },
    rules: { 'constructor-props': constructorProps, 'no-object-of-functions': objectOfFunctions, 'no-closure-props': closureProps }
};
