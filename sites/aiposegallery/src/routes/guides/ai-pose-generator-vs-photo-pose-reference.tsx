import { pageHead } from '@shipwords/core/seo';
import { createFileRoute, Link } from '@tanstack/react-router';
import { Fragment } from 'react';
import { AI_POSE_GENERATOR_VS_PHOTO_POSE_REFERENCE_GUIDE } from '~/site/guides';
import site from '../../../site.config';
import '../guides.css';

const pageTitle = AI_POSE_GENERATOR_VS_PHOTO_POSE_REFERENCE_GUIDE.title;
const pageDescription = AI_POSE_GENERATOR_VS_PHOTO_POSE_REFERENCE_GUIDE.description;
const pagePath = AI_POSE_GENERATOR_VS_PHOTO_POSE_REFERENCE_GUIDE.path;
const pageUrl = `${site.url}${pagePath}`;
const publishedDate = '2026-12-18';

const organization = { '@type': 'Organization', name: site.name, url: site.url };

/** FAQ questions and answers as approved in the publishing metadata (four of the six on-page questions). */
export const AI_POSE_GENERATOR_VS_PHOTO_POSE_REFERENCE_FAQ: ReadonlyArray<{ question: string; answer: string }> = [
  {
    question: 'Is an AI pose generator free?',
    answer: "AI Pose Gallery's pose library is free to browse and download without an account, and guests can request up to 3 free images per session per UTC day (shared limits apply; failed requests may count). Paid generations use one-time credit packs — Starter $4.99 for 5 credits, Studio $11.99 for 15, Pro $28.99 for 40 — with no subscription. 3D posers such as PoseMy.Art and JustSketchMe also have free tiers.",
  },
  {
    question: 'Can I use my own photo in an AI pose generator?',
    answer: 'Yes. AI Pose Gallery accepts a photo of one fully clothed adult you have permission to use, together with a pose — a library reference, your own pose image, or a written description. The person is redrawn in the new pose; face, clothing and background may change. Do not upload photos of people who have not agreed.',
  },
  {
    question: 'What is the difference between an AI pose generator and a 3D poser?',
    answer: 'A 3D poser gives you a mannequin whose joints and camera you adjust yourself; you can rotate the scene and change the angle. An AI pose generator returns a finished image: you cannot rotate it or move its joints, and details such as hands and faces may drift.',
  },
  {
    question: 'Are AI pose generators better than photo pose references?',
    answer: 'Neither is better in general. Photo references show real anatomy, lighting and fabric; AI pose generators cover poses no photo library has and can put a specific person into a new pose. Many artists use both.',
  },
];

const FAQ_ON_PAGE: ReadonlyArray<{ question: string; answer: string }> = [
  ...AI_POSE_GENERATOR_VS_PHOTO_POSE_REFERENCE_FAQ,
  {
    question: 'Can I sell art made from a pose reference or an AI pose?',
    answer: 'Check the licence of the source you used. AdorkaStock releases photos under a Creative Commons licence; JookpubStock allows personal and commercial use except NFTs and AI; AI Pose Gallery says downloads are creative references and must not be redistributed as a stock database. For AI-generated images, copyright rules vary by country — check local guidance before commercial use.',
  },
  {
    question: 'What if I cannot find the pose I need?',
    answer: 'Search the photo libraries with more specific terms first. If the pose still does not exist, build it in a 3D poser, or describe it — or upload a rough pose image — in an AI pose generator.',
  },
];

