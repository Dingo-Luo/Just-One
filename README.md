# Just One

A phone-friendly, team version of Just One for an in-person Christmas games night. Static frontend for GitHub Pages; Firebase Realtime Database syncs phones. No build step or npm dependencies.

## Play

1. The host opens `https://YOUR_USERNAME.github.io/YOUR_REPO/#host` and selects **Set up this game as host** before sharing the player link.
2. The host creates teams. Players open the same address without `#host`, enter their names, and select a team. Without teams, the page waits for the host.
3. Each team needs at least two players. Three or more gives a better clue game. The host chooses an answer and starts a round.
4. A guesser is selected separately for each team. The player with the fewest previous guessing turns is selected, with joining order breaking ties. Everyone else sees the answer and submits one word. The guesser sees only a waiting screen.
5. At 60 seconds, or when the host closes submissions, players wait while the host reviews each team’s clues. The host hides invalid entries and presses **Reveal clues to all teams**. Only then does each team, including its guesser, see its surviving clue list. Exact duplicates are all removed, ignoring case. Duplicate checking is within each team.
6. Guessers say their answers out loud. The host awards one point to any deserving teams, can undo an award, and starts the next word. No answer entry or automatic scoring.

All 22 supplied Christmas answers are included, with category hints for the host, clue-givers, and guessers. The host can edit the list. Joins during an active round take effect next round. Reloading preserves a player's identity through Firebase's anonymous browser session. Keep the same browser and avoid private browsing for the host.

## Firebase setup

1. Create a project in the [Firebase console](https://console.firebase.google.com/). Register a **Web app** from Project settings. You do not need Firebase Hosting or Google Analytics.
2. Under **Build → Authentication → Sign-in method**, enable **Anonymous**. This creates a silent device identity; players do not log in or enter access codes.
3. Create a **Realtime Database** (not Firestore). Copy its exact database URL. Select your preferred region and start with locked rules.
4. In the database's **Rules** tab, paste the contents of `database.rules.json` and publish those rules.
5. Copy the Firebase web app configuration into `config.js`, including the exact `databaseURL`. Set `configured = true`. These web configuration values are public identifiers; do not put service account or admin keys in this project.
6. In Authentication settings, add `YOUR_USERNAME.github.io` to authorized domains. Add a custom domain if using one. For local Firebase testing, add `localhost` and/or `127.0.0.1` as needed.

The first browser to claim the host role owns the host controls. There is no password. If that browser's storage is cleared or you need to change host devices, delete `game/hostId` in the Firebase database console, then claim the host role from the intended browser. Players and scores remain.

This is a trusted-friends game, not an access-restricted website. Anyone with the URL can join, and authenticated browser clients can read game data, including answers, via developer tools. The UI hides answers from guessers. Rules prevent ordinary players from changing scores or other players' submissions. Use a dedicated Firebase project for this game.

## Publish to GitHub Pages

1. Put the contents of this folder at the root of your GitHub repository, including the empty `.nojekyll` file and configured `config.js`.
2. In repository **Settings → Pages**, choose **Deploy from a branch**, your `main` branch, and **/(root)**. Save.
3. Wait for the Pages deployment to complete. Open the URL GitHub provides, then append `#host` on the host's device.
4. Create teams before sharing the normal player URL. On a second phone, join a team to verify Firebase synchronization before the party.

See [GitHub's publishing source instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), [Firebase anonymous authentication](https://firebase.google.com/docs/auth/web/anonymous-auth), and [Firebase authorized-domain notes](https://firebase.google.com/docs/auth/faq-and-troubleshooting).

## Local preview

Run `python -m http.server 4173 --bind 127.0.0.1` in this folder. Open `http://127.0.0.1:4173/?demo=1#host` for a demo with no Firebase setup. Open `http://127.0.0.1:4173/?demo=1#play` in separate fresh tabs in the same browser for players. Each fresh tab gets its own demo identity; do not duplicate an existing tab. The demo shares data only through this browser's local storage, not across phones. Demo and Firebase data are separate.

Run `npm test` for clue validation, duplicate removal, team isolation, and reveal-deadline checks.

## Clue rules

Only one word, using letters and optional internal apostrophes. No numbers, spaces, or symbols. Words that occur in the target are rejected automatically. Other forms of the target, translations, equivalent clues, and sound tricks require host judgment. During the required host review, use **Review submitted clues → Hide** to remove invalid entries. This updates the team's list live. Missing submissions simply contribute no clue.

Timer deadlines use Firebase's clock offset, so submissions close at the same deadline on all connected devices; clues remain hidden until the host reveals them. Database rules reject late submissions even when a backgrounded phone pauses its timer. Reconnection refreshes game state; wait for a saved-clue message before assuming a submission was received. Internet access is required for multi-phone play.

## Validation status

Automated game-logic tests and JavaScript syntax checks are supplied. Real Firebase permissions and cross-phone synchronization require the Firebase configuration and a live smoke test; no Firebase project is bundled or provisioned.
