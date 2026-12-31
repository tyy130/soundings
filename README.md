# Soundings 2026

My 2026 drawn as a seafloor, where depth means silence. Busy weeks rise toward the surface and quiet ones sink. You swim through it with a lamp.

- **Buoys** are projects still afloat.
- **Wrecks** are projects I left on the bottom.
- **Bottles** are posts I published on DEV.
- **Fish** gather where the work was. Each school is one week, and an empty week has none.
- **The trench** is 15 days in September with nothing recorded.

The Logbook button lists everything on the chart as plain text.

## Run it

There is no build step and nothing to install.

```sh
npm start     # http://localhost:4326
npm test
```

## How the depth works

Each day is averaged with the week on either side, nearer days counting more, and put on a log scale. The busiest stretch of the year sits at 4 fathoms. Two empty weeks sit at 100. The rule is in [`src/depth.js`](src/depth.js).

## Chart your own year

1. Sign in to the [GitHub CLI](https://cli.github.com).
2. Replace the entries in `data/finds.json` with your own public repositories and posts.
3. Run `npm run survey`, which writes `data/year.json`.

The survey saves one contribution total per day, private work included, and details for the public repositories you listed. It stops if one of them is private or a fork. The tests check the published file for any field that shouldn't be there, and expect links to point at my accounts, so change those too.

## Credits

Libre Caslon Text and Libre Franklin, both under the SIL Open Font License (see `fonts/`). Code is MIT. Built with Claude Code.
