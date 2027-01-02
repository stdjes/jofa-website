// The protective headers on every answer, pages and files alike.
// The admin shows its own previews in a frame, and pictures before they are sent, and may use the camera to scan cards, as the voting page does, and the microphone for voice reports, which it also plays back. Nothing else changes.
// The public pages also let in Cloudflare's visitor counter, which Cloudflare adds on the way out. The admin and the private pages do not.
// Scripts made from text are refused everywhere. The public pages and the admin may each name one address, the small file that shows notifications (see src/push.js and src/admin/app.js).
export const headers = (https, kind = 'site') => ({
  'Content-Security-Policy': [
    "default-src 'none'", kind === 'public' ? "script-src 'self' https://static.cloudflareinsights.com/beacon.min.js/" : "script-src 'self'", "style-src 'self'", kind === 'admin' ? "img-src 'self' blob:" : "img-src 'self'", kind === 'admin' ? "media-src 'self' blob:" : "media-src 'self'", "font-src 'self'", "connect-src 'self'",
    kind === 'admin' ? "frame-src 'self'" : 'frame-src https://www.youtube-nocookie.com', "form-action 'self'", "base-uri 'none'", kind === 'preview' ? "frame-ancestors 'self'" : "frame-ancestors 'none'", "object-src 'none'", "manifest-src 'self'",
    "require-trusted-types-for 'script'", kind === 'public' || kind === 'admin' ? 'trusted-types jofa-sw' : "trusted-types 'none'", ...(https ? ['upgrade-insecure-requests'] : []),
  ].join('; '),
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': kind === 'preview' ? 'SAMEORIGIN' : 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': `camera=(${kind === 'admin' || kind === 'vote' ? 'self' : ''}), microphone=(${kind === 'admin' ? 'self' : ''}), geolocation=(), payment=(), usb=()`,
  ...(https ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}),
});
