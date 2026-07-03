# Scholyn Firebase Setup

Scholyn works locally without Firebase. When you add Firebase config, the same auth forms, dashboards and counselor booking flows start writing to Firebase Authentication and Cloud Firestore.

## 1. Create Firebase project

1. Open the Firebase console.
2. Create a project.
3. Add a Web app.
4. Copy the Firebase config object.
5. Paste the values into `assets/js/firebase-config.js`.

## 2. Enable products

Enable these Firebase products:

- Authentication: Email/password provider.
- Cloud Firestore: Native mode.
- Hosting: optional, if you want Firebase Hosting instead of GitHub Pages.

## 3. Publish Firestore rules

Use `firestore.rules` from this repository while testing. It lets public users create counselor requests, but only signed-in users can read/update protected records.

## 4. Collections used

- `users`
- `studentProfiles`
- `schoolProfiles`
- `counselorProfiles`
- `universityProfiles`
- `dashboardStores`
- `counselorRequests`
- `careerSessions`

## 5. Deploy to Firebase Hosting

After installing Firebase CLI and logging in:

```bash
firebase use YOUR_FIREBASE_PROJECT_ID
firebase deploy
```

For GitHub Pages, you can still push this repository normally. Firebase config is public client config, but Firestore rules must stay strict before production.
