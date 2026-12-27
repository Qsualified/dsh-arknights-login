"""Build and audit the offline/npm bundle and check the root Git-install layout."""

import argparse
import hashlib
from itertools import chain
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parent
PLUGIN = ROOT / 'plugin'
PACKAGE = 'dsh-arknights-login'
MEDIA_SUFFIXES = {'.aac', '.avi', '.flac', '.m4a', '.mkv', '.mov', '.mp3', '.mp4', '.ogg',
                  '.opus', '.wav', '.webm'}
LOCAL_NAMES = {'audio.generated.js', 'settings.json', 'profile', 'profiles', 'backup',
               'backups', 'frames', 'reference', 'development', 'node_modules'}


def read_manifest(directory, prefix):
    path = directory / 'package.json'
    manifest = json.loads(path.read_text(encoding='utf-8'))
    if manifest['name'] != PACKAGE or not re.fullmatch(
        r'1\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?', manifest['version'], re.ASCII
    ):
        raise ValueError(f'Unexpected package name or version in {path}')
    if 'dsh' in manifest.get('engines', {}):
        raise ValueError(f'{path} must not lock the DSH version')
    if any(manifest.get(key) for key in ('dependencies', 'optionalDependencies', 'peerDependencies',
                                         'bundleDependencies', 'bundledDependencies')):
        raise ValueError(f'{path} must not declare runtime dependencies')
    scripts = manifest.get('scripts', {})
    if (not prefix and scripts) or scripts.keys() & {
        'preinstall', 'install', 'postinstall', 'prepare', 'preprepare', 'postprepare',
        'prepack', 'postpack', 'prepublish', 'prepublishOnly',
    }:
        raise ValueError(f'{path} must not declare install or publish scripts')
    if manifest['dsh']['bundle']['patch'] != f'./{prefix}cordis.patch.yml':
        raise ValueError(f'Unexpected DSH bundle patch in {path}')
    if (manifest['main'].removeprefix('./') != f'{prefix}index.js'
            or manifest['exports']['.'] != f'./{prefix}index.js'):
        raise ValueError(f'Unexpected entry point in {path}')
    return manifest


def bundle_files(manifest):
    files = {'package/package.json': PLUGIN / 'package.json'}
    for name in manifest['files']:
        relative = PurePosixPath(name)
        if (not relative.parts or relative.is_absolute() or '..' in relative.parts
                or relative.as_posix() != name or '\\' in name or ':' in name):
            raise ValueError(f'Invalid bundle path: {name}')
        source = PLUGIN / relative
        if not source.exists():
            raise ValueError(f'Missing bundle path: {source}')
        paths = chain([source], source.rglob('*')) if source.is_dir() else [source]
        for path in paths:
            relative = path.relative_to(PLUGIN)
            if (path.resolve() != path or path.is_symlink()
                    or any(part.startswith('.') or part.lower() in LOCAL_NAMES for part in relative.parts)
                    or path.suffix.lower() in MEDIA_SUFFIXES | {'.bak', '.backup', '.tgz'}):
                raise ValueError(f'Unsafe or local bundle path: {path}')
            if path.is_file():
                files[f'package/{relative.as_posix()}'] = path
    for name in ('index.js', 'cordis.patch.yml', 'shared/assets.js', 'shared/config.js', 'shared/scene.js', 'shared/package.json',
                 manifest['icon'].removeprefix('./')):
        if f'package/{name}' not in files:
            raise ValueError(f'Required bundle file not listed in plugin/package.json: {name}')
    return files


def pack(npm, source, destination, filename):
    destination.mkdir()
    subprocess.run([npm, 'pack', '--offline', '--ignore-scripts', '--loglevel=error',
                    '--pack-destination', str(destination)],
                   cwd=source, check=True, stdout=subprocess.DEVNULL)
    return destination / filename


