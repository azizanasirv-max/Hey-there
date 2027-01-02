# Render pipeline

GitHub Actions workflow: **Actions → render-script-video → Run workflow** on branch `render-pipeline`.

Input `script` is JSON, for example:

```json
{"scenes":[{"text":"Rick's clip animation","seconds":3,"color":"#3b5bdb"},{"text":"Rendered with Remotion","seconds":3,"color":"#c2255c"}]}
```

The workflow renders a 1080×1920 MP4 and uploads it as the `video-<request_id>` artifact.

This starter currently animates text cards with fades and a slow zoom. It does **not** yet animate Rick's source footage or character clips.
