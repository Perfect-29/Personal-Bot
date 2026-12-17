# 2024 -2028 aids CA

A playful, dialogue-based chatbot for the AIDS 2024–2028 batch. The local response engine matches student messages to the supplied dialogue set; it does not call an AI service or invent advisor replies. This is a fan-made chatbot, not the real class advisor.

## Requirements

- Node.js 18 or newer
- npm

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. To create and preview a production build:

```bash
npm run build
npm run preview
```

## Project structure

- `src/dialogues.json` — advisor identity metadata and the ten original dialogue strings.
- `src/responseEngine.js` — intent matching and reply selection restricted to those strings.
- `src/App.jsx` — chat interface, session history, quick suggestions, and typing indicator.
- `src/styles.css` — responsive crimson-and-black theme.
- `vite.config.js` — Vite React plugin configuration.

Conversation history lives only in the open browser session and is cleared by **Clear chat**. The first visit to Google Fonts may use an internet connection for typography; the chatbot itself needs no API key or network service.
