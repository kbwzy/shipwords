from pathlib import Path
import argparse
import json
import subprocess
from zipfile import ZIP_STORED, BadZipFile, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parents[1]
POSE_DIR = ROOT / "public" / "male-poses"
OUTPUT = ROOT / "public" / "male-pose-references.zip"
README = """AI Pose Gallery — Male Pose Reference Pack

This pack contains {count} AI-generated WebP illustrations for drawing practice. They are not photographs or an anatomy atlas; hands, joints, proportions, and balance may contain errors.

Choose a pose and study its line of action, support points, and silhouette. For anatomy study, compare with real-life or anatomical references.

Browse the page and its individual drawing cues at:
https://aiposegallery.com/male-pose-reference
"""


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="Check that the existing ZIP matches the published collection")
    args = parser.parse_args()

    # Node 24+ can strip types from this data-only module. Use the same IDs as the page,
    # rather than including unpublished images that happen to exist in the directory.
    module_uri = (ROOT / "src" / "site" / "male-pose-references.ts").as_uri()
    js = "import(process.argv[1]).then(m => console.log(JSON.stringify(m.MALE_POSE_REFERENCES.map(p => p.id))))"
    ids = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", js, module_uri], text=True))
    if not ids or len(set(ids)) != len(ids) or any(not isinstance(i, str) or not i or any(c not in 'abcdefghijklmnopqrstuvwxyz0123456789-' for c in i) for i in ids):
        raise SystemExit("Invalid or duplicate male pose IDs")
    images = [POSE_DIR / f"{pose_id}.webp" for pose_id in sorted(ids)]
    readme = README.format(count=len(images)).encode()

    for image in images:
        if not image.is_file():
            raise SystemExit(f"Missing image: {image.name}")
        data = image.read_bytes()
        if len(data) < 12 or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
            raise SystemExit(f"Invalid WebP image: {image.name}")

    expected = {image.name: image.read_bytes() for image in images}
    expected["README.txt"] = readme
    if args.check:
        try:
            with ZipFile(OUTPUT) as archive:
                names = archive.namelist()
                if len(names) != len(expected) or set(names) != set(expected):
                    raise SystemExit("ZIP contents do not match the male pose collection; rebuild the pack")
                if any(archive.read(name) != data for name, data in expected.items()):
                    raise SystemExit("ZIP contents are stale; rebuild the pack")
        except (OSError, ValueError, BadZipFile) as exc:
            raise SystemExit(f"Cannot read male pose ZIP: {exc}") from exc
        print(f"Male pose ZIP matches {len(images)} published images")
        return

    with ZipFile(OUTPUT, "w", compression=ZIP_STORED) as archive:
        for image in images:
            info = ZipInfo(image.name, date_time=(2026, 11, 15, 0, 0, 0))
            info.compress_type = ZIP_STORED
            info.external_attr = 0o100644 << 16
            archive.writestr(info, image.read_bytes())

        info = ZipInfo("README.txt", date_time=(2026, 11, 15, 0, 0, 0))
        info.compress_type = ZIP_STORED
        info.external_attr = 0o100644 << 16
        archive.writestr(info, readme)

    print(f"Created {OUTPUT} ({OUTPUT.stat().st_size} bytes, {len(images)} WebP images)")


if __name__ == "__main__":
    main()
