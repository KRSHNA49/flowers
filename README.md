# love letter <3

[open the flowers](https://krshna49.github.io/flowers/)

heyyy, i saw a random reel on insta of some flowers blooming on a screen and thought "wait i wanna make one too"

somehow ended up making seven bouquets lmao. i think it turned out pretty cool :)

here's the hydrangea doing its thing

![Purple, pink and blue hydrangeas blooming against a black background](assets/hydrangea.webp)

## HOW I MADE THIS

i started with [cloneyou's flower demo](https://github.com/cloneyou/ulip-point-lines) and built on it using javascript and webgl. the petals are made of a bunch of tiny points and fine lines. a web worker figures out where they go so the current bouquet can keep moving while the next one loads.

i spent way too long getting the roses to look right lol

## here's how to run it :)

1. download or clone this repo and open a terminal in the project folder.
2. make sure you have [node.js](https://nodejs.org/) 22 or newer installed, then run

```sh
npm start
```

3. open [localhost:4173/flowers/](http://127.0.0.1:4173/flowers/) and enjoy :D

drag to spin the bouquet, scroll or pinch to zoom, and tap a flower's name to watch it bloom again.

## wanna make it yours?

on your own fork, put your pictures in a folder called `my-pictures` next to `package.json`. name them `01.jpg`, `02.jpg`, etc. png, webp and gif work too. then run

```sh
npm run pictures
```

type a new password twice. it stays hidden while you type. this replaces the whole album on your local copy. you don't need the original password to make your own.

to keep the pictures and just change the password, run `npm run password` and enter the current password first.

preview with `npm start` and refresh the page. when you're happy, push only the encrypted letter to your fork.

```sh
git add docs/letter.sealed
git commit -m "update my letter"
git push
```

keep the originals in the ignored folder and use a unique passphrase. anyone can download the encrypted file, and old versions stay in git history.

## wanna build it yourself?

the preview already comes built. if you're changing the code, save the [original demo](https://github.com/cloneyou/ulip-point-lines/blob/88921985e6ae27ed85f8816439668d229fa58641/botanical-point-lines.html) as `reference/botanical-point-lines.html` first.

for the offline version in `dist/index.html`

```sh
npm run build
```

for github pages in `docs/`

```sh
npm run build:pages
```

<details>
<summary>publishing and testing</summary>

## GitHub Pages

The static site lives in `docs/`. It works under a project path such as `/flowers/` and needs no server-side code. The initial page contains the renderer. On the first unlock attempt it requests the adjacent `letter.sealed` file.

Before publishing, confirm permission to share the [upstream flower code](https://github.com/cloneyou/ulip-point-lines) and pictures. Anyone who can access the site can download the encrypted letter and try passwords offline. Use a long, unique passphrase for a public deployment. Changing the password later cannot recall earlier copies.

1. Keep `docs/index.html`, `docs/letter.sealed` and `docs/.nojekyll` together in the `docs` folder on the `main` branch. These are the only files needed to host the site.
2. Open **Settings → Pages → Build and deployment** in the repository.
3. Select **Deploy from a branch**, then **main** and **/docs**. Save and use the site URL GitHub provides. See [GitHub's publishing source guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

### Tests

Tests require `npm ci`, a Chromium browser and the current password in the local `LETTER_PASSWORD` environment variable. Set `BROWSER_PATH` if Brave is outside the default Windows installation path. Keep credentials out of files and commits.

</details>

## Credits

The botanical generators, original lily, WebGL passes and parts of the motion and controls are adapted from [cloneyou/ulip-point-lines, revision 8892198](https://github.com/cloneyou/ulip-point-lines/tree/88921985e6ae27ed85f8816439668d229fa58641). The upstream instructions cover local use. No general redistribution license was found.
