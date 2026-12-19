import { pageHead } from '@shipwords/core/seo';
import { createFileRoute, Link } from '@tanstack/react-router';
import { FREE_POSE_REFERENCE_WEBSITES_GUIDE } from '~/site/guides';
import site from '../../../site.config';
import '../guides.css';

const pageTitle = FREE_POSE_REFERENCE_WEBSITES_GUIDE.title;
const pageDescription = FREE_POSE_REFERENCE_WEBSITES_GUIDE.description;
const pagePath = FREE_POSE_REFERENCE_WEBSITES_GUIDE.path;
const pageUrl = `${site.url}${pagePath}`;
const publishedDate = '2026-12-18';

const organization = { '@type': 'Organization', name: site.name, url: site.url };

/** FAQ questions and answers as approved in the publishing metadata (four of the six on-page questions). */
export const GUIDE_FAQ: ReadonlyArray<{ question: string; answer: string }> = [
  {
    question: 'Is there a free AI pose generator?',
    answer: "Yes. AI Pose Gallery's pose generator includes a guest trial of up to 3 requests per session per UTC day; after that, one-time credit packs start at $4.99 with no subscription. PoseMy.Art, Posemaniacs and JustSketchMe are 3D posers, not AI image generators.",
  },
  {
    question: 'Can I sell art made from a pose reference?',
    answer: "It depends on the reference's licence. AdorkaStock releases photos under a Creative Commons licence; JookpubStock allows personal and commercial use except NFTs and AI; AI Pose Gallery says downloads are references and must not be redistributed as a stock database. Read the licence for every reference you use in paid work.",
  },
  {
    question: 'What if I cannot find the exact pose I need?',
    answer: 'Search the photo libraries with more specific words first. If the pose still does not exist, build it with a 3D poser such as PoseMy.Art or JustSketchMe, or describe it in the AI Pose Gallery pose generator.',
  },
  {
    question: 'How do I practise gesture drawing with a timer?',
    answer: 'Pick a timed tool such as Line of Action, Quickposes, SketchDaily or the AI Pose Gallery gesture timer and draw for 30 seconds per pose, then 2 minutes, then 5 minutes.',
  },
];

