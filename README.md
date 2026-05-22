# Discipline System Chat

Single-page discipline dashboard with a Groq-powered coach chat.

## Important

Do not put your Groq API key in frontend files. The browser calls `/api/groq`; the server or serverless function reads `GROQ_API_KEY` from environment variables.

GitHub Pages alone cannot run the AI chat because it only serves static files. Use one of these GitHub-connected deploy targets:

- Render: uses `server.js` and `render.yaml`.
- Vercel: uses `api/groq.js`.
- Netlify: uses `netlify/functions/groq.js` and `netlify.toml`.

Firebase config is public client config. Keep Firestore protected with rules like `firestore.rules`: each signed-in user can read/write only `users/{uid}`.

## Local Run

1. Copy `.env.example` to `.env`.
2. Put your Groq key into `GROQ_API_KEY`.
3. In Firebase Console, enable Authentication `Email/Password`.
4. In Firestore, create the database and publish the included `firestore.rules`.
5. Add your local/deployed domain to Firebase Authentication Authorized domains if Firebase blocks login.
6. Run:

```bash
npm start
```

4. Open:

```text
http://127.0.0.1:3000/
```

## Render Deploy From GitHub

1. Push this folder to GitHub.
2. Create a Render web service from the repo, or use the included `render.yaml` Blueprint.
3. Add environment variable:

```text
GROQ_API_KEY=your_groq_api_key_here
```

4. Deploy. The chat works through `/api/groq`.

## Vercel Deploy From GitHub

1. Import the GitHub repo into Vercel.
2. Add environment variable `GROQ_API_KEY`.
3. Deploy. Vercel serves `/api/groq` from `api/groq.js`.

## Netlify Deploy From GitHub

1. Import the GitHub repo into Netlify.
2. Add environment variable `GROQ_API_KEY`.
3. Deploy. `netlify.toml` rewrites `/api/groq` to the Netlify Function.
