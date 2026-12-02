import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import react from '@vitejs/plugin-react';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'e2e',
          include: ['tests/e2e/**/*.test.js'],
          environment: 'node',
          testTimeout: 20000,
          hookTimeout: 20000,
        },
      },
      {
        test: {
          name: 'unit',
          include: ['src/**/*.test.js', 'tests/integration/**/*.test.js'],
          exclude: ['src/components/**'],
          environment: 'node',
        },
      },
      {
        plugins: [react()],
        test: {
          name: 'browser',
          include: [
            'src/components/**/*.test.{js,jsx}',
            'tests/browser/**/*.test.{js,jsx}',
          ],
          browser: {
            enabled: true,
            headless: true,
            viewport: { width: 1440, height: 900 },
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
});
