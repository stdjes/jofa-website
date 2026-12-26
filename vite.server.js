import react from '@vitejs/plugin-react';
export default { plugins: [react()], publicDir: false, build: { ssr: true } };
