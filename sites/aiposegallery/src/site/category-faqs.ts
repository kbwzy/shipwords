export interface CategoryFaq {
  question: string;
  answer: string;
}

/**
 * Per-category drawing FAQs. Answers add practical study guidance and state the
 * honest boundaries of AI-generated figure studies without filler.
 */
export const CATEGORY_FAQS: Record<string, CategoryFaq[]> = {
  standing: [
    {
      question: 'What is a standing pose reference?',
      answer:
        'A standing pose reference is an image of a figure on its feet used to study balance, weight and silhouette. Mark the supporting foot, then compare the shoulder and hip tilts; those two angles are what make a standing figure feel alive or stiff.',
    },
    {
      question: 'How do I keep a standing figure from looking stiff?',
      answer:
        'Give the weight to one leg, let the other knee release, and oppose the shoulder line to the hip line. Avoid drawing both feet flat and parallel; a small turn of one foot is usually enough to remove the mannequin look.',
    },
    {
      question: 'How do I check balance in a standing pose drawing?',
      answer:
        'Drop a vertical plumb line from the pit of the neck to the floor. In a relaxed standing pose reference, that line lands over the weight-bearing foot or between both feet; if it falls outside the support base, the figure looks like it is tipping over.',
    },
    {
      question: 'What practice timer length works best for standing poses?',
      answer:
        'Start with 30 to 60 seconds to place the weight line, ribcage and pelvis, then spend two to five minutes checking negative spaces between the arms and torso. Short rounds stop you from getting stuck on clothing folds before the stance is balanced.',
    },
    {
      question: 'Can I use these standing poses for photos?',
      answer:
        'Yes. Pick a pose, change one or two details for your outfit and space, and keep the arms slightly away from the torso. A single deliberate gesture photographs better than several small corrections at once.',
    },
    {
      question: 'Are these standing references photographs?',
      answer:
        'No. They are AI-generated studies of clothed adults. Use them for gesture and silhouette, and check hands, joints and proportions against real photographs or life drawing when accuracy matters.',
    },
  ],
  seated: [
    {
      question: 'What is a seated pose reference?',
      answer:
        'A seated pose reference shows a figure supported by a chair, stool or the floor. The seat plane sets the pelvis height and thigh angle, so it is the first line to place when drawing a seated figure.',
    },
    {
      question: 'Why do seated figures look compressed?',
      answer:
        'Because the hips and knees fold, the torso and legs overlap more than in a standing pose. Measure the seat edge first, then hang the thighs and shins from the pelvis; if those lengths are wrong, the whole figure looks squat.',
    },
    {
      question: 'How should I draw the chair or stool with a seated figure?',
      answer:
        'Sketch a simple box for the seat plane and leg contacts before detailing the body. Treating the chair as an afterthought almost always produces a figure that appears to hover or slide off the edge.',
    },
    {
      question: 'How do I handle foreshortened thighs in seated poses?',
      answer:
        'Compare the height of the knee on the page with the height of the hip instead of drawing the full anatomical length of the femur. Overlapping contours at the knee and hip explain depth far better than heavy shading.',
    },
    {
      question: 'Where should the clothing folds go?',
      answer:
        'Follow pressure points: the seat, the lower back, the stomach where the torso bends, and wherever the forearms rest. Folds that ignore those points read as decoration instead of fabric.',
    },
    {
      question: 'What can go wrong in AI seated images?',
      answer:
        'Hands, feet and the contact between body and seat are the usual weak spots. Check that the figure does not float above the chair and that both feet share a believable ground line.',
    },
  ],
  action: [
    {
      question: 'What is an action pose reference?',
      answer:
        'An action pose reference captures a figure mid-movement: running, leaping, reaching or lunging. Use it to study the motion line, planted versus airborne feet, and how the torso twists against the hips.',
    },
    {
      question: 'How do I make a dynamic pose reference readable?',
      answer:
        'Trace one curve from the leading limb through the torso to the trailing limb and protect that curve while you block in the body. If the line breaks at the waist, the drawing reads as two separate actions.',
    },
    {
      question: 'Why do action drawings sometimes look frozen or stiff?',
      answer:
        'Usually because the ribcage and pelvis face the exact same direction and the torso stays upright. Leaning the center of gravity ahead of the supporting foot and twisting the shoulders against the hips sells forward momentum.',
    },
    {
      question: 'Should I start with 30-second gestures or longer studies for action poses?',
      answer:
        'Begin with three or four 30-second passes to lock in the tilt, stride width and arm rhythm. Once the dynamic silhouette reads clearly from a distance, switch to a two- or five-minute study to refine overlaps and clothing.',
    },
    {
      question: 'Are these action images a sequence of frames?',
      answer:
        'No. They are independent still studies rather than matching frames of one model. Invent the in-between poses yourself, and decide which side leads and which foot is planted.',
    },
    {
      question: 'Can I adapt an action pose for a photo?',
      answer:
        'Yes, but exaggerate the direction of the movement rather than copying the exact angle. Keep the supporting foot grounded and let the arms and head follow one clear line.',
    },
  ],
  floor: [
    {
      question: 'What is a floor pose reference?',
      answer:
        'A floor pose reference shows a figure sitting, kneeling, reclining or inverted on the ground. The support surface carries the weight, so the contact points matter more than the limb angles.',
    },
    {
      question: 'How do I draw foreshortened floor poses?',
      answer:
        'Find three or four contact points, draw the ground line they share, and then compare the length of the torso on the page with the length of the legs. Shorten or lengthen before adding detail.',
    },
    {
      question: 'How do I show weight pressing into the ground?',
      answer:
        'Flatten the contour slightly where a hip, elbow, knee or palm meets the floor, and keep the cast shadow anchored directly under those contact points. Rounded contours everywhere make the figure look weightless.',
    },
    {
      question: 'How does camera height change a floor pose reference?',
      answer:
        'An eye-level view compresses the torso and legs into tight horizontal overlaps, while a higher angle opens up the ground plane and reveals the full silhouette. Decide on the horizon line before placing the limbs.',
    },
    {
      question: 'Where are floor poses most useful?',
      answer:
        'Low camera angles, drapery studies, costume tests and compositions that need a figure sitting low in the frame. The compressed silhouette forces you to use overlap instead of outline.',
    },
    {
      question: 'What should I check in AI floor images?',
      answer:
        'Contact and gravity: does the body press into the ground, and do the hands or elbows support it? AI often lets a figure hover or fold at an impossible angle, so verify against real references.',
    },
  ],
  balancing: [
    {
      question: 'What is a balance pose reference?',
      answer:
        'A balance pose reference is built on one narrow contact point, usually one foot. The lifted limb, the arms and the head tilt all exist to keep the mass over that support, which is what makes the pose readable.',
    },
    {
      question: 'How do I draw a one-leg balance pose?',
      answer:
        'Draw the support leg as a plumb line, keep the hips level or intentionally countered, and set the lifted leg and counterweight arm against it. Check that the torso does not drift past the supporting foot.',
    },
    {
      question: 'Why does my balanced figure look like it is falling?',
      answer:
        'Usually because the support leg leans or the lifted side does too little. Compress the supporting side, lift the free side, and let one clear diagonal carry the tension.',
    },
    {
      question: 'How do arms act as counterweights in balance poses?',
      answer:
        'When a leg lifts to one side or behind the body, the opposite arm usually extends to keep the center of mass over the standing foot. Checking the triangular shapes around the arms makes that counterbalance easy to place.',
    },
    {
      question: 'What is a quick way to test balance before rendering detail?',
      answer:
        'Flip your drawing or inspect the reference horizontally in a mirror. Reversing the image exposes a leaning support leg or an off-center torso immediately before you invest time in line work.',
    },
    {
      question: 'Are these balance references useful for photo poses?',
      answer:
        'Yes, if you keep the gesture quiet. One controlled line of tension photographs better than several competing adjustments; start from the support foot and move one other thing.',
    },
  ],
  'upper-body': [
    {
      question: 'What is an upper body pose reference?',
      answer:
        'An upper body pose reference focuses on the head, neck, shoulders, ribcage, arms and hands. Artists use these studies for portraits, dialogue scenes, character expressions and gesture work where the waist-up silhouette carries the story.',
    },
    {
      question: 'How do I keep shoulders and neck natural in upper-body drawings?',
      answer:
        'Connect the collarbones and shoulder line across the top of the ribcage first, then tilt the head independently instead of stacking everything straight. Raising one shoulder slightly when an arm lifts immediately breaks stiffness.',
    },
    {
      question: 'How do I draw crossed arms or hands near the face without tangents?',
      answer:
        'Block the forearms as simple overlapping cylinders and check the negative space between the elbows and ribcage. Keeping clear overlap lines where one arm passes in front of the other prevents flat silhouettes.',
    },
    {
      question: 'What is the difference between cropped details and original upper-body studies here?',
      answer:
        'The first group shows upper-body crops from full-body studies, so you can open each detail page to inspect the full stance. The original upper-body studies below are standalone waist-up images with in-page preview and flip tools.',
    },
    {
      question: 'Can I use these as a body pose reference for character sheets?',
      answer:
        'Yes. Use these studies to block posture, head tilt, and arm gestures for dialogue panels or character sheets. The standalone waist-up studies have an in-page flip option for comparing left- and right-facing compositions.',
    },
    {
      question: 'What should I verify in AI-generated upper-body images?',
      answer:
        'Check finger counts, wrist twists and how elbows connect behind clothing. AI-generated studies are built for quick silhouette and composition ideas, so cross-check hands and anatomy against real references when precision matters.',
    },
  ],
  fashion: [
    {
      question: 'What is a fashion pose reference?',
      answer:
        'A fashion pose reference focuses on how the body and clothing share a silhouette. The angle of the torso, the hands and the shape of the outfit matter more than anatomical detail.',
    },
    {
      question: 'How do I draw clothes from a fashion pose?',
      answer:
        'Block the body shape first, then let the garment hang from the shoulders, hips and elbows. Folds should answer the pose; repeating a stock fold pattern is the usual sign of tracing without looking.',
    },
    {
      question: 'How do fashion poses differ from standard standing references?',
      answer:
        'Fashion stances exaggerate contrapposto, weight shifts, crossed ankles and deliberate hand placement near the hip, collar or pockets to open clean gaps in the outer silhouette and display garment structure.',
    },
    {
      question: 'How can I practise outfit silhouettes with one pose?',
      answer:
        'Redraw the same stance three times with different garments—structured outerwear, a draped dress and a cropped jacket. Keeping the posture fixed trains you to see how fabric weight changes around the same joints.',
    },
    {
      question: 'Can I use these for outfit photos?',
      answer:
        'Yes. Change one element at a time, such as a hand in a pocket or a turned ankle, and adapt the pose to your outfit and setting. Keep the rest of the body quiet so the gesture reads.',
    },
    {
      question: 'Are these fashion references real models?',
      answer:
        'No. These are AI-generated studies, not photographs from real shoots. Use them as starting points for illustration and photo planning, and check hands and fabric behaviour against real images.',
    },
  ],
};
