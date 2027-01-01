import react from '@vitejs/plugin-react';
export default { plugins: [react()], build: { manifest: true, assetsInlineLimit: 0, modulePreload: { polyfill: false }, rollupOptions: { input: ['src/entry-client.jsx', 'src/entry-preview.jsx', 'src/admin/main.jsx', 'src/card/main.jsx', 'src/vote/main.jsx', 'src/survey/main.jsx', 'src/register/main.jsx'] } } };
