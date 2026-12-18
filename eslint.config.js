/*
 * CDP Migration
 * New file: ESLint 9 config with neostandard and type-aware rules for tests,
 *   replacing standard and .eslintrc.tests.cjs
 */

import neostandard, { resolveIgnoresFromGitignore } from 'neostandard'
import jest from 'eslint-plugin-jest'
import tseslint from 'typescript-eslint'

const testFiles = ['**/__tests__/**/*.js', '**/.jest/**/*.js']

export default [
  ...neostandard({
    env: ['node', 'jest'],
    ignores: [
      ...resolveIgnoresFromGitignore(),
      '**/dist/*.js',
      '**/public/build/js/*.js',
      'packages/api/webpack.config.cjs',
      '.husky'
    ],
    noJsx: true,
    noStyle: true
  }),
  {
    files: testFiles,
    ...jest.configs['flat/recommended']
  },
  {
    files: testFiles,
    plugins: { '@typescript-eslint': tseslint.plugin },
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname
      }
    },
    rules: {
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/await-thenable': 'error',
      // Not in Jest's recommended rules
      'jest/no-test-return-statement': 'error',
      // Only warnings in Jest's recommended rules, and lint doesn't fail on warnings
      'jest/no-disabled-tests': 'error',
      'jest/no-commented-out-tests': 'error',
      // Most describe names are route constants, which the rule can't tell are strings
      'jest/valid-title': ['error', { ignoreTypeOfDescribeName: true }],
      // Test helpers that call expect themselves, which the rule can't see. Listed by
      // name: a pattern such as expect* would also count calls like expectedResult.toString()
      'jest/expect-expect': ['error', {
        assertFunctionNames: [
          'expect',
          'expectGetRequest',
          'expectPostRequest',
          'expectFileUpload',
          'expectMetricFileProcessed',
          'expectDeveloperMetricFileProcessed',
          'expectCreditsMetricFileProcessed',
          'expectPurchaseOrderAccepted'
        ]
      }]
    }
  }
]
