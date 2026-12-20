import { pageHead } from '@shipwords/core/seo';
import { createFileRoute, Link } from '@tanstack/react-router';
import { CHANGE_POSE_IN_PHOTO_WITH_AI_GUIDE } from '~/site/guides';
import site from '../../../site.config';
import '../guides.css';

const pageTitle = CHANGE_POSE_IN_PHOTO_WITH_AI_GUIDE.title;
const pageDescription = CHANGE_POSE_IN_PHOTO_WITH_AI_GUIDE.description;
const pagePath = CHANGE_POSE_IN_PHOTO_WITH_AI_GUIDE.path;
const pageUrl = `${site.url}${pagePath}`;
const publishedDate = '2026-12-19';

const organization = { '@type': 'Organization', name: site.name, url: site.url };

/** FAQ questions and answers as approved in the publishing metadata FAQ JSON-LD block (plain-text wording; five of the six on-page questions). */
export const CHANGE_POSE_IN_PHOTO_WITH_AI_FAQ: ReadonlyArray<{ question: string; answer: string }> = [
  {
    question: 'How do I change the pose of a person in a photo?',
    answer:
      'Upload a photo of one adult you have permission to use, choose a target pose from a library or your own image, or describe the pose in words - then generate. The person is redrawn in the new pose; check hands, joints and face before using the result.',
  },
  {
    question: 'Is there a free AI pose generator from photo?',
    answer:
      "Yes. AI Pose Gallery's guest trial gives up to 3 free image requests per session per UTC day without an account. The 93-pose reference library is free to browse and download with no account; paid generations use one-time credit packs starting at $4.99, with no subscription.",
  },
  {
    question: 'Will the face stay the same?',
    answer:
      'Face, clothing and background are carried over as far as the model manages, not pixel for pixel - likeness may soften and details can change. Re-run and pick the best result rather than relying on one generation.',
  },
  {
    question: 'Can I use any photo, for example a celebrity photo?',
    answer:
      'No. Only photos you have permission to use, of one fully clothed adult per request. Face swapping, impersonation and synthetic images presented as real are prohibited.',
  },
  {
    question: 'What does an AI pose changer cost?',
    answer:
      'Nothing to try: up to 3 free guest generations per session per UTC day and a free pose library. After that, one-time credit packs: Starter 5 credits for $4.99, Studio 15 for $11.99, Pro 40 for $28.99 - no subscription, credits never expire.',
  },
];

