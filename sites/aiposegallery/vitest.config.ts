import path from 'node:path';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig(async () => ({
  resolve: { alias: { '~': path.join(import.meta.dirname, 'src') } },
  plugins: [cloudflareTest({
    wrangler: { configPath: './wrangler.test.jsonc' },
    miniflare: { bindings: { TEST_MIGRATIONS: await readD1Migrations(path.join(import.meta.dirname, 'migrations')) } },
  })],
  test: { include: ['test/**/*.test.ts'], setupFiles: ['./test/setup.ts'] },
}));
