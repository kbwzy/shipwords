/** Independent AI-generated full-body studies, not alternate views of one model. */
export const ACTION_ORIGINALS = [
  { id: 'female-low-start', name: 'Low running start', alt: 'AI-generated full-body reference of a clothed woman leaning forward in a low running stance.', width: 1536, height: 1024, female: true },
  { id: 'female-airborne-leap', name: 'Airborne sideways leap', alt: 'AI-generated full-body reference of a clothed woman leaping with one knee raised and both arms extended.', width: 1226, height: 1283, female: true },
].map((pose) => ({ ...pose, source: `/action-studies/${pose.id}.webp`, thumbnailSource: `/action-studies/thumb/${pose.id}.webp` }));

export const FEMALE_ACTION_ORIGINALS = ACTION_ORIGINALS.filter((pose) => pose.female);

export const actionLibraryPoses = ACTION_ORIGINALS.map((pose) => ({
  id: pose.id, name: pose.name, prompt: pose.alt, category: 'Action', series: 'Full body · Standard',
  searchTerms: [pose.alt, 'female woman women dynamic action art figure drawing reference'],
  source: pose.source, thumbnailSource: pose.thumbnailSource, sourceWidth: pose.width, sourceHeight: pose.height,
  x: 0, y: 0, width: pose.width, height: pose.height, alternateViews: false,
}));
