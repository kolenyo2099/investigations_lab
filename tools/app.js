// The register: one entry per tool. index.html renders this table, so a tool is
// added, renamed or retired here and nowhere else. Keep `url: './<folder>/'` as is:
// deploy/sync-to-kit.sh rewrites those links to the kit's slugs.
// files: what happens to your files; custody:true only when they never leave the device.
// takes: what a person can bring to it (keys of HAVE); empty for tools that suit any material.
// download: the first download before the tool works, as stated by the tool itself.
const SHEETS = 'https://hrcberkeley.github.io/investigations_lab/sheets/';
const TOOLS = [
    {
        id: 'queryforge', name: 'QueryForge', stage: 'find', takes: ['topic'], url: './queryforge/',
        summary: 'Build systematic web searches across the news outlets of a country, and keep track of which searches you have run.',
        files: 'Your search plan is kept in this browser.', custody: true,
        contacts: 'Outlet data from Wikidata and GitHub; each search opens on Google in a new tab when you run it.',
        download: 'None',
        read: [['searching', 'Searching for Data'], ['sweep', 'Doing a Systematic Sweep Search']]
    },
    {
        id: 'case', name: 'Case file', stage: 'preserve', takes: [], url: './case/',
        summary: 'Keep what every tool finds in one encrypted record: the sources with their fingerprints, who checked what and how, a timeline, a map and a write-up that traces each claim to its source.',
        files: 'The case is encrypted with your passphrase and kept in this browser. Export it to keep a copy; a forgotten passphrase cannot be recovered.', custody: true,
        contacts: 'Nothing, unless you ask for a background map, which shows OpenStreetMap the area you view.',
        download: 'None',
        read: [['archiving', 'Archiving Basics']]
    },
    {
        id: 'keepsake', name: 'Keepsake', stage: 'preserve', takes: ['page', 'posts'], url: './keepsake/',
        summary: 'Keep a web page as evidence, from your own browser: a picture from top to bottom, its code, images and videos, a fingerprint of every file, two independent time stamps, and a report with what the Berkeley Protocol asks for.',
        files: 'The page is copied inside your browser, and you save the archive on your computer.', custody: true,
        contacts: 'When you seal an archive, and only as far as you agree: two time services, which get the fingerprint and nothing else; Cloudflare, for the internet addresses of your computer and the site; and the public register of domain names.',
        download: 'None',
        read: [['archiving', 'Archiving Basics']]
    },
    {
        id: 'geolocator', name: 'Geolocator', stage: 'verify', takes: ['photo', 'video', 'place'], url: './geolocator/',
        summary: 'Check where and when a photo or video was taken by overlaying it on maps, satellite imagery, street-level photos and sun angles.',
        files: 'Your image stays on your computer; projects are saved as a file you keep.', custody: true,
        contacts: 'Map tiles from OpenStreetMap, Carto and Esri; place names from Nominatim; map features from Overpass; street-level photos from Panoramax when you open them; Google satellite imagery if you choose it, which lets Google see the area you view.',
        download: 'None',
        read: [['verification', 'Digital Verification']]
    },
    {
        id: 'same-same', name: 'Same Same', stage: 'verify', takes: ['photo', 'video', 'audio'], url: './same-same/',
        summary: 'Find copies of a video or photo and see what was changed, and line up recordings of the same moment by their sound so you can watch them together.',
        files: 'Your files stay on your computer.', custody: true,
        contacts: 'Nothing.',
        download: 'None',
        read: [['verification', 'Digital Verification']]
    },
    {
        id: 'standpoint', name: 'Standpoint', stage: 'verify', takes: ['photo', 'video'], url: './standpoint/',
        summary: 'Work out where a camera stood by marking the same spots in the photo and on a map or satellite picture, then measure people, signs, walls and distances in the picture, or rebuild the scene in 3D, with the cars, other objects and people in the photo. Every answer comes with a range. It needs no Street View.',
        files: 'Your files stay on your computer.', custody: true,
        contacts: 'OpenStreetMap, OpenFreeMap and, for satellite pictures and their dates, Esri. They can see which area you look at and the places you search for. The list of older pictures comes from Esri’s server at Amazon. Hugging Face, once, for two models, if you add an object to the 3D scene.',
        download: '275 MB, optional',
        read: [['verification', 'Digital Verification']]
    },
    {
        id: 'autobolt', name: 'AutoBolt', stage: 'verify', takes: ['photo'], url: './autobolt/',
        summary: 'Shade the part of the world where a photo was most likely taken, and get five places to check in Geolocator. On our outdoor test photos half of its first places were more than 190 km off, so it tells you where to look and never where the photo was taken.',
        files: 'Your photo stays on your computer.', custody: true,
        contacts: 'Hugging Face, once, for the StreetCLIP model (non-commercial licence), and jsDelivr, once, for the program that runs it.',
        download: '167 MB + 29 MB',
        read: [['verification', 'Digital Verification']]
    },
    {
        id: 'skyline', name: 'Skyline Finder', stage: 'verify', takes: ['photo'], url: './skyline/',
        summary: 'Suggest where a photo with mountains in it was taken, by matching the skyline you trace against the terrain around a point you choose. It also says how many places fit about equally well.',
        files: 'Your photo stays on your computer.', custody: true,
        contacts: 'Elevation from Mapterhorn, or from Amazon if Mapterhorn does not answer, and map tiles from Esri and OpenStreetMap for the area you search. The words of a place search go to OpenStreetMap. Places from Overpass only if you ask for them.',
        download: 'None',
        read: [['verification', 'Digital Verification']]
    },
    {
        id: 'kiln', name: 'Kiln', stage: 'verify', takes: ['place'], url: './kiln/',
        summary: 'Find places on satellite imagery that look like a place you pick, that changed between two dates, or that fit a few squares you label.',
        files: 'Uses no files of yours. The area you draw is sent out to fetch imagery data.', custody: false,
        contacts: 'Source Cooperative and Element84 for Sentinel-2 embeddings of the area you draw; Nominatim for place search; Esri for the basemap.',
        download: 'Varies, shown first',
        read: [['verification', 'Digital Verification']]
    },
    {
        id: 'ch-ch-changes', name: 'Ch-Ch-Changes', stage: 'verify', takes: ['place'], url: './ch-ch-changes/',
        summary: 'Find where and when the land changed, by saying in your own words what changed and searching satellite pictures of an area you choose. In 29 of 33 areas with a known change, the first result was right.',
        files: 'Uses no files of yours. Your words stay in your browser; the area you choose is sent out to fetch the pictures.', custody: false,
        contacts: 'Hugging Face, once, for the GeoRSCLIP model; jsDelivr for code libraries; Element84 Earth Search for Sentinel-2 imagery of the area you choose; Open-Meteo for place search; Esri for the basemap.',
        download: '150 MB',
        read: [['verification', 'Digital Verification']]
    },
    {
        id: 'embedscape', name: 'EmbedScape', stage: 'analyze', takes: ['text', 'posts', 'photo', 'video', 'audio'], url: './embedscape/',
        summary: 'Drop in a mix of posts, documents, photos, sound and video, and see which items are about the same thing, across languages and media.',
        files: 'Your files stay on your computer.', custody: true,
        contacts: 'Hugging Face, once, for the model; jsDelivr and SheetJS for the code libraries.',
        download: '207 MB for text, up to 505 MB with photos and sound'
    },
    {
        id: 'jepajepa', name: 'Jepa! Jepa!', stage: 'analyze', takes: ['photo', 'video'], url: './jepajepa/',
        summary: 'Group a collection of images and videos by visual similarity, and search it with a picture or a description.',
        files: 'Your images stay on your computer.', custody: true,
        contacts: 'Hugging Face for an image model, and for a text model of about 320 MB the first time you search by description; jsDelivr for the code that runs them.',
        download: '95 MB'
    },
    {
        id: 'videologue', name: 'Videologue', stage: 'analyze', takes: ['video'], url: './videologue/',
        summary: 'Catalogue the people, faces, vehicles and other things that appear in your videos, gather them into collections, and export contact sheets that name the source file and time. Its weapon and victim detectors are unvalidated, so treat what they suggest as leads to check.',
        files: 'Your videos stay on your computer.', custody: true,
        contacts: 'Hugging Face for the models, with a further one of about 360 MB if you ask it to find something you describe; jsDelivr for the code that runs them.',
        download: '150 MB'
    },
    {
        id: 'ocr', name: 'Text Reader', stage: 'analyze', takes: ['photo', 'text'], url: './ocr/',
        summary: 'Turn scans, signs and screenshots into text you can correct beside the picture, then translate or search. It reads print, not handwriting, and can misread names and numbers.',
        files: 'Your images stay on your computer.', custody: true,
        contacts: 'jsDelivr for the reader and one file for each language.',
        download: '4 MB + 1 to 13 MB per language'
    },
    {
        id: 'brag', name: 'B-RAG', stage: 'analyze', takes: ['text'], url: './b-rag/',
        summary: 'Search your own documents: find the passages that answer a question, or every mention of a name. A written answer is optional; open each passage it cites before relying on it.',
        files: 'Your documents stay on your computer.', custody: true,
        contacts: 'Hugging Face, once, for the models; jsDelivr for the code libraries.',
        download: '165 MB; written answers 1.8 GB more'
    },
    {
        id: 'transcriber', name: 'HRC Transcribe', stage: 'analyze', takes: ['audio', 'video'], url: './transcribe/',
        summary: 'Transcribe audio and video in many languages. Machine transcripts can contain invented text, so check every quote against the audio.',
        files: 'Your recording stays on your computer.', custody: true,
        contacts: 'Hugging Face, once, for the Whisper model; jsDelivr for the code libraries.',
        download: '564 MB, or 865 MB without a graphics card'
    },
    {
        id: 'translate', name: 'HRC Translate', stage: 'analyze', takes: ['text'], url: './translate/',
        summary: 'Translate text and documents between more than 200 languages. Quality varies widely between languages, so check important passages with a speaker.',
        files: 'Your text stays on your computer.', custody: true,
        contacts: 'Hugging Face, once, for the models; jsDelivr for the code libraries.',
        download: '900 MB'
    },
    {
        id: 'surfer', name: 'Schuim Surfer', stage: 'analyze', takes: ['posts'], url: './surfer/',
        summary: 'Look for signs of coordinated behaviour in social media data collected with Zeeschuimer. These are signals to investigate, not proof.',
        files: 'Your data stays on your computer.', custody: true,
        contacts: 'Hugging Face, once, for a text model, if you run the optional text-similarity check.',
        download: '135 MB, optional'
    },
    {
        id: 'events', name: 'Event Data Explorer', stage: 'analyze', takes: ['events'], url: './events/',
        summary: 'Map and explore conflict and protest event data from ACLED, UCDP, GDELT or your own spreadsheet.',
        files: 'Your file is read in the browser and never uploaded.', custody: true,
        contacts: 'Nothing, unless you choose an Esri basemap, whose tiles show Esri the area you are viewing.',
        download: 'None'
    },
    {
        id: 'censorama', name: 'Censorama', stage: 'protect', takes: ['video'], url: './censorama/',
        summary: 'Watch a video with the people who look hurt or dead covered, or with everyone covered, while the rest stays visible. It can miss people. Needs Chrome or Edge on a computer.',
        files: 'Your video stays on your computer.', custody: true,
        contacts: 'Hugging Face for the models and jsDelivr for a code library, on the first visit.',
        download: 'About 260 MB, once',
        read: [['threat-modeling', 'Psycho-Social Threat Modeling']]
    },
    {
        id: 'hrcshare', name: 'HRC Share', stage: 'protect', takes: [], url: './hrcshare/',
        summary: 'Send a file directly from one browser to another, with no upload to a cloud service. It opens with a password from the Lab.',
        files: 'Your file goes straight to the receiving browser, never to a cloud service.', custody: false,
        contacts: 'None on the same network. Across networks, a public Google server helps the two browsers find each other, which reveals both IP addresses to Google.',
        download: 'None'
    }
];

