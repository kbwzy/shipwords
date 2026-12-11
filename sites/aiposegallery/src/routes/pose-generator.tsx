import { pageHead } from '@shipwords/core/seo';
import { createFileRoute, Link } from '@tanstack/react-router';
import { trackPoseEvent } from '~/lib/pose-analytics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { selectedLibraryPose } from '~/site/pose-detail-actions';
import { formatPrice } from '~/site/pricing';
import libraryPoses from '~/site/pose-generator-catalog.json';
import { maleLibraryPoses } from '~/site/male-pose-references';
import { upperBodyLibraryPoses } from '~/site/upper-body-originals';
import { actionLibraryPoses } from '~/site/action-originals';
import { ROUTE_POSES } from '~/site/pose-route-metadata';
import { PoseGeneratorPreview, type LibraryPose, type PoseGeneratorHandle } from '~/site/pose-generator-preview';
import site from '../../site.config';
import './pose-generator.css';

const POSE_COUNT = ROUTE_POSES.length + maleLibraryPoses.length + upperBodyLibraryPoses.length + actionLibraryPoses.length;

const FAQ = [
  {
    q: 'What is an AI pose generator?',
    a: 'An image-to-pose generator makes a new image of a person in a pose you choose. You can provide a photo of one real person you have permission to use, a pose reference from the library or your own image, or describe the pose in words. With a photo and pose, the person is redrawn in the new pose. With a pose alone, the generator invents a new figure.',
  },
  {
    q: 'How is this different from a 3D pose reference generator?',
    a: 'A 3D posing tool such as JustSketchMe lets you adjust a mannequin and its camera to make a drawing reference. Here you can supply a photo and a pose reference to generate a new image instead. The result is an image, not a 3D model: you cannot rotate it or adjust its joints, and the person and details may change.',
  },
  {
    q: 'What does the pose library cost?',
    a: `Nothing. Browsing and downloading these ${POSE_COUNT} pose references is free and needs no account. The category library also offers individual pages with written pose descriptions. Guests can request up to 3 free images per session each UTC day, subject to shared daily limits. Failed requests may count. Signed-in generations use credits.`,
  },
  {
    q: 'Is this a free AI pose changer?',
    a: 'Yes, guests can try up to 3 free image requests per session each UTC day, subject to shared limits. The pose library is free to browse and download without an account. Paid generations use one-time credit packs; there is no subscription.',
  },
  {
    q: 'What does one credit buy, and what does a pack cost?',
    a: 'One credit covers one paid image generation request. If the request fails before submission to the image provider, we work to return the credit; contact support if it has not been returned. Once submitted, a credit may be used even if a result is not delivered. Packs are bought once: Starter is 5 credits for $4.99, Studio is 15 credits for $11.99 and Pro is 40 credits for $28.99. There is no subscription, nothing renews automatically and unused credits do not expire.',
  },
  {
    q: 'What photo should I upload?',
    a: 'One adult, fully clothed, on their own in the frame, well lit, with the whole body visible if you want a full-body pose. JPEG, PNG or WebP up to 10 MB. Crop out anyone else first, and make sure you have permission to use the image. If you want a new figure instead of a specific person, skip the photo entirely.',
  },
  {
    q: 'Will the face, clothing and background stay the same?',
    a: 'They may change. The generator uses the photo and pose reference to redraw a new image, so face details, clothing, hands, proportions and background can drift. Check the result before using it, especially for a close likeness or a drawing reference where the joints and silhouette matter.',
  },
  {
    q: 'Can I use a real person\'s photo, or make a deepfake?',
    a: 'Only with that person\'s permission, and only for that person. Face swapping, impersonation and synthetic images meant to look like real events are not allowed. Output is AI-generated and must not be presented as a real photograph. Nudity, sexualized poses, minors, violence and hateful imagery are prohibited. Written prompts are screened; you are responsible for ensuring your uploaded images comply with the rules.',
  },
  {
    q: 'Can it generate video?',
    a: 'No. Video is not available: the format switch exists in the workspace, but selecting it disables generation and says so. Image generation is the only format that produces a result today.',
  },
  {
    q: 'Where do my photo and result go, and how long do they stay?',
    a: 'Your photo and pose reference are held in private storage and passed to Yir, the image provider, when you press Generate. Site copies are scheduled to expire after one day and deletion can lag behind that. Access to your result depends on a session cookie that lasts 24 hours, so download the image before then. Full details are in the privacy policy.',
  },
];

