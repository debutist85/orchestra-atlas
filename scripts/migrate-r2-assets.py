#!/usr/bin/env python3
"""Stage 5.5 R2 inventory and conditional migration. Dry-run by default."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
from urllib.parse import quote, urlencode, urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
LEGACY_PREFIX = 'orchestra-atlas/'
EXCERPT = 'audio/beethoven-7th-2nd/'
CONTENT_HEADERS = {'content-type', 'content-encoding', 'cache-control',
                   'content-language', 'content-disposition', 'expires'}

def validated_candidates():
    directory = ROOT / 'reports/recordings/trumpet-recovery'
    record = json.loads((ROOT / 'docs/trumpet-recovery-validation.json').read_text())
    rows = record['chunks']
    if len(rows) != 30:
        raise RuntimeError('Expected 30 reviewed Trumpet chunks')
    result = []
    for index, row in enumerate(rows):
        name = f'{index:03}.m4a'
        frames = 306362 if index == 29 else 661500
        if row['name'] != name or row['startFrame'] != index * 661500 or row['frames'] != frames:
            raise RuntimeError(f'Trumpet timeline mismatch: {name}')
        path = directory / name
        stored = path.read_bytes()
        if len(stored) != row['bytes'] or hashlib.sha256(stored).hexdigest() != row['sha256']:
            raise RuntimeError(f'Trumpet candidate checksum mismatch: {name}')
        result.append((path, 'assets/' + EXCERPT + 'stems/chunks/trumpet/' + name,
                       {'Size': str(len(stored)), 'ETag': '"' + hashlib.md5(stored).hexdigest() + '"'}))
    return result

def publish_candidate(destination, path, key, expected, existing, template):
    if existing is None:
        status, _, _ = destination.request('PUT', key, headers={**template, 'If-None-Match': '*'}, upload=path)
        if status not in (200, 201):
            raise RuntimeError(f'Trumpet conditional upload: HTTP {status}')
    status, headers, _ = destination.request('HEAD', key)
    if status != 200 or headers.get('etag') != expected['ETag'] or headers.get('content-length') != expected['Size']:
        raise RuntimeError(f'Trumpet stored metadata mismatch: {path.name}')
    # Independent byte check against the approved local candidate.
    status, _, stored = destination.request('GET', key)
    if status != 200 or hashlib.sha256(stored).digest() != hashlib.sha256(path.read_bytes()).digest():
        raise RuntimeError(f'Trumpet destination SHA-256 mismatch: {path.name}')
    if metadata(headers) != template:
        raise RuntimeError(f'Trumpet delivery metadata mismatch: {path.name}')
    return existing is None

def validate_manifest(source, listing, legacy, candidates):
    old_key = LEGACY_PREFIX + EXCERPT + 'stems/chunks/manifest.json'
    status, _, raw = source.request('GET', old_key)
    expected = 'daef55e056a1260e1d24361c396102b01c317b98dc1c87f22aefc8c60193bc98'
    if status != 200 or hashlib.sha256(raw).hexdigest() != expected:
        raise RuntimeError('Unexpected legacy manifest contents')
    manifest = json.loads(raw)
    if (manifest['stemPath'], manifest['sampleRate'], manifest['framesPerChunk'], manifest['frameCount'],
        manifest['chunkCount'], manifest['format'], len(set(manifest['stems']))) != (
            '{stemId}/{index}.m4a', 44100, 661500, 19489862, 30, 'aac', 15):
        raise RuntimeError('Unexpected AAC manifest timeline')
    local = {key: row for _, key, row in candidates}
    for stem in manifest['stems']:
        for index in range(manifest['chunkCount']):
            suffix = EXCERPT + f'stems/chunks/{stem}/{index:03}.m4a'
            key = 'assets/' + suffix
            expected_row = local.get(key) if stem == 'trumpet' else legacy.get(LEGACY_PREFIX + suffix)
            actual = listing.get(key)
            if not expected_row or not actual or not same_content(expected_row, actual):
                raise RuntimeError(f'Missing or differing public AAC chunk: {key}')
    return old_key, manifest

def validate_profiles(destination, manifest):
    masks = []
    source_digests = []
    for kind, interval in (('gain.runtime', 0.01), ('runtime', 0.02)):
        key = 'assets/' + EXCERPT + f'activity/beethoven-7th-2nd.{kind}.json'
        status, headers, raw = destination.request('GET', key)
        if status != 200 or headers.get('content-type', '').split(';')[0] != 'application/json':
            raise RuntimeError(f'Public profile unavailable: {key}')
        if headers.get('content-encoding') != 'br':
            raise RuntimeError(f'Expected the published Brotli profile: {key}')
        decoded = subprocess.check_output([
            'node', '-e', "process.stdout.write(require('node:zlib').brotliDecompressSync(require('node:fs').readFileSync(0)))"
        ], input=raw)
        profile = json.loads(decoded)
        chunks = profile['chunks']
        expected_stems = set(manifest['stems']) - {'full_orchestra'}
        if (profile['excerptId'] != manifest['excerptId'] or abs(profile['duration'] - manifest['duration']) > 1e-8
                or profile['sampleInterval'] != interval or chunks['duration'] != manifest['chunkDuration']
                or set(chunks['stems']) != expected_stems
                or any(len(mask) != manifest['chunkCount'] or set(mask) - {0, 1} for mask in chunks['stems'].values())):
            raise RuntimeError(f'Public profile timeline or masks differ from the manifest: {key}')
        masks.append(chunks['stems'])
        source_digests.append(profile['runtime']['sourceSha256'])
    if masks[0] != masks[1] or source_digests[0] != source_digests[1]:
        raise RuntimeError('The public gain and visual profiles disagree')
    expected_trumpet = {7, 8, 9, 10, 11, 12, 15, 18, 19, 22, 23, 24, 25, 26}
    if {i for i, audible in enumerate(masks[0]['trumpet']) if audible} != expected_trumpet:
        raise RuntimeError('Public Trumpet mask differs from the verified recovery')


def inventory_plan(legacy, approved):
    for row in legacy.values():
        key = row['Key']
        path = key.removeprefix(LEGACY_PREFIX)
        if path == key or path.endswith('/'):
            continue
        if path.startswith(EXCERPT + 'stems/chunks/') and path.endswith('.opus'):
            yield 'PRIVATE', key, 'assets/archive/legacy/' + path, None
        elif path.startswith('3d/') and path.endswith('.json'):
            yield 'PRIVATE', key, 'assets/provenance/legacy/' + path, None
        elif path == '3d/violin/violin-web-anchors.glb':
            yield 'PRIVATE', key, 'assets/archive/legacy/' + path, None
        elif path.startswith(('audio/', '3d/', 'videos/', 'licenses/optimized/')):
            hold = None
            if path == EXCERPT + 'stems/chunks/manifest.json':
                hold = 'missing Trumpet AAC'
            elif not approved and not path.startswith((EXCERPT + 'activity/', 'licenses/optimized/')):
                hold = 'redistribution rights pending'
            yield 'PUBLIC', key, 'assets/' + path, hold
            if path == '3d/flute/flute.glb':
                yield 'PRIVATE', key, 'assets/3d/originals/flute/flute.glb', None

class R2:
    def __init__(self, scope, config):
        endpoint = config.get(f'R2_{scope}_ENDPOINT') or config['R2_PUBLIC_ENDPOINT']
        origin = urlsplit(endpoint)
        if origin.scheme != 'https' or not origin.hostname.endswith('.r2.cloudflarestorage.com'):
            raise ValueError('Expected an HTTPS R2 S3 endpoint')
        self.origin = 'https://' + origin.hostname
        self.bucket = config[f'R2_{scope}_BUCKET']
        self.user = config[f'R2_{scope}_ACCESS_KEY_ID'] + ':' + config[f'R2_{scope}_SECRET_ACCESS_KEY']

    def request(self, method, key='', query=None, headers=None, upload=None, output=None):
        with tempfile.TemporaryFile() as dumped:
            args = ['curl', '--silent', '--show-error', '--max-time', '90',
                    '--aws-sigv4', 'aws:amz:auto:s3', '--config', '-',
                    '--dump-header', '/dev/fd/' + str(dumped.fileno())]
            args += ['--head'] if method == 'HEAD' else ['--request', method]
            for name, value in (headers or {}).items():
                args += ['--header', f'{name}: {value}']
            if upload:
                args += ['--upload-file', str(upload)]
            if output:
                args += ['--output', str(output)]
            url = self.origin + '/' + quote(self.bucket) + ('/' + quote(key) if key else '')
            if query:
                url += '?' + urlencode(query)
            result = subprocess.run(args + [url], input=('user = ' + json.dumps(self.user) + '\n').encode(),
                                    capture_output=True, pass_fds=(dumped.fileno(),))
            if result.returncode:
                raise RuntimeError(f'{method} {self.bucket}/{key}: curl exit {result.returncode}')
            dumped.seek(0)
            block = dumped.read().decode('iso-8859-1').strip().split('\r\n\r\n')[-1]
        status_line, *lines = block.splitlines()
        status = int(status_line.split()[1])
        fields = {k.lower(): v.strip() for k, v in (line.split(':', 1) for line in lines if ':' in line)}
        return status, fields, result.stdout

    def list(self):
        rows = {}
        query = {'list-type': 2, 'max-keys': 1000}
        while True:
            status, _, body = self.request('GET', query=query)
            if status != 200:
                raise RuntimeError(f'Cannot list {self.bucket}: HTTP {status}')
            root = ET.fromstring(body)
            for record in root.findall('{*}Contents'):
                row = {el.tag.split('}')[-1]: el.text for el in record}
                rows[row['Key']] = row
            cursor = root.findtext('{*}NextContinuationToken')
            if not cursor:
                return rows
            query['continuation-token'] = cursor

def metadata(headers):
    return {k: v for k, v in headers.items() if k in CONTENT_HEADERS or k.startswith('x-amz-meta-')}

def plain_etag(etag):
    value = etag.strip('"')
    return len(value) == 32 and all(ch in '0123456789abcdef' for ch in value)

def same_content(left, right):
    # The current migration consists of single-part objects. Treat other
    # ETags as unresolved rather than claiming that they are content hashes.
    return left['Size'] == right['Size'] and plain_etag(left['ETag']) and left['ETag'] == right['ETag']

def migrate(source, destination, row, key):
    old_key = row['Key']
    status, original, _ = source.request('HEAD', old_key)
    if status != 200 or original.get('etag') != row['ETag'] or original.get('content-length') != row['Size']:
        raise RuntimeError('source changed since listing')
    if not plain_etag(row['ETag']):
        raise RuntimeError('source lacks a verifiable single-part checksum')
    copy_headers = {
        'x-amz-copy-source': quote('/' + source.bucket + '/' + old_key),
        'x-amz-copy-source-if-match': row['ETag'],
        'cf-copy-destination-if-none-match': '*',
        'x-amz-metadata-directive': 'COPY',
    }
    # Approved recordings are transferred from the owner's authenticated library.
    # The bucket-scoped writer cannot read the legacy bucket with CopyObject.
    model = key.startswith('assets/3d/') and key.endswith('.glb')
    if old_key.endswith(('.m4a', '.opus', '.mp4', '.webm')) or model:
        status = 403
    else:
        status, _, body = destination.request('PUT', key, headers=copy_headers)
    if status in (401, 403):
        with tempfile.TemporaryDirectory(prefix='atlas-r2-copy-') as temp:
            path = Path(temp) / 'object'
            status, _, _ = source.request('GET', old_key, headers={'If-Match': row['ETag']}, output=path)
            if status != 200:
                raise RuntimeError(f'source GET: HTTP {status}')
            digest = hashlib.md5()
            with path.open('rb') as stream:
                for block in iter(lambda: stream.read(1024 * 1024), b''):
                    digest.update(block)
            checksum = digest.hexdigest()
            if path.stat().st_size != int(row['Size']) or checksum != row['ETag'].strip('"'):
                raise RuntimeError('source stored bytes failed verification')
            if model:
                record = json.loads((ROOT / 'public/licenses/optimized' / (Path(key).stem + '.json')).read_text())
                with path.open('rb') as stream:
                    digest = hashlib.sha256()
                    for block in iter(lambda: stream.read(1024 * 1024), b''):
                        digest.update(block)
                if record['assetPath'] != key.removeprefix('assets/') or digest.hexdigest() != record['assetSha256']:
                    raise RuntimeError('GLB differs from its reviewed provenance SHA-256')
            status, _, body = destination.request('PUT', key, headers={**metadata(original), 'If-None-Match': '*'}, upload=path)
    if status not in (200, 201) or (body and ET.fromstring(body).tag.split('}')[-1] == 'Error'):
        raise RuntimeError(f'conditional write: HTTP {status}')
    status, copied, _ = destination.request('HEAD', key)
    if (status != 200 or copied.get('etag') != row['ETag'] or copied.get('content-length') != row['Size']
            or metadata(copied) != metadata(original)):
        raise RuntimeError('destination checksum, size or metadata differs after write')

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply', action='store_true')
    parser.add_argument('--approved-publication', action='store_true', help='Include owner-approved public media and local Trumpet candidates')
    parser.add_argument('--publish-manifest', action='store_true', help='Verify every public AAC chunk before creating the original manifest')

    parser.add_argument('--skip-audio-archive', action='store_true', help='Defer the private historical Opus archive')
    parser.add_argument('--scope', choices=('PRIVATE', 'PUBLIC'))
    args = parser.parse_args()
    if args.publish_manifest and not args.approved_publication:
        parser.error('--publish-manifest requires --approved-publication')

    config = json.loads(subprocess.check_output([
        'node', '-e', "process.stdout.write(JSON.stringify(require('node:util').parseEnv(require('fs').readFileSync('.env.local','utf8'))))"
    ], cwd=ROOT))
    buckets = {scope: R2(scope, config) for scope in ('LEGACY', 'PRIVATE', 'PUBLIC')}
    with ThreadPoolExecutor(3) as pool:
        listings = dict(zip(buckets, pool.map(lambda bucket: bucket.list(), buckets.values())))
    for scope, rows in listings.items():
        print('Inventory', scope, len(rows), sum(int(row['Size']) for row in rows.values()), flush=True)
    if args.approved_publication:
        approved_rows = sorted(
            (key, listings['LEGACY'][key]['Size'], listings['LEGACY'][key]['ETag'])
            for scope, key, _, _ in inventory_plan(listings['LEGACY'], True)
            if scope == 'PUBLIC'
        )
        digest = hashlib.sha256(json.dumps(approved_rows, separators=(',', ':')).encode()).hexdigest()
        if digest != 'a8b15aa12d33cdb75eaa0e9cd0326e70ef36531c5e81044a00f44fa0cddf97a6':
            raise SystemExit('The legacy public candidate set differs from the owner-approved inventory')
    if args.publish_manifest:
        candidates = validated_candidates()
        old_key, manifest = validate_manifest(buckets['LEGACY'], listings['PUBLIC'], listings['LEGACY'], candidates)
        validate_profiles(buckets['PUBLIC'], manifest)
        key = 'assets/' + EXCERPT + 'stems/chunks/manifest.json'
        source_row = listings['LEGACY'][old_key]
        existing = listings['PUBLIC'].get(key)
        if existing and not same_content(source_row, existing):
            raise RuntimeError(f'Public manifest conflict: {key}')
        if args.apply and not existing:
            migrate(buckets['LEGACY'], buckets['PUBLIC'], source_row, key)
        print('Verified all 450 AAC chunks, gain and visual masks, and the unchanged manifest.', flush=True)
        return
    stats, pending, conflicts = {}, [], []
    def classify(item):
        scope, old_key, key, hold = item
        row = listings['LEGACY'][old_key]
        existing = listings[scope].get(key)
        state = 'missing'
        if existing:
            state = 'identical' if same_content(row, existing) else 'conflict'
            if state == 'identical':
                source_status, source_headers, _ = buckets['LEGACY'].request('HEAD', old_key)
                target_status, target_headers, _ = buckets[scope].request('HEAD', key)
                if (source_status, target_status) != (200, 200) or metadata(source_headers) != metadata(target_headers):
                    state = 'conflict'
        return scope, old_key, key, hold, row, state

    with ThreadPoolExecutor(12) as pool:
        classified = list(pool.map(classify, inventory_plan(listings['LEGACY'], args.approved_publication)))
    for scope, old_key, key, hold, row, state in classified:
        if state == 'conflict':
            conflicts.append(f'{scope}/{key}')
        elif args.skip_audio_archive and scope == 'PRIVATE' and old_key.endswith('.opus'):
            state = 'deferred: historical Opus archive'
        elif hold:
            state = 'held: ' + hold
        elif state == 'missing' and (not args.scope or scope == args.scope):
            pending.append((scope, row, key))
        count, size = stats.get((scope, state), (0, 0))
        stats[scope, state] = (count + 1, size + int(row['Size']))
    for (scope, state), (count, size) in sorted(stats.items()):
        print('Plan', scope, state, count, size, flush=True)
    candidates = validated_candidates() if args.approved_publication else []
    for _, key, expected in candidates:
        existing = listings['PUBLIC'].get(key)
        if existing and not same_content(expected, existing):
            conflicts.append(f'PUBLIC/{key}')
    if candidates:
        print('Plan PUBLIC recovered Trumpet', len(candidates), sum(int(row['Size']) for _, _, row in candidates))
    if conflicts:
        raise SystemExit('Destination conflicts: ' + ', '.join(conflicts))
    if not args.apply:
        return
    results = {'copied': [0, 0], 'failed': [0, 0]}
    def copy(task):
        scope, row, key = task
        try:
            migrate(buckets['LEGACY'], buckets[scope], row, key)
            return 'copied', int(row['Size'])
        except Exception as error:
            print(f'Failed {scope}/{key}: {error}', flush=True)
            return 'failed', int(row['Size'])
    with ThreadPoolExecutor(8) as pool:
        for state, size in pool.map(copy, pending):
            results[state][0] += 1
            results[state][1] += size
    print('Execution', json.dumps(results), flush=True)
    if candidates and not results['failed'][0] and args.scope != 'PRIVATE':
        status, heads, _ = buckets['LEGACY'].request('HEAD', LEGACY_PREFIX + EXCERPT + 'stems/chunks/horn/007.m4a')
        if status != 200:
            raise RuntimeError('Could not inspect reference AAC delivery metadata')
        template = metadata(heads)
        with ThreadPoolExecutor(8) as pool:
            created = list(pool.map(lambda row: publish_candidate(buckets['PUBLIC'], *row, listings['PUBLIC'].get(row[1]), template), candidates))
        print('Trumpet SHA-256 verified', len(created), 'created', sum(created), flush=True)
    if results['failed'][0]:
        raise SystemExit(1)

if __name__ == '__main__':
    main()
