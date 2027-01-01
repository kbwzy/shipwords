import { createFileRoute } from '@tanstack/react-router';
import { CategoryPage, categoryHead } from '~/site/pose-category-page';

export const Route = createFileRoute('/poses/category/balancing')({
  head: () => categoryHead('balancing'),
  component: () => <CategoryPage category="balancing" />,
});
