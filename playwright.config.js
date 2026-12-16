import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
    testDir: './test/e2e',
    testMatch: '**/*.e2e.js',
    snapshotPathTemplate: '{testDir}/__snapshots__/{testFileName}/{arg}{ext}',
    fullyParallel: true,
    reporter: 'list',
    use: {
        viewport: { width: 1000, height: 700 }
    },
    projects: [
        { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1000, height: 700 } } },
        { name: 'webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1000, height: 700 } } }
    ]
});
