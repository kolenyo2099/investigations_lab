# Where the sizes in ../vehicles.js come from.  python3 tests/sizes.py get FOLDER   asks the two registers and keeps their answers (30 MB, some minutes);  python3 tests/sizes.py make FOLDER   turns them into the table. Needs numpy.
#
# 1. The vehicle register of the Netherlands: "Open Data RDW: Gekentekende voertuigen", https://opendata.rdw.nl/d/m9d7-ebf2, CC0. Every vehicle that may drive there, with its make, model, body, length, width, wheelbase and, for the newer ones, its height. Every vehicle counts once.
# 2. The Canadian Vehicle Specifications of Transport Canada (Open Government Licence - Canada), as NHTSA's vPIC gives them out, https://vpic.nhtsa.dot.gov/api/. Ten measures of every car sold in Canada since 1971, among them how long the bonnet is and where the windows begin. Every model line counts once, however many versions it has.
# Each gives half: one alone would be too European or too American. The register was asked on 2 January 2027; asked again, it will differ a little.
# The logarithm of each size is taken, so that a spread is a share and not a number of metres. What is kept: the means, and the few independent directions (principal components) in which the sizes vary together.
import collections, glob, json, math, os, re, sys, time, urllib.parse, urllib.request

# ---- asking
def get(folder):
    def keep(name, url):
        f = os.path.join(folder, name)
        if os.path.exists(f): return
        for k in range(3):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'data-reader/1.0'}), timeout=120) as r: d = r.read()
                json.loads(d); open(f, 'wb').write(d); print(name, len(d)); return
            except Exception as e: print(name, e); time.sleep(2 ** k)
        sys.exit('no answer for ' + name)
    os.makedirs(folder, exist_ok=True); G = 'merk,handelsbenaming,inrichting,europese_voertuigcategorie,lengte,breedte,{}wielbasis'
    for name, sort in (('pa', 'Personenauto'), ('ba', 'Bedrijfsauto'), ('bus', 'Bus')):
        for which, more, where in (('size', 'hoogte_voertuig,', ' AND lengte>200 AND breedte>100 AND hoogte_voertuig>90'), ('old', '', " AND lengte>200 AND datum_eerste_toelating_dt<'2015-01-01T00:00:00'")):  # most of those from before 2015 have no height
            g = G.format(more); keep(f'{which}-{name}.json', 'https://opendata.rdw.nl/resource/m9d7-ebf2.json?' + urllib.parse.urlencode({'$select': g + ',count(*) as n', '$where': f"voertuigsoort='{sort}'" + where, '$group': g, '$having': 'count(*)>=3', '$order': 'n desc', '$limit': 50000}))
    for y in range(1985, 2027): keep(f'{y}.json', f'https://vpic.nhtsa.dot.gov/api/vehicles/GetCanadianVehicleSpecifications/?Year={y}&Make=&Model=&units=Metric&format=json'); time.sleep(.5)