export const Route = createFileRoute('/guides/how-to-change-pose-in-photo-with-ai')({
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
          mainEntity: CHANGE_POSE_IN_PHOTO_WITH_AI_FAQ.map(({ question, answer }) => ({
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
  component: HowToChangePoseInPhotoWithAiGuide,
});

function HowToChangePoseInPhotoWithAiGuide() {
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
          <li aria-current="page">Change a pose in a photo with AI</li>
        </ol>
      </nav>

      <h1>How to Change a Pose in a Photo with AI (Step-by-Step Guide)</h1>
      <p className="guide-updated">Last updated: December 19, 2026</p>

      <p className="guide-lead">
        <strong>
          You can change the pose in a photo with an AI pose generator: you upload one photo of a person,
          choose a target pose — from a library, an uploaded pose image, or a written description — and the
          generator redraws that person in the new pose.
        </strong>{' '}
        It beats searching stock libraries when the pose you need simply is not in any of them, or when you
        need the same specific person in a pose they never struck; it does not beat a real photo when a photo
        of the exact pose exists, because real photos are still the stronger reference for anatomy and light.
      </p>

      <p>
        This guide uses <Link to="/pose-generator">AI Pose Gallery</Link>'s pose changer as the worked
        example, because its inputs map one-to-one onto the three ways this is done anywhere: pick a pose,
        upload a pose, or describe a pose. The same steps apply to any comparable tool.
      </p>

      <h2>When changing a pose with AI is the right call</h2>
      <p>
        Search photo libraries first when a photo of the pose might exist — it is faster and the anatomy is
        real. Reaching for an AI pose generator makes sense when:
      </p>
      <ul>
        <li>
          <strong>The pose is not in any library.</strong> Specific interactions, unusual camera angles, props
          nobody photographs — searching harder will not help.
        </li>
        <li>
          <strong>You need that person, not just that pose.</strong> A character sheet needs your character in
          eight poses; no stock library has your character.
        </li>
        <li>
          <strong>You want to iterate.</strong> Swap the target pose and re-run; libraries cannot "try again"
          with a different pose on the same person.
        </li>
      </ul>
      <p>
        And it is the wrong tool when a real photo of the pose exists (use it — real anatomy and light), or
        when you need to rotate or fine-adjust the result: the output is an image, not a 3D model, so you
        cannot spin it or move joints. For angle hunting, a 3D poser such as JustSketchMe or PoseMy.Art still
        wins.
      </p>

      <h2>Input methods compared</h2>
      <section
        className="guide-table-wrap"
        aria-label="Input methods compared: library pose, uploaded pose image, text description"
      >
        <table
          className="guide-table guide-table-compare"
          aria-label="Input methods compared: library pose, uploaded pose image, text description"
        >
          <thead>
            <tr>
              <th scope="col">Input method</th>
              <th scope="col">What you provide</th>
              <th scope="col">Best for</th>
              <th scope="col">Watch out for</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Library pose preset</td>
              <td>One click on one of 93 free pose references</td>
              <td>Standard poses: standing, seated, action, floor, balancing, upper body, fashion</td>
              <td>Limited to what the library contains</td>
            </tr>
            <tr>
              <td>Uploaded target pose image</td>
              <td>A pose image you have permission to share (JPG, PNG or WebP, up to 10 MB)</td>
              <td>Specific gestures and compositions the library lacks</td>
              <td>The pose image must show a clothed adult and be yours to use</td>
            </tr>
            <tr>
              <td>Text description</td>
              <td>Up to 2,000 characters of instructions</td>
              <td>
                Describing what should stay or change: outfit, room, camera angle; required if no pose is
                picked
              </td>
              <td>Words alone give the model the least to anchor on; results vary most</td>
            </tr>
          </tbody>
        </table>
      </section>
      <p>
        The three can be combined: a library pose or uploaded pose image sets the body position, and the
        instructions field adds what should stay or change around it. A request always needs at least a pose
        or a written description — the photo alone does not carry the target pose.
      </p>

      <h2>Step-by-step: changing the pose in a photo</h2>
      <h3>Step 1 — Prepare the input photo</h3>
      <p>
        One person per request: a single adult, fully clothed, alone in the frame, well lit, with the whole
        body visible if you want a full-body pose. Crop out anyone else before uploading. JPEG, PNG or WebP,
        up to 10 MB. You must have permission to use the image — this is a hard rule, not a courtesy (
        <Link to="/acceptable-use">Acceptable use</Link>). If you do not need a specific person, skip the
        photo entirely: the generator will build a new figure from the pose alone.
      </p>

      <h3>Step 2 — Choose or upload the target pose</h3>
      <p>Three options, in order of effort:</p>
      <ol>
        <li>
          <strong>Pick a library pose.</strong> 93 free AI-generated references, grouped into standing,
          seated, action, floor, balancing, upper-body and fashion sets, plus the{' '}
          <Link to="/female-pose-reference">female</Link> (58) and <Link to="/male-pose-reference">male</Link>{' '}
          (20) collections. One click brings the pose into the studio.
        </li>
        <li>
          <strong>Upload your own pose image.</strong> Same format rules (JPG/PNG/WebP, up to 10 MB), a
          clothed adult pose, and an image you have permission to share.
        </li>
        <li>
          <strong>Describe it in words.</strong> The instructions field takes up to 2,000 characters — "same
          person, standing with arms crossed, in the same room, same outfit, camera slightly lower". Use it
          with a pose for fine control, or alone if no pose fits.
        </li>
      </ol>

      <h3>Step 3 — Check the output before you use it</h3>
      <p>
        The generator redraws the person in the new pose, carrying face, build and clothing over as far as the
        model manages them — <strong>not pixel for pixel</strong>. Before drawing from (or publishing) a
        result, check in this order:
      </p>
      <ol>
        <li>
          <strong>Hands</strong> — the most common drift; count fingers and check what they touch.
        </li>
        <li>
          <strong>Joints</strong> — knees, elbows, and whether limbs attach where they should.
        </li>
        <li>
          <strong>Lighting consistency</strong> — shadow direction must match between the figure and the
          scene.
        </li>
        <li>
          <strong>Face</strong> — likeness may soften; if the face matters, re-run rather than accept a
          near-miss.
        </li>
        <li>
          <strong>Clothing and background</strong> — outfit details, room and props may change; the
          instructions field is what steers what stays.
        </li>
      </ol>
      <p>
        The site's own FAQ says the same: results vary, and results should be checked before use, especially
        where joints and silhouette matter.
      </p>

      <h3>Step 4 — Iterate</h3>
      <p>
        Not right? Change one variable at a time: swap the target pose, tighten the instructions, or re-run
        as-is — results vary run to run, so an identical re-run can already differ. Guests can request up to 3
        free images per session per UTC day (shared limits apply; failed requests may count), so you can test
        the workflow before paying anything. Signed-in generation uses one credit per request from a one-time
        pack.
      </p>

      <h2>What it costs: free trial and credit packs (no subscription)</h2>
      <p>
        Generation pricing is one-time credit packs — no subscription, nothing renews, credits never expire (
        <Link to="/pricing">Pricing</Link>):
      </p>
      <section className="guide-table-wrap" aria-label="Free trial and credit pack pricing">
        <table className="guide-table guide-table-compare" aria-label="Free trial and credit pack pricing">
          <thead>
            <tr>
              <th scope="col">Pack</th>
              <th scope="col">Credits</th>
              <th scope="col">Price</th>
              <th scope="col">Per generation</th>
              <th scope="col">Notes</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Free guest trial</td>
              <td>—</td>
              <td>$0</td>
              <td>—</td>
              <td>
                Up to 3 free images per session per UTC day, without an account; shared limits apply; failed
                requests may count
              </td>
            </tr>
            <tr>
              <td>Starter</td>
              <td>5</td>
              <td>$4.99</td>
              <td>$1.00</td>
              <td>Lowest-price entry pack — the one shown after your free generations</td>
            </tr>
            <tr>
              <td>Studio</td>
              <td>15</td>
              <td>$11.99</td>
              <td>$0.80</td>
              <td>Most popular</td>
            </tr>
            <tr>
              <td>Pro</td>
              <td>40</td>
              <td>$28.99</td>
              <td>$0.72</td>
              <td>Best per-generation price</td>
            </tr>
          </tbody>
        </table>
      </section>
      <p>
        A failed generation may qualify for a credit return if we confirm it failed before submission to the
        image provider; once submitted, a credit may be used even if no result is delivered (
        <Link to="/refunds">Refund policy</Link>). Purchases go through Waffo's hosted checkout.
      </p>

      <h2>Rules to know before you upload</h2>
      <p>
        The <Link to="/acceptable-use">acceptable use policy</Link> (last updated 30 October 2026) and the
        generator's own limits draw the lines:
      </p>
      <ul>
        <li>
          <strong>Adults only.</strong> You confirm you are 18 or older and everyone pictured is an adult.
        </li>
        <li>
          <strong>No nudity or sexualized poses</strong> — or violence, hate content, or impersonation.
        </li>
        <li>
          <strong>Permission for every real person.</strong> No uploading a real person's image without their
          consent; no face swapping or deepfakes; output is AI-generated and must not be presented as a real
          photograph.
        </li>
        <li>
          <strong>One photo plus one pose reference, 10 MB each.</strong> No batch uploads, no queue.
        </li>
        <li>
          <strong>Prompts are screened before generation</strong> (Waffo Prompt Screening); uploaded image
          contents are not automatically reviewed by the site — you are responsible for following the rules —
          and results are not automatically reviewed either. The provider applies its own policies.
        </li>
        <li>
          <strong>Privacy:</strong> your photo goes to the image provider (Yir) when you generate; site copies
          are scheduled to expire after one day; your result is reachable through a session cookie that lasts
          24 hours, so download the image before then.
        </li>
      </ul>

      <h2>Honest limitations</h2>
      <ul>
        <li>
          <strong>Hands and fine anatomy.</strong> The model can drift on fingers, joints and proportions;
          check every result (Step 3 above).
        </li>
        <li>
          <strong>Fixed camera angle.</strong> You cannot rotate the output; it is an image, not a 3D model.
          Different angle of the same pose means re-running or using a 3D poser.
        </li>
        <li>
          <strong>Face drift.</strong> Likeness carries over "as far as the model allows" — for a close
          likeness, expect to re-run a few times and accept near-misses as references rather than finished
          portraits.
        </li>
        <li>
          <strong>Identity is preserved, not guaranteed.</strong> The generator is built to keep identity,
          clothing and background as far as it manages; it is not pixel-for-pixel reproduction, so treat each
          result as a new reference to verify.
        </li>
        <li>
          <strong>No video.</strong> The format switch exists in the workspace, but selecting it disables
          generation; image is the only format today.
        </li>
        <li>
          <strong>Not for deception.</strong> Output must not be presented as documentary evidence or a real
          photograph.
        </li>
      </ul>

      <h2>FAQ</h2>
      <h3>How do I change the pose of a person in a photo?</h3>
      <p>
        Upload a photo of one adult you have permission to use, choose a target pose from a library or your
        own image, or describe the pose in words — then generate. The person is redrawn in the new pose. On AI
        Pose Gallery the flow is: add photo (optional) → choose pose → generate; check hands, joints and face
        before using the result.
      </p>
      <h3>Is there a free AI pose generator from photo?</h3>
      <p>
        Yes. AI Pose Gallery's guest trial gives up to 3 free image requests per session per UTC day without
        an account (shared limits apply; failed requests may count). The 93-pose reference library is free to
        browse and download with no account at all; paid generations use one-time credit packs starting at
        $4.99, with no subscription.
      </p>
      <h3>Will the face stay the same?</h3>
      <p>
        Face, clothing and background are carried over as far as the model manages, not pixel for pixel —
        likeness may soften and details can change. If the face matters, re-run and pick the best result
        rather than relying on one generation.
      </p>
      <h3>Can I use any photo, for example a celebrity photo?</h3>
      <p>
        No. Only photos you have permission to use, of one fully clothed adult per request. Face swapping,
        impersonation and synthetic images presented as real are prohibited, and results must not be presented
        as real photographs.
      </p>
      <h3>What does an AI pose changer cost?</h3>
      <p>
        Nothing to try: up to 3 free guest generations per session per UTC day, and the pose library is free
        without an account. After that, one-time credit packs: Starter 5 credits for $4.99, Studio 15 for
        $11.99, Pro 40 for $28.99 — no subscription, credits never expire, roughly $1.00/$0.80/$0.72 per
        generation.
      </p>
      <h3>What is the difference between an AI pose changer and a 3D poser?</h3>
      <p>
        A 3D poser (JustSketchMe, PoseMy.Art) gives you a mannequin whose joints and camera you adjust; you
        keep full control but build the pose yourself, and the figure is stylised. An AI pose changer takes
        your photo plus a target pose and returns a finished image — faster and closer to a final picture, but
        you cannot rotate the result and details can drift.
      </p>

      <h2>Related pages</h2>
      <ul>
        <li>
          <Link to="/pose-generator">AI pose generator</Link> — the pose changer used in this guide
        </li>
        <li>
          <Link to="/pricing">Pricing</Link> — the three credit packs side by side
        </li>
        <li>
          <Link to="/poses">Browse the pose library</Link> — 93 free references
        </li>
        <li>
          <a href="/guides/ai-pose-generator-vs-photo-pose-reference/">
            AI Pose Generator vs. Photo Pose Reference
          </a>{' '}
          — when to generate vs. when to search photos
        </li>
        <li>
          <Link to="/acceptable-use">Acceptable use policy</Link> — the full content rules
        </li>
      </ul>
    </article>
  );
}
