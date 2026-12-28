# File transfer (HRC Share)

Sends one file directly from one browser to another over WebRTC. The two people swap an invite code and a reply code by hand, so there is no signaling server, no relay and no account. It opens with a password, so that strangers cannot use it under the Lab's name.

## The password

- The part that connects two browsers is not in this repository in readable form. It is in `locked.json`, encrypted, and the password decrypts it in the visitor's browser (AES-GCM; the key comes from the password through PBKDF2 with 1,000,000 rounds of SHA-256). No server checks the password, and there is no check in the page that could be skipped. `lock.js` describes the file.
- Everybody can download `locked.json` and try passwords on it, so they have to be long. `passwords.html` suggests six random words, about 61 bits.
- Both people need a password. The invite and reply codes are sealed with a secret that is new in every `locked.json`. Pages that were opened with an older file, and older versions of this tool, cannot read them.
- Nobody records who uses it, and a password can be passed on.

### Change the passwords

Open `passwords.html` in this folder on the site, enter a password that works, add or remove passwords, save `locked.json` and upload it to this folder on GitHub. The page links to the right place. Removed passwords stop working once the file is online. Nobody has to know the ones that stay: each has a key pair of its own, and the new file is written for its public half.

### Change the locked part

HRC Share shows it, once it is open, under "How it works" at the end of the source code. Copy it to a file outside this repository, change it there, and write a new `locked.json` for the same passwords, which you need not know:

```
node --input-type=module -e "
import { make } from './lock.js'; import { readFileSync as read, writeFileSync as write } from 'node:fs';
const old = JSON.parse(read('locked.json')), code = read('/path/to/connect.js', 'utf8');
write('locked.json', JSON.stringify(await make({ code, old, keep: old.keys }), null, 1) + '\n');"
```

`practice.js` has the same functions.

## What it contacts

- **Same network only** (the default): nothing outside the page. The browsers offer only their local addresses, so both devices must share a network or a VPN.
- **Across networks** (under More options): Google's public STUN server, `stun.l.google.com:19302`, which sees both IP addresses but never the file. The "Test this network" button contacts the same server.

The sender's choice of network mode and verification travels inside the invite code, so the receiver follows it automatically. The invite code also carries the file's name and size, so the receiver can check them before accepting.

## Example

[Learn it step by step](../learn/README.md) is open to everyone. It sends the photo of the hospital in Chernihiv from [Standpoint](../standpoint/README.md) to a second copy of this page in the same browser window, which plays the colleague, and receives a finished Standpoint project back. The files, the digits and the fingerprint are real, the connection is not: `practice.js` takes the place of the locked part and passes everything on inside the browser. It cannot reach another device, so it is no way around the password.

## Threat model in brief

- File contents are encrypted in transit by WebRTC (DTLS) and are never stored on a server.
- The codes are the trust anchor. Someone who has a password and can alter both codes can sit in the middle. The "compare a verification code" option shows both people six digits once they are connected. Each side adds a random number, and the receiver has to settle on its own before it sees the sender's, so somebody in the middle has one guess in a million. It only helps if they compare the digits over a channel the attacker cannot edit. Nothing is sent or taken before both have confirmed them.
- It is private, not anonymous: each side learns the other's IP address. Point people who must hide their location to OnionShare.
- The received file is an ordinary, unencrypted file.

## Limits

- One file, one recipient, no resume, no TURN relay, so some strict networks cannot connect.
- Chrome and Edge write the incoming file straight to disk (File System Access API). Firefox and Safari hold the whole file in memory, and files over about 500 MB can crash the tab there; the page warns before accepting.

## Deploy

Any static host works. WebRTC, the lock and the save picker need HTTPS or `localhost`. No COOP/COEP headers are needed.

## With the rest of the kit

A sealed case can be sent from the [case file](../case/README.md) straight to this tool. It waits until the password has been entered. A transfer that breaks off starts again from the beginning; it does not resume.

## Tests

`node --test tests/lock.test.mjs` tests the lock, `node tests/share.e2e.cjs` the pages in Chrome, with passwords of its own. `CONNECT=<file>` tests the real part as well, between two browsers.
