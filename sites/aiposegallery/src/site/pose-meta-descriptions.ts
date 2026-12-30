// Meta descriptions for pose detail pages whose library summary is too short for
// search snippets. Pages with existing organic clicks keep pose.summary unchanged.
// Only non-protected slugs belong here; route head() falls back to pose.summary.
export const POSE_META_DESCRIPTIONS: Readonly<Record<string, string>> = {
  'look-over-shoulder':
    'An adult woman in a three-quarter stance looks back over her shoulder, one hand on her hip. Study the shoulder line and negative space with free drawing tips.',
  'fashion-seated':
    'Seated fashion pose reference of an adult woman on a stool with crossed legs. Tips for drawing the seat plane, overlapping thighs and the hanging foot.',
  'arm-raised':
    'Standing fashion study with one arm lifted overhead and weight shifted onto one leg. Notes on the armpit fold, soft elbow bend and counterweighted pelvis.',
  'fashion-walk':
    'Side-view fashion walk reference: an adult woman striding in profile. Use the vertical plumb line and counter-leaning torso to check drawing proportions.',
  'mountain-pose':
    'Front-facing standing study with feet together and arms resting at the sides. Compare arm-to-torso gaps, shoulder width and hip alignment in this calm pose.',
  'tree-pose':
    'Balance pose reference with one knee turned outward, the raised foot near the standing leg and palms joined at the chest. Compare the bent leg angle and elbows.',
  'warrior-two':
    'Warrior II reference: a wide stance with a bent front knee and both arms extended sideways. Notes on hip depth, the raised rear heel and the turned head.',
  'triangle-pose':
    'Triangle pose reference with a wide stance, torso angled over one leg and one arm reaching up. Block in the stance and torso slope before drawing the arms.',
  'downward-dog':
    'Downward-facing dog reference: hands and feet on the floor, hips lifted into an inverted V. Keep the ribcage curve and check the head and heels in your sketch.',
  'seated-forward-fold':
    'Seated forward fold reference: legs extended and torso folded over them. Tips for hinging at the hip crease and drawing the lengthened back and folded front.',
  'bridge-pose':
    'Bridge pose reference: a figure lying on the back with knees bent, feet grounded and hips lifted into an arch. Notes on thigh line, neck length and parallel feet.',
  'low-lunge':
    'Low lunge reference with one knee on the floor, the front knee bent and both arms raised overhead. Tips for the flat rear shin, level thigh and shoulder start.',
  'dancer-pose':
    'Dancer pose balance: standing on one leg, holding the other foot behind while reaching ahead. Notes on the straight support leg, foot grip and open chest.',
  walking:
    'Walking pose reference: a clothed figure steps forward with one leg crossing ahead, rear heel raised and arms relaxed. Use the leg overlap to study a stride.',
  'seated-crossed':
    'Seated on a stool in three-quarter view, one leg crossed over the other. Drawing tips cover the visible seat edge, the crossing knee and both foot heights.',
  leaning:
    'Relaxed standing figure leaning against a wall with crossed arms and crossed ankles. Notes on wall contact, forearm overlap and the raised heel for your sketch.',
  crouching:
    'Crouching pose reference in three-quarter view: knees folded fully with the arms brought in front. Tips on sitting the pelvis behind the knees and honest heels.',
  running:
    'Side-view running pose in full stride, legs opposed and torso pitched forward. Use the angled chest, bent trailing knee and planted lead foot to study motion.',
  'overhead-stretch':
    'Front-facing stretch with both arms reaching straight overhead into a narrow column. Compare hand spacing with shoulder width and leave room above the fingertips.',
  'side-lunge':
    'Wide lateral lunge from the front: one knee bent, the other leg extended. Drawing notes on dropped hips, the turned straight foot and an upright spine.',
  'chair-upright':
    'Sitting upright on a chair, hands resting on the knees and both feet flat. A simple seated baseline for studying thigh foreshortening and a square front view.',
  'chair-lean-forward':
    'Seated figure leaning forward off the chair back, elbows on the knees and chest low. Tips for tilting from the hips and keeping the forearms near vertical.',
  'stool-crossed-leg':
    'Sideways on a stool: the body turns to one side, both legs angled away in three-quarter view. Notes on distributing the twist and foreshortening the far thigh.',
  'floor-knees-bent':
    'Seated low on the floor with knees drawn up and the head propped on one hand. Drawing notes cover elbow placement on the knee and the weight carried back.',
  'cross-legged-floor':
    'Cross-legged floor seat seen from the front, both legs folded in and hands reaching to the feet. Break the folded legs into segments and layer the shins.',
  'kneeling-upright':
    'Kneeling upright on both shins with a vertical torso and hands resting on the thighs. A formal front view for checking shin placement and the hip crease.',
  'one-knee-down':
    'Front-facing half kneel with one knee grounded and the other raised, hands on the thighs. Notes on the shin lying flat, the raised foot and off-center hips.',
  'raised-knee-balance':
    'Standing balance with one knee lifted high in front, torso upright over the support foot. Tips on a horizontal thigh, soft support knee and foreshortened leg.',
  'airplane-balance':
    'Airplane balance reference: torso pitched forward, arms opened sideways and the lifted leg extended back. Keep the support leg vertical and head above hips.',
  'standing-leg-hold':
    'Single-leg balance holding the back foot with one hand, knee bent and torso nearly upright. Tips for catching the ankle and stacking the hip over the ankle.',
  'walking-step':
    'Relaxed side-view walking stride with naturally swinging arms and level shoulders. Drawing notes on the slightly bent forward elbow and a head leading the step.',
  'running-stride':
    'Three-quarter running pose with bent elbows held close and the legs driving in opposition. Tips for folding the trailing leg and keeping the head stable.',
  'reaching-forward':
    'Reaching forward: the body pitches ahead with both arms extended and the hands leading. Use the angled ribcage and almost-straight elbows to show intent.',
  'standing-arms-crossed':
    'Front-view standing figure with folded arms and the pelvis tilted onto one leg. Overlap the forearms, compare elbows and mark the bent knee and raised heel.',
  'fashion-hands-in-pockets':
    'Front-facing fashion stance with both hands tucked into pockets and arms held close. Notes on pocket openings, arm-to-waist gaps and the direction of the feet.',
  'fashion-chair-lean':
    'Relaxed editorial chair pose: leaning off the seat with one elbow supported and a hand near the face. Trace a continuous line from elbow to jaw before drawing.',
  'fashion-hand-on-hip':
    'Asymmetric standing pose with one hand on the hip and one knee slightly bent. Use the opening between arm and waist to check the silhouette and foot angles.',
  'fashion-turn-back':
    'Figure turned mostly away from the camera, head looking back over one shoulder. Rotate hips, ribs and head in stages; mark the spine groove and shoulder blades.',
  'fashion-folded-arms':
    'Squared-up front fashion pose with folded arms and an even stance. Mark the elbow distances from the torso and follow each forearm across the body carefully.',
  'fashion-walking-look-back':
    'Walking fashion pose with a glance back over the shoulder and a handbag hanging from one arm. Notes on weighting the bag arm and limiting the head turn.',
  'fashion-casual-stance':
    'Casual standing pose with hands in pockets, one hip dropped and shoulders slightly uneven. Tilt hips and shoulders in opposite directions for a relaxed stance.',
  'fashion-adjust-hair':
    'Standing figure raises one arm to adjust her hair, elbow out and head tilted into the gesture. Swing the elbow wide and rotate the shoulder blade with the arm.',
  'chin-on-hand':
    'Full-body standing figure touches her chin with one hand, the other arm folded across the torso. Mark the hand contact and compare elbow heights before drawing.',
  'upper-over-shoulder':
    'Full-body figure turns away and looks back over one shoulder, arms lowered. Set the shoulder direction first, then check the turned head and foot spacing.',
  'upper-arm-over-head':
    'Full-body pose with crossed legs and one arm curved over the head. Leave a clear gap between the arm and head and mark the leg overlap before details.',
  'profile-portrait':
    'Full-body standing figure turns her head to the side while the torso faces forward. Compare face direction with the shoulders and draw the profile carefully.',
  'hand-on-cheek':
    'Full-body figure tilts her head toward one hand while the other arm crosses the torso. Mark cheek contact, compare elbow positions and keep both feet visible.',
  'upper-folded-arms':
    'Front-facing full-body figure with folded arms and feet set apart. Separate the overlapping forearms with clear contours and compare elbow and shoulder width.',
  'upper-gaze-aside':
    'Full-body standing figure with arms lowered and head turned to the side. Set the shoulder line before turning the head; check hands against hips and foot spacing.',
  'forward-leaning-portrait':
    'Full-body figure leans forward with hands near the knees and looks toward the viewer. Mark the lean before the torso outline and compare feet with knee spacing.',
  'fashion-hand-to-hair':
    'Full-length editorial pose with one hand in the hair and the body held long. Raise the shoulder joint with the arm and keep the legs still so the gesture reads.',
  'fashion-full-look-back':
    'Full-body fashion pose turned mostly away, head coming back over the shoulder. Limit the head turn to the ribcage and weight one leg so the figure is offset.',
  'fashion-seated-on-block':
    'Low editorial seat on a block with crossed legs and one elbow raised to the head. Lift the knees above hip height and connect the elbow to the knee first.',
  'fashion-one-hand-pocket':
    'Relaxed tailored standing pose with a single hand in a pocket and the body held asymmetric. Drop the pocket shoulder and keep the pocket elbow visible.',
  'fashion-dress-hand-on-hip':
    'Full-body standing pose with crossed legs and one hand resting on the hip. Mark the leg overlap first, leave space at the elbow and check the lowered hand.',
  'fashion-turning-dress':
    'Full-body figure with crossed legs, head turned and one hand raised near the shoulder. Mark the elbow and hand, then check head direction against the shoulders.',
  'fashion-stool-forward-lean':
    'Seated on a tall stool with the torso folded forward, elbows on the thighs and head low. Keep the thigh horizontal and round the upper back as it folds.',
  'fashion-pockets-looking-aside':
    'Calm full-length stance with hands in pockets and the head turned aside. Rotate only the neck and head, keeping the chest frontal and the head small in frame.',
};

export function poseMetaDescription(pose: { slug: string; summary: string }): string {
  return POSE_META_DESCRIPTIONS[pose.slug] ?? pose.summary;
}
