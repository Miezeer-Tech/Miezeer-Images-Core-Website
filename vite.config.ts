import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Plugin to make CSS load asynchronously (non-render-blocking)
function asyncCssPlugin() {
    return {
        name: 'async-css',
        transformIndexHtml(html: string) {
            // Transform CSS links to use async loading pattern
            return html.replace(
                /<link rel="stylesheet" crossorigin href="(\/assets\/[^"]+\.css)">/g,
                `<link rel="preload" as="style" href="$1" onload="this.onload=null;this.rel='stylesheet'">
<noscript><link rel="stylesheet" href="$1"></noscript>`
            );
        }
    };
}

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
        base: '/',
        server: {
            port: 3000,
            host: true,
            proxy: {
                '/api': {
                    target: 'http://127.0.0.1:8080',
                    changeOrigin: true,
                    secure: false
                }
            }
        },
        plugins: [react(), asyncCssPlugin()],
        define: {
            'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
            'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
        },
        resolve: {
            alias: {
                '@': path.resolve(__dirname, '.'),
            }
        },
        build: {
            minify: 'terser',
            terserOptions: {
                compress: {
                    drop_console: true,
                    drop_debugger: true,
                },
                format: {
                    comments: false,
                },
            },
            rollupOptions: {
                output: {
                    manualChunks(id: string) {
                        // React core - loaded first
                        if (id.includes('react') || id.includes('react-dom') || id.includes('react-router') || id.includes('react-helmet')) {
                            return 'vendor-react';
                        }
                        // Split Firebase by sub-package for better loading priority
                        if (id.includes('firebase/auth')) return 'firebase-auth';
                        if (id.includes('firebase/storage')) return 'firebase-storage';
                        if (id.includes('firebase/analytics')) return 'firebase-analytics';
                        if (id.includes('firebase/firestore')) return 'firebase-firestore';
                        if (id.includes('firebase/app') || id.includes('@firebase')) return 'firebase-core';
                    }
                }
            },
            chunkSizeWarningLimit: 600,
        }
    };
});
