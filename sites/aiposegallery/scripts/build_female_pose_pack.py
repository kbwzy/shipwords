"""Build a deterministic ZIP from the same published collection as the female page."""
import argparse
import json
import re
import subprocess
from pathlib import Path
from zipfile import BadZipFile, ZIP_STORED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'public/female-pose-references.zip'
README = """AI Pose Gallery — Female Pose Reference Pack

This pack contains {count} AI-generated WebP illustrations for drawing practice. These are individual images, not photographs or an anatomy atlas. Hands, joints, proportions and balance may contain errors.

Study the gesture, points of support and silhouette. For anatomy study, compare with real-life or anatomical references.

Browse the collection and drawing notes at:
https://aiposegallery.com/female-pose-reference
"""


def expected_contents(root: Path) -> dict[str, bytes]:
    module_uri = (root / 'src/site/female-pose-references.ts').as_uri()
    js = "import(process.argv[1]).then(m => console.log(JSON.stringify(m.FEMALE_POSE_REFERENCES.map(p => p.source))))"
    sources = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js, module_uri], text=True))
    if not sources or len(set(sources)) != len(sources):
        raise ValueError('Empty or duplicate female reference collection')
    contents = {}
    for source in sources:
        if not isinstance(source, str) or not re.fullmatch(r'/poses/[a-z0-9-]+\.webp', source):
            raise ValueError('Invalid female reference path')
        image = root / 'public' / source.lstrip('/')
        data = image.read_bytes()
        if len(data) < 12 or data[:4] != b'RIFF' or data[8:12] != b'WEBP':
            raise ValueError(f'Invalid WebP: {image.name}')
        contents[image.name] = data
    contents['README.txt'] = README.format(count=len(sources)).encode()
    return contents


def write_pack(path: Path, contents: dict[str, bytes]) -> None:
    with ZipFile(path, 'w', compression=ZIP_STORED) as archive:
        for name in sorted(contents):
            info = ZipInfo(name, date_time=(2026, 11, 15, 0, 0, 0))
            info.compress_type = ZIP_STORED
            info.external_attr = 0o100644 << 16
            archive.writestr(info, contents[name])


def verify_pack(path: Path, contents: dict[str, bytes]) -> None:
    try:
        with ZipFile(path) as archive:
            names = archive.namelist()
            if len(names) != len(contents) or set(names) != set(contents):
                raise ValueError('ZIP contents do not match the female collection; rebuild the pack')
            if any(archive.read(name) != data for name, data in contents.items()):
                raise ValueError('ZIP contents are stale; rebuild the pack')
    except (OSError, BadZipFile) as exc:
        raise ValueError(f'Cannot read female pose ZIP: {exc}') from exc


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true', help='Verify the ZIP against the published collection')
    args = parser.parse_args()
    contents = expected_contents(ROOT)
    if args.check:
        verify_pack(OUTPUT, contents)
        print(f'Female pose ZIP matches {len(contents) - 1} published images')
    else:
        write_pack(OUTPUT, contents)
        verify_pack(OUTPUT, contents)
        print(f'Created {OUTPUT} ({OUTPUT.stat().st_size} bytes, {len(contents) - 1} images)')


if __name__ == '__main__':
    main()
