// The PINs people guess first: one number repeated, pairs, halves that match, and counting up or down. Shared by the page and the server.
export const easyPin = p => /^(\d)\1+$/.test(p) || /^(\d\d)\1\1$/.test(p) || /^(\d{3})\1$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p);
