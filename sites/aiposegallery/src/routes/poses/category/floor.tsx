import { createFileRoute } from '@tanstack/react-router';
import { CategoryPage, categoryHead } from '~/site/pose-category-page';

export const Route = createFileRoute('/poses/category/floor')({
  head: () => categoryHead('floor'),
  component: () => <CategoryPage category="floor" />,
});
