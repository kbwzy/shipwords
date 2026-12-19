import { pageHead } from '@shipwords/core/seo';
import { createFileRoute, Link } from '@tanstack/react-router';
import { GESTURE_DRAWING_WITHOUT_MODEL_GUIDE } from '~/site/guides';
import site from '../../../site.config';
import '../guides.css';

const pageTitle = GESTURE_DRAWING_WITHOUT_MODEL_GUIDE.title;
const pageDescription = GESTURE_DRAWING_WITHOUT_MODEL_GUIDE.description;
const pagePath = GESTURE_DRAWING_WITHOUT_MODEL_GUIDE.path;
const pageUrl = `${site.url}${pagePath}`;
const publishedDate = '2026-12-19';

const organization = { '@type': 'Organization', name: site.name, url: site.url };

/** FAQ questions and answers as approved in the publishing metadata FAQ JSON-LD block (plain-text wording; four of the six on-page questions). */
export const GESTURE_DRAWING_WITHOUT_MODEL_FAQ: ReadonlyArray<{ question: string; answer: string }> = [
  {
    question: 'How long should each gesture drawing be?',
    answer:
      'Most practice runs through three bands: 20-40 seconds for the broad action, 1-2 minutes to add the main masses and balance, and 5 minutes to study the silhouette and clothing.',
  },
  {
    question: 'Can you practice gesture drawing without a model?',
    answer:
      'Yes. Timed photo tools replace the live model: the timer supplies the time pressure and the photo supplies the pose. Photo libraries, timed practice sites and AI-generated reference libraries all work.',
  },
  {
    question: 'What should I focus on in a 30-second gesture drawing?',
    answer:
      'The line of action, the tilt of the shoulders and hips, and which limb carries the weight. Five to ten marks are enough.',
  },
  {
    question: 'Are photo references okay for gesture practice?',
    answer:
      'Yes - drawing from photo references is standard practice. Check the licence before selling artwork that follows a reference closely: AdorkaStock uses a Creative Commons licence; JookpubStock allows personal and commercial use except NFTs and AI.',
  },
];

