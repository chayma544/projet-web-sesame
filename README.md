# Projet Web Sesame: StudyFlow (Study & Task Assistant)

A small web app backed by an n8n workflow. Record a voice note to create a task, or upload a course PDF to get study notes and an interactive quiz. The AI runs on Groq's free tier.

## Features

- **Voice note to task:** speech is transcribed (Groq Whisper) and turned into a title, a due date and a priority.
- **Course PDF to notes and quiz:** the text is extracted and summarized, then an 8-question multiple-choice quiz is generated.
- **Web interface:** Bootstrap 5, dark mode, drag and drop, quiz scoring, local history.
- **Demo mode:** works without n8n, using sample data.

## How it works

```
Browser (docs/)  --POST multipart (type, file)-->  n8n webhook
                                                    |
                          voice: Groq Whisper -> Groq LLM -> {title, due_date, priority}
                          document: Extract PDF -> Groq LLM (notes) -> Groq LLM (quiz) -> {notes, quiz}
                          anything else: error response (HTTP 400)
                                                    |
Browser  <------------------ JSON response ---------+
```

## Project structure

```
projet web sesame/
├── README.md
├── TASKS.md                            Work list for the team
├── web-assistant-workflow-groq.json    n8n workflow (import it into n8n)
└── docs/                               Web interface (also served by GitHub Pages)
    ├── index.html
    ├── style.css
    └── app.js
```

## Setup

### 1. Get a free Groq API key

Create one at https://console.groq.com/keys. Never commit your key to this repository.

### 2. Import the workflow into n8n

1. In n8n, create a new workflow.
2. Open the menu (three dots) and choose **Import from URL**, then paste the raw link to `web-assistant-workflow-groq.json`. You can also copy the file contents and press `Ctrl+V` on the canvas.
3. Add two credentials:
   - **Transcribe audio** node: a **Bearer Auth** credential. Paste your Groq key in **Token**, without the word `Bearer`.
   - **Task model**, **Notes model** and **Quiz model** nodes: a **Groq** credential with the same key.
4. Open each model node and pick a model available on your Groq account (for example `openai/gpt-oss-20b`). Model availability changes over time.

### 3. Run the web interface

Open `docs/index.html` in your browser (or use the GitHub Pages link of this repository).

1. Click **Settings** and turn **Demo mode** off.
2. Paste your webhook URL, for example `http://localhost:5678/webhook-test/web-bot`.
3. In n8n, click **Execute workflow** (the test URL listens for one request per click).
4. Upload a PDF or record a voice note.

For permanent use, activate the workflow in n8n and use the `/webhook/web-bot` URL instead.

## Testing

### Error path (tested without any AI)

This test checks the webhook, the router and the error response. It needs no Groq key, so it is the fastest way to confirm that n8n is set up correctly.

1. Open the workflow in n8n and click **Execute workflow**. The **Receive upload** node now waits for one request.
2. In PowerShell, send a request that is neither a PDF nor an audio file:

```
curl.exe -i -X POST http://localhost:5678/webhook-test/web-bot -F "type=text"
```

3. Expected response: status `400` and this body:

```
{"error":"Send a PDF or an audio file."}
```

4. Expected canvas: **Receive upload**, **Route by type** (through its fallback output) and **Respond: error** turn green. All the other nodes stay gray.

Why it works: the value `text` matches neither the `voice` rule nor the `document` rule of the **Route by type** node, so the request leaves through the fallback output and reaches **Respond: error**. The web page shows the `error` text of this response when it receives a 400 status.

Common problems with this test:

| Message or symptom | Cause |
|---|---|
| "This webhook is not registered for GET requests" | The URL was opened in the browser address bar, which sends GET. Use the POST command above |
| 404 "webhook is not registered" | **Execute workflow** was not clicked first, or the test URL was already used once |
| Connection refused | n8n is not running on `localhost:5678` |

### Study path and voice path

These two paths call the Groq API and still need full tests by the team. See `TASKS.md`.

## Notes and limits

- The workflow reads the first 8,000 characters of a PDF to stay within free-tier limits. Upload one chapter at a time for best results.
- Scanned PDFs without selectable text are not supported.
- Free-tier rate limits apply. If you see a 429 error, wait a minute and retry.
- The webhook is open (CORS `*`) and has no authentication. Do not expose it to the internet without adding protection.

## Technologies

HTML, CSS, JavaScript, Bootstrap 5, n8n, Groq (Whisper and LLM).

## Team

See `TASKS.md` for the work list.