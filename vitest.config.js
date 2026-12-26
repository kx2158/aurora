import { resolve } from 'node:path';

import { defineConfig } from 'vitest/config';

import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';

export default defineConfig({
    plugins: [vue(), vueJsx()],
    define: {
        NIGHTLY: JSON.stringify(false),
        WINDOWS: JSON.stringify(true),
        LINUX: JSON.stringify(false)
    },
    test: {
        // the first test of a file waits for its imports, which takes a while on a small build machine
        testTimeout: 30000,
        hookTimeout: 30000,
        globals: true,
        environment: 'jsdom',
        setupFiles: ['./vitest.setup.js'],
        include: ['src/**/*.{test,spec}.js'],
        coverage: {
            reporter: ['text', 'text-summary'],
            exclude: [
                'src/public/**',
                'src/vr/**',
                'src/types/**',
                'src/styles/**',
                'src/localization/**',
                'src/lib/**/!(*.test).js',
                'src/components/ui/**/*.vue',
                'src/components/ui/**/index.js'
            ]
        }
    },
    resolve: {
        alias: {
            '@': resolve(import.meta.dirname, 'src')
        }
    }
});
