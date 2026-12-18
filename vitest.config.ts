import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

// Backend tests run inside workerd with isolated local D1 storage; migrations are applied in setup.
export default defineConfig(async () => {
  const migrations = await readD1Migrations('backend/migrations');
  return {
    plugins: [
      cloudflareTest({
        main: './backend/src/index.ts',
        wrangler: { configPath: './wrangler.jsonc' },
        miniflare: {
          // Test-only fixture values; not real credentials.
          bindings: {
            TEST_MIGRATIONS: migrations,
            APP_ENV: 'development',
            APP_PASSWORD: 'vitest-fixture-password',
            USDA_API_KEY: 'vitest-fixture-usda-key',
          },
        },
      }),
    ],
    test: {
      include: ['backend/test/**/*.test.ts'],
      setupFiles: ['backend/test/apply-migrations.ts'],
    },
  };
});
