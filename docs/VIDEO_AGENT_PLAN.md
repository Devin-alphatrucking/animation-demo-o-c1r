# RO Brand Video Agent: Build Plan

Prepared 29 December 2026. Assumes an Ahmedabad brand. Prices and platform rules change often, so check them again before paying.

## 1. Read this first

1. **A Claude or ChatGPT subscription does not include API credits.** Claude can still write your scripts daily on your current plan (a scheduled task in the Claude desktop app). Images, voice and video clips are paid separately.
2. **Sales will likely earn far more than views.** Treat platform payments as a bonus. Judge the videos by enquiries and calls.
3. **YouTube gets harder on 1 February 2027.** New applicants need 1,000 subscribers plus 8,000 watch hours (was 4,000) or 20 million Shorts views in 90 days (was 10 million).
4. **Copy-paste AI videos get demonetised.** YouTube and Meta both act against mass-produced or unoriginal content. Each video needs its own story, plus real footage of your product, shop, team and water tests.
5. **Keep a one-tap approval before posting.** One wrong health claim or broken AI image can damage the brand. You can switch it off later.

## 2. How the agent works every day

```
Topic calendar
  -> Claude writes script, caption, hashtags
  -> Claim check (rules in section 7)
  -> Voice (Hindi / Gujarati)
  -> Images and 1 short AI clip
  -> Editor adds captions, logo, music (vertical 9:16, 1080x1920, 20-45 s)
  -> YOU approve on your phone
  -> Post to Instagram + Facebook
  -> Weekly: read the numbers, make more of what worked
```

Make a week of videos in one batch and post one per day. A missed day or a failed generation then does not stop posting.

## 3. Tools

| Job | Tool | Free or paid |
|---|---|---|
| Ideas, scripts, captions, planning | Claude (your plan) | Already paid |
| Second opinion, manual images | ChatGPT (your plan) | Already paid |
| Voice in Hindi and Gujarati | Sarvam AI Bulbul | Paid, about ₹2 per 1,000 characters (about ₹1 per video) |
| Voice, alternative | Google Cloud TTS | Free allowance, then paid. Check Gujarati voices first |
| Images | Google Gemini image API | Paid, roughly $0.04 per image (my estimate, not checked) |
| AI video clips | Google Veo 3.1 Lite / Fast | Paid, about $0.08 / $0.12 per second at 1080p with audio |
| Editing by code (captions, logo, motion) | FFmpeg, or Remotion | FFmpeg is free. Remotion is free only for individuals and companies of up to 3 people |
| Real shoots | Your phone + a TDS meter | Free / small one-time cost |
| Music | Meta Sound Collection, YouTube Audio Library | Free. Check the licence covers business use on each platform |
| Scheduling, first phase | Meta Business Suite | Free |
| Auto-posting, later | Meta Graph API, YouTube Data API | Free |

**Watermarks:** free consumer video apps often stamp their logo. Use paid API output and your own editor, so only your logo appears. Generate one test clip and check before committing. An "AI-generated" label from the platform is a different thing and should stay on.

### Monthly cost for 30 videos

Assumes ₹90 per US dollar, about 6 images per video, and no tax. Redoing bad generations can double the image and clip cost.

| Level | What each video has | Approx. per month |
|---|---|---|
| A. Lean | Images with motion, voice, captions | ₹700 to ₹900 |
| **B. Mixed (recommended)** | Lean + one 8-second AI clip as the opening hook | ₹2,500 to ₹3,000 |
| C. Full AI video | 30 seconds of AI video | ₹10,000 to ₹20,000 |

## 4. Content plan

One main character gives people a reason to follow: for example a fictional Ahmedabad college girl who is curious about water. Keep her face and style the same in every video.

| Day | Series | Example hook |
|---|---|---|
| Mon | Water science: what is RO | "Your tap water looks clean. So what is inside it?" |
| Tue | Girl story | "First night in the PG, and the tea tasted salty." |
| Wed | History | "A queen built Gujarat's most beautiful well. Why?" |
| Thu | Real water test (filmed) | "We tested water from 3 areas. Guess the highest TDS." |
| Fri | Gen Z story / humour | "POV: your flatmate never changes the filter." |
| Sat | Myth or fact | "Is lower TDS always better? No." |
| Sun | Behind the brand / customer | "What a 1-year-old filter looks like inside." |

History ideas with real sources to verify before scripting:

- Rani ki Vav, Patan: a stepwell linked to Queen Udayamati, 11th century.
- Adalaj stepwell and the legend of Rudabai. Say clearly that it is a legend.
- London, 1854: John Snow traces cholera to one water pump.
- The 1960s RO membrane work of Sidney Loeb and Srinivasa Sourirajan, an India-born scientist.

### Sample script (30 seconds)

