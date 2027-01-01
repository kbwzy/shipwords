import { createFileRoute } from '@tanstack/react-router';
import { CategoryPage, categoryHead } from '~/site/pose-category-page';

export const Route = createFileRoute('/poses/category/seated')({
  head: () => categoryHead('seated'),
  component: () => <CategoryPage category="seated" />,
});
