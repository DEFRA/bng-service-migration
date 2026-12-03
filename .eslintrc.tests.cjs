// Extra lint checks for test files, run by `npm run lint` after standard.
// standard does not accept custom rules, so these run as a separate ESLint pass.
module.exports = {
  root: true,
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module'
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
