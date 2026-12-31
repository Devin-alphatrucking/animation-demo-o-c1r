# RO brand video agent (lean level)

Turns a script into a vertical 1080x1920 video with voice, moving pictures and captions, for you to approve.
It does not post by itself yet. Full plan: [../docs/VIDEO_AGENT_PLAN.md](../docs/VIDEO_AGENT_PLAN.md).

## Setup

Needs Node.js 24+ and FFmpeg (`winget install Gyan.FFmpeg`). No npm packages.

1. Copy `.env.example` to `.env` and add a voice key (ElevenLabs or Sarvam) and a Gemini key.
2. Put your brand name and contact line in `brand.json`. Logo and music are optional file paths such as
   `assets/logo.png`. Use only music you are licensed to use for business.
3. Put real photos and phone clips in `assets/photos/`.

## Animated cartoon videos

`node studio/render.ts 01-bopal-water` draws every frame in headless Edge (`studio/scene.js`) and writes
`posts/01-bopal-water/` (video, caption, cover). Stories are in `studio/stories/`. Voice is added when the ElevenLabs or
Sarvam account has credits; otherwise the video has original music and effects only. Each new topic needs its own scenes.

## Daily use

```powershell
npm run make                        # render every new script
npm run make -- what-is-ro --draft  # free preview: silent, plain cards
npm run status
npm run approve -- what-is-ro       # after you have watched it
```

Videos to check are in `output/review/<id>/`. Approved ones move to `output/approved/<id>/`; upload them in Meta
Business Suite with the text from `post.txt`. To redo a video, edit its script and run `make` with its id.
Voice and pictures are cached, so only changed lines cost money again.

A video is marked DRAFT, and cannot be approved, until both keys and your brand name are set.

The claim check is a keyword net, not a legal review. Watch every video before approving.