export const Route = createFileRoute('/guides/how-to-practice-gesture-drawing-without-a-model')({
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
          mainEntity: GESTURE_DRAWING_WITHOUT_MODEL_FAQ.map(({ question, answer }) => ({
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
  component: HowToPracticeGestureDrawingWithoutAModelGuide,
});

function HowToPracticeGestureDrawingWithoutAModelGuide() {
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
          <li aria-current="page">Gesture drawing without a model</li>
        </ol>
      </nav>

      <h1>How to Practice Gesture Drawing Without a Model: A 10-Minute Daily Routine</h1>
      <p className="guide-updated">Last updated: December 19, 2026</p>

      <p className="guide-lead">
        <strong>
          A 10-minute gesture drawing session without a model is 6 poses at 30 seconds, 2 poses at 1 minute,
          and 1 pose at 5 minutes — 9 poses total, drawn from photos or a timed reference tool.
        </strong>{' '}
        The short poses train you to catch the action in a few lines; the long pose gives you time to check
        weight, contact points and silhouette. All you need is a timer, a stack of pose references, and a
        pencil.
      </p>

      <p>
        Gesture drawing is the practice of drawing a pose's movement — the line of action, the tilt of the
        shoulders and hips, the direction of limbs — instead of its outline. It is usually taught with a live
        model and a timer that forces short poses, but a model is not required: any photo library or timed
        practice tool works as the reference, and the timer does the teaching. Ten minutes a day is enough to
        build the habit because the routine below always fits in a coffee break.
      </p>

      <h2>The 10-minute routine at a glance</h2>
      <section className="guide-table-wrap" aria-label="The 10-minute gesture drawing routine at a glance">
        <table
          className="guide-table guide-table-compare"
          aria-label="The 10-minute gesture drawing routine at a glance"
        >
          <thead>
            <tr>
              <th scope="col">Segment</th>
              <th scope="col">Time</th>
              <th scope="col">What to do</th>
              <th scope="col">Focus on</th>
              <th scope="col">Ignore</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Warm-up gestures</td>
              <td>6 × 30 s (3 min)</td>
              <td>Capture the whole action in 5–10 marks</td>
              <td>Line of action, shoulder and hip tilt, weight</td>
              <td>Accuracy, fingers, face, clothing folds</td>
            </tr>
            <tr>
              <td>Main masses</td>
              <td>2 × 1 min (2 min)</td>
              <td>Add the head, ribcage and pelvis as simple shapes</td>
              <td>Big-shape proportions, balance, limb direction</td>
              <td>Details, rendering, outlines</td>
            </tr>
            <tr>
              <td>Long study</td>
              <td>1 × 5 min (5 min)</td>
              <td>Refine one pose from a photo</td>
              <td>Silhouette, contact points (feet, seat, floor), clothing as shapes</td>
              <td>Shading, small anatomy questions</td>
            </tr>
          </tbody>
        </table>
      </section>

      <p>
        Nine poses in ten minutes sounds fast because it is: the 30-second poses exist to stop you from
        drawing details, and the 5-minute pose exists to slow you back down. If 30 seconds feels impossible at
        first, start the timer at 40 seconds — the same tool handles it — and work down once the first marks
        land in the right place.
      </p>

      <h2>How to run each segment</h2>
      <p>
        <strong>30-second gestures.</strong> Look at the pose for a few seconds before touching paper. Find
        the one line that runs from the head through the spine to the weight-bearing foot, then mark the
        shoulder line and the hip line as short angled strokes. Add limbs as single curves, not tubes. When
        the timer ends, put the pencil down and move on — an unfinished 30-second drawing has done its job.
      </p>
      <p>
        <strong>1-minute poses.</strong> Spend the first 15 seconds the same way (line of action, shoulder and
        hip tilt), then block in three masses: the head, the ribcage and the pelvis, as tilted ovals that show
        which way the torso bends. Check which foot or hand carries the weight, and draw the legs from the
        contact point upward.
      </p>
      <p>
        <strong>5-minute study.</strong> Pick a photo with clear lighting and a whole-body pose. Start with
        the same line of action, add the masses, then use the middle minutes on the silhouette — the outer
        edge of the whole figure — and the points where the body meets the floor, a chair or a wall. Keep the
        last minute for stepping back and comparing the drawing to the photo at a glance. Clothing is drawn as
        a few big folds that follow the action, not seam by seam.
      </p>

      <h2>Step-by-step: setting up a session with no model</h2>
      <ol>
        <li>
          <strong>Choose your reference source before the clock starts.</strong> A timed practice tool shows
          poses on a timer for you; a photo library lets you hand-pick the set. Pick categories that mix
          difficulty — standing, seated, action and floor poses all behave differently.
        </li>
        <li>
          <strong>Set the intervals.</strong> Enter 30 seconds, then 1 minute, then 5 minutes, or use a
          class-mode session that runs from short gestures to longer studies automatically.
        </li>
        <li>
          <strong>Start each pose with the movement, never the outline.</strong> If your first mark is a
          contour of the arm, stop and find the line of action first.
        </li>
        <li>
          <strong>Let the timer force you forward.</strong> Do not finish drawings, do not erase, do not
          restart a pose. The next image arriving is the point of the exercise.
        </li>
        <li>
          <strong>Compare the first and last drawings when the session ends.</strong> Ten minutes is short
          enough that you can see the difference between the first 30-second gesture and the last one on the
          same page.
        </li>
      </ol>

      <h2>Common mistakes in gesture drawing practice</h2>
      <ul>
        <li>
          <strong>Starting with the outline.</strong> Contour first makes stiff figures. Find the action, then
          build shapes around it.
        </li>
        <li>
          <strong>Drawing details inside a 30-second pose.</strong> Fingers, faces and lace do not exist at 30
          seconds — that is what the 5-minute study is for.
        </li>
        <li>
          <strong>Finishing every drawing.</strong> If a drawing looks finished, the interval was too long.
        </li>
        <li>
          <strong>Only drawing standing poses.</strong> Seated, floor and balancing poses break the habit of
          drawing the same symmetric figure; action poses (walking, running, leaping) train direction.
        </li>
        <li>
          <strong>Measuring instead of seeing.</strong> Proportional measuring belongs in the 1-minute and
          5-minute segments, not the warm-up.
        </li>
        <li>
          <strong>Treating every reference as anatomical truth.</strong> This matters if you practise from
          AI-generated references: AI images can contain errors in hands, joints, proportions and balance. Use
          them for gesture and composition, and compare against real photos or anatomical references when
          studying anatomy — the same caveat the gesture tool on AI Pose Gallery states on its own page.
        </li>
      </ul>

      <h2>Free tools and photo sources for the routine</h2>
      <p>Every tool below is free to practise with in the browser, and none of them needs a model.</p>
      <p>
        <strong>
          <a href="https://line-of-action.com/">Line of Action</a>
        </strong>{' '}
        — photo sets on a class-style timer, covering figure study, animals, faces, hands and feet. The
        original practice tools are free for everyone; newer advanced features sit behind a{' '}
        <a href="https://line-of-action.com/membership">membership</a>. Best if you want a structured session
        that feels like a classroom.
      </p>
      <p>
        <strong>
          <a href="https://quickposes.com/en">Quickposes</a>
        </strong>{' '}
        — a free image library and gesture drawing tool with timed practice and random poses; the optional
        desktop app is a paid extra. Best for high-repetition 30-second drills where the point is many poses,
        not one.
      </p>
      <p>
        <strong>
          <a href="https://www.sketchdaily.net/">SketchDaily</a>
        </strong>{' '}
        — a free, sponsor-supported reference viewer on a timer, with keyboard shortcuts for flipping,
        mirroring, adding a grid and switching to black and white. Best for the fastest possible start: open
        the page and draw.
      </p>
      <p>
        <strong>
          <a href="https://www.adorkastock.com/">AdorkaStock</a>
        </strong>{' '}
        — a safe-for-work photo library of real models, released under a Creative Commons licence (
        <a href="https://www.adorkastock.com/about/">About</a>). Not a timer, but the best source for the
        5-minute study, because real photos show how a real body carries weight and folds clothing.
      </p>
      <p>
        <strong>
          <Link to="/gesture-drawing">AI Pose Gallery</Link>
        </strong>{' '}
        — a free gesture drawing timer with no account needed, built on 93 AI-generated clothed figure
        references (67 of them have individual pages with drawing notes). It supports the same-time and
        class-mode sessions this routine uses, with time-per-pose options from 20 and 30 seconds up to 5
        minutes and a custom range of 10 to 1,800 seconds, session sizes of 5, 10, 20 or all available poses,
        a random mode without a timer, an optional end-of-pose sound, mirroring, and your own images (JPEG,
        PNG or WebP) if you want to practise from photos you already have. Sessions run from category sets —
        standing, seated, action, floor, balancing, upper body and fashion — or the{' '}
        <Link to="/female-pose-reference">female</Link> and <Link to="/male-pose-reference">male</Link>{' '}
        collections. The references are AI-generated images, not photographs: use them for gesture and
        composition rather than anatomy study.
      </p>
      <p className="guide-disclosure">
        <em>
          Disclosure: AI Pose Gallery is our own site. It is listed last on purpose — for pure gesture drills,
          any of the timed tools above works, and AdorkaStock's real photos are the stronger reference for the
          long study.
        </em>
      </p>

      <h2>What if the pose you need does not exist</h2>
      <p>
        Photo libraries and reference tools only contain poses someone made. If your daily session keeps
        needing a pose nobody photographed — a specific interaction, an angle, a prop — you can build it in a
        3D poser, or describe it in words (or upload a rough pose image) to the{' '}
        <Link to="/pose-generator">AI pose generator</Link>, which draws a new figure — or redraws a person
        from a photo you have permission to use — in the pose you chose. The trade-offs of that route are
        compared with photo references in{' '}
        <a href="/guides/ai-pose-generator-vs-photo-pose-reference/">
          AI Pose Generator vs. Photo Pose Reference
        </a>
        .
      </p>

      <h2>FAQ</h2>
      <h3>How long should each gesture drawing be?</h3>
      <p>
        Most practice runs through three bands: 20–40 seconds for the broad action, 1–2 minutes to add the
        main masses and balance, and 5 minutes to study the silhouette and clothing. The 10-minute routine
        above uses 30 seconds, 1 minute and 5 minutes; a custom timer that accepts anything from 10 seconds to
        30 minutes per pose lets you adjust either way.
      </p>
      <h3>Can you practice gesture drawing without a model?</h3>
      <p>
        Yes. Timed photo tools replace the live model: the timer supplies the time pressure, and the photo
        supplies the pose. Photo libraries, timed practice sites and AI-generated reference libraries all
        work; what matters is that poses arrive on a schedule and you keep drawing through them.
      </p>
      <h3>What should I focus on in a 30-second gesture drawing?</h3>
      <p>
        The line of action, the tilt of the shoulders and hips, and which limb carries the weight. Five to ten
        marks are enough. Anything more detailed — hands, faces, clothing folds — waits for a longer interval.
      </p>
      <h3>Is gesture drawing the same as figure drawing?</h3>
      <p>
        No. Figure drawing is the broader practice of drawing the human figure; gesture drawing is the
        specific exercise of catching a pose's movement quickly, usually with short timed poses. A figure
        drawing session often starts with gesture warm-ups and moves into longer studies — which is the same
        structure as the 10-minute routine.
      </p>
      <h3>Are photo references okay for gesture practice?</h3>
      <p>
        Yes — drawing from photo references is standard practice, the same skill a life-drawing class trains
        with a model. Check the licence of any photo library before selling artwork that follows a reference
        closely: AdorkaStock releases photos under a Creative Commons licence, and JookpubStock allows
        personal and commercial use except NFTs and AI, per its{' '}
        <a href="https://jookpubstock.com/rules/">rules page</a>.
      </p>
      <h3>How often should I practice gesture drawing?</h3>
      <p>
        Ten minutes daily beats a single weekly hour: the exercise trains a seeing habit, and short frequent
        sessions keep it sharp. Nine poses a day adds up to roughly 60 poses a week — enough to feel the
        difference in a month.
      </p>

      <h2>Related pages</h2>
      <ul>
        <li>
          <Link to="/gesture-drawing">Gesture drawing practice timer</Link> — timed sessions with the
          intervals above
        </li>
        <li>
          <Link to="/poses">Browse the pose library</Link> — 67 studies with drawing notes
        </li>
        <li>
          <Link to="/female-pose-reference">Female pose reference</Link> ·{' '}
          <Link to="/male-pose-reference">Male pose reference</Link>
        </li>
        <li>
          <Link to="/pose-generator">AI pose generator</Link> — create a pose no library has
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
      </ul>
    </article>
  );
}
