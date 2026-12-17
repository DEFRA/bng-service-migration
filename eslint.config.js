/*
 * CDP Migration
 * New file: ESLint 9 config with neostandard, replacing standard and .eslintrc.tests.cjs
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
    plugins: { jest },
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname
      }
    },
    rules: {
      'no-restricted-syntax': ['error', {
        // An async callback passed to jest.isolateModules, inside a test that does not use done.
        // isolateModules does not wait for the callback, so the test passes before its checks run.
        selector: ":matches(CallExpression[callee.name='it'], CallExpression[callee.name='test']) > :function[params.length=0] CallExpression[callee.object.name='jest'][callee.property.name='isolateModules'] > :function[async=true]",
        message: 'jest.isolateModules does not wait for an async callback, so this test passes before its checks run. Use `await jest.isolateModulesAsync(async () => { ... })` instead.'
      }]
    }
  }
]
