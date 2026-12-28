module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/test/**/*.spec.ts'],
  moduleNameMapper: {
    '^@wrapscrap/config$': '<rootDir>/../../packages/config/src/index.ts',
    '^@wrapscrap/shared-types$': '<rootDir>/../../packages/shared-types/src/index.ts',
    '^@wrapscrap/validation$': '<rootDir>/../../packages/validation/src/index.ts',
  },
};
