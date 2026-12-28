// Asks this phone or computer for a fingerprint, a face or its own lock. The site only ever gets a signed answer.
import { call } from './kit.jsx';
const out = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const into = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const plain = e => e.name === 'NotAllowedError' || e.name === 'AbortError' ? Error('Cancelled, or this device is not set up yet.') : e.name === 'InvalidStateError' ? Error('This device is already set up.') : e.need || e.error ? e : Object.assign(Error('This device could not do that. Use your password.'), { unable: 1 });
// One word everywhere. The phone itself then asks for a face, a finger or its own lock.
export const bioName = 'biometrics', bioHow = /iPhone|iPad/.test(navigator.userAgent) ? 'your iPhone or iPad will ask for Face ID, Touch ID or your passcode' : /Android/.test(navigator.userAgent) ? 'your phone will ask for your fingerprint, face or screen PIN' : /Macintosh/.test(navigator.userAgent) ? 'your Mac will ask for Touch ID or its password' : 'your device will ask for your fingerprint, face or PIN';
export const bioReady = async () => { try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; } };
// Remembers, on this device only, that it was set up (1) or that the offer was turned down (0).
export const bioMark = v => { try { if (v === undefined) return localStorage.getItem('jofa-bio'); v === null ? localStorage.removeItem('jofa-bio') : localStorage.setItem('jofa-bio', v); } catch { /* private window */ } return null; };
// The name this site's keys are made for, out of the ones the server accepts.
const home = rps => { const h = location.hostname, rp = rps.find(r => h === r || h.endsWith('.' + r)); if (!rp) throw Object.assign(Error('Biometrics are not ready on this address yet.'), { unable: 1 }); return rp; };
export async function bioProof({ challenge, rps, only = [] }) { // only: this person's own, when several people share a phone
  const rpId = home(rps); try { const c = await navigator.credentials.get({ publicKey: { challenge: into(challenge), rpId, allowCredentials: only.map(id => ({ type: 'public-key', id: into(id), transports: ['internal'] })), userVerification: 'required', timeout: 120e3 } }); return { id: out(c.rawId), client: out(c.response.clientDataJSON), auth: out(c.response.authenticatorData), sig: out(c.response.signature) }; } catch (e) { throw plain(e); }
}
export async function bioAdd(o) {
  const id = home(o.rps); let c; try { c = await navigator.credentials.create({ publicKey: { challenge: into(o.challenge), rp: { ...o.rp, id }, user: { ...o.user, id: into(o.user.id) }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], excludeCredentials: o.not.map(id => ({ type: 'public-key', id: into(id) })), authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required' }, attestation: 'none', timeout: 120e3 } }); } catch (e) { throw plain(e); }
  const r = c.response, key = r.getPublicKey?.(); if (!key) throw Error('This browser is too old for this. Update it and try again.'); await call('keyadd', { id: out(c.rawId), client: out(r.clientDataJSON), auth: out(r.getAuthenticatorData()), key: out(key) }); bioMark('1');
}
