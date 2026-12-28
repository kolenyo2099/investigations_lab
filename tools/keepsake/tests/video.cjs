// A video that a site only streams is recorded while it plays. The recording has to hold all of it, with the sound in step,
// also when the internet stalls halfway, and the record has to name the page where the button was pressed, also when the site
// goes on to somebody else's video at the end. The clip is made here: a white flash and a beep at every half second.
// From the tools folder:  python3 -m http.server 8790 &  then  BASE=http://localhost:8790 node keepsake/tests/video.cjs
// BROWSER=chrome uses the installed Chrome, which records MP4. BUTTON=<file> tries another capture.js.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8790', LONG = 5, STALL = 2500;
const page = async (LONG, STALL) => { // runs in the page
  const c = Object.assign(document.createElement('canvas'), { width: 320, height: 180 }), x = c.getContext('2d'), a = new AudioContext(), tone = a.createOscillator(), gain = a.createGain(), out = a.createMediaStreamDestination(), type = 'video/webm;codecs=vp8,opus'; await a.resume(); tone.connect(gain).connect(out); gain.gain.value = 0; tone.start();
  const s = c.captureStream(30); s.addTrack(out.stream.getAudioTracks()[0]); const rec = new MediaRecorder(s, { mimeType: type }), bits = [], t0 = a.currentTime + .1; rec.ondataavailable = e => bits.push(e.data);
  for (let n = 1; n < LONG; n++) { gain.gain.setValueAtTime(.8, t0 + n + .5); gain.gain.setValueAtTime(0, t0 + n + .6); }
  const draw = setInterval(() => { const t = a.currentTime - t0; x.fillStyle = t > 1 && t % 1 >= .5 && t % 1 < .6 ? '#fff' : `rgb(0,0,${Math.round(t * 40) % 60})`; x.fillRect(0, 0, 320, 180); }, 8);
  rec.start(); await new Promise(r => setTimeout(r, LONG * 1000 + 100)); await new Promise(r => { rec.onstop = r; rec.stop(); }); clearInterval(draw);
  const all = await new Blob(bits).arrayBuffer(), cut = Math.round(all.byteLength * .45), v = document.querySelector('video'), ms = new MediaSource(); let late = false;
  v.src = URL.createObjectURL(ms); await new Promise(r => { ms.onsourceopen = r; }); const sb = ms.addSourceBuffer(type), add = (b) => new Promise(r => { sb.onupdateend = r; sb.appendBuffer(b); }); ms.duration = LONG; await add(all.slice(0, cut));
  v.addEventListener('waiting', () => { if (!late && v.currentTime > .5) { late = true; window.stalled = true; setTimeout(async () => { await add(all.slice(cut)); ms.endOfStream(); }, STALL); } });
  v.addEventListener('ended', () => { history.pushState(null, '', '/somebody-else/2'); document.title = 'Another video'; }); v.addEventListener('pause', () => { if (v.currentTime > LONG - .3) { history.pushState(null, '', '/somebody-else/2'); document.title = 'Another video'; } }); window.ready = true;
};
(async () => {
  const br = await chromium.launch({ ...(process.env.BROWSER ? { channel: process.env.BROWSER } : {}), args: ['--auto-accept-this-tab-capture', '--autoplay-policy=no-user-gesture-required'] }), ctx = await br.newContext({ viewport: { width: 1000, height: 700 } }); ctx.setDefaultTimeout(30000);
  await ctx.route('https://clips.example/**', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>The bridge</title><h1>The bridge</h1><video controls width="640"></video>' }));
  if (process.env.BUTTON) await ctx.route('**/keepsake/capture.js', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(process.env.BUTTON) }));
  const tool = await ctx.newPage(); await tool.goto(`${BASE}/keepsake/`); await tool.waitForFunction(() => /^javascript:/.test(document.querySelector('#button').getAttribute('href'))); const mark = (await tool.getAttribute('#button', 'href')).replace("mode: 'closed'", "mode: 'open'");
  const p = await ctx.newPage(); await p.goto('https://clips.example/mill-lane/1'); await p.bringToFront(); await p.evaluate(`(${page})(${LONG}, ${STALL})`); (await ctx.newCDPSession(p)).send('Page.navigate', { url: mark }).catch(() => {});
  const press = (name) => p.getByRole('button', { name }).click(); await press('Keep this page'); await press('Record the video'); const [t] = await Promise.all([ctx.waitForEvent('page'), press('Open it in Keepsake')]); await t.waitForSelector('#form'); assert.ok(await p.evaluate(() => window.stalled), 'the clip did not stall');
  assert.equal(await t.textContent('#copy-of h2'), 'The bridge'); assert.equal(await t.textContent('#copy-of .addr'), 'https://clips.example/mill-lane/1'); const has = await t.textContent('#copy-of .checks'); assert.match(has, /1 video recorded while playing/); assert.match(has, /changed its own address to https:\/\/clips\.example\/somebody-else\/2/); console.log('ok  the record names the page where the button was pressed, and says that the page went on to another');
  await t.fill('[name=collector]', 'Test'); for (const k of ['clock', 'ip', 'whois']) await t.uncheck(`[name=${k}]`); await Promise.all([t.waitForEvent('download'), t.click('#seal')]); await t.waitForSelector('#done');
  const r = await t.evaluate(async () => {
    const { unzip } = await import('./core.js'), files = await unzip(window.kitCase.file()), name = [...files.keys()].find(n => /^files\/recording-1\./.test(n)), v = Object.assign(document.createElement('video'), { src: URL.createObjectURL(files.get(name)) }), a = new AudioContext(), ear = a.createAnalyser(), eye = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true }), loud = new Float32Array(256), hush = a.createGain(); ear.fftSize = 256; hush.gain.value = 0;
    a.createMediaElementSource(v).connect(ear).connect(hush).connect(a.destination); await a.resume(); const at = { flash: [], beep: [] }, was = {}; await v.play(); const t0 = performance.now();
    while (!v.ended && performance.now() - t0 < 12000) { eye.drawImage(v, 0, 0, 1, 1); ear.getFloatTimeDomainData(loud); for (const [k, on] of [['flash', eye.getImageData(0, 0, 1, 1).data[0] > 150], ['beep', loud.some(x => Math.abs(x) > .1)]]) { if (on && !was[k]) at[k].push(Math.round(performance.now() - t0)); was[k] = on; } await new Promise(r => setTimeout(r, 5)); }
    const record = JSON.parse(await files.get('record.json').text()); return { name, seconds: (performance.now() - t0) / 1000, at, url: record.target.url, kept: record.button.recorded[0], page: await files.get('page.html').text() };
  });
  console.log(`    ${r.name}, ${r.seconds.toFixed(1)} s, flashes at ${r.at.flash.join(', ')} ms, beeps at ${r.at.beep.join(', ')} ms`); assert.equal(r.url, 'https://clips.example/mill-lane/1'); assert.equal(r.kept.complete, true); assert.ok(Math.abs(r.seconds - LONG) < .6, `the recording has ${r.seconds} s`);
  assert.equal(r.at.flash.length, LONG - 1); assert.equal(r.at.beep.length, LONG - 1); r.at.flash.forEach((f, i) => assert.ok(Math.abs(f - r.at.beep[i]) < 150, 'picture and sound are not in step')); assert.ok(r.page.includes(`src="${r.name}"`)); console.log('ok  the recording holds the whole video, without the wait, and picture and sound are in step');
  await br.close(); console.log('no errors');
})().catch(e => { console.error(e.message.slice(0, 1500)); process.exit(1); });
