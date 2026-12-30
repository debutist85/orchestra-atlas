"""Publish only the selected Atlas studio bytes to immutable R2 keys."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import runpy
import subprocess

BASE = 'assets/3d/studio/r186-128-ae0e8394329d5736'
RAW_SHA = 'ae0e8394329d57360df0896f54169678ae46a5f0e13cd2899bc3bdd55a35a078'
FORMATS = {
    'gzip': ('gz', 341983, '6c6bfe8a36180308eafd7c8631ff51d80a375d3020768dfa238e7302fad6409e'),
    'br': ('br', 237854, '35c0cb722a4bde85d99cb3c81f232ec89cc7a4b1c1bda734f18e4e61c87dcad0'),
}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('bake', type=Path)
    parser.add_argument('--publish', action='store_true')
    args = parser.parse_args()
    files = []
    for coding, (ext, size, digest) in FORMATS.items():
        artifact = args.bake / f'studio-r186.rgba16f.{ext}'
        encoded = artifact.read_bytes()
        decoded = gzip.decompress(encoded) if coding == 'gzip' else subprocess.check_output(
            ['node', '-e', "process.stdout.write(require('node:zlib').brotliDecompressSync(require('node:fs').readFileSync(0)))"],
            input=encoded)
        if len(encoded) != size or hashlib.sha256(encoded).hexdigest() != digest:
            parser.error(f'{artifact} differs from the selected encoded artifact')
        if len(decoded) != 1572864 or hashlib.sha256(decoded).hexdigest() != RAW_SHA:
            parser.error(f'{artifact} differs from the selected decoded atlas')
        key = f'{BASE}/studio.rgba16f.{coding}.bin'
        files.append((coding, artifact, key))
        print(f'{key} verified {size} bytes SHA-256 {digest}', flush=True)

    if not args.publish:
        return
    config = json.loads(subprocess.check_output([
        'node', '-e', "process.stdout.write(JSON.stringify(require('node:util').parseEnv(require('node:fs').readFileSync('.env.local','utf8'))))"
    ]))
    r2 = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'migrate-r2-assets.py'))['R2']('PUBLIC', config)
    for coding, artifact, key in files:
        status, _, _ = r2.request('PUT', key, headers={
            'If-None-Match': '*',
            'Content-Type': 'application/octet-stream',
            'Content-Encoding': coding,
            'Cache-Control': 'public, max-age=31536000, immutable',
            'x-amz-meta-decoded-sha256': RAW_SHA,
            'x-amz-meta-three-revision': '186',
        }, upload=artifact)
        print(f'{key} PUT HTTP {status}', flush=True)
        if status not in {200, 201, 412}:
            raise SystemExit(1)

if __name__ == '__main__':
    main()