export const Route = createFileRoute('/guides/free-pose-reference-websites')({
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
          mainEntity: GUIDE_FAQ.map(({ question, answer }) => ({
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
  component: FreePoseReferenceWebsitesGuide,
});

function FreePoseReferenceWebsitesGuide() {
  return (
    <article className="guide">
      <nav className="guide-breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li><Link to="/">Home</Link></li>
          <li><a href="/guides/">Guides</a></li>
          <li aria-current="page">Free pose reference websites</li>
        </ol>
      </nav>

      <h1>Free Pose Reference Websites for Artists (2026): 10 Sources Compared</h1>
      <p className="guide-updated">Last updated: December 18, 2026</p>

      <p className="guide-lead"><strong>The best free pose reference websites for artists are AdorkaStock, AI Pose Gallery, Line of Action, SketchDaily, Quickposes, JookpubStock, PoseMy.Art, Posemaniacs and JustSketchMe — plus general stock sites such as Pinterest, Unsplash and Pixabay when nothing else fits.</strong> Photo libraries are best for real anatomy and lighting, timed tools are built for gesture practice, 3D posers let you change the camera and the pose, and an AI pose generator covers the pose no photo library has.</p>

      <p>The list is ordered by how much free value a typical artist gets from each site — breadth of references, practice tools, and whether it helps when the pose you need does not exist. Existing roundups such as <a href="https://community.wacom.com/en-us/the-best-free-pose-reference-resources/">Wacom Community's free pose reference resources</a> and <a href="https://doncorgi.com/blog/free-pose-reference-websites/">Don Corgi's list</a> cover the photo and 3D options well; this guide adds AI-generated references as a category and compares what each site gives you for free.</p>

      <h2>Quick comparison</h2>
      <section className="guide-table-wrap" aria-label="Quick comparison of free pose reference websites">
        <table className="guide-table" aria-label="Quick comparison of free pose reference websites">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Site</th>
              <th scope="col">Type</th>
              <th scope="col">Free tier</th>
              <th scope="col">Best for</th>
              <th scope="col">Licence or rules to check</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
              <td><a href="https://www.adorkastock.com/">AdorkaStock</a></td>
              <td>Photo library</td>
              <td>Free to browse; photos released under a Creative Commons licence</td>
              <td>Diverse, safe-for-work real-life poses</td>
              <td>Creative Commons (see site)</td>
            </tr>
            <tr>
              <td>2</td>
              <td><Link to="/">AI Pose Gallery</Link></td>
              <td>AI-generated pose library + AI pose generator</td>
              <td>93 references free to browse and download, no account needed; guest generator trial of up to 3 requests per session per UTC day</td>
              <td>Poses photo libraries do not have; changing a photo's pose</td>
              <td>No nudity or sexualised poses; results may be inaccurate — check them</td>
            </tr>
            <tr>
              <td>3</td>
              <td><a href="https://line-of-action.com/">Line of Action</a></td>
              <td>Timed photo practice</td>
              <td>Original practice tools free for everyone; newer features are subscriber-only</td>
              <td>Structured, class-style sessions</td>
              <td>Site rules; free for practice</td>
            </tr>
            <tr>
              <td>4</td>
              <td><a href="https://www.sketchdaily.net/">SketchDaily</a></td>
              <td>Timed random reference viewer</td>
              <td>Free, sponsor-supported</td>
              <td>A daily warm-up on a timer</td>
              <td>Check the credit for each reference</td>
            </tr>
            <tr>
              <td>5</td>
              <td><a href="https://quickposes.com/en">Quickposes</a></td>
              <td>Gesture tool + photo library</td>
              <td>Free in the browser; optional paid desktop app</td>
              <td>Timed gesture drills</td>
              <td>Site rules</td>
            </tr>
            <tr>
              <td>6</td>
              <td><a href="https://jookpubstock.com/">JookpubStock</a></td>
              <td>Photo library</td>
              <td>Free</td>
              <td>Full-body, prop and costume photos</td>
              <td>Free for personal and commercial use, except NFTs and AI (per site rules)</td>
            </tr>
            <tr>
              <td>7</td>
              <td><a href="https://posemy.art/">PoseMy.Art</a></td>
              <td>3D pose builder</td>
              <td>Free Forever plan</td>
              <td>Custom poses, camera and light control</td>
              <td>Per plan</td>
            </tr>
            <tr>
              <td>8</td>
              <td><a href="https://www.posemaniacs.com/">Posemaniacs</a></td>
              <td>3D pose reference</td>
              <td>Free</td>
              <td>Anatomy and extreme angles</td>
              <td>Royalty-free (per site)</td>
            </tr>
            <tr>
              <td>9</td>
              <td><a href="https://www.justsketch.me/">JustSketchMe</a></td>
              <td>3D posing web app</td>
              <td>Free, no account needed</td>
              <td>A quick custom pose on any device</td>
              <td>Free tier; Pro from $12/month or $99 once</td>
            </tr>
            <tr>
              <td>10</td>
              <td>Pinterest, Unsplash, Pixabay</td>
              <td>General stock / image search</td>
              <td>Free</td>
              <td>An emergency photo when a pose is not in a pose library</td>
              <td>Generic licences vary by photographer</td>
            </tr>
          </tbody>
        </table>
      </section>

      <h2>1. AdorkaStock — best for real-life photo reference</h2>
      <p><a href="https://www.adorkastock.com/">AdorkaStock</a> (formerly SenshiStock) has been producing pose reference photos since 2007. The library is safe-for-work and built around real models, with professional lighting and an anatomy-marked bodysuit; the photos are released under a Creative Commons licence (<a href="https://www.adorkastock.com/about/">AdorkaStock About page</a>). Use it when you want to study how a real body actually carries weight, foreshortens or folds clothing. Check the current licence terms on the site before you sell work that copies a photo closely.</p>

      <h2>2. AI Pose Gallery — best for poses that do not exist in a photo library</h2>
      <p><Link to="/">AI Pose Gallery</Link> is an AI-generated pose reference library: 93 free references grouped into standing, seated, action, floor, balancing, upper-body and fashion categories, plus female and male collections. Browsing, downloading and timed practice are free and need no account (<Link to="/poses">Pose library</Link>, <Link to="/terms">Terms of service</Link>); 67 studies also have detail pages with drawing notes. It includes a <Link to="/gesture-drawing">gesture drawing practice timer</Link> with same-time and class-mode sessions.</p>
      <p>It also has an <Link to="/pose-generator">AI pose generator</Link>: choose a library pose, upload your own pose reference, or describe the pose in words, and optionally add a photo of one fully clothed adult you have permission to depict. Guests can request up to 3 free images per session per UTC day (shared limits apply; failed requests may count). Paid generation uses one-time credit packs — Starter $4.99 for 5 credits, Studio $11.99 for 15, Pro $28.99 for 40, with no subscription (<Link to="/pricing">Pricing</Link>). Results are references and can be imperfect — faces, hands, clothing and backgrounds may change (<Link to="/terms">Terms</Link>) — so check each result before you draw from it. No nudity or sexualised poses; adults only (<Link to="/acceptable-use">Acceptable use</Link>). Use it when you can only describe the pose you need, or when you want to change the pose in an existing reference.</p>
      <p className="guide-disclosure"><em>Disclosure: AI Pose Gallery is our own site. It is included here because it adds an AI-generated category the other roundups do not cover, and its limits are stated above.</em></p>

      <h2>3. Line of Action — best for structured timed practice</h2>
      <p><a href="https://line-of-action.com/">Line of Action</a> is a practice site built around photo sets and a timer, covering figure study, animals, faces, hands and feet, and more. Its <a href="https://line-of-action.com/about">About page</a> says the original features are and will remain free for everyone, while newer advanced features sit behind paid memberships (<a href="https://line-of-action.com/membership">membership details</a>). It is the closest thing to a classroom session: pick a subject, set the interval, and draw. Use it for weekly practice blocks rather than one-off reference hunting.</p>

      <h2>4. SketchDaily — best for a daily warm-up</h2>
      <p><a href="https://www.sketchdaily.net/">SketchDaily</a> is a free browser tool that shows references on a timer. The site's update notes mention a 3-minute timer option and keyboard shortcuts for flipping, mirroring, adding a grid and switching to black and white (<a href="https://www.sketchdaily.net/">SketchDaily news</a>). It is sponsor-supported (JustSketchMe) and has no obvious paywall for core practice. Use it for short, timed warm-ups: it is quick to open and gets you drawing in seconds.</p>

      <h2>5. Quickposes — best for gesture drawing drills</h2>
      <p><a href="https://quickposes.com/en">Quickposes</a> describes itself as a "free image library and gesture drawing tool for artists". It offers timed practice and random poses, with an optional account; the optional desktop app is a paid extra (€15) and tips are voluntary (<a href="https://quickposes.com/en">Quickposes</a>). Use it for high-repetition gesture work, where the point is drawing many poses quickly rather than perfecting one.</p>

      <h2>6. JookpubStock — best for full-body, prop and costume photos</h2>
      <p><a href="https://jookpubstock.com/">JookpubStock</a> is a free photo reference library for artists, organised by pose type and with close-ups of portraits, hands, feet and props. The site's <a href="https://jookpubstock.com/rules/">rules page</a> (updated March 2025) says you can use the photos as reference, credit is appreciated but not necessary, and use is free for personal and commercial work except NFTs and AI. That makes it a clear, easy starting point for costume, prop and full-body costume shots.</p>

      <h2>7. PoseMy.Art — best for controlling the camera and light</h2>
      <p><a href="https://posemy.art/">PoseMy.Art</a> is a free 3D model poser for creating reference poses. Its <a href="https://posemy.art/pricing">pricing page</a> lists a "Free Forever" plan with basic models and shapes, inverse kinematics, an adjustable camera, directional light and export, with paid tiers for more. The home page advertises 5,600+ ready-to-use scenes (<a href="https://posemy.art/">PoseMy.Art</a>). Use it when you need a specific camera angle, foreshortening or light direction that a photo library cannot supply.</p>

      <h2>8. Posemaniacs — best for anatomy and extreme angles</h2>
      <p><a href="https://www.posemaniacs.com/">Posemaniacs</a> is a royalty-free 3D pose reference site for artists (<a href="https://www.posemaniacs.com/about">About Posemaniacs</a>). Its stylised, muscle-marked figures are especially useful for anatomy study and poses seen from extreme angles or in strong perspective, because you can rotate the model instead of guessing what the body does from behind or below.</p>

      <h2>9. JustSketchMe — best for a quick custom pose on any device</h2>
      <p><a href="https://www.justsketch.me/">JustSketchMe</a> poses a 3D model in the browser and lets you set the light and draw from any angle. Its <a href="https://www.justsketch.me/pricing">pricing page</a> lists a free tier at $0 with no account needed (5 base figures, all posing tools, basic props and lighting, PNG export), and a Pro plan at $12/month or $99 once for more characters, poses and props. Use it when you want a posable 3D figure without installing software.</p>

      <h2>10. Pinterest, Unsplash and Pixabay — best only as a last resort</h2>
      <p>General image sites are free and easy to search ("pose reference", "figure drawing pose"), and existing roundups such as <a href="https://doncorgi.com/blog/free-pose-reference-websites/">Don Corgi's list</a> include them. But they are not pose libraries: quality varies, the same image is reposted everywhere, and the licence belongs to each photographer. Use them only when a dedicated pose library does not have the pose, and check the licence before commercial use.</p>

      <h2>How to choose by use case</h2>
      <ul>
        <li><strong>You want real anatomy and lighting</strong> → AdorkaStock or JookpubStock.</li>
        <li><strong>You want a timed practice session</strong> → Line of Action, Quickposes or SketchDaily, or the <Link to="/gesture-drawing">AI Pose Gallery gesture timer</Link>.</li>
        <li><strong>You need a specific camera angle, foreshortening or light</strong> → PoseMy.Art, Posemaniacs or JustSketchMe.</li>
        <li><strong>You have a pose in mind that no photo matches</strong> → the <Link to="/pose-generator">AI Pose Gallery pose generator</Link>.</li>
        <li><strong>You only have five minutes</strong> → SketchDaily or Quickposes, one timer, no setup.</li>
      </ul>

      <h2>How to use a pose reference well</h2>
      <ol>
        <li><strong>Match the reference to what you are studying.</strong> Timed photos for gesture, real photos or 3D for anatomy, a 3D poser for camera angle and foreshortening.</li>
        <li><strong>Read the gesture before the outline.</strong> Give the pose 30–60 seconds: line of action, big shapes, proportions. Only then start on details.</li>
        <li><strong>Check the licence before you sell.</strong> Each site above has its own rules (Creative Commons, free personal and commercial use with exceptions, royalty-free, or references only). When in doubt, read the site's own terms page.</li>
      </ol>

      <h2>FAQ</h2>
      <h3>Is there a free AI pose generator?</h3>
      <p>Yes. AI Pose Gallery's <Link to="/pose-generator">pose generator</Link> includes a guest trial of up to 3 requests per session per UTC day; after that, one-time credit packs start at $4.99 with no subscription. PoseMy.Art, Posemaniacs and JustSketchMe are 3D posers, not AI image generators.</p>
      <h3>Are AI-generated pose references okay to use for commercial art?</h3>
      <p>Treat them as visual reference, not as finished artwork. AI Pose Gallery's terms say downloads are creative references and that you should not redistribute the gallery as a competing stock database. What you draw from a reference is your own artwork; check each site's terms for its own conditions.</p>
      <h3>Can I sell art made from a pose reference?</h3>
      <p>It depends on the reference's licence. AdorkaStock releases photos under a Creative Commons licence; JookpubStock allows personal and commercial use except NFTs and AI; AI Pose Gallery says downloads are references and must not be redistributed as a stock database. Read the licence for every reference you use in paid work.</p>
      <h3>What if I cannot find the exact pose I need?</h3>
      <p>Search the photo libraries with more specific words first (action, angle, pair). If the pose still does not exist, build it with a 3D poser such as PoseMy.Art or JustSketchMe, or describe it — or upload a rough pose image — in the <Link to="/pose-generator">AI Pose Gallery pose generator</Link>.</p>
      <h3>How do I practise gesture drawing with a timer?</h3>
      <p>Pick a timed tool — Line of Action, Quickposes, SketchDaily or the AI Pose Gallery gesture timer — and draw for 30 seconds per pose, then 2 minutes, then 5 minutes. The short intervals train you to see the whole action before detail.</p>
      <h3>Do I need an account to use these sites?</h3>
      <p>Not always. AI Pose Gallery lets you browse, download and start timed practice without an account, and JustSketchMe's free tier needs no account; other sites vary, so check before you start.</p>

      <h2>Related pages</h2>
      <ul>
        <li><Link to="/poses">Browse the pose library</Link> — 93 free AI-generated references</li>
        <li><Link to="/pose-generator">AI pose generator</Link> — turn a photo or a description into a new pose</li>
        <li><Link to="/gesture-drawing">Gesture drawing practice timer</Link></li>
        <li><Link to="/female-pose-reference">Female pose reference</Link> · <Link to="/male-pose-reference">Male pose reference</Link></li>
        <li><a href="/guides/ai-pose-generator-vs-photo-pose-reference/">AI pose generator vs. photo pose reference</a></li>
      </ul>
    </article>
  );
}
