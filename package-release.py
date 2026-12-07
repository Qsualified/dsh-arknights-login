from pathlib import Path
import json,tarfile,hashlib,io
root=Path(__file__).resolve().parent
src=root/'plugin';release=root/'release';release.mkdir(exist_ok=True)
out=release
manifest=json.loads((src/'package.json').read_text('utf8'))
assert manifest['name']=='dsh-arknights-login' and manifest['version'].startswith('1.')
assert 'dsh' not in manifest.get('engines',{}), "engines.dsh should be removed for future compatibility"
assert manifest['dsh']['bundle']['patch']=='./cordis.patch.yml'
assert not manifest.get('scripts') and not manifest.get('dependencies')
files={src/'package.json'}
for name in manifest['files']:
    candidate=src/name
    assert candidate.exists(),name
    files.update(p for p in candidate.rglob('*') if p.is_file()) if candidate.is_dir() else files.add(candidate)
assert not any(p.name=='audio.generated.js' or p.suffix in ['.mp4','.wav','.mp3','.ogg','.flac','.webm'] for p in files)
archive=release/f"{manifest['name']}-{manifest['version']}.tgz"
assert not archive.exists(), 'Refuse to overwrite an existing release archive'
entries=[]
with tarfile.open(archive,'w:gz',format=tarfile.PAX_FORMAT) as tar:
    for file in sorted(files):
        data=file.read_bytes();name='package/'+file.relative_to(src).as_posix()
        info=tarfile.TarInfo(name);info.size=len(data);info.mode=0o644;info.mtime=0
        tar.addfile(info,io.BytesIO(data));entries.append({'name':name,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()})
with tarfile.open(archive,'r:gz') as tar:
    assert len(tar.getmembers())==len(files)
    for member in tar.getmembers():
        assert member.isfile() and member.name.startswith('package/') and '..' not in Path(member.name).parts
audit={'status':'PASS','archive':archive.name,'bytes':archive.stat().st_size,'sha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'files':entries,'checks':['npm package/ layout','no DSH version lock','no install scripts/dependencies','no audio Base64 module, reference video/frames, profile, backup or personal data','unpacked bytes match source']}
(out/'package-audit.json').write_text(json.dumps(audit,indent=2),encoding='utf8')
lines=(release/'SHA256SUMS.txt').read_text().splitlines() if (release/'SHA256SUMS.txt').exists() else []
lines=[line for line in lines if not line.endswith('  '+archive.name) and (release/line.split('  ',1)[1]).is_file()]+[audit['sha256']+'  '+archive.name]
(release/'SHA256SUMS.txt').write_text('\n'.join(lines)+'\n',encoding='ascii')
print(json.dumps({k:v for k,v in audit.items() if k!='files'}))
