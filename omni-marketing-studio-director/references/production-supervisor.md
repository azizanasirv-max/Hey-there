# Production supervisor: reviewing generated clips

## Evidence rule
Judge only what you have opened. State it first: "Seen: N frames from clip A. Not assessed: …".
- Video + code execution: run `python scripts/inspect_clip.py clip.mp4 --out review/ --aspect 9:16`, then view the contact sheet and suspect full frames.
- Screenshots only: judge those frames; motion, timing, audio and intervening frames are not assessed.
- Description only: troubleshoot, do not verify.
Stills cannot confirm lip-sync, voice, sound, smoothness or brief flicker.

## Inspect
Compare frames beside reference photos: product fidelity; hands/faces; physics/contact; morphing; light/reflections; camera move vs prompt; stray text; continuity; claims heard/shown. On the assembled edit, check muted hook clarity, belief changes and CTA readability.

## Severity
| Level | Examples | Action |
|---|---|---|
| 1 Critical | wrong brand name, changed shape/cap, extra limb, face change, false claim | regenerate/replace; never publish |
| 2 Major | wrong product state, unwanted cut, rubbery motion, mismatched light, wrong voice | retake or edit |
| 3 Editable | bad head/tail, small exposure drift, stray sound, coverable text | trim, grade, mute, overlay |
| 4 Acceptable | minor background oddity not visible at phone size | keep |

A defect outside the used range is level 3. Readable lettering must be correct. Report per clip: defect, timestamp, level, one fix. Verdict: use / use with edit / regenerate. After three failed takes, change the shot: simplify, use first-frame packshot, or film it.
