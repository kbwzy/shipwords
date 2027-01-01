import { describe, expect, it, vi } from 'vitest';

const routePaths = vi.hoisted(() => [] as string[]);

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: (path: string) => {
    routePaths.push(path);
    return (options: object) => ({ options });
  },
  Link: () => null,
}));

import '../src/routes/poses/category/action';
import '../src/routes/poses/category/balancing';
import '../src/routes/poses/category/fashion';
import '../src/routes/poses/category/floor';
import '../src/routes/poses/category/seated';
import '../src/routes/poses/category/standing';
import '../src/routes/poses/category/upper-body';

describe('category route manifest', () => {
  it('registers only concrete category paths', () => {
    expect(routePaths).toEqual([
      '/poses/category/action',
      '/poses/category/balancing',
      '/poses/category/fashion',
      '/poses/category/floor',
      '/poses/category/seated',
      '/poses/category/standing',
      '/poses/category/upper-body',
    ]);
    expect(routePaths.some((path) => path.includes('$category'))).toBe(false);
  });
});
