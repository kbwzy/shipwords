import { poseSearchScore } from './pose-search';

type SearchablePose = { id: string; name: string; category: string; series: string; prompt: string; searchTerms?: readonly string[]; movementCategory?: string };

export function filterGeneratorPoses<T extends SearchablePose>(library: readonly T[], { query, category, series }: { query: string; category: string; series: string }): T[] {
  return library.filter((pose) => (series === 'All' || pose.series === series) && (category === 'All' || pose.category === category || pose.movementCategory === category))
    .map((pose) => ({ pose, score: poseSearchScore(query, [pose.id, pose.name, pose.category, pose.series, pose.prompt, ...(pose.movementCategory ? [pose.movementCategory] : []), ...(pose.searchTerms ?? [])]) }))
    .filter(({ score }) => score >= 0).sort((a, b) => b.score - a.score).map(({ pose }) => pose);
}
