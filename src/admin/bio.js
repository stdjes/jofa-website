// Asks this phone or computer for a fingerprint, a face or its own lock. The site only ever gets a signed answer.
import { call } from './kit.jsx';
const out = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const into = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const plain = e => e.name === 'NotAllowedError' || e.name === 'AbortError' ? Error('Cancelled, or this device is not set up yet.') : e.name === 'InvalidStateError' ? Error('This device is already set up.') : e.need || e.error ? e : Object.assign(Error('This device could not do that. Use your password.'), { unable: 1 });
export const bioName = /iPhone|iPad/.test(navigator.userAgent) ? 'Face ID or Touch ID' : /Macintosh/.test(navigator.userAgent) ? 'Touch ID' : 'fingerprint or face';
export const bioReady = async () => { try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; } };
// Remembers, on this device only, that it was set up (1) or that the offer was turned down (0).
export const bioMark = v => { try { if (v === undefined) return localStorage.getItem('jofa-bio'); v === null ? localStorage.removeItem('jofa-bio') : localStorage.setItem('jofa-bio', v); } catch { /* private window */ } return null; };
export async function bioProof({ challenge, only = [] }) { // only: this person's own, when several people share a phone
  try { const c = await navigator.credentials.get({ publicKey: { challenge: into(challenge), rpId: location.hostname, allowCredentials: only.map(id => ({ type: 'public-key', id: into(id) })), userVerification: 'required', timeout: 120e3 } }); return { id: out(c.rawId), client: out(c.response.clientDataJSON), auth: out(c.response.authenticatorData), sig: out(c.response.signature) }; } catch (e) { throw plain(e); }
}
export async function bioAdd(o) {
  let c; try { c = await navigator.credentials.create({ publicKey: { challenge: into(o.challenge), rp: o.rp, user: { ...o.user, id: into(o.user.id) }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], excludeCredentials: o.not.map(id => ({ type: 'public-key', id: into(id) })), authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required' }, attestation: 'none', timeout: 120e3 } }); } catch (e) { throw plain(e); }
  const r = c.response, key = r.getPublicKey?.(); if (!key) throw Error('This browser is too old for this. Update it and try again.'); await call('keyadd', { id: out(c.rawId), client: out(r.clientDataJSON), auth: out(r.getAuthenticatorData()), key: out(key) }); bioMark('1');
}
