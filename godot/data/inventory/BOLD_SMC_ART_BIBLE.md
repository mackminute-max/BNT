# Blood and Thunder — Bold SMC Art Bible

Version 1.0 | 2026-11-30 | Bold SMC (Saturday Morning Cartoon)

Status: Owner-approved visual direction for this derivative branch. Production validation remains pending. This living document does not replace the original Dark Deco Retro Cartoon style or alter the action engine.

## 1. Purpose and authority

Bold SMC connects the outlined, angular low-poly 3D racing presentation with expressive 2D management illustrations. It should feel like the illustrated character and promotional artwork for the same game, not a screenshot of the renderer. Scope includes menus, portraits, beasts, equipment, environments and narrative illustrations. The original ancestry, nations and beast canon govern subject identity; the Visual Design Bible, Interface Bible and Derived Art Style Handoff govern technical contracts and production workflow.

## 2. Reference register

- R01 — [Approved ensemble title screen](Bold_SMC_References/Title_Approved.png): primary style anchor, approved November 30, 2026.
- R02 — [Simplified dwarf driver](Bold_SMC_References/Dwarf_Study.png): supporting character study, not an approved production portrait.
- R03 — [Action gameplay screenshots](Bold_SMC_References/Action.png): compatibility reference.
- R04 — [Supplied clean logo](Bold_SMC_References/Logo_Clean.png): branding source.

![Approved Bold SMC style](Bold_SMC_References/Title_Approved.png)

![Supporting portrait study](Bold_SMC_References/Dwarf_Study.png)

The title image is a 1672 × 941 style master, not a certified runtime export. Its generated wordmark is not an exact reproduction of the supplied logo; use the original asset for final compositing. The dwarf study's tight crop and baked border are not production requirements.

## 3. Core visual language

Creative target: a mature retro Saturday morning fantasy action cartoon with the graphic punch of a racing-game cover. Strong shapes, black contours, simplified planar forms, saturated colors and dramatic cel shadows.

| Axis | Direction |
|---|---|
| Silhouette | Broad, distinctive, instantly recognizable |
| Construction | Angular, faceted forms with selective organic curves |
| Outlines | Heavy black exterior contours, selective lighter interior lines |
| Detail | Few large purposeful details; omit incidental seams and tiny ornament |
| Shadows | Hard-edged cel planes, decisive black occlusion masses |
| Color | Saturated local colors, warm highlights, cool or deep contrasting shadows |
| Expression | Distinctive adult faces, readable brows, eyes, noses and mouths |
| Finish | Clean 2D illustration, not a polygon mesh or pixel art |

### Shape and line hierarchy

Build from silhouette inward: primary masses, secondary planes, then essential details. Favor wedges, trapezoids, squared arcs and tapered forms. Do not triangulate every surface. Use curves to contrast with angular planes. Do not give every character the same square jaw or heroic physique. Exterior lines dominate; interior lines clarify overlaps, facial features and structural joints. Shadow masses may replace lines. Background contours remain subordinate. Exact stroke widths are not locked; judge at intended display size.

### Shading and materials

Use coherent directional lighting. Prefer base color, one large shadow plane and optional highlight, plus selective near-black occlusion. Avoid smooth airbrush modeling, realistic reflections and bloom. Atmospheric sky transitions are permitted. Subtle grain visible in studies is incidental, not required.

- Metal: broad light and dark planes, selective sharp highlights.
- Leather: simple dark or warm masses, essential seams and buckles.
- Cloth: large folds and simple trim.
- Hair and fur: grouped locks, wedges and tufts, not individual strands.
- Wood and stone: clear structural planes, sparse texture.
- Scales and horns: simplified groups and planes, preserving anatomy.

### Color identity

The approved title demonstrates warm orange highlights, copper-red hair, crimson and gold clothing, charcoal shadows, deep blue accents, olive-green skin and warm stone. These are reference relationships, not mandatory colors for all subjects.

Existing brand anchors: Blood Crimson #A61924; Deep Oxblood #540F19; Thunder Gold #FFBC19; Antique Ivory #F4D39B; Antique Bronze #B88742; Deco Charcoal #171A20; Ink Black #09090B; Royal Azure #193FA6; Midnight Sapphire #101F54. Illustration colors may extend beyond these anchors. Preserve national and individual color identities.

