import { createFileRoute } from '@tanstack/react-router';
import { CategoryPage, categoryHead } from '~/site/pose-category-page';

export const Route = createFileRoute('/poses/category/action')({
  head: () => categoryHead('action'),
  component: () => <CategoryPage category="action" />,
});
