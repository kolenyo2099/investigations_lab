// The lock of HRC Share. index.html opens it, passwords.html makes it anew.
//
// The part of HRC Share that connects two browsers is not in this repository in readable form. It is in locked.json, encrypted,
// and a password decrypts it in the visitor's browser. So there is no check that could be skipped: without a password that part is not there.
//
// locked.json: { v, iter, salt, eph, box, next, keys: [{ n, made, pub, priv, key, once }] }
//   box    the part itself, and the secret that seals the invite and reply codes, encrypted with a random key (AES-GCM)
//   keys   one entry for every password. It has a key pair of its own (ECDH, P-256). priv is the private half, encrypted with the password
//          (PBKDF2, SHA-256). key is the random key of the box, encrypted for the public half. once: the link for the first set-up
// The public halves make it possible to write a new file, with new random keys, for passwords that stay, without knowing them.
// Whoever had a password that is gone can open neither the new file nor the codes of the people who use it.

const S = crypto.subtle, EC = { name: 'ECDH', namedCurve: 'P-256' }, ITER = 1000000, te = new TextEncoder();
export const MIN = 20; // characters that a password needs. Everybody can download locked.json and try passwords on it, so they have to be long
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const b64 = (b) => btoa(Array.from(new Uint8Array(b), (c) => String.fromCharCode(c)).join('')), unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

const seal = async (key, bytes) => { const iv = random(12); return `${b64(iv)}.${b64(await S.encrypt({ name: 'AES-GCM', iv }, key, bytes))}`; };
const unseal = (key, text) => { const [iv, ct] = text.split('.').map(unb64); return S.decrypt({ name: 'AES-GCM', iv }, key, ct); };
const aes = (how, from) => S.deriveKey(how, from, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']), point = (raw) => S.importKey('raw', raw, EC, false, []);

// Capitals, hyphens and extra spaces do not matter, so that a password can be read out and typed on a phone
export const plain = (p) => p.normalize('NFKC').toLowerCase().replace(/[\s\-\u2010-\u2015]+/g, ' ').trim();
const fromPassword = async (p, salt, iterations) => aes({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, await S.importKey('raw', te.encode(plain(p)), 'PBKDF2', false, ['deriveKey']));
const between = async (own, other, salt) => aes({ name: 'HKDF', hash: 'SHA-256', salt, info: te.encode('hrcshare') }, await S.importKey('raw', await S.deriveBits({ name: 'ECDH', public: other }, own, 256), 'HKDF', false, ['deriveKey']));

// What is in the file, if the password is one of its passwords: { n, code, secret }. Otherwise null
export async function open(file, password) {
  const k = await fromPassword(password, unb64(file.salt), file.iter), eph = unb64(file.eph);
  for (const { n, priv, key } of file.keys) {
    const own = await unseal(k, priv).catch(() => null); if (!own) continue;
    const raw = await unseal(await between(await S.importKey('pkcs8', own, EC, false, ['deriveBits']), await point(eph), eph), key);
    return { n, ...JSON.parse(new TextDecoder().decode(await unseal(await S.importKey('raw', raw, 'AES-GCM', false, ['decrypt']), file.box))) };
  }
  return null;
}

// Starts the part that a password has opened
export async function start({ code, secret }) {
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  try { return (await import(url)).default(unb64(secret)); } finally { URL.revokeObjectURL(url); }
}

// A new file. code: the part itself. old, keep: the file so far and those of its entries whose passwords stay. add: new passwords, [{ password, once }]
export async function make({ code, old = null, keep = [], add = [], made = new Date().toISOString().slice(0, 10), iter = ITER }) {
  if (keep.length) iter = old.iter; let next = old?.next ?? 1;
  const salt = keep.length ? unb64(old.salt) : random(16), raw = random(32), pair = await S.generateKey(EC, false, ['deriveBits']), eph = new Uint8Array(await S.exportKey('raw', pair.publicKey));
  const entries = add.map(({ password, once }) => ({ n: once ? 0 : next++, made, password, once })), keys = [];
  for (const { password, once, ...e } of [...keep, ...entries]) {
    if (password !== undefined) {
      const own = await S.generateKey(EC, true, ['deriveBits']); e.pub = b64(await S.exportKey('raw', own.publicKey));
      e.priv = await seal(await fromPassword(password, salt, iter), await S.exportKey('pkcs8', own.privateKey));
    }
    keys.push({ ...e, key: await seal(await between(pair.privateKey, await point(unb64(e.pub)), eph), raw), ...(once && { once }) });
  }
  return { v: 1, iter, salt: b64(salt), eph: b64(eph), box: await seal(await S.importKey('raw', raw, 'AES-GCM', false, ['encrypt']), te.encode(JSON.stringify({ code, secret: b64(random(32)) }))), next, keys };
}

// Words at random, all equally likely
export const suggest = (words, count = 6) => Array.from({ length: count }, () => { const most = 2 ** 32 - 2 ** 32 % words.length; let r; do [r] = crypto.getRandomValues(new Uint32Array(1)); while (r >= most); return words[r % words.length]; }).join(' ');
