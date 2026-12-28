# Your own cat

A third cat to play, made after one to three pictures of a real one. **Not live yet:** the page opens only on your own computer, and the website build leaves it out.

## How it works
1. On the page "Your own cat" (from the screen where you choose a cat, or Esc, Your cat) the player chooses pictures. The browser makes them smaller and draws them anew, which also removes what a camera writes into its files, such as the place.
2. The pictures go to a small server part, which shows them to Claude. Claude answers with a description in fixed words: pattern, colors, white areas, where the patches lie, eyes, build. It also names spots in the picture where each color can be seen.
3. The browser takes the real colors from those spots and corrects them by the white fur, if there is any.
4. The game turns the description into fur, hair by hair, in the same way as for Cali and Tabby. The player can correct everything, give the cat a name and keep it.

The pictures are kept nowhere. The description stays in the player's browser.

## Where things are
| File | What it does |
|---|---|
| `src/studio/recipe.js` | The list of everything that describes a cat |
| `src/entities/ownCat.js` | Description to fur, shape and portrait |
| `src/studio/screen.js`, `read.js`, `index.js` | The page, the pictures and their colors, and where the cat is kept |
| `server/readCat.mjs` | The question to Claude (model `claude-opus-5-6`) |
| `server/dev.mjs` | Connects it to the test server on this computer |
| `server/check.mjs` | Tests the server part with a stand-in: `node server/check.mjs`. Nothing is sent |
| `tools/cats/` | Example cats from all sides, on the test server: `/tools/cats/?set=basic` |

## To try it with real pictures
```
cd server
npm install
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```
Then start the game as usual. Every picture that is read costs money on that account. Without a sign-in the page still works: everything can be chosen by hand.

## Before it can go live
- The website needs a route that calls `readCat` with a key of its own on the server.
- Limits, so that nobody can run up costs: so many cats per visitor and per day, and a spending limit on the key.
- `src/main.js`: load the page for everybody and not only on the test server.
- A try with pictures of many real cats, and a look at what goes wrong.
