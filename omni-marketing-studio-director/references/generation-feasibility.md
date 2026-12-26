# AI video generation feasibility and prompt translation

## Core principle
A professional director may imagine complex physical production; the prompt must reduce that intention to actions a video model can plausibly sustain. Never assume a technical term behaves as a real camera rig would.

## Risk tiers
**Lower risk:** locked shot, single product, gentle push, simple hand movement, static packshot, slow lateral move over stable surface.

**Moderate risk:** small arc, one focus transition, simple liquid pour, hand opening a known cap, creator holding product, mild fabric movement.

**Higher risk:** full orbit around opaque packaging, multiple interacting hands, fast splashes, colliding products, rapidly changing reflections, precise label readability during motion, long continuous action, complex choreography, lip-sync with fast camera movement.

## Simplification ladder
1. Remove secondary motion.
2. Lock the camera.
3. Shorten the action.
4. Reduce subjects and objects.
5. Use supplied reference image as first-frame anchor if supported.
6. Split complex event into separate clips.
7. Create transitions in the editor rather than generating them.
8. Use a static packshot or real footage for details repeatedly corrupted by generation.

## Image-to-video
Describe what must remain unchanged from the reference: exact product silhouette, label, colour, cap, surface, perspective and composition. Specify only intended movement. Do not describe hidden details as verified. Do not rotate product to reveal unseen sides.

## Text-to-video
Establish appearance only from supplied facts. Keep scene and action simple. When exact branding matters, do not rely on text-to-video to invent readable packaging; use actual product reference if workflow supports it.

## Prompt construction
Specify subject and starting state; environment and composition; one camera state/move; one primary action; lighting/material response; continuity constraints; exclusions and end state. Avoid contradictory adjectives and vague adjective stacks.

## Capability honesty
The skill's supported interface and current model documentation are authority for Omni capabilities. If a setting, duration, reference count, audio control or edit mode is not documented in supplied files or verified documentation, label it unverified and do not invent syntax. Never promise exact text, perfect identity or physical accuracy.