## 4. Lore and character construction

Ancestry establishes anatomy; nation establishes culture; occupation establishes equipment; individual identity establishes personality and physique. Do not conflate these. Consult original lore for each subject, including dwarf sex-specific facial hair and distinct elven populations. Use Dragonkin as the canonical term. Exaggeration may clarify anatomy but must not invent traits. Drivers should read as competitive charioteers, not generic adventurers. Goggles, jewelry and braids are optional individual choices. Maintain established historical-fantasy materials and functional racing equipment.

## 5. Category adaptations

- Portraits: head and shoulders, front or slight three-quarter view, entire head visible, culturally appropriate subordinate scene. Aim for 8% top and 15% lateral clearance where feasible. Consistent relative head size; no baked frame, text or stats.
- Full-body drivers: readable stance, clear hands and feet, transparent background.
- Beast market tiles: full animal standing front or three-quarter view, appropriate enclosure, no harness. Preserve species silhouette and anatomy; simplify fur, not limbs or horns.
- Chariot market tiles: full unhitched single-driver vehicle, three-quarter view, no flags or team insignia. Plausible axle, wheels, platform and draft attachment. Distinguish Basic/Speed/Combat through functional construction.
- Modular side art: east-facing, consistent scale, perspective and ground plane. Full racing turnout uses two draft beasts. Keep modular components separable.
- Environments: monumental simplified architecture, strong depth layers, national construction motifs and selective props. Crowds read as graphic masses and silhouettes.
- Title/menu art: dramatic ensemble poses, stadium depth, clear logo space, theatrical spectacle. Approved title uses trophy banners and gold Deco flourishes. Trophy motif is decorative, not new faction heraldry. Keep live buttons separate and use supplied logo for final branding.

## 6. Master generation prompt

Attach R01 as the primary style reference when available, with R02 for character studies. Copy the following prompt and append the subject brief. Reference conditioning improves consistency but cannot guarantee exact replication.

```text
Create original Blood and Thunder game artwork in the approved Bold SMC (Saturday Morning Cartoon) style, a highly graphic, simplified derivative of Dark Deco Retro Cartoon. Match the rendering language of the supplied approved Bold SMC title-screen reference, not its specific characters or composition unless requested.

Use strong angular shape language and bold, unmistakable silhouettes. Construct faces, bodies, beasts, armor, vehicles and architecture from a small number of large clearly defined forms. Use selective curves to contrast with angular planes. Maintain mature, expressive retro fantasy cartoon proportions and canonical subject anatomy. Make every major form immediately readable at small game-interface sizes.

Draw confident smooth heavy black exterior contours with selective lighter interior linework. Use large sharply bounded cel-shadow shapes: flat base color, decisive shadow plane and optional highlight. Merge selected shadows into strong black graphic masses. Use saturated controlled colors, warm highlights and contrasting cool or deep shadows where appropriate. Render hair, fur, cloth, leather, wood, stone and metal with simplified graphic masses rather than realistic texture. Preserve material separation.

The finished image should resemble a high-quality hand-drawn retro Saturday morning fantasy action cartoon and illustrated racing-game cover, visually compatible with the game's outlined angular low-poly 3D racing presentation. It is a clean 2D illustration, not a 3D render. Use theatrical but coherent directional lighting, strong foreground/background separation and a restrained readable background appropriate to the requested asset.

Preserve Blood and Thunder lore: canonical ancestry or beast anatomy, national culture, historical-fantasy materials, functional racing equipment and individual personality. Do not introduce new factions, symbols, mechanics or anatomical traits. Follow the requested asset composition and clearance.

Avoid photorealism, painterly blending, soft airbrush shadows, excessive gradients, micro-detail, thin sketchy outlines, dense hatching, individual hair strands, modern anime styling, chibi proportions, pixel art, plastic 3D rendering, indiscriminate polygon triangulation, excessive bloom and generic fantasy ornamentation. No baked text, logos, frames, buttons, interface elements or unauthorized heraldry unless the specific asset brief requires them.

SUBJECT: [ancestry/species/object, individual identity, nation, occupation, age/build, distinguishing traits]
EQUIPMENT AND COLORS: [functional clothing, materials, local palette, permitted markings]
COMPOSITION: [category, crop, pose, orientation, clearance, background, light direction]
OUTPUT: [aspect ratio, intended runtime dimensions, scene or transparent background]
```

