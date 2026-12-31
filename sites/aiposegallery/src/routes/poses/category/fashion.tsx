import { createFileRoute } from '@tanstack/react-router';
import { CategoryPage, categoryHead } from '~/site/pose-category-page';

export const Route = createFileRoute('/poses/category/fashion')({
  head: () => categoryHead('fashion'),
  component: () => <CategoryPage category="fashion" />,
});