def audit_archive(archive, files):
    entries = {}
    with tarfile.open(archive, 'r:gz') as tar:
        for member in tar:
            if not member.isfile() or member.name not in files or member.name in entries:
                raise ValueError(f'Unexpected, unsafe or duplicate entry in {archive}: {member.name}')
            source = files[member.name].read_bytes()
            with tar.extractfile(member) as stream:
                if member.size != len(source) or stream.read() != source:
                    raise ValueError(f'Archive entry does not match its source: {member.name}')
            entries[member.name] = {'name': member.name, 'bytes': member.size,
                                    'sha256': hashlib.sha256(source).hexdigest()}
    if missing := files.keys() - entries.keys():
        raise ValueError(f'Missing entries in {archive}: {", ".join(sorted(missing))}')
    return {'status': 'PASS', 'archive': archive.name, 'bytes': archive.stat().st_size,
            'sha256': hashlib.sha256(archive.read_bytes()).hexdigest(),
            'files': [entries[name] for name in sorted(entries)],
            'checks': ['npm package/ layout and exact file list', 'no DSH version lock',
                       'no install scripts/dependencies', 'no bundled media or local files',
                       'unpacked bytes match source']}


def write_release(archive, audit, directory):
    directory.mkdir(parents=True, exist_ok=True)
    checksums = directory / 'SHA256SUMS.txt'
    lines = []
    if checksums.is_file():
        for line in checksums.read_text(encoding='ascii').splitlines():
            match = re.fullmatch(r'[0-9a-f]{64}  ([\w.+-]+\.tgz)', line, re.ASCII)
            if not match:
                raise ValueError(f'Invalid checksum entry in {checksums}: {line}')
            name = match[1]
            if name != archive.name and (directory / name).is_file():
                lines.append(line)
    with archive.open('rb') as source, (directory / archive.name).open('xb') as output:
        shutil.copyfileobj(source, output)
    (directory / 'package-audit.json').write_text(json.dumps(audit, indent=2) + '\n', encoding='utf-8')
    lines.append(f"{audit['sha256']}  {archive.name}")
    checksums.write_text('\n'.join(lines) + '\n', encoding='ascii')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--output-dir', type=Path, default=ROOT / 'release', help='release output (default: release/)')
    mode.add_argument('--check', action='store_true', help='pack and check both layouts without retaining artifacts')
    mode.add_argument('--audit', type=Path, metavar='PLUGIN_TGZ', help='check an existing plugin archive against source')
    args = parser.parse_args()
    plugin = read_manifest(PLUGIN, '')
    root = read_manifest(ROOT, 'plugin/')
    if root['version'] != plugin['version']:
        raise ValueError('Root and plugin package versions must match')
    if root['icon'].removeprefix('./') != 'plugin/' + plugin['icon'].removeprefix('./'):
        raise ValueError('Root and plugin must reference the same icon')
    files = bundle_files(plugin)
    filename = f"{plugin['name']}-{plugin['version']}.tgz"
    if args.audit:
        audit = audit_archive(args.audit, files)
    else:
        if not args.check and (args.output_dir / filename).exists():
            raise ValueError(f'Refuse to overwrite an existing release archive: {args.output_dir / filename}')
        npm = shutil.which('npm.cmd' if os.name == 'nt' else 'npm')
        if not npm:
            raise ValueError('npm is required to pack the release')
        with tempfile.TemporaryDirectory() as directory:
            temporary = Path(directory)
            root_files = {f'package/{name}': ROOT / name for name in ('package.json', 'README.md', 'LICENSE')}
            root_files.update({f"package/plugin/{name.removeprefix('package/')}": path for name, path in files.items()})
            audit_archive(pack(npm, ROOT, temporary / 'root', filename), root_files)
            archive = pack(npm, PLUGIN, temporary / 'plugin', filename)
            audit = audit_archive(archive, files)
            if not args.check:
                write_release(archive, audit, args.output_dir)
    print(json.dumps({key: value for key, value in audit.items() if key != 'files'}))


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, tarfile.TarError, subprocess.CalledProcessError) as error:
        raise SystemExit(f'Package release failed: {error}') from error
