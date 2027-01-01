import { createFileRoute } from '@tanstack/react-router';
import { CategoryPage, categoryHead } from '~/site/pose-category-page';

export const Route = createFileRoute('/poses/category/standing')({
  head: () => categoryHead('standing'),
  component: () => <CategoryPage category="standing" />,
});
