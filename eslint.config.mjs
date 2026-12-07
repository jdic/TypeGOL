import perfectionist from 'eslint-plugin-perfectionist'
import stylistic from '@stylistic/eslint-plugin'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'
import js from '@eslint/js'

const preferArrowFunctionRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Require arrow functions instead of function declarations or expressions',
    },
    fixable: 'code',
    schema: [],
  },
  create: (context) =>
  {
    const { sourceCode } = context
    const scopeStack = []

    const enterScope = () =>
    {
      scopeStack.push({ usesDynamicBinding: false })
    }

    const markDynamicBinding = () =>
    {
      const current = scopeStack[scopeStack.length - 1]

      if (current !== undefined)
      {
        current.usesDynamicBinding = true
      }
    }

    const exitAndValidate = (node) =>
    {
      const scope = scopeStack.pop()

      if (node.generator || scope === undefined)
      {
        return
      }

      const { parent } = node

      if (node.type === 'FunctionDeclaration')
      {
        if (node.id === null)
        {
          return
        }

        const isDefaultExport = parent !== undefined && parent.type === 'ExportDefaultDeclaration'
        const funcName = node.id.name

        context.report({
          node,
          message: `Use arrow function "const ${funcName} = (...) =>" instead of "function ${funcName}".`,
          fix: scope.usesDynamicBinding || isDefaultExport
            ? null
            : (fixer) =>
            {
              const sigStartNode = node.typeParameters ?? sourceCode.getTokenAfter(
                node.id,
                (token) => token.value === '(',
              )
              const lastBeforeBody = sourceCode.getTokenBefore(node.body)

              if (sigStartNode === null || lastBeforeBody === null)
              {
                return null
              }

              const asyncPrefix = node.async ? 'async ' : ''
              const signature = sourceCode.text.slice(
                sigStartNode.range[0],
                lastBeforeBody.range[1],
              )

              return fixer.replaceTextRange(
                [node.range[0], lastBeforeBody.range[1]],
                `const ${funcName} = ${asyncPrefix}${signature} =>`,
              )
            },
        })

        return
      }

      const isClassOrObjectMethod = parent !== undefined && (
        parent.type === 'MethodDefinition'
        || (parent.type === 'Property' && (parent.method || parent.kind === 'get' || parent.kind === 'set'))
      )

      if (isClassOrObjectMethod)
      {
        return
      }

      context.report({
        node,
        message: 'Use an arrow function instead of a function expression.',
        fix: scope.usesDynamicBinding
          ? null
          : (fixer) =>
          {
            const sigStartNode = node.typeParameters ?? sourceCode.getFirstToken(
              node,
              (token) => token.value === '(',
            )
            const lastBeforeBody = sourceCode.getTokenBefore(node.body)

            if (sigStartNode === null || lastBeforeBody === null)
            {
              return null
            }

            const asyncPrefix = node.async ? 'async ' : ''
            const signature = sourceCode.text.slice(
              sigStartNode.range[0],
              lastBeforeBody.range[1],
            )

            return fixer.replaceTextRange(
              [node.range[0], lastBeforeBody.range[1]],
              `${asyncPrefix}${signature} =>`,
            )
          },
      })
    }

    return {
      'FunctionDeclaration': enterScope,
      'FunctionExpression': enterScope,
      'ArrowFunctionExpression': enterScope,
      'ArrowFunctionExpression:exit': () =>
      {
        scopeStack.pop()
      },
      'ThisExpression': markDynamicBinding,
      'Identifier[name="arguments"]': markDynamicBinding,
      'FunctionDeclaration:exit': exitAndValidate,
      'FunctionExpression:exit': exitAndValidate,
    }
  },
}

const localPlugin = {
  rules: {
    'prefer-arrow-function': preferArrowFunctionRule,
  },
}

const stylisticAndSortRules = {
  'curly': ['error', 'all'],
  'prefer-arrow-callback': ['error', { allowNamedFunctions: false, allowUnboundThis: true }],
  'local/prefer-arrow-function': 'error',
  '@stylistic/brace-style': ['error', 'allman', { allowSingleLine: false }],
  '@stylistic/indent': ['error', 2, { SwitchCase: 1 }],
  '@stylistic/quotes': ['error', 'single', { avoidEscape: true }],
  '@stylistic/semi': ['error', 'never'],
  '@stylistic/linebreak-style': ['error', 'unix'],
  '@stylistic/eol-last': ['error', 'always'],
  '@stylistic/no-trailing-spaces': 'error',
  '@stylistic/comma-dangle': ['error', 'always-multiline'],
  '@stylistic/list-style': [
    'error',
    {
      overrides: {
        '{}': {
          singleLine: {
            spacing: 'always',
          },
        },
      },
    },
  ],
  '@stylistic/arrow-parens': ['error', 'always'],
  '@stylistic/member-delimiter-style': [
    'error',
    {
      multiline: {
        delimiter: 'none',
        requireLast: false,
      },
      singleline: {
        delimiter: 'comma',
        requireLast: false,
      },
    },
  ],
  'perfectionist/sort-imports': [
    'error',
    {
      type: 'line-length',
      order: 'desc',
      groups: [],
      newlinesBetween: 'ignore',
      environment: 'bun',
    },
  ],
}

export default defineConfig(
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'node_modules/**',
    ],
  },
  {
    files: ['**/*.mjs'],
    extends: [js.configs.recommended],
    plugins: {
      '@stylistic': stylistic,
      local: localPlugin,
      perfectionist,
    },
    rules: {
      ...stylisticAndSortRules,
    },
  },
  {
    files: ['**/*.ts'],
    extends: [
      js.configs.recommended,
      ...tseslint.configs.strictTypeChecked,
      ...tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      '@stylistic': stylistic,
      local: localPlugin,
      perfectionist,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        {
          allowExpressions: false,
          allowTypedFunctionExpressions: true,
        },
      ],
      '@typescript-eslint/explicit-member-accessibility': [
        'error',
        {
          accessibility: 'explicit',
        },
      ],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        {
          prefer: 'type-imports',
          fixStyle: 'separate-type-imports',
        },
      ],
      '@typescript-eslint/consistent-type-definitions': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
        },
      ],
      ...stylisticAndSortRules,
    },
  },
)