# ---- which type is it? By the name of its model, for the Dutch ones also by the body in the register
W = lambda *l: re.compile(r'(^|[^A-Z0-9])(' + '|'.join(l) + r')($|[^A-Z0-9])')
SUV = W('TIGUAN.*','T-ROC.*','T-CROSS','TAIGO','TOUAREG.*','QASHQAI.*','X-TRAIL.*','JUKE','ARIYA','TUCSON','KONA.*','SANTA ?FE','IX ?35','BAYON','SPORTAGE','SORENTO','STONIC','E-?NIRO','NIRO.*','XCEED','EV9','2008','3008','PEUGEOT 5008','4008','CAPTUR','KADJAR','AUSTRAL','ARKANA','KOLEOS','SYMBIOZ','KUGA','PUMA','ECOSPORT','EDGE','RAV ?-?4.*','C-HR.*','YARIS CROSS','COROLLA CROSS','HIGHLANDER','X1.*','X2.*','X3.*','X4.*','X5.*','X6.*','IX','IX1.*','IX2.*','IX3.*','Q2','Q3.*','Q5.*','Q7.*','Q8.*','Q4.*','CR-?V','HR-?V','CX-?3','CX-?30','CX-?5','CX-?60','CX-?7','MX-?30','XC40','XC60','XC70','XC90','EX30','EX90','DUSTER','BIGSTER','KAROQ','KODIAQ','KAMIQ','ENYAQ.*','YETI','ATECA','ARONA','TARRACO','FORMENTOR','TERRAMAR','MOKKA.*','GRANDLAND.*','CROSSLAND.*','FRONTERA','ANTARA','C3 AIRCROSS','C4 AIRCROSS','C5 AIRCROSS','VITARA','GRAND VITARA','S-?CROSS.*','SX4.*','IGNIS','EVOQUE','RANGE ROVER.*','DISCOVERY.*','FREELANDER.*','VELAR','GLA.*','GLB.*','GLC.*','GLE.*','GLK.*','GLS.*','ML.*','EQA.*','EQB.*','EQC.*','CAYENNE.*','MACAN.*','OUTLANDER.*','ASX','ECLIPSE CROSS','FORESTER','XV','TERRANO.*','STELVIO','TONALE','RENEGADE','COMPASS','AVENGER','500X','CHEROKEE','GRAND CHEROKEE','MODEL Y','MODEL X','ID\\. ?4.*','ID\\. ?5.*','2008.*','DS ?3 CROSSBACK','DS ?7.*','CAPTIVA','TRAX','KORANDO','TIVOLI','REXTON','ZS.*','EHS','MARVEL R','UX.*','NX.*','RX.*','MURANO','F-?PACE','E-?PACE','I-?PACE','TAVASCAN','ELROQ','EV3','IONIQ 5','EV6','LYNK.*','01','ATTO 3','SEAL U.*','XPENG G.*','SMART #1','SMART #3')
MPV = W('TOURAN','SHARAN','ZAFIRA.*','SCENIC.*','GRAND SCENIC','MEGANE SCENIC','ESPACE','C-?MAX','GRAND C-MAX','S-?MAX','GALAXY','ALHAMBRA','ALTEA.*','C4 (GRAND )?PICASSO','GRAND C4.*','C4 SPACETOURER','C3 PICASSO','XSARA PICASSO','C8','807','ULYSSE','PHEDRA','5008','VERSO.*','COROLLA VERSO','PRIUS ?(PLUS|\\+|V)','B ?-?(150|160|170|180|200|220|250).*','B-?KLASSE','218I ACTIVE.*','.*ACTIVE TOURER.*','.*GRAN TOURER.*','CARENS','SOUL','VENGA','MERIVA.*','GOLF SPORTSVAN','GOLF PLUS','MODUS','GRAND MODUS','VOYAGER','GRAND VOYAGER','SEDONA','CARNIVAL','LODGY','JOGGER','B-?MAX','FR-V','STREAM','MAZDA ?5','PREMACY','IX20','TREZIA','SPACE STAR WAGON','GRANDIS','500L.*','IDEA','MULTIPLA','NOTE','ROOMSTER')
SMALL = W('KANGOO.*','BERLINGO.*','PARTNER.*','RIFTER.*','CADDY.*','DOBLO.*','COMBO.*','TRANSIT CONNECT','TOURNEO CONNECT.*','CONNECT','NV200.*','E-?NV200.*','EVALIA','DOKKER.*','CITAN.*','BIPPER.*','NEMO.*','FIORINO.*','QUBO','PROACE CITY.*','TRANSIT COURIER','TOURNEO COURIER','COURIER','EXPRESS.*','TOWNSTAR.*','EQT.*','T ?-?(160|180).*','108 CDI','109 CDI','111 CDI CITAN')
VAN = W('TRANSPORTER.*','CARAVELLE.*','MULTIVAN.*','VITO.*','VIANO.*','V ?-?(220|250|300|200).*','V-?KLASSE','TRAFIC.*','VIVARO.*','TALENTO.*','NV300.*','PRIMASTAR.*','EXPERT.*','TRAVELLER','JUMPY.*','SPACETOURER','SCUDO.*','PROACE( VERSO)?','TRANSIT CUSTOM.*','TOURNEO CUSTOM','CUSTOM','SPRINTER.*','CRAFTER.*','TGE.*','MASTER.*','MOVANO.*','NV400.*','INTERSTAR.*','BOXER.*','JUMPER.*','DUCATO.*','TRANSIT','TRANSIT [0-9V].*','DAILY.*','LT.*','ID\\. ?BUZZ.*','STARIA','H-?1.*','HIACE','MAXUS.*','E-?DELIVER.*')
PICK = W('HILUX.*','RANGER.*','AMAROK.*','L ?200.*','NAVARA.*','D-?MAX.*','RAM.*','DODGE RAM','F-?150.*','X ?(220|250|350) ?D.*','BT-?50','GLADIATOR','SILVERADO.*','MUSSO.*','REXTON SPORTS.*','KING CAB')
OFF = W('DEFENDER.*','WRANGLER.*','G ?-?(230|240|250|270|280|290|300|320|350|400|500|55|63|580).*','JIMNY.*','SAMURAI','SJ.*','LAND ?CRUISER.*','HUMMER.*','H1','H2','H3','G-?KLASSE','PATROL.*','BRONCO.*','GRENADIER.*')
HATCH_CA = r'^FIAT 500 |^FIAT 500 2|SPARK 4DR|MIRAGE.*(HATCH|5DR)|MIRAGE 4DR|SCION IQ|FIREFLY|GEO METRO|SUZUKI SWIFT|FESTIVA|ASPIRE|MICRA|YARIS 5DR|YARIS 3DR|HONDA FIT|FIESTA 5DR|MAZDA ?2|MINI (3|5) DOOR|COOPER (S )?2DR|KIA (RIO5|SOUL)|CHEVROLET AVEO 5|AVEO5|SONIC 5DR|SPORTVAN'
VANS_CA = r'SPRINTER (1500|2500|3500)|FORD (E-)?TRANSIT|PROMASTER|METRIS|EUROVAN|NV200|CITY EXPRESS|CRAFTER'
PICK_CA = r'P/U|P\.U\.|PICK|REG(ULAR)? CAB|CREW CAB|CREWCAB|DOUBLE CAB|KING CAB|SUPERCAB|SUPERCREW|EXT(ENDED)? CAB|ACCESS CAB|CLUB CAB|QUAD CAB|CREWMAX|XTRACAB|RANGER (REG|SUPER)|GLADIATOR|RIDGELINE|BOX|\bBED\b'
MPV_CA = r'MINIVAN|CARAVAN|VOYAGER|TOWN & COUNTRY|SIENNA|ODYSSEY|ROUTAN|SEDONA|CARNIVAL|QUEST|PREVIA|WINDSTAR|FREESTAR|\bMPV\b|VILLAGER|MONTANA|VENTURE|UPLANDER|SILHOUETTE|PACIFICA.*VAN|RONDO|MAZDA ?5|ORLANDO|ENTOURAGE|C-MAX|B-?CLASS|B200|B250|PRIUS V'
OFF_CA = r'WRANGLER|DEFENDER|G ?(500|550|55|63)\b|G CLASS|HUMMER|FJ CRUISER|SAMURAI|SIDEKICK|TRACKER|JIMNY|BRONCO(?! SPORT)'
CLOSED, CAMPER = ('gesloten opbouw', 'geconditioneerd voertuig', 'huifopbouw', 'geconditioneerd met temperatuurregeling', 'neerklapbare zijschotten', 'opbouw met schuifzeilen', 'schuifzeilen', 'gecond. met temperatuurreg.'), ('kampeerwagen', 'ambulance', 'lijkwagen', 'voor rolstoelen toegankelijk voertuig', 'takelwagen', 'kipper', 'kraanwagen', 'afneembare bovenbouw')
def dutch(r, bus):
    m, b, c, L = (r.get('merk', '') + ' ' + r.get('handelsbenaming', '')).upper(), (r.get('inrichting') or '').lower(), r.get('europese_voertuigcategorie') or '', int(r['lengte'])
    if bus: return 'bus'
    if b in CAMPER: return None
    if c in ('N2', 'N3', 'N2G', 'N3G'): return 'lorry' if b in CLOSED else None
    if PICK.search(m) and r.get('merk') != 'MERCEDES-BENZ': return 'pickup'
    if OFF.search(m): return 'offroad'
    if SMALL.search(m): return 'smallvan'
    if VAN.search(m): return 'van' if b in ('gesloten opbouw', 'mpv', 'stationwagen', 'bus', 'bestelwagen', 'niet nader aangeduid', '') else None
    if MPV.search(m): return 'mpv'
    if SUV.search(m): return 'suv'
    if b == 'hatchback' or b == 'mpv' and L < 415: return 'hatch'
    if b == 'stationwagen': return 'estate' if L > 440 else 'hatch'
    return {'sedan': 'saloon', 'coupe': 'coupe'}.get(b)