const STEPS = [
  { n: '01', title: 'Add a photo (optional)', body: 'A single adult, fully clothed, with permission to use the image. Skip this step if you want a new figure rather than a specific person.' },
  { n: '02', title: 'Choose the pose', body: `Pick one of the ${POSE_COUNT} library studies, upload a pose image you have permission to use, or describe the pose in the instructions field.` },
  { n: '03', title: 'Generate the new pose', body: 'The person from your photo is redrawn in the new pose with their face, build and clothing carried over as far as the model allows. Download the result, or swap the pose and run it again.' },
];

const LIMITS = [
  'One adult person per request. Crop out anyone else and use only images you have permission to share.',
  'One photo plus one pose reference, 10 MB each. No batch uploads and no queue.',
  'Identity, clothing and background are preserved as far as the model manages them, not pixel for pixel.',
  'No video, no face swap, no nudity, no minors, no real people without permission.',
  'Credits for requests that fail before submission may be returned; contact support if a credit has not been returned. Stopping tracking does not cancel a request. Your photo passes through a third-party provider.',
];

/** No machine-readable aggregate rating exists, so none is claimed. */
const structuredData = [
  {
    '@type': 'FAQPage',
    mainEntity: FAQ.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  },
  {
    '@type': 'WebApplication',
    name: 'AI pose generator',
    applicationCategory: 'DesignApplication',
    operatingSystem: 'Any',
    url: `${site.url}/pose-generator`,
    description: 'Turn a photo into a new pose, or generate a new figure from a pose reference for drawing and character design.',
    offers: site.products
      .filter((product) => product.kind === 'credits')
      .map((product) => ({ '@type': 'Offer', name: product.name, price: (product.price.amount / 100).toFixed(2), priceCurrency: product.price.currency.toUpperCase() })),
  },
];

export const Route = createFileRoute('/pose-generator')({
  validateSearch: (search: { pose?: unknown; view?: unknown }): { pose?: string; view?: 'side' | 'back' } => ({
    pose: typeof search.pose === 'string' ? search.pose : undefined,
    view: search.view === 'side' || search.view === 'back' ? search.view : undefined,
  }),
  head: () => pageHead(site, {
    title: 'Free AI Pose Generator & Pose Changer | AI Pose Gallery',
    description: 'Make drawing references from a library pose, a reference image or a written description. A photo is optional. Try the limited guest trial with no sign up.',
    path: '/pose-generator',
    image: `${site.url}/pose-edit-example.png`,
    jsonLd: structuredData,
  }),
  component: PoseGeneratorPage,
});