| Time | Screen | Voice (translate to Hindi or Gujarati) |
|---|---|---|
| 0-3 s | Girl spits out tea | "Why does my tea taste like this?" |
| 3-10 s | Glass of clear water | "The water looks clean. But clean-looking is not the whole story." |
| 10-20 s | Real TDS meter in water | "This meter shows dissolved solids, mostly salts. It does not detect germs." |
| 20-26 s | Simple membrane animation | "RO pushes water through a very fine membrane that holds back most of those salts." |
| 26-30 s | Logo and contact | "Not sure about your water? Message us for a test." |

Rules for every video: hook in the first 2 seconds, large captions, one idea only, one question or action at the end.

## 5. Platform setup

**Facebook and Instagram (first)**

1. Instagram professional (Business) account, linked to your Facebook Page.
2. Phase 1: upload approved videos in Meta Business Suite. No code needed.
3. Phase 2: create a Meta developer app for auto-posting. For an Instagram account you own or manage, Standard Access is enough, so no App Review. For your own Facebook Page I expect the same, but test it.
4. API limits are far above one post a day.

**YouTube (later)**

1. Start when a few series clearly work on Instagram and Facebook.
2. Uploads from an unverified API project are locked to private. Upload by hand in YouTube Studio, or pass Google's API audit first.
3. Add 3 to 8 minute videos (RO explained, history, water tests). Watch hours come only from long videos.

## 6. Monetisation

In order of how soon it can pay:

1. **Sales, service and AMC enquiries** from day one. Put a WhatsApp link in the bio and ask for a water test.
2. **Dealer and distributor enquiries.**
3. **Instagram and Facebook programmes.** Availability in India varies by account and I found no reliable official figures. Check the monetisation section of your own dashboard.
4. **YouTube Partner Program**, after the thresholds in section 1.

## 7. Claim rules the agent must follow

- Do not say "RO removes 100% of germs", or that a purifier prevents or cures disease, unless you hold test reports.
- Do not tell everyone they need RO. It depends on the water. A 500 mg/L TDS limit is widely quoted from a 2019 National Green Tribunal direction, but the copy of the 2023 Rules I could read has no such limit. Do not present it either way without legal advice.
- Home RO systems need the BIS standard mark (IS 16240) and a conformance label. Confirm yours has both before advertising. This comes from a third-party copy of the Water Purification System (Regulation of Use) Rules, 2023, not the gazette.
- Never generate a fake water test, fake customer or fake doctor with AI. Film real tests. Avoid the "electrolyser" demo that turns water brown: it shows that dissolved salts conduct electricity, not that the water is unsafe.
- Turn on the AI label for realistic AI scenes. India's IT Rules amendment (in force February 2026) covers labelling of AI-generated content.

## 8. Build phases

| Phase | What gets built | Done when |
|---|---|---|
| 0. Samples | Brand kit, character, 5 sample videos | You like the look and voice |
| 1. Creator agent | Daily or weekly scripts, voice, images, editing, approval folder | 2 weeks of videos without manual editing |
| 2. Auto-post | Instagram and Facebook posting, schedule, failure alerts | 2 weeks of posts without missed days |
| 3. Learn | Weekly report: 3-second hold, average watch time, shares, saves, enquiries | The next week's topics follow the report |
| 4. YouTube | Shorts upload and long videos | Started |

The agent should live in its own folder, separate from the lead-generation system in this repository. If it runs on your PC, the PC must be on at the scheduled time; a small cloud server removes that need.

## 9. Needed from you

1. Brand name, logo, colours, product models, BIS licence number.
2. Language: Hindi, Gujarati, English or a mix.
3. Instagram and Facebook page links, and your phone or WhatsApp number for the videos.
4. Budget level: A, B or C.
5. How many people work in the company (decides FFmpeg or Remotion).
6. Real photos and short clips of the product and shop.

## Sources

- [Instagram content publishing](https://developers.facebook.com/docs/instagram-platform/content-publishing) and [access levels](https://developers.facebook.com/docs/instagram-platform/overview)
- [Facebook Reels publishing](https://developers.facebook.com/docs/video-api/guides/reels-publishing)
- [YouTube upload API](https://developers.google.com/youtube/v3/docs/videos/insert) and [Partner Program changes](https://support.google.com/youtube/answer/12843009?hl=en-IN)
- [Google Cloud model pricing](https://cloud.google.com/model-garden/pricing), [Sarvam pricing](https://www.sarvam.ai/api-pricing), [Remotion licence](https://www.remotion.dev/docs/license/pricing.md)
- [Water Purification System Rules, 2023 (third-party copy)](https://www.legitquest.com/act/water-purification-system-regulation-of-use-rules-2023/EF12)
- [IT Rules amendment summary](https://chambers.com/articles/who-must-label-ai-content-in-india-it-rules-2026)