const STAGES = { frame: [1, 'Frame'], find: [2, 'Find'], preserve: [3, 'Preserve'], verify: [4, 'Verify'], analyze: [5, 'Analyze'], protect: [6, 'Protect'] };
const HAVE = { page: 'A web page', photo: 'A photo', video: 'A video', audio: 'A recording', text: 'Documents or text', posts: 'Social media posts', events: 'A list of events', place: 'A place', topic: 'A topic' };
const SHIELD = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.2 2.5 3.2v4.2c0 3.4 2.3 6.1 5.5 7.4 3.2-1.3 5.5-4 5.5-7.4V3.2Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="m5.4 8.1 1.8 1.8 3.4-3.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const rows = document.getElementById('rows');
const filter = document.getElementById('filter');

function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
}

function row(tool) {
    const [n, label] = STAGES[tool.stage];
    const tr = el('tr');
    tr.dataset.stage = tool.stage;
    const th = el('th', 'tname', tool.name);
    th.scope = 'row';
    const stage = el('td', 'tstage');
    stage.append(el('span', 'num', String(n)), ' ' + label);

    const what = el('td', 'twhat');
    what.append(el('p', null, tool.summary));
    const files = el('p', tool.custody ? 'tfiles mk-custody' : 'tfiles');
    if (tool.custody) files.insertAdjacentHTML('afterbegin', SHIELD);
    files.append(el('span', null, tool.files));
    what.append(files);
    what.dataset.tool = tool.url.split('/')[1];
    if (tool.read) {
        const read = el('p', 'tread', 'Read first: ');
        tool.read.forEach(([id, title], i) => {
            if (i) read.append(', ');
            const a = el('a', null, title);
            a.href = `${SHEETS}${id}.html`;
            read.append(a);
        });
        what.append(read);
    }

    const open = el('a', 'btn pri lg', 'Open');
    open.href = tool.url;
    open.setAttribute('aria-label', `Open ${tool.name}`);
    const go = el('td', 'topen');
    go.append(open);
    const contacts = el('td', 'tcontacts', tool.contacts), dl = el('td', /\d/.test(tool.download) ? 'tdl mono' : 'tdl', tool.download);
    contacts.dataset.h = 'It contacts'; dl.dataset.h = 'First download';
    tr.append(th, stage, what, contacts, dl, go);
    return tr;
}