def canadian(r):
    m = (r['make'] + ' ' + r['model']).upper() + ' '; has = lambda *l: re.search('|'.join(l), m)
    if has(OFF_CA): return 'offroad'
    if has(r'TRANSIT CONNECT|NV200|CITY EXPRESS|PROMASTER CITY'): return 'smallvan'
    if has(VANS_CA): return None if has('CAB.?CHASSIS|CUTAWAY|CHASSIS') else 'van'
    if has('SUV|SPORT UTILITY'): return 'suv'
    if has(PICK_CA): return None if 'CHASSIS' in m else 'pickup'
    if has(MPV_CA): return 'mpv'
    if has(HATCH_CA, r'HATCH|LIFTBACK|\bHB\b'): return None if has('CONV|CABRIO') else 'hatch'
    if has('WAGON|TOURING|AVANT|SPORTWAGEN|SPORTWAGON|ESTATE|ALLROAD|SPORTBRAKE'): return None if has('VAN|BUS') else 'estate'
    if has('SEDAN|SALOON'): return 'saloon'
    if has(r'CONVERTIBLE|CABRIOLET|ROADSTER|\bCONV\b|SPYDER|SPIDER'): return None
    return 'coupe' if has('COUPE') else None

# ---- the table
def make(folder):
    import numpy as np
    N = ['L', 'W', 'H', 'WB', 'F', 'A', 'C', 'D', 'E', 'B']; K = ['OL', 'OW', 'OH', 'WB', 'F', 'A', 'C', 'D', 'E', 'B']  # the same measures: names here, names there. What they are: see car() in ../vehicles.js
    def stat(X, w): w = w / w.sum(); m = w @ X; return m, (X - m).T @ ((X - m) * w[:, None])
    def tidy(X, w, lim):  # without slips of the pen
        med = np.median(X, 0); mad = 1.4826 * np.median(abs(X - med), 0); ok = (abs(X - med) < lim * np.maximum(mad, .03)).all(1); return X[ok], w[ok]
    # Canada
    G = collections.defaultdict(dict)
    for y in range(1985, 2027):
        for q in json.load(open(os.path.join(folder, f'{y}.json')))['Results']:
            s = {a['Name']: a['Value'] for a in q['Specs']}; r = {'make': (s.get('Make') or '').strip(), 'model': re.sub(r'\s+', ' ', s.get('Model') or '').strip()}
            for k in (*K, 'G'):
                try: r[k] = float(s.get(k) or 0)
                except ValueError: r[k] = 0
            k = canadian(r)
            if not k or y < (1985 if k == 'offroad' else 1990): continue
            n = 10 if k in ('saloon', 'coupe', 'pickup') else 9; v = [r[x] for x in K]
            if any(not x for x in v[:n]) or abs(r['F'] + r['WB'] + r['G'] - r['OL']) > 6 or not (250 < r['OL'] < 800 and 140 < r['OW'] < 225 and 105 < r['OH'] < 300 and 20 < r['C'] < 90 and 45 < r['D'] < 160 and 60 < r['E'] < 210 and 30 < r['A'] < 220): continue
            if k == 'van' and r['A'] > 130 or k == 'pickup' and r['B'] > .62 * r['OL']: continue
            G[k].setdefault((r['make'] + ' ' + re.sub(r'[^A-Z0-9 ].*', '', r['model'].upper()).split()[0], *v[:n]), 1)
    ca = {}
    for k, g in G.items():
        lines = collections.Counter(a[0] for a in g); w = np.array([1 / lines[a[0]] for a in g]); ca[k] = (*stat(*tidy(np.log(np.array([[q / 100 for q in a[1:]] for a in g])), w, 5)), len(lines))
    # the Netherlands
    D = collections.defaultdict(lambda: ([], []))
    for old, which in enumerate(('size', 'old')):
        for name in ('pa', 'ba', 'bus'):
            for r in json.load(open(os.path.join(folder, f'{which}-{name}.json'))):
                if not all(int(r.get(x) or 0) for x in ('lengte', 'breedte', 'wielbasis')): continue
                k = dutch(r, name == 'bus'); L, B, H, WB, n = (int(r.get(x) or 0) for x in ('lengte', 'breedte', 'hoogte_voertuig', 'wielbasis', 'n')); high = old or H >= 270
                if not k or k == 'bus' and not (900 <= L <= 1500 and B >= 230 and high) or k == 'lorry' and not (600 <= L <= 1250 and B >= 200 and high) or k == 'van' and not (430 <= L <= 760 and B >= 170) or k == 'hatch' and not 330 <= L <= 460 or k == 'coupe' and L < 370: continue
                D[k][old].append((L, B, WB, n) if old else (L, B, H, WB, n))
    nl = {}
    for k, (new, old) in D.items():
        A = np.array(new, float); m, C = stat(*tidy(np.log(A[:, :4] / 100), A[:, 4], 6)); n = int(A[:, 4].sum())
        if len(old) > 8 and k != 'lorry':  # those without a height get the one that goes with their other sizes; older and newer ones count the same
            O = np.array(old, float); a, V = stat(*tidy(np.log(O[:, :3] / 100), O[:, 3], 6)); n += int(O[:, 3].sum()); i = [0, 1, 3]; J = C[2][i] @ np.linalg.inv(C[np.ix_(i, i)] + 1e-7 * np.eye(3)); T = np.array([[1, 0, 0], [0, 1, 0], J, [0, 0, 1]])
            mo = np.array([a[0], a[1], m[2] + J @ (a - m[i]), a[2]]); Co = T @ V @ T.T; Co[2, 2] += C[2, 2] - J @ C[np.ix_(i, i)] @ J; d = m - mo; m, C = (m + mo) / 2, (C + Co) / 2 + np.outer(d, d) / 4
        nl[k] = (m, C, n)
    # both together, and the directions in which they vary
    for k in ('hatch', 'saloon', 'estate', 'coupe', 'suv', 'offroad', 'mpv', 'smallvan', 'van', 'pickup', 'lorry', 'bus'):
        names = N[:3]
        if k in ('bus', 'lorry'): m, C = nl[k][0][:3], nl[k][1][:3, :3]
        else:
            m, C = ca[k][:2]; n = len(m); names = N[:n]; i = slice(0, 4); share = .5
            if k == 'smallvan': C = (C + ca['van'][1]) / 2 + .0004 * np.eye(n); share = 1.  # few of these in Canada: their sizes are the Dutch ones, and how the rest goes with them comes from all vans together
            J = C[4:, i] @ np.linalg.inv(C[i, i] + 2e-5 * np.eye(4)); rest = C[4:, 4:] - J @ C[i, i] @ J.T; d = nl[k][0] - m[i]; M4 = m[i] + share * d; C4 = share * nl[k][1] + (1 - share) * C[i, i] + share * (1 - share) * np.outer(d, d)
            V = np.zeros((n, n)); V[i, i] = C4; V[4:, i] = J @ C4; V[i, 4:] = V[4:, i].T; V[4:, 4:] = rest + J @ C4 @ J.T; m, C = np.concatenate([M4, m[4:] + J @ (M4 - m[i])]), V
        m, C = m.round(4), C.round(6)
        if k == 'smallvan':
            for j, s in enumerate((.06, .035, .035, .06)): C[j, j] = max(C[j, j], s * s)  # two or three models make up most of them: no less spread than this
        if k == 'lorry':  # its cab is in no register. From looking at lorries: 1.75 m long, 2.7 m high where the whole is 3.5 m high
            J = np.array([0, 0, .35]); m = np.concatenate([m, [math.log(1.75), math.log(2.7) + .35 * (m[2] - math.log(3.5))]]); V = np.zeros((5, 5)); V[:3, :3] = C; V[4, :3] = J @ C; V[:3, 4] = V[4, :3]; V[3, 3] = .1 ** 2; V[4, 4] = J @ C @ J + .06 ** 2; C = V; names = [*names, 'cab', 'high']
        w, V = np.linalg.eigh(C); o = np.argsort(-w); w = np.maximum(w[o], 0); F = V[:, o] * np.sqrt(w); n = next(i for i in range(1, len(w) + 1) if all(math.sqrt(max(0, C[j, j] - (F[j, :i] ** 2).sum())) < (.012 if j < 3 else .03) for j in range(len(w)))); F = F * np.sign(F[0] + 1e-12)  # as many as it takes to have length, width and height to 1.2% and the rest to 3%
        num = lambda x: re.sub(r'^(-?)0\.', r'\1.', f'{x:.3f}').rstrip('0').rstrip('.').replace('-.000', '0') or '0'; row = lambda l: '[' + ', '.join('0' if abs(x) < .0005 else num(x) for x in l) + ']'
        print(f"  {k}: {{ " + ("names: ['" + "', '".join(names) + "'], " if k == 'lorry' else '') + f"mean: {row(m)}, by: [{', '.join(row(r[:n]) for r in F)}] }},  // {nl[k][2]:,} in the Netherlands" + (f", {ca[k][2]} model lines in Canada" if k in ca else ''))

if __name__ == '__main__':
    if len(sys.argv) != 3 or sys.argv[1] not in ('get', 'make'): sys.exit('python3 tests/sizes.py get|make FOLDER')
    (get if sys.argv[1] == 'get' else make)(sys.argv[2])
