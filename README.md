# witchywarthog

## Steps to Running:

You need [Node.js](https://nodejs.org/) with npm, and a Firebase project for accounts and online games.

1) Clone the repo and go into the app folder:
    ```sh
    git clone https://github.com/swimgirlnv/witchywarthog.git
    cd witchywarthog/witchy-warthog
    ```
2) Install the dependencies:
    ```sh
    npm install
    ```
3) Create your settings file. Without it, the page is blank and the browser console shows `auth/invalid-api-key`.
    ```sh
    cp .env.example .env.local
    ```
4) Fill in `.env.local` with your Firebase settings (see below).
5) Start the app, then open http://localhost:5173/
    ```sh
    npm run dev
    ```

Just want to look around? Leave the placeholder values in `.env.local` and open http://localhost:5173/game for a one-player board. Open http://localhost:5173/solo to play against AI players. Open http://localhost:5173/first-game for the guided first game. Signing in and online games need real values.

### Card art

Cards keep the Imgur address of their art, but the game shows the small copy in `witchy-warthog/src/assets/art` when there is one, named after the Imgur id. For new art, add a WebP copy about 512 pixels wide, such as `src/assets/art/w1wEqgi.webp`. The originals are 1 to 4 MB each, which makes the board slow to load.

The scenery follows the player's clock, and the weather where they are. `art/skies.py` paints each background for dawn, day, dusk and night. `api/weather.js` works out the weather from the rough city of the visitor, with data from [Open-Meteo](https://open-meteo.com/), which is free while the game has no ads or subscriptions. It runs only on the public site. To see any mix, also on localhost, add `?time=dusk&weather=storm` to the address: `dawn`, `day`, `dusk` or `night`, and `clear`, `clouds`, `fog`, `rain`, `snow` or `storm`.

Small pictures for buttons, achievement tiles and kingdom emblems are in `src/assets/icons`, 112 pixels wide and cut from the card art. The backs of the decks are listed in `src/components/ui/art.ts`.

### Sound and music

Every sound is made in code, so there are no audio files. The sounds and the forest music are in `witchy-warthog/src/sound/synth.ts`, and `progressSounds.ts` says which one goes with what happens in the game. Browsers stay silent until the first click on the page.

### Firebase settings

Copy these from the [Firebase console](https://console.firebase.google.com/): Project settings > General > Your apps > SDK setup and configuration. If no web app is listed there, add one first.

| Name in `.env.local` | Firebase config field |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_STORAGE_BUCKET` | `storageBucket` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
| `VITE_FIREBASE_APP_ID` | `appId` |
| `VITE_GAME_NAMESPACE` (optional) | None. Rooms are saved in the Firestore collection `games_<namespace>`, and the default is `default`. |

`.env.local` is ignored by git. Never commit real values, and never put them in `.env.example`. Restart `npm run dev` if it doesn't pick up a change.

If you are using a new Firebase project, also:

1) Turn on [email/password sign-in](https://firebase.google.com/docs/auth/web/password-auth) under Authentication > Sign-in method.
2) Create a Cloud Firestore database.
3) [Deploy the Firestore rules](https://firebase.google.com/docs/rules/manage-deploy) from the `witchy-warthog` folder. Keep the `--project` part: without it, the command targets the shared project in `.firebaserc`.
    ```sh
    npx firebase-tools login
    npx firebase-tools deploy --only firestore --project your-project-id
    ```

### Checks

Run these from the `witchy-warthog` folder:

- `npm run lint` checks the app's `.js` and `.jsx` files. It does not cover the `.ts` and `.tsx` files yet. `functions/` has its own lint setup.
- `npm run build` makes the production build in `dist/`.
- `npm test` runs the scoring tests.

- `npm run test:rules` checks the Firestore rules on a local copy of Firebase (needs Java, see below).

### Share links

`/join/<game code>` and `/friend/<friend code>` open a game or a friend request. On the live site, `witchy-warthog/api/share.js` (a Vercel function) adds the title and picture that iMessage and other apps show. The links also work on localhost, but without the preview.

### Trying things without touching live data

The local app normally shares its data with the live site. To use a throwaway copy of Firebase on your own computer instead, install [Java](https://adoptium.net/) 11 or newer, then run these from the `witchy-warthog` folder, each in its own terminal:

```sh
npm run emulators
npm run dev:emulators
```

Open the address that the second one prints. You don't need `.env.local`, and accounts can use made-up emails. Everything is erased when the emulators stop. To play against yourself, sign in to a second account in a private window.

For now don't worry about deploying the site to Firebase or Vercel. I (@swimgirlnv) have accidentally broken both SO working on it LOL.

### Icons and avatars

The game uses its own pictures instead of emoji. Run the scripts below from the `witchy-warthog` folder.

- Small icons: show one with `<Icon name="...">` from `src/components/ui/Icon.tsx`. To add one, draw a group in `art/painted/icon.svg`, run `python3 art/paint.py icon`, and add its name to `IconName`.
- Avatars: add a line to `art/avatars.py`, run it, and add an entry to `AVATARS` in `src/profile/rewards.ts`, with the rank or badge that unlocks it.

## Important Links
To remove background on images: https://create.pixelcut.ai/background-remover

LW game rules: https://gamers-hq.de/media/pdf/85/81/62/LizardWizard-Rulebook-na.pdf

imgur: https://imgur.com/a/witchy-warthog-Irgfgwi

login: http://localhost:5173/
![alt text](https://i.imgur.com/wMGJbqt.jpeg)


join: http://localhost:5173/join
![alt text](https://i.imgur.com/dUK6FAg.jpeg)


game: http://localhost:5173/game
![alt text](https://i.imgur.com/axZVDBy.jpeg)


## TODOs

Done:
- [x] All six actions: gather reagents, convert to mana, recruit a wizard, research a spell, create a tower, summon a familiar
- [x] All four familiar actions: enter the dungeon, score a school, research new spells, gather and cast
- [x] Gathering takes one card choice, then a confirm
- [x] Setup by the rulebook: everyone picks 2 starting reagents before the first turn
- [x] Converting any mix of reagents for 1 mana each
- [x] Friendly games without the harmful spells (the ones with a star on the printed card)
- [x] All 65 spell cards with their effects, and every other deck at its printed size. Card facts come from the [rulebook](https://gamers-hq.de/media/pdf/85/81/62/LizardWizard-Rulebook-na.pdf) and from [this fan project](https://github.com/keithschaub/lizard-wizard-dashboard), which photographed the printed cards
- [x] Recruited wizards show their image
- [x] Email and password accounts, and game rooms with invite codes, instead of hardcoded players
- [x] Solo games against 1 to 5 AI players, each set to beginner, medium, advanced or expert
- [x] An AI player fills in when someone leaves an online game, until they come back
- [x] While others play: follow their turn as it happens, and line up your own next move
- [x] Wizard's Duel: everyone, AI players included, can bid when someone recruits a wizard
- [x] Error modal during player actions instead of the browser error
- [x] Final scoring by the Lizard Wizard rulebook, including its 20 achievement tiles
- [x] Board layout with rivals along the top and your own area at the bottom, plus tooltips on everything
- [x] Pausing, leaving and ending a game

Still to do:
- [ ] Lint the `.ts` and `.tsx` files too
