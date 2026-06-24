# Team Tracker

A lightweight daily work tracker for your team: standup logs, task board, comments with file links, and a progress dashboard. Built to run entirely on free hosting.

Team: William (Team Lead), Emmanuella (Social Media Manager), Evans (Videographer & Editor), Michael (Graphic Designer).

## What's free here

- **Hosting:** Vercel free tier (or Netlify) — unlimited personal projects, generous bandwidth.
- **Database:** Firebase Firestore free "Spark" plan — 50K reads/day, 20K writes/day, 1GB storage. Far more than 4 people will use.
- No accounts needed for your team members to use the app itself — only you need a Firebase account and a Vercel account to set it up.

## Step 1 — Create your Firebase project (5 minutes)

1. Go to https://console.firebase.google.com and sign in with any Google account.
2. Click **Add project**. Name it something like `team-tracker` (the exact name doesn't matter). Disable Google Analytics if it asks (not needed) and click **Create project**.
3. Once created, click the **web icon** (`</>`) to add a web app. Name it anything (e.g. "Team Tracker Web"). You don't need Firebase Hosting — skip that checkbox.
4. Firebase will show you a config object that looks like this:
   ```js
   const firebaseConfig = {
     apiKey: "AIza...",
     authDomain: "team-tracker-xxxx.firebaseapp.com",
     projectId: "team-tracker-xxxx",
     storageBucket: "team-tracker-xxxx.appspot.com",
     messagingSenderId: "123456789",
     appId: "1:123456789:web:abcdef123456",
   };
   ```
   Copy this whole block.
5. Open `src/firebase.js` in this project and paste your values in, replacing the placeholder strings.

## Step 2 — Turn on Firestore (2 minutes)

1. In the Firebase console sidebar, click **Build → Firestore Database**.
2. Click **Create database**. Choose any region close to Ghana (e.g. `europe-west1` or `eur3`).
3. Choose **Start in test mode** for now — this lets your app read/write without complex security rules while you're setting up. (See "Securing your database" below for what to do once it's working.)
4. Click **Create**.

## Step 3 — Run it locally to test (optional but recommended)

```bash
npm install
npm run dev
```

Open the URL it prints (usually `http://localhost:5173`). Pick a name, log a standup, create a task. Open it in a second browser tab and pick a different name — you should see updates appear in real time on both.

## Step 4 — Deploy to Vercel (5 minutes)

**Easiest path — no command line needed:**

1. Push this project to a GitHub repository (create a free GitHub account if you don't have one, create a new repo, upload these files — or ask me and I can walk you through git commands).
2. Go to https://vercel.com and sign up free (you can sign up directly with your GitHub account).
3. Click **Add New → Project**, select your repository.
4. Vercel auto-detects Vite — leave the default build settings (`npm run build`, output directory `dist`).
5. Click **Deploy**. In about a minute, you'll get a live URL like `team-tracker-yourname.vercel.app`.
6. Share that URL with Emmanuella, Evans, and Michael. That's the whole app — no installs needed on their end, just a browser.

**Alternative — Vercel CLI (if you're comfortable with terminal):**

```bash
npm install -g vercel
vercel login
vercel --prod
```

Follow the prompts; it deploys directly from your machine.

## Securing your database (do this once it's working)

Test mode leaves Firestore open to anyone with your config, which is fine for a quick start but you should lock it down for a real team. In the Firebase console go to **Firestore Database → Rules** and replace the default with something like:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
```

This still allows anyone with your config to read/write — for a small internal team tool without logins, that's a reasonable tradeoff for staying free and simple. If you want real access control later, Firebase Authentication (also free) can restrict writes to signed-in users — let me know if you want that added.

## How the app works day to day

- **No passwords.** Each person opens the link and taps their name once; the browser remembers them (until they tap "Switch").
- **Standup tab** — log yesterday / today / blockers each morning. Everyone sees who's logged and the exact time they logged it.
- **Tasks tab** — create tasks with category, assignee, priority, due date. Click any task for full details, status changes, comments, and file links (paste a Google Drive / Dropbox link — no file uploads needed, keeping this free).
- **Dashboard tab** — task counts by status, per-person completion, overdue/due-today counts, category breakdown.

## Project structure

```
team-tracker/
├── index.html          - HTML shell + design tokens (light/dark mode)
├── src/
│   ├── main.jsx         - React entry point
│   ├── App.jsx           - All app logic and UI
│   └── firebase.js       - Firebase config (fill this in)
├── package.json
└── vite.config.js
```

## Costs going forward

At 4 users logging a few standups and tasks per day, you'll use a tiny fraction of Firebase's free quota and well within Vercel's free bandwidth. No credit card is required for either free tier as currently offered.