function PoseGeneratorPage() {
  const { pose, view } = Route.useSearch();
  /** Include original upper-body images at their full source dimensions. */
  const library = useMemo<LibraryPose[]>(() => [...libraryPoses, ...maleLibraryPoses, ...upperBodyLibraryPoses, ...actionLibraryPoses], []);
  const [choice, setChoice] = useState<LibraryPose | null>(() => selectedLibraryPose(library, pose, view));
  const generator = useRef<PoseGeneratorHandle>(null);
  const previousSelection = useRef({ pose, view });
  const [selectionMessage, setSelectionMessage] = useState('');
  useEffect(() => {
    if (previousSelection.current.pose === pose && previousSelection.current.view === view) return;
    previousSelection.current = { pose, view };
    const accepted = generator.current?.selectExternalPose(selectedLibraryPose(library, pose, view));
    setSelectionMessage(accepted ? '' : 'The pose from this link was not selected while the workspace was busy. Choose it in the pose library when the workspace is ready.');
  }, [library, pose, view]);
  const packs = site.products.filter((product) => product.kind === 'credits');
  return (
    <>
      <section className="pg-page-hero">
        <div className="eyebrow"><span /> AI POSE GENERATOR</div>
        <h1>AI pose generator: turn a photo into <em>a new pose</em></h1>
        <p className="pg-page-hero__lead">
          Make drawing references by choosing a library pose, uploading a pose image or describing the pose in words. To try it with a specific person, add a photo you have permission to use. Otherwise, the generator creates a new figure.
        </p>
        {import.meta.env.VITE_POSE_TRIAL_ENABLED === 'true' && <p className="pg-page-hero__trial"><strong>Guest trial:</strong> up to 3 free requests per session per UTC day without an account. Shared limits apply; failed requests may count.</p>}
        <div className="pg-page-hero__actions">
          <a className="button button-dark" href="#create">Open pose generator</a>
          <a href="#faq">Read the FAQ</a>
        </div>
        <ul className="pg-page-hero__facts">
          <li><strong>{POSE_COUNT}</strong><span>pose references, free to browse</span></li>
          <li><strong>{packs.length ? formatPrice(packs[0]!) : ''}</strong><span>entry pack, one-time</span></li>
          <li><strong>0</strong><span>subscriptions</span></li>
        </ul>
      </section>

      {selectionMessage && <p role="status">{selectionMessage}</p>}
      <PoseGeneratorPreview
        apiMode={import.meta.env.VITE_POSE_TRIAL_ENABLED === 'true' ? 'remote' : 'local'}
        choice={choice}
        library={library}
        onChoose={setChoice}
        externalSelectionRef={generator}
        titleLevel={3}
      />

      <section className="pg-page-section" aria-labelledby="pose-example-heading">
        <div className="pg-page-section__heading">
          <div className="eyebrow"><span /> EXAMPLES FROM THIS TOOL</div>
          <h2 id="pose-example-heading">One image, <em>two different poses.</em></h2>
        </div>
        <p className="pg-page-prose">We used the same AI-generated seated figure with two pose references in AI Pose Gallery. These are two individual results; face, clothing, hands and background can change, and results vary.</p>
        <h3 className="pg-example-label">Example 1: neutral standing</h3>
        <div className="pg-example-grid">
          <figure><img src="/pose-edit-before.webp" width="798" height="1100" loading="lazy" decoding="async" alt="AI-generated example input: a seated woman in a green top and rust-colored trousers" /><figcaption><strong>1. Input image</strong><span>Seated AI-generated figure</span></figcaption></figure>
          <figure><img src="/poses/neutral-stance.webp" width="960" height="1280" loading="lazy" decoding="async" alt="AI-generated neutral standing pose reference, facing forward with arms down" /><figcaption><strong>2. Pose reference</strong><span>Neutral standing pose</span></figcaption></figure>
          <figure><img src="/pose-edit-after.webp" width="800" height="1067" loading="lazy" decoding="async" alt="AI-generated result: the figure standing with her arms at her sides" /><figcaption><strong>3. Generated result</strong><span>One result from this tool</span></figcaption></figure>
        </div>
        <p className="pg-page-prose"><Link to="/pose-generator" search={{ pose: 'neutral-stance' }} hash="create" onClick={() => trackPoseEvent('pose_generator_from_example')}>Try this standing pose in the studio</Link></p>
        <h3 className="pg-example-label">Example 2: standing with arms crossed</h3>
        <div className="pg-example-grid">
          <figure><img src="/pose-edit-before.webp" width="798" height="1100" loading="lazy" decoding="async" alt="AI-generated example input: a seated woman in a green top and rust-colored trousers" /><figcaption><strong>1. Input image</strong><span>Same AI-generated figure</span></figcaption></figure>
          <figure><img src="/male-poses/arms-crossed.webp" width="1024" height="1536" loading="lazy" decoding="async" alt="AI-generated pose reference: a man standing with his arms crossed" /><figcaption><strong>2. Pose reference</strong><span>Standing with arms crossed</span></figcaption></figure>
          <figure><img src="/pose-edit-arms-crossed.webp" width="800" height="1067" loading="lazy" decoding="async" alt="AI-generated result: the figure standing with her arms crossed" /><figcaption><strong>3. Generated result</strong><span>One result from this tool</span></figcaption></figure>
        </div>
        <p className="pg-page-prose"><Link to="/pose-generator" search={{ pose: 'male-arms-crossed' }} hash="create" onClick={() => trackPoseEvent('pose_generator_from_example')}>Try this arms-crossed pose in the studio</Link></p>
      </section>

      <section className="pg-page-section" id="what-it-does">
        <div className="pg-page-section__heading">
          <div className="eyebrow"><span /> WHAT IT ACTUALLY DOES</div>
          <h2>Two inputs. <em>One person.</em></h2>
        </div>
        <div className="pg-page-cards">
          <article>
            <p className="pg-page-cards__label">PHOTO + POSE REFERENCE</p>
            <h3>AI pose generator from photo</h3>
            <p>Upload a photo of one person, then pick a library pose, provide your own pose reference, or describe the position you want. The AI pose changer redraws the person in that pose. Face, clothing and background may change, so check the result before using it.</p>
          </article>
          <article>
            <p className="pg-page-cards__label">POSE REFERENCE ONLY</p>
            <h3>Choose the pose, invent the figure</h3>
            <p>Skip the photo and the generator builds a new person, lit and posed, from a reference alone. Useful when you want the gesture for a character sheet and are not tied to a specific face. You can also write the pose in the instructions field instead of picking one.</p>
          </article>
          <article>
            <p className="pg-page-cards__label">TEXT INSTRUCTIONS</p>
            <h3>Optional, up to 2,000 characters</h3>
            <p>Add what should stay or change, in your own words: the outfit, the room, the camera angle. Instructions sit next to the photo and the pose rather than replacing them, and a request still needs at least a pose or a written description.</p>
          </article>
          <article>
            <p className="pg-page-cards__label">DRAWING REFERENCE</p>
            <h3>Pose reference for drawing and character design</h3>
            <p>Start with a library study or your own pose image for figure drawing, character sheets and storyboard planning. Keep the brief focused on the pose, framing, clothing and scene, then check hands, joints and proportions before using the AI image as a reference.</p>
          </article>
        </div>
        <div className="pg-page-compare">
          <h3>The 3D poser and the AI generator solve different jobs</h3>
          <p>A 3D posing tool gives you a model whose joints and camera you can adjust until the silhouette looks right. You can keep changing the viewpoint and use the result as a drawing reference.</p>
          <p>An AI pose generator removes the building step. You do not manipulate a skeleton; you supply a photo and a target pose and receive a finished picture. That is faster and closer to a final image, and it gives you less control: you cannot spin the result, and the model may drift on hands, faces and fine detail. If you need an angle no photo can show, a 3D poser still wins. If you have a photo and need a different pose of the same person, the generator is the direct route.</p>
        </div>
      </section>

      <section className="pg-page-section" id="how-it-works">
        <div className="pg-page-section__heading">
          <div className="eyebrow"><span /> HOW IT WORKS</div>
          <h2>Three steps, <em>one image.</em></h2>
        </div>
        <ol className="pg-page-steps">
          {STEPS.map((step) => (
            <li key={step.n}>
              <span>{step.n}</span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="pg-page-section" id="library">
        <div className="pg-page-section__heading">
          <div className="eyebrow"><span /> THE POSE LIBRARY</div>
          <h2>{POSE_COUNT} pose studies, <em>ready to reference.</em></h2>
        </div>
        <div className="pg-page-prose">
          <p>The library is {POSE_COUNT} AI-generated pose references, not stock photographs of models. It covers standing and fashion poses, seated and floor poses, action and walking poses, balancing poses and upper-body studies. Select a reference to use it in the studio.</p>
          <p>Browse <a href="/poses/category/seated">sitting pose references</a>, <a href="/poses/category/action">action pose references</a>, or the <a href="/male-pose-reference">male reference collection</a>. Download the images as WebP. Each reference shows a single clothed person.</p>
        </div>
      </section>

      <section className="pg-page-section" id="pricing">
        <div className="pg-page-section__heading">
          <div className="eyebrow"><span /> CREDITS</div>
          <h2>Free references, <em>paid generations.</em></h2>
        </div>
        <p className="pg-page-prose">The pose library is free: browsing, opening and downloading references costs nothing and needs no account. Guests can request up to 3 free images per session each UTC day, subject to shared daily limits; failed requests may count. Signed-in image generation uses one credit per request, bought once as a pack. There is no subscription, nothing renews automatically and unused credits do not expire.</p>
        <div className="pg-page-packs">
          {packs.map((product) => (
            <article key={product.id}>
              <p className="pg-page-packs__name">{product.name}</p>
              <p className="pg-page-packs__credits">{product.credits}<span> credits</span></p>
              <p className="pg-page-packs__price">{formatPrice(product)}</p>
              <p className="pg-page-packs__unit">{formatPrice({ ...product, price: { ...product.price, amount: Math.round(product.price.amount / (product.credits || 1)) } })} per generation</p>
            </article>
          ))}
        </div>
        <p className="pg-page-prose">Prices above come from the live site configuration. The full comparison is on the <a href="/pricing">pricing page</a>, and the terms of purchase are in the <a href="/refunds">refund policy</a>.</p>
      </section>

      <section className="pg-page-section pg-page-section--split" id="limits">
        <div>
          <div className="eyebrow"><span /> LIMITS AND RULES</div>
          <h2>Rules for use, <em>and limits.</em></h2>
          <p>Use one fully clothed adult per request and only images you have permission to share. Written prompts are screened, but this site does not automatically review the content of uploaded images; you are responsible for following the rules. The generation provider also applies its own policies. A request that fails before submission may be eligible for a credit return; see the refund policy for details.</p>
        </div>
        <ul className="pg-page-limits">
          {LIMITS.map((limit) => <li key={limit}>{limit}</li>)}
        </ul>
      </section>

      <section className="pg-page-section" id="faq">
        <div className="pg-page-section__heading">
          <div className="eyebrow"><span /> FAQ</div>
          <h2>Questions people <em>actually ask.</em></h2>
        </div>
        <div className="pg-page-faq">
          {FAQ.map((item) => (
            <article key={item.q}>
              <h3>{item.q}</h3>
              <p>{item.a}</p>
            </article>
          ))}
        </div>
      </section>

      <nav className="pg-page-more" aria-labelledby="keep-exploring">
        <h2 id="keep-exploring">Keep exploring</h2>
        <div className="pg-page-more__links">
          <a href="/poses">
            <strong>Pose references by category</strong>
            <span>{libraryPoses.length} studies with individual pages and downloadable WebP images.</span>
          </a>
          <a href="/female-pose-reference"><strong>Female pose references</strong><span>Browse figure studies by pose and open individual drawing notes.</span></a>
          <a href="/male-pose-reference"><strong>Male pose references</strong><span>{maleLibraryPoses.length} single-image studies for drawing and timed practice.</span></a>
          <a href="/gesture-drawing"><strong>Gesture drawing practice</strong><span>Use timed pose sets, choose individual references, or practice with your own images.</span></a>
          <a href="/pricing">
            <strong>Pricing</strong>
            <span>The three credit packs side by side, with what one credit buys.</span>
          </a>
          <a href="/acceptable-use">
            <strong>Acceptable use</strong>
            <span>The content rules this generator enforces, in full.</span>
          </a>
        </div>
      </nav>

      <section className="pg-page-closing">
        <p className="eyebrow"><span /> READY WHEN YOU ARE</p>
        <h2>Bring a photo. <em>Leave with a pose.</em></h2>
        <div className="pg-page-hero__actions">
          <a className="button button-dark" href="#create">Open the studio</a>
          <a href="/poses">Browse pose references</a>
        </div>
      </section>
    </>
  );
}
