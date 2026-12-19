import { pageHead } from '@shipwords/core/seo';
import { createFileRoute, Link } from '@tanstack/react-router';
import { FIGURE_DRAWING_REFERENCE_GUIDE } from '~/site/guides';
import site from '../../../site.config';
import '../guides.css';

const pageTitle = FIGURE_DRAWING_REFERENCE_GUIDE.title;
const pageDescription = FIGURE_DRAWING_REFERENCE_GUIDE.description;
const pagePath = FIGURE_DRAWING_REFERENCE_GUIDE.path;
const pageUrl = `${site.url}${pagePath}`;
const publishedDate = '2026-12-19';

const organization = { '@type': 'Organization', name: site.name, url: site.url };

/** FAQ questions and answers as approved in the publishing metadata FAQ JSON-LD block (plain-text wording; five of the six on-page questions). */
export const FIGURE_DRAWING_REFERENCE_FAQ: ReadonlyArray<{ question: string; answer: string }> = [
  {
    question: 'What is a figure drawing reference?',
    answer:
      'Any image of a body used as the basis for a drawing: photographs of posed models, timed practice slides, 3D mannequin renders, or AI-generated pose images. References supply exact anatomy, weight distribution, cloth behaviour and light.',
  },
  {
    question: 'Where can I find free figure drawing reference poses?',
    answer:
      'Photo libraries: AdorkaStock and JookpubStock. Timed practice: Line of Action, Quickposes and SketchDaily. AI-generated libraries: AI Pose Gallery, whose 93 references and gesture timer are free without an account.',
  },
  {
    question: 'What is the difference between figure drawing and gesture drawing?',
    answer:
      "Figure drawing is the whole practice of drawing the human figure; gesture drawing is the fast, timed exercise of catching a pose's movement in few lines. Most figure drawing sessions start with short gestures and move into longer studies.",
  },
  {
    question: 'Are photos or AI-generated references better for figure drawing?',
    answer:
      'For anatomy, proportion and lighting, photos of real bodies. For a pose no library contains, or to put one specific person into a new pose, an AI pose generator is the practical route - with the caveat that hands, joints and faces can drift and results should be checked before use.',
  },
  {
    question: 'Can I sell art made from a figure drawing reference?',
    answer:
      'Depends on the source licence. AdorkaStock uses a Creative Commons licence; JookpubStock allows personal and commercial use except NFTs and AI; AI Pose Gallery calls downloads creative references and forbids redistributing them as a stock database.',
  },
];

export const Route = createFileRoute('/guides/figure-drawing-reference')({
  head: () =>
    pageHead(site, {
      title: pageTitle,
      description: pageDescription,
      path: pagePath,
      jsonLd: [
        {
          '@type': 'Article',
          headline: pageTitle,
          description: pageDescription,
          datePublished: publishedDate,
          dateModified: publishedDate,
          author: organization,
          publisher: organization,
          mainEntityOfPage: pageUrl,
        },
        {
          '@type': 'FAQPage',
          mainEntity: FIGURE_DRAWING_REFERENCE_FAQ.map(({ question, answer }) => ({
            '@type': 'Question',
            name: question,
            acceptedAnswer: { '@type': 'Answer', text: answer },
          })),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: site.url },
            { '@type': 'ListItem', position: 2, name: 'Guides', item: `${site.url}/guides/` },
            { '@type': 'ListItem', position: 3, name: pageTitle, item: pageUrl },
          ],
        },
      ],
    }),
  component: FigureDrawingReferenceGuide,
});

