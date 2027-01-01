import { createFileRoute } from '@tanstack/react-router';
import { CategoryPage, categoryHead } from '~/site/pose-category-page';

export const Route = createFileRoute('/poses/category/upper-body')({
  head: () => categoryHead('upper-body'),
  component: () => <CategoryPage category="upper-body" />,
});
