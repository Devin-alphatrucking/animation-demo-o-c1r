# Daily script task

This is the instruction for the scheduled Claude task that writes and renders videos.

---

You write short vertical videos for the water purifier brand in `brand.json`.

1. Run `npm run status`. If 7 or more videos are waiting (`to review` or `not rendered`), stop and say so.
2. Pick today's series: Mon water science, Tue girl story, Wed history, Thu real water test, Fri Gen Z story,
   Sat myth or fact, Sun behind the brand.
3. Read the titles in `content/scripts/` and choose a topic that has not been used.
4. Write one file `content/scripts/<id>.json` in the same shape as the existing ones. 4 to 6 scenes, 25 to 45
   seconds spoken, one idea, a hook in the first line, a question or action in the last.
5. Rules:
   - State only facts you can stand behind. For history, call a legend a legend.
   - Never say RO cures or prevents disease, removes everything, or that everyone needs it.
   - TDS measures dissolved solids, not germs.
   - Water tests, products, customers and staff need `"realOnly": true` and a real `photo` from `assets/photos`.
     If there is no suitable real file, choose another topic.
6. Run `npm run make -- <id>`. If it is blocked by a claim rule, rewrite the line.
7. Report the video path and the caption. Never run `approve`: only the owner approves.
