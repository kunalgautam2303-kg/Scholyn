# Scholyn

Static career guidance platform with career library, exam guides, planning guides, university directory, dashboards and counselor booking flows.

## Local Run

```bash
python -m http.server 5501 --bind 127.0.0.1
```

Open `http://127.0.0.1:5501/`.

## Firebase

Firebase is optional for local testing. Without config, Scholyn uses browser `localStorage`.

To enable live test storage:

1. Create a Firebase project.
2. Enable Authentication with Email/Password.
3. Enable Cloud Firestore.
4. Paste your web app config into `assets/js/firebase-config.js`.
5. Publish `firestore.rules`.

More detail: see `FIREBASE_SETUP.md`.

## Deploy

GitHub Pages can serve this repository directly.

Firebase Hosting is also ready:

```bash
firebase use YOUR_FIREBASE_PROJECT_ID
firebase deploy
```
Your project
Project name
Scholyn
Project ID
scholyn-49ea2
Project number
710698322576
Environment
This setting customises your project for different stages of the app lifecycle
Environment type
Unspecified
