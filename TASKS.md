# Team tasks

These tasks are for the three other team members. They are not split by person: agree between yourselves who does what, and write your name next to a task before you start so that two people do not do the same work.

Mark a task `[x]` when it is finished.

## Priority tasks

### 1. Test the audio path end to end
Goal: check that a voice note turns into a correct task.

- [ ] Set up the project locally (see the README) and run the workflow with the test URL.
- [ ] In the page, open the **Voice note** tab, **record a voice note with the microphone** and send it.
- [ ] Do the same by **uploading an audio file** (`.mp3`, `.m4a`, `.wav`).
- [ ] Check each step: **Transcribe audio** returns the right sentence, **Task chain** returns a sensible title, due date and priority, and the task card appears on the page and in the **History** tab.
- [ ] Try different cases: a short note and a long note, French, English and Arabic, a noisy background, a note with no date, a note with a relative date ("tomorrow", "next Friday"), and an empty or silent recording.
- [ ] Write the results in a table (case, expected result, real result, OK or not) and report every bug you find.

### 2. Improve the design
Goal: make the page look better and easier to use.

- [ ] Review the colors, spacing and typography in `docs/style.css`.
- [ ] Check the page on a phone-sized window and fix anything that breaks.
- [ ] Check the dark mode and the contrast of every text.
- [ ] Improve the look of the quiz and the result cards.
- [ ] Add a logo or an icon, and a favicon.
- [ ] Take screenshots (light and dark mode, desktop and phone) for the report.

## Other suggested tasks

### Testing
- [ ] Test the **Course PDF** path with different files: a short PDF, a long PDF, a French course, an English course, a PDF with images only (scanned), and a very large file. Note what happens each time.
- [ ] Check the quality of the quiz: are the answers correct, are the explanations useful, are there duplicate questions?

### Features
- [ ] Make the notes and the quiz come out in the same language as the course. Add this sentence at the start of the prompts in **Notes chain** and **Quiz chain**: `Write everything in the same language as the course text.`
- [ ] Add a **flashcards** view (the workflow produces key terms, the page shows flip cards).
- [ ] Save created tasks to Todoist, Notion or Google Sheets from the workflow.
- [ ] Let the user choose how many quiz questions to generate.
- [ ] Split long PDFs into chunks so that a whole course can be processed.
- [ ] Improve the quiz: shuffle the answers, add a timer, offer "retry only the questions I missed".
- [ ] Add a French version of the interface.

### Reliability and security
- [ ] Add an **error workflow** in n8n that sends an email when a node fails.
- [ ] Show friendlier error messages on the page (file too big, wrong file type, rate limit reached).
- [ ] Protect the webhook with a secret header or Basic Auth, and add the same secret to the page settings.

### Documentation and presentation
- [ ] Take a screenshot of the full n8n workflow with all nodes green.
- [ ] Draw an architecture diagram (page, webhook, router, AI, response).
- [ ] Record a short demo video.
- [ ] Prepare the final report and the presentation slides.

## How to work together

1. One person creates the GitHub repository and adds the others as collaborators (**Settings > Collaborators**).
2. Work on a **branch** for each task (for example `design-update` or `audio-tests`) and open a **pull request** when it is finished.
3. Write short, clear commit messages ("Fix quiz button contrast").
4. Never commit an API key. Each person uses their own free Groq key.
5. Before you merge, test the page in Demo mode and with the real workflow.

## Definition of done

A task is done when it works with the real workflow (not only in Demo mode), nothing else is broken, and the result is described in the pull request with a screenshot or a short note.
