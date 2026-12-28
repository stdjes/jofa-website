// The protective headers on every answer, pages and files alike.
// The admin shows its own previews in a frame, and pictures before they are sent, and may use the camera to scan cards, as the voting page does. Nothing else changes.
export const headers = (https, kind = 'site') => ({
  'Content-Security-Policy': [
    "default-src 'none'", "script-src 'self'", "style-src 'self'", kind === 'admin' ? "img-src 'self' blob:" : "img-src 'self'", "media-src 'self'", "font-src 'self'", "connect-src 'self'",
    kind === 'admin' ? "frame-src 'self'" : 'frame-src https://www.youtube-nocookie.com', "form-action 'self'", "base-uri 'none'", kind === 'preview' ? "frame-ancestors 'self'" : "frame-ancestors 'none'", "object-src 'none'", "manifest-src 'self'",
    "require-trusted-types-for 'script'", "trusted-types 'none'", ...(https ? ['upgrade-insecure-requests'] : []),
  ].join('; '),
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': kind === 'preview' ? 'SAMEORIGIN' : 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': `camera=(${kind === 'admin' || kind === 'vote' ? 'self' : ''}), microphone=(), geolocation=(), payment=(), usb=()`,
  ...(https ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}),
});
