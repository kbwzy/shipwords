import tempfile
import unittest
import json
import subprocess
from pathlib import Path
from zipfile import ZipFile

from build_female_pose_pack import ROOT, expected_contents, verify_pack, write_pack


class FemalePosePackTest(unittest.TestCase):
    def test_actual_collection_is_complete_and_stale_images_are_rejected(self):
        expected = expected_contents(ROOT)
        images = {name: data for name, data in expected.items() if name.endswith('.webp')}
        source = (ROOT / 'src/site/female-pose-references.ts').as_uri()
        js = "import(process.argv[1]).then(m => console.log(JSON.stringify(m.FEMALE_POSE_REFERENCES.map(p => p.source))))"
        sources = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js, source], text=True))
        self.assertGreater(len(sources), 0)
        self.assertEqual(set(images), {Path(source).name for source in sources})
        self.assertEqual(len(images), len(sources))
        self.assertIn(f'{len(images)} AI-generated'.encode(), expected['README.txt'])
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'pack.zip'
            write_pack(path, expected)
            verify_pack(path, expected)
            changed = dict(expected)
            name = next(iter(images))
            changed[name] += b'changed'
            with self.assertRaisesRegex(ValueError, 'stale'):
                verify_pack(path, changed)
            changed = dict(expected)
            changed['new-image.webp'] = b'new image'
            with self.assertRaisesRegex(ValueError, 'contents'):
                verify_pack(path, changed)
            with ZipFile(path, 'a') as archive:
                archive.writestr('unpublished.webp', b'extra')
            with self.assertRaisesRegex(ValueError, 'contents'):
                verify_pack(path, expected)


if __name__ == '__main__':
    unittest.main()
