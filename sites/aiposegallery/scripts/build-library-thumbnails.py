"""Build or verify the small WebPs used by the library's browsing grid.

Regeneration needs Pillow with WebP support; --check uses only the standard library.
"""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'
MANIFEST = ROOT / 'scripts/library-thumbnails.json'


def sources() -> list[str]:
    library = (ROOT / 'src/site/pose-library.ts').as_uri()
    male = (ROOT / 'src/site/male-pose-references.ts').as_uri()
    upper = (ROOT / 'src/site/upper-body-originals.ts').as_uri()
    action = (ROOT / 'src/site/action-originals.ts').as_uri()
    js = """Promise.all([import(process.argv[1]), import(process.argv[2]), import(process.argv[3]), import(process.argv[4])]).then(([a,b,c,d]) =>
      console.log(JSON.stringify([...a.POSES.flatMap(p => [p.source, a.poseViewImage(p.id, 'side'), a.poseViewImage(p.id, 'back')]), ...b.MALE_POSE_REFERENCES.map(p => b.malePoseImage(p.id)), ...c.UPPER_BODY_ORIGINALS.map(p => p.source), ...d.ACTION_ORIGINALS.map(p => p.source)])))"""
    paths = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js, library, male, upper, action], text=True))
    if not paths or len(paths) != len(set(paths)) or any(not re.fullmatch(r'/(?:poses|male-poses|upper-body-studies|action-studies)/[a-z0-9-]+\.webp', p) for p in paths):
        raise ValueError('Invalid or duplicate library image paths')
    return sorted(paths)


def thumb_path(source: str) -> str:
    directory, name = source.rsplit('/', 1)
    return f'{directory}/thumb/{name}'


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def verify(paths: list[str]) -> None:
    manifest = json.loads(MANIFEST.read_text())
    if set(manifest) != set(paths):
        raise ValueError('Thumbnail manifest does not match the library')
    for source in paths:
        target = thumb_path(source)
        original = (PUBLIC / source.lstrip('/')).read_bytes()
        thumbnail = (PUBLIC / target.lstrip('/')).read_bytes()
        if thumbnail[:4] != b'RIFF' or thumbnail[8:12] != b'WEBP':
            raise ValueError(f'Invalid thumbnail: {target}')
        if manifest[source] != {'source_sha256': digest(original), 'thumbnail_sha256': digest(thumbnail)}:
            raise ValueError(f'Stale thumbnail: {target}')
    print(f'Library thumbnails match {len(paths)} published images')


def build(paths: list[str]) -> None:
    from PIL import Image
    manifest = {}
    for source in paths:
        source_file = PUBLIC / source.lstrip('/')
        target = PUBLIC / thumb_path(source).lstrip('/')
        target.parent.mkdir(parents=True, exist_ok=True)
        with Image.open(source_file) as image:
            if image.width < 480:
                raise ValueError(f'Source too narrow: {source}')
            height = round(image.height * 480 / image.width)
            image.resize((480, height), Image.Resampling.LANCZOS).save(target, format='WEBP', quality=80, method=6)
        manifest[source] = {'source_sha256': digest(source_file.read_bytes()), 'thumbnail_sha256': digest(target.read_bytes())}
    MANIFEST.write_text(json.dumps(manifest, indent=2, sort_keys=True) + '\n')


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    paths = sources()
    if not args.check:
        build(paths)
    verify(paths)


if __name__ == '__main__':
    main()