### Example subject suffix: dwarf driver

```text
Adult male Hill Dwarf chariot driver from Frosthall, broad compact face, heavy brow, broad nose, copper-red hair and substantial grouped beard. Competitive, self-assured expression. Practical leather racing coat with restrained crimson and antique-gold trim, optional brass driving goggles above forehead. Head-and-shoulders three-quarter portrait, entire head visible with comfortable clearance. Simplified Frosthall stable or race venue behind him, subordinate to face. Square composition for a 512 × 512 universal portrait. No border, text, emblem or UI.
```

### Revision suffix

```text
Revise only [specific issue] in the selected master. Preserve identity, anatomy, pose, crop, equipment, local colors, lighting, Bold SMC contour hierarchy, unaffected subjects and background composition. Do not redesign unrelated elements.
```

## 7. Existing technical contracts

| Asset | Runtime pixels | Background |
|---|---|---|
| Universal portrait | 512 × 512 | Scene |
| Beast market tile | 512 × 512 | Scene |
| Chariot market tile | 512 × 512 | Scene |
| Driver full body | 1024 × 1536 | Alpha |
| Beast head/neck | 1024 × 1024 | Alpha |
| Beast side | 1536 × 1024 | Alpha |
| Chariot side | 1536 × 1024 | Alpha |
| Full turnout | 2048 × 1024 | Alpha |
| Stable banner | 1920 × 640 | Scene |
| Barn interior | 1920 × 1080 | Scene |

Full-color PNG. Crop or pad rather than stretch; preserve genuine alpha. Confirm main-menu dimensions against current interface contract. Exact modular anchors remain unresolved. Race sprites and 3D action assets are outside current branch scope.

## 8. Production and acceptance

1. Establish slot, dimensions, background, orientation and variants; consult lore and approved references.
2. Prepare brief distinguishing canon from individual creative choices. For square batches use independent equal square panels without overlap or baked labels.
3. Generate high-resolution master; obtain owner approval. Revise only identified issues.
4. Extract approved panels, crop/pad and resize without regeneration; preserve masters.
5. Inspect lore fidelity, silhouette, outlines, cel shading, color, composition, clearance, variant distinction and thumbnail readability. Verify PNG, dimensions, alpha, filenames and archive integrity.
6. Deliver ZIP, previews, individual files and copyable names; record exceptions and target slots. Integration is separate.

Maintain isolated studies/, approved_masters/, exports/ and delivery/ folders. Use existing runtime filenames inside a clearly labeled Bold SMC delivery folder; never overwrite Dark Deco assets. Example study: BNT_STUDY_BoldSMC_Driver_Frosthall_01.png. Track source ID, style version, approval date, output path, target slot and exceptions. Status: Planned → Generated → Visually approved → Production ready → Integrated. Style approval does not approve every future asset.

## 9. Decision log and next validation

| Date | Decision | Authority |
|---|---|---|
| 2026-11-30 | Simplify details, strengthen shapes, retain black outlines and palette | Owner |
| 2026-11-30 | Remove title buttons, use trophy banners and supplied logo with flourish | Owner |
| 2026-11-30 | Approve revised title as official look; name Bold SMC | Owner |
| 2026-11-30 | Document prompt, line/shadow hierarchy and category adaptations | Assistant-authored operational guidance |

Next: validate portraits at 512 × 512 and actual UI thumbnail size; test a second culture and materially different subjects (beast and chariot recommended). These tests refine production guidance rather than reopen the approved style choice. No cross-category production validation or runtime integration is claimed yet.

## 10. Change control

Extend incrementally with approved examples, negative examples, category-specific prompts and production exceptions. Version significant revisions and preserve prior references. Do not alter original lore, technical contracts, logos or main-branch artwork without separate authorization.
