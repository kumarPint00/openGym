#!/usr/bin/env python3
"""Build anonymous strength distributions from a dated public-domain OpenPowerlifting ZIP.
Usage: python3 scripts/data/build-strength-cohorts.py archive.zip frontend/src/data/strength-cohorts.json
Only aggregate lift-weight counts for cohorts >= 100 are emitted; no names/individual records.
"""
import collections, csv, hashlib, io, json, math, sys, zipfile
from pathlib import Path
archive, output = map(Path, sys.argv[1:])
age_bands = [(18,29),(30,39),(40,49),(50,59),(60,69),(70,79),(80,100)]
body_bands = [(30,49),(50,59),(60,69),(70,79),(80,89),(90,99),(100,119),(120,149),(150,250)]
fields = {'squat':'Best3SquatKg','bench':'Best3BenchKg','deadlift':'Best3DeadliftKg'}
min_n = 100
groups = collections.defaultdict(dict)
accepted=0
with zipfile.ZipFile(archive) as z:
    member, = [p for p in z.namelist() if p.endswith('.csv')]
    for r in csv.DictReader(io.TextIOWrapper(z.open(member),encoding='utf-8',newline='')):
        if (r['Sex'] not in ('M','F') or r['Equipment'] != 'Raw' or r['Event'] != 'SBD' or
            r['Tested'] != 'Yes' or r['Date'] < '2016-01-01' or not r['Place'].isdigit() or not r['Name']): continue
        try:
            age,bw = float(r['Age']),float(r['BodyweightKg'])
            if not (math.isfinite(age) and math.isfinite(bw)): continue
        except ValueError: continue
        ab=next((i for i,(a,b) in enumerate(age_bands) if a<=age and math.ceil(age)<=b),None)
        bb=next((i for i,(a,b) in enumerate(body_bands) if a<=bw<b+1),None)
        if ab is None or bb is None: continue
        accepted+=1
        name = r['Name'] # in-memory deduplication only; collisions/aliases remain possible
        for lift,field in fields.items():
            try: kg=float(r[field])
            except ValueError: continue
            if not math.isfinite(kg) or not 0<kg<=600: continue
            key=f"{r['Sex']}:{ab}:{bb}:{lift}"
            best=groups[key]
            deci=round(kg*10)
            best[name]=max(best.get(name,0),deci)
out={}
for key, athletes in sorted(groups.items()):
    if len(athletes)<min_n: continue
    hist=collections.Counter(athletes.values())
    # Suppress entire small cells (cohorts only); exact lift-weight counts are not personal records.
    out[key]=[len(athletes),sorted(hist.items())]
with archive.open('rb') as f:
    h=hashlib.sha256()
    for chunk in iter(lambda:f.read(1048576),b''): h.update(chunk)
    sha=h.hexdigest()
payload={'version':1,'source':'OpenPowerlifting','sourceFile':member,'sha256':sha,'from':'2016-01-01',
 'ageBands':age_bands,'bodyweightBands':body_bands,'minN':min_n,'eligibleMeetRows':accepted,'cohorts':out}
output.write_text(json.dumps(payload,separators=(',',':'))+'\n')
print(f'{accepted} eligible meet rows; {len(out)} cohorts with at least {min_n} lifters; {output.stat().st_size} bytes')