rows.replaceChildren(...TOOLS.map(row));

// The tools with an example that people do step by step (learn/examples.js) get a line for it.
if (location.protocol !== 'file:') import('./learn/examples.js').then(({ EXAMPLES }) => EXAMPLES.forEach(e => {
    const what = rows.querySelector(`[data-tool="${e.id}"]`), p = el('p', 'tread', 'Learn it: '), a = el('a', null, 'step by step, with an example');
    a.href = `./learn/?${e.id}`; a.title = e.what; p.append(a); what?.append(p);
})).catch(() => {});

// Two ways in: what you have, and the stage of the method. Both narrow the same table.
const pick = { have: '', stage: '' };
const draw = () => {
    let n = 0;
    rows.querySelectorAll('tr').forEach((tr, i) => {
        const t = TOOLS[i], on = (!pick.have || t.takes.includes(pick.have)) && (!pick.stage || t.stage === pick.stage);
        tr.hidden = !on; n += on;
    });
    document.querySelectorAll('.filter button').forEach(b => b.setAttribute('aria-pressed', String(pick[b.dataset.k] === b.value)));
    const some = pick.have || pick.stage;
    document.getElementById('shown').textContent = !some ? `All ${TOOLS.length} tools` : n ? `${n} of ${TOOLS.length} tools` : 'No tool fits both choices. Choose “Anything” or “All stages” to widen them.';
    document.querySelector('.tbox').hidden = !n;
};
const chip = (k, value, ...kids) => {
    const b = el('button');
    b.type = 'button'; b.value = value; b.dataset.k = k; b.append(...kids);
    b.onclick = () => { pick[k] = value; draw(); };
    return b;
};
document.getElementById('have').replaceChildren(chip('have', '', 'Anything'), ...Object.entries(HAVE).map(([k, t]) => chip('have', k, t)));
filter.replaceChildren(chip('stage', '', 'All stages'), ...Object.keys(STAGES).filter(s => TOOLS.some(t => t.stage === s)).map(s => chip('stage', s, el('span', 'num', String(STAGES[s][0])), ' ' + STAGES[s][1])));
draw();
