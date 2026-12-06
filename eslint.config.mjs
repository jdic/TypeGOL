import perfectionist from 'eslint-plugin-perfectionist'
import stylistic from '@stylistic/eslint-plugin'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'
import js from '@eslint/js'

const stylisticAndSortRules = {
    'curly': ['error', 'all'],
    '@stylistic/brace-style': ['error', 'allman', { allowSingleLine: false }],
    '@stylistic/indent': ['error', 4, { SwitchCase: 1 }],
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