export const Route = createFileRoute('/guides/ai-pose-generator-vs-photo-pose-reference')({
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
          mainEntity: AI_POSE_GENERATOR_VS_PHOTO_POSE_REFERENCE_FAQ.map(({ question, answer }) => ({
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
  component: AiPoseGeneratorVsPhotoPoseReferenceGuide,
});

function AiPoseGeneratorVsPhotoPoseReferenceGuide() {
  return (
    <article className="guide">
      <nav className="guide-breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li><Link to="/">Home</Link></li>
          <li><a href="/guides/">Guides</a></li>
          <li aria-current="page">AI pose generator vs. photo pose reference</li>
        </ol>
      </nav>

      <h1>AI Pose Generator vs. Photo Pose Reference: Which Should Artists Use?</h1>
      <p className="guide-updated">Last updated: December 18, 2026</p>

      <p className="guide-lead"><strong>Use a photo pose reference when you need real anatomy, lighting and fabric behaviour; use an AI pose generator when the pose you need does not exist in any photo library, or when you need one specific person redrawn in a new pose. Most artists need both: photo references for what is real, an AI pose generator for what is missing.</strong></p>

      <p>A photo pose reference is a photograph of a real person you draw from. An AI pose generator takes a pose you choose — a library pose, a pose image you upload, or a description in words — and produces a new image of a figure in that pose. A 3D poser is the third option: you move a mannequin and its camera yourself. The three solve different problems, and the right choice depends on what you are missing.</p>

      <h2>Quick comparison</h2>
      <section className="guide-table-wrap" aria-label="Quick comparison of photo pose reference, AI pose generator and 3D poser">
        <table className="guide-table guide-table-compare" aria-label="Quick comparison of photo pose reference, AI pose generator and 3D poser">
          <thead>
            <tr>
              <th scope="col">Criterion</th>
              <th scope="col">Photo pose reference</th>
              <th scope="col">AI pose generator</th>
              <th scope="col">3D poser</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>What you get</td>
              <td>A photograph of a real person</td>
              <td>A new AI-generated image in the pose you chose</td>
              <td>A 3D model you can pose and rotate</td>
            </tr>
            <tr>
              <td>Pose control</td>
              <td>Only poses that exist in the library</td>
              <td>Pick a library pose, upload a pose image, or describe the pose in words</td>
              <td>Full control of joints and camera</td>
            </tr>
            <tr>
              <td>Anatomy and lighting</td>
              <td>Real body, real light, real cloth</td>
              <td>Plausible, but hands, joints and faces can be off</td>
              <td>Stylised figures, not photographic</td>
            </tr>
            <tr>
              <td>Camera angle</td>
              <td>Fixed by the photo</td>
              <td>Fixed by the result — you cannot rotate it</td>
              <td>You set the camera</td>
            </tr>
            <tr>
              <td>Free option</td>
              <td>Most libraries are free to browse</td>
              <td>93 free references; guest trial up to 3 requests per session per UTC day</td>
              <td>Free tiers at PoseMy.Art, JustSketchMe and Posemaniacs</td>
            </tr>
            <tr>
              <td>Paid option</td>
              <td>Usually none</td>
              <td>One-time credit packs: $4.99 for 5, $11.99 for 15, $28.99 for 40; no subscription</td>
              <td>JustSketchMe Pro $12/month or $99 once; paid PoseMy.Art tiers</td>
            </tr>
            <tr>
              <td>Licence to check</td>
              <td>Per site: Creative Commons (AdorkaStock); personal and commercial except NFTs and AI (JookpubStock); site rules</td>
              <td>References only; no nudity or sexualised poses; adults only; no real people without permission</td>
              <td>Per site and plan</td>
            </tr>
            <tr>
              <td>Best for</td>
              <td>Anatomy study, cloth, hands, gesture practice</td>
              <td>Poses no photo has; the same person in a new pose; describing a pose in words</td>
              <td>Specific camera angles and foreshortening</td>
            </tr>
          </tbody>
        </table>
      </section>

      <h2>What photo pose reference is best at</h2>
      <p>A photograph shows how a real body carries weight: how the shoulder rises when an arm lifts, how fabric folds at a bent knee, how light falls on a face. That is why photo libraries remain the first stop for anatomy and lighting study.</p>
      <ul>
        <li><strong><a href="https://www.adorkastock.com/">AdorkaStock</a></strong> (formerly SenshiStock) has made safe-for-work pose reference photos since 2007, with professional lighting and an anatomy-marked bodysuit. The photos are released under a Creative Commons licence (<a href="https://www.adorkastock.com/about/">About</a>).</li>
        <li><strong><a href="https://jookpubstock.com/">JookpubStock</a></strong> is a free photo reference library organised by pose type, with close-ups of portraits, hands, feet and props. Its <a href="https://jookpubstock.com/rules/">rules page</a> (updated March 2025) allows personal and commercial use except NFTs and AI.</li>
        <li><strong>Timed practice:</strong> <a href="https://line-of-action.com/">Line of Action</a> (original features free, newer features behind a <a href="https://line-of-action.com/membership">membership</a>), <a href="https://quickposes.com/en">Quickposes</a> (free image library and gesture tool; optional desktop app €15), and <a href="https://www.sketchdaily.net/">SketchDaily</a> (free, timer-based, with a 3-minute timer option and flip, mirror and grid shortcuts).</li>
      </ul>
      <p>The limit: a photo library only has the poses it has. If you need a specific action, a particular camera angle, or the same character in a new pose, searching photos may not give you the shot you need.</p>

      <h2>What an AI pose generator is best at</h2>
      <p>An AI pose generator covers the gap. <Link to="/">AI Pose Gallery</Link> is an AI-generated pose reference library with 93 free references and an <Link to="/pose-generator">AI pose generator</Link> that works in three ways:</p>
      <ol>
        <li><strong>Pick a library pose.</strong> Choose one of the 93 references — standing, seated, action, floor, balancing, upper-body and fashion poses, plus male references.</li>
        <li><strong>Upload your own pose image.</strong> Use a pose image you have permission to share.</li>
        <li><strong>Describe the pose in words.</strong> The instructions field takes up to 2,000 characters and can also carry what should stay or change: outfit, room, camera angle.</li>
      </ol>
      <p>You can add a photo of one fully clothed adult you have permission to depict, and the generator redraws that person in the new pose, carrying over face, build and clothing as far as the model allows. Skip the photo and it invents a new figure from the pose alone. Guests can request up to 3 free images per session per UTC day (shared limits apply; failed requests may count); paid generations use one-time credit packs — Starter $4.99 for 5 credits, Studio $11.99 for 15, Pro $28.99 for 40, with no subscription (<Link to="/pricing">Pricing</Link>). Video is not available yet (<Link to="/pose-generator">AI pose generator</Link>).</p>
      <p>General AI image tools can also be steered with a pose skeleton — for example ControlNet's human-pose control for Stable Diffusion (<a href="https://arxiv.org/abs/2302.05543">ControlNet paper</a>) — but that route means running and tuning a diffusion setup yourself. A dedicated pose generator is the shorter path when all you need is the reference.</p>
      <p className="guide-disclosure"><em>Disclosure: AI Pose Gallery is our own site. It is the AI pose generator used as the example here; its limits are listed below.</em></p>

      <h2>What 3D posers are best at</h2>
      <p>A 3D poser gives you a mannequin whose joints and camera you control, so you can pick the exact angle, foreshortening or light direction:</p>
      <ul>
        <li><strong><a href="https://posemy.art/">PoseMy.Art</a></strong> — a "Free Forever" plan with basic models and shapes, inverse kinematics, an adjustable camera, directional light and export (<a href="https://posemy.art/pricing">pricing</a>); the site advertises 5,600+ ready-to-use scenes.</li>
        <li><strong><a href="https://www.justsketch.me/">JustSketchMe</a></strong> — a free tier at $0 with no account (5 base figures, all posing tools, basic props and lighting, PNG export), and Pro at $12/month or $99 once (<a href="https://www.justsketch.me/pricing">pricing</a>).</li>
        <li><strong><a href="https://www.posemaniacs.com/">Posemaniacs</a></strong> — a royalty-free 3D pose reference site with stylised, muscle-marked figures (<a href="https://www.posemaniacs.com/about">About</a>).</li>
      </ul>
      <p>Use a 3D poser when the camera angle is the problem — a pose from below, from behind, or in strong perspective. Use an AI pose generator when the pose itself is the problem.</p>

      <h2>Where AI pose generators fall short</h2>
      <ul>
        <li><strong>You cannot rotate the result.</strong> The output is an image, not a 3D model; you cannot spin it or move its joints. If you need another angle of the same pose, use a 3D poser.</li>
        <li><strong>Details can drift.</strong> Faces, hands, clothing and backgrounds may change from the input photo, and results vary from one run to the next. Check each result before you draw from it.</li>
        <li><strong>It is a reference, not a finished artwork.</strong> AI Pose Gallery's terms call downloads creative references and say results may be inaccurate or visually flawed (<Link to="/terms">Terms</Link>).</li>
        <li><strong>Rules apply.</strong> No nudity or sexualised poses; one adult per request; no real people without permission; no face swap or impersonation. Prompts are screened before generation, and results are not automatically reviewed (<Link to="/acceptable-use">Acceptable use</Link>).</li>
      </ul>

      <h2>Where photo pose reference falls short</h2>
      <ul>
        <li><strong>Only the poses that exist.</strong> A library cannot show a pose nobody photographed.</li>
        <li><strong>A fixed camera.</strong> You cannot turn the model to check how the body behaves from another angle.</li>
        <li><strong>Licences vary.</strong> Each site has its own terms — Creative Commons at AdorkaStock, personal and commercial use except NFTs and AI at JookpubStock — so read the rules before you sell work that follows a reference closely.</li>
      </ul>

      <h2>Three situations: which should you use?</h2>
      <ol>
        <li><strong>You have a photo of your character and need the same person in another pose.</strong> Use an <Link to="/pose-generator">AI pose generator</Link>: upload the photo, pick a library pose or describe the new pose, and the person is redrawn in it. Check hands, joints and face before you use the result.</li>
        <li><strong>You need a pose from a specific camera angle or in extreme foreshortening.</strong> Use a 3D poser such as PoseMy.Art or JustSketchMe. If a real photo of that angle exists in AdorkaStock or JookpubStock, a photo is still the better reference for anatomy.</li>
        <li><strong>You want to study real anatomy, hands or cloth — or run a timed gesture session.</strong> Use photo pose references: AdorkaStock and JookpubStock for real-life photos; Line of Action, Quickposes, SketchDaily or the <Link to="/gesture-drawing">AI Pose Gallery gesture timer</Link> for timed practice.</li>
      </ol>

      <h2>Licence and ethics checklist</h2>
      <ul>
        <li><strong>Check the source's licence.</strong> AdorkaStock photos are under a Creative Commons licence; JookpubStock allows personal and commercial use except NFTs and AI; 3D tools and plans have their own terms.</li>
        <li><strong>Check what the AI terms allow.</strong> AI Pose Gallery's downloads are creative references — do not redistribute the gallery as a competing stock database (<Link to="/terms">Terms</Link>).</li>
        <li><strong>Get permission for every real person.</strong> Only upload a photo of someone who has agreed to it; AI Pose Gallery requires one fully clothed adult per request and forbids face swapping, impersonation and non-consensual imagery (<Link to="/acceptable-use">Acceptable use</Link>).</li>
        <li><strong>Copyright in AI-generated images varies by country.</strong> Check your local rules before you sell work built on an AI reference.</li>
      </ul>

      <h2>FAQ</h2>
      {FAQ_ON_PAGE.map(({ question, answer }) => (
        <Fragment key={question}>
          <h3>{question}</h3>
          <p>{answer}</p>
        </Fragment>
      ))}

      <h2>Related pages</h2>
      <ul>
        <li><Link to="/pose-generator">AI pose generator</Link> — turn a photo or a description into a new pose</li>
        <li><a href="/guides/free-pose-reference-websites/">Free pose reference websites for artists (2026)</a> — 10 sources compared</li>
        <li><Link to="/poses">Browse the pose library</Link> — 93 free AI-generated references</li>
        <li><Link to="/gesture-drawing">Gesture drawing practice timer</Link></li>
        <li><Link to="/female-pose-reference">Female pose reference</Link> · <Link to="/male-pose-reference">Male pose reference</Link></li>
        <li><Link to="/pricing">Pricing</Link></li>
      </ul>
    </article>
  );
}