function FigureDrawingReferenceGuide() {
  return (
    <article className="guide">
      <nav className="guide-breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li>
            <Link to="/">Home</Link>
          </li>
          <li>
            <a href="/guides/">Guides</a>
          </li>
          <li aria-current="page">Figure drawing reference</li>
        </ol>
      </nav>

      <h1>Figure Drawing Reference: What It Is, Where to Find It, and How to Use It</h1>
      <p className="guide-updated">Last updated: December 19, 2026</p>

      <p className="guide-lead">
        <strong>
          A figure drawing reference is any image of a body — a photo, a timed practice slide, a 3D model or
          an AI-generated pose — that you draw from while studying anatomy, proportion, action or light; the
          best free sources are photo libraries like AdorkaStock and JookpubStock, timed tools like Line of
          Action and Quickposes, 3D posers like JustSketchMe and PoseMy.Art, and AI pose libraries like AI
          Pose Gallery.
        </strong>{' '}
        What separates useful reference work from copying is not which site you pick — it is extracting
        structure (line of action, masses, contact points) instead of tracing the outline.
      </p>

      <p>
        This guide covers what each type of figure drawing reference is good for, how to choose one by what
        you are studying, a four-step way to work from any reference, and where to find reliable free sources.
        The comparison below is the short version.
      </p>

      <h2>Reference types at a glance</h2>
      <section className="guide-table-wrap" aria-label="Reference types at a glance">
        <table className="guide-table guide-table-compare" aria-label="Reference types at a glance">
          <thead>
            <tr>
              <th scope="col">Type</th>
              <th scope="col">What it looks like</th>
              <th scope="col">Best for</th>
              <th scope="col">Limits</th>
              <th scope="col">Free starting points</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Live model</td>
              <td>A person posing in a class or studio</td>
              <td>The real thing: weight, balance, subtle anatomy</td>
              <td>Costly, scheduled, not always available</td>
              <td>Local drop-in sessions; community colleges</td>
            </tr>
            <tr>
              <td>Photo library</td>
              <td>Photographs of posed models</td>
              <td>Real anatomy, lighting, cloth behaviour</td>
              <td>Only the poses someone photographed; fixed camera</td>
              <td>
                <a href="https://www.adorkastock.com/">AdorkaStock</a>,{' '}
                <a href="https://jookpubstock.com/">JookpubStock</a>
              </td>
            </tr>
            <tr>
              <td>Timed gesture tool</td>
              <td>Photos or slides shown on a timer</td>
              <td>Rhythm and action; daily practice volume</td>
              <td>Short windows, no time for detail</td>
              <td>
                <a href="https://line-of-action.com/">Line of Action</a>,{' '}
                <a href="https://quickposes.com/en">Quickposes</a>,{' '}
                <a href="https://www.sketchdaily.net/">SketchDaily</a>
              </td>
            </tr>
            <tr>
              <td>3D poser</td>
              <td>A mannequin you pose and rotate</td>
              <td>Exact camera angle, foreshortening, light direction</td>
              <td>Stylised figures, not photographic</td>
              <td>
                <a href="https://www.justsketch.me/">JustSketchMe</a>,{' '}
                <a href="https://posemy.art/">PoseMy.Art</a>,{' '}
                <a href="https://www.posemaniacs.com/">Posemaniacs</a>
              </td>
            </tr>
            <tr>
              <td>AI pose generator</td>
              <td>A generated image of a pose you choose</td>
              <td>Poses no photo library has; one person in a new pose</td>
              <td>Hands and joints can be off; results vary per run</td>
              <td>
                <Link to="/">AI Pose Gallery</Link> — 93 free references
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <h2>What "figure drawing reference" covers</h2>
      <p>
        The phrase hides several different jobs. Drawing a hand needs a photo of a real hand under real light.
        Warming up needs many poses in a few minutes. Checking how a back looks from below needs a rotatable
        model. Designing a pose that exists nowhere needs a generator. Artists run into trouble when one
        source is expected to do all four — for example, trying to learn anatomy from stylised 3D mannequins,
        or looking for an impossible angle in a photo library.
      </p>
      <p>
        A second distinction matters for trust: not every figure drawing reference is a photograph. Photo
        libraries (AdorkaStock, JookpubStock) show real bodies with real light. AI-generated libraries (
        <Link to="/poses">AI Pose Gallery</Link>) show plausible clothed figures that can contain errors in
        hands, joints, proportions and balance — the site itself says to use them for gesture and composition
        and to compare with real-life or anatomical references when studying anatomy. Neither is wrong; they
        answer different questions.
      </p>

      <h2>How to choose a reference by study goal</h2>
      <ul>
        <li>
          <strong>Anatomy</strong> → real photos first. Muscles, joints and skin behave in ways stylised
          figures smooth away. AdorkaStock's photos (shot with an anatomy-marked bodysuit) and JookpubStock's
          close-ups of hands and feet are the free starting points.
        </li>
        <li>
          <strong>Proportion</strong> → photos with the whole body in frame. Compare head lengths against
          total height on the same image, and check proportions at the contact points — where feet meet floor
          or a seat bears weight.
        </li>
        <li>
          <strong>Rhythm and action (dynamic poses)</strong> → timed tools and action sets. Line of Action,
          Quickposes and SketchDaily force you to catch movement in seconds; for studying one dynamic pose
          longer, look for running, walking, leaping and lunging sets — AI Pose Gallery groups 6 action
          studies and 6 male walk-run-leap studies for exactly this.
        </li>
        <li>
          <strong>Lighting</strong> → photos with strong, single-source light, or a 3D poser where you set the
          light direction yourself (PoseMy.Art and JustSketchMe both allow it). If the mood matters more than
          anatomy, a 3D poser's stylised figure is fine.
        </li>
      </ul>

      <h2>The 4-step workflow: extract structure, don't copy outlines</h2>
      <ol>
        <li>
          <strong>Find the line of action (10–20 seconds).</strong> One imagined curve from the head through
          the spine to the weight-bearing foot. If you cannot name the direction the body is moving in, you
          are not ready to draw it.
        </li>
        <li>
          <strong>Block the masses (30–60 seconds).</strong> Head, ribcage and pelvis as tilted ovals, then
          the thigh and upper-arm directions. At this stage the drawing should already look like the pose —
          just badly.
        </li>
        <li>
          <strong>Set the contact points and silhouette.</strong> Mark where the body touches the floor, chair
          or wall; weight reads through these points. Then draw the outer edge of the whole figure, checking
          widths at the shoulders, waist and knees against the reference.
        </li>
        <li>
          <strong>Only now add detail — selectively.</strong> Hands, face and cloth folds come last, and only
          the ones that matter to the pose's story. Every added detail that fights the line of action makes
          the figure stiffer.
        </li>
      </ol>
      <p>
        Run the same four steps on a 30-second gesture and on a 20-minute study; only the time per step
        changes. What the workflow prevents is the most common failure in reference work: a drawing that
        matches the outline of the photo but looks boneless, because the structure underneath was never
        established.
      </p>

      <h2>Common mistakes when drawing from figure references</h2>
      <ul>
        <li>
          <strong>Tracing or measuring first.</strong> Starting from contours skips steps 1–2, which is where
          poses come from.
        </li>
        <li>
          <strong>One reference for every goal.</strong> Using an AI-generated pose for anatomy study — or a
          3D mannequin for real light — studies the wrong thing.
        </li>
        <li>
          <strong>Ignoring the camera.</strong> A low camera angle foreshortens the legs; a high one hides the
          floor plane. If the angle in the photo confuses you, build the same pose in a 3D poser and rotate
          it.
        </li>
        <li>
          <strong>Copying lighting without reading it.</strong> Name the light direction and how many sources
          there are before shading; otherwise shadows land where the photo has them but make no sense.
        </li>
        <li>
          <strong>Trusting every reference equally.</strong> AI-generated references can carry errors in
          hands, joints and balance. Photos of real bodies are the safer source for anatomy; generated poses
          are the tool for poses that do not exist elsewhere.
        </li>
        <li>
          <strong>Never checking the licence.</strong> Commercial work that follows a reference closely needs
          the source's permission: AdorkaStock uses a Creative Commons licence, JookpubStock allows personal
          and commercial use except NFTs and AI (per its{' '}
          <a href="https://jookpubstock.com/rules/">rules page</a>), and AI Pose Gallery's downloads are
          creative references, not stock (<Link to="/terms">Terms</Link>).
        </li>
      </ul>

      <h2>Where to find reliable figure drawing references (free first)</h2>
      <h3>Photo libraries — real bodies, real light</h3>
      <ul>
        <li>
          <a href="https://www.adorkastock.com/">AdorkaStock</a> (formerly SenshiStock) — safe-for-work pose
          photos since 2007, Creative Commons licence (<a href="https://www.adorkastock.com/about/">About</a>
          ). The default answer for anatomy and cloth.
        </li>
        <li>
          <a href="https://jookpubstock.com/">JookpubStock</a> — free library organised by pose type, with
          close-ups of portraits, hands, feet and props; personal and commercial use allowed except NFTs and
          AI (<a href="https://jookpubstock.com/rules/">rules</a>).
        </li>
      </ul>
      <h3>Timed practice — volume and rhythm</h3>
      <ul>
        <li>
          <a href="https://line-of-action.com/">Line of Action</a> — class-style sessions on a timer across
          figure, animals, faces, hands and feet; original tools free, newer features behind a{' '}
          <a href="https://line-of-action.com/membership">membership</a>.
        </li>
        <li>
          <a href="https://quickposes.com/en">Quickposes</a> — free timed gesture drills and random poses.
        </li>
        <li>
          <a href="https://www.sketchdaily.net/">SketchDaily</a> — free timer viewer with flip, mirror, grid
          and black-and-white shortcuts.
        </li>
      </ul>
      <h3>3D posers — camera and light control</h3>
      <ul>
        <li>
          <a href="https://www.justsketch.me/">JustSketchMe</a> — free browser tier (5 base figures, posing
          tools, PNG export), Pro at $12/month or $99 once (
          <a href="https://www.justsketch.me/pricing">pricing</a>).
        </li>
        <li>
          <a href="https://posemy.art/">PoseMy.Art</a> — "Free Forever" plan with adjustable camera and
          directional light (<a href="https://posemy.art/pricing">pricing</a>).
        </li>
        <li>
          <a href="https://www.posemaniacs.com/">Posemaniacs</a> — royalty-free muscle-marked figures for
          extreme angles (<a href="https://www.posemaniacs.com/about">About</a>).
        </li>
      </ul>
      <h3>AI pose references — poses that do not exist in a photo library</h3>
      <ul>
        <li>
          <Link to="/poses">AI Pose Gallery</Link> — 93 free AI-generated clothed figure references, free to
          browse and download without an account. 67 studies have individual pages with drawing notes; the{' '}
          <Link to="/female-pose-reference">female pose reference</Link> collection holds 58 (standing 6,
          sitting 5, action 3, floor 8, balancing 5, upper body 9, fashion 22) and the{' '}
          <Link to="/male-pose-reference">male pose reference</Link> collection holds 20 (standing 6, sitting
          3, walking-running-leaping 6, kneeling-squat-floor 5), each downloadable as WebP and usable in the
          site's <Link to="/gesture-drawing">gesture timer</Link>. When even 93 poses do not include the one
          you need, the <Link to="/pose-generator">AI pose generator</Link> draws a new figure — or redraws a
          person from a photo you have permission to use — in a pose you pick, upload or describe; guests get
          up to 3 free requests per session per UTC day, and paid generations use one-time credit packs from
          $4.99 with no subscription (<Link to="/pricing">Pricing</Link>).
        </li>
      </ul>
      <p className="guide-disclosure">
        <em>
          Disclosure: AI Pose Gallery is our own site. It appears last among the sources on purpose — photo
          libraries remain the stronger reference for anatomy and lighting, and the lists above are ordered by
          study goal, not by rank.
        </em>
      </p>

      <h2>FAQ</h2>
      <h3>What is a figure drawing reference?</h3>
      <p>
        Any image of a body used as the basis for a drawing: photographs of posed models, timed practice
        slides, 3D mannequin renders, or AI-generated pose images. References supply what you cannot invent
        from memory — exact anatomy, weight distribution, cloth behaviour and light.
      </p>
      <h3>Where can I find free figure drawing reference poses?</h3>
      <p>
        Photo libraries: AdorkaStock (Creative Commons photos of real models) and JookpubStock (free for
        personal and commercial use except NFTs and AI). Timed practice: Line of Action, Quickposes and
        SketchDaily. AI-generated libraries: AI Pose Gallery, whose 93 references and gesture timer are free
        without an account.
      </p>
      <h3>What is the difference between figure drawing and gesture drawing?</h3>
      <p>
        Figure drawing is the whole practice of drawing the human figure; gesture drawing is the fast, timed
        exercise of catching a pose's movement in few lines. Most figure drawing sessions start with short
        gestures and move into longer studies.
      </p>
      <h3>Are photos or AI-generated references better for figure drawing?</h3>
      <p>
        For anatomy, proportion and lighting, photos of real bodies — they show what real bodies and light
        actually do. For a pose that no library contains, or to put one specific person into a new pose, an AI
        pose generator is the practical route, with the caveat that hands, joints and faces can drift and
        results should be checked before use.
      </p>
      <h3>How do I avoid copying the reference instead of learning from it?</h3>
      <p>
        Work the four steps — line of action, masses, contact points, then detail — and check the drawing
        against the reference only after each step, not stroke by stroke. If the finished drawing matches the
        outline but the figure looks stiff, structure was skipped.
      </p>
      <h3>Can I sell art made from a figure drawing reference?</h3>
      <p>
        Depends on the source licence. AdorkaStock releases photos under a Creative Commons licence;
        JookpubStock allows personal and commercial use except NFTs and AI; AI Pose Gallery calls downloads
        creative references and forbids redistributing them as a stock database. Read the licence of every
        reference used in paid work.
      </p>

      <h2>Related pages</h2>
      <ul>
        <li>
          <Link to="/female-pose-reference">Female pose reference</Link> — 58 studies by pose type
        </li>
        <li>
          <Link to="/male-pose-reference">Male pose reference</Link> — 20 single-image studies, WebP + ZIP
        </li>
        <li>
          <Link to="/poses">Browse the pose library</Link> — 67 studies with drawing notes
        </li>
        <li>
          <Link to="/pose-generator">AI pose generator</Link> — the pose no library has
        </li>
        <li>
          <a href="/guides/free-pose-reference-websites/">Free pose reference websites for artists (2026)</a>{' '}
          — 10 sources compared
        </li>
        <li>
          <a href="/guides/ai-pose-generator-vs-photo-pose-reference/">
            AI Pose Generator vs. Photo Pose Reference
          </a>
        </li>
        <li>
          <Link to="/gesture-drawing">Gesture drawing practice timer</Link>
        </li>
      </ul>
    </article>
  );
}
