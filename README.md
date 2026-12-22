# Album Relink

Keep the handwritten page. Open the full scan.

When you digitize a family album twice, you might end up with photographs of whole pages and a folder of much sharper individual scans. Album Relink finds where each scan fits, lets you check the match and turns the original pages into a clickable album that works offline.

**[Download the offline editor](https://github.com/FramY2/album-relink/releases/download/v0.1.0/Album-Relink.html)** · [Get the complete kit](https://github.com/FramY2/album-relink/releases/download/v0.1.0/Album-Relink-0.1.0.zip) · [Watch the 24-second demo](https://github.com/FramY2/album-relink/raw/refs/heads/main/docs/album-relink-en.mp4)

Save `Album-Relink.html` and open it in Chrome or Firefox. The sample album is already inside. No installation or account required.

[Guida in italiano](docs/guida-italiana.md) · [Mobile review](docs/editor-mobile.png) · [Finished album](docs/album.png) · [Release notes and checksums](https://github.com/FramY2/album-relink/releases/tag/v0.1.0)

![Album Relink reviewing a scan of Capri beside its position on an album page](docs/editor.png)

## Try the example

If you downloaded the source code, [build the HTML file](#build-the-editor) first. The editor opens in English by default. Choose **IT** for Italian or **EN** to switch back. The browser remembers your choice when local storage is available.

In the example, switching languages updates the built-in captions until you edit them. The title *Viaggio in Italia*, the handwriting on the pages and anything you write stay as they are.

1. Choose **Review all**. Check the eight prints with one suggested scan each, then choose **Confirm 8 suggestions**.
2. Select the question mark on the first page. Two files show the same print of Amalfi. Pick `02-amalfi.jpg`, edit the caption if you like and select **Confirm match**.
3. Choose **Export album**. Select the pages, set their order and choose English or Italian for the viewer controls independently of the editor. Choose **Download album** to save a ZIP. Extract the whole ZIP and open `index.html`.
4. Click a photograph, then **100%**. Press Escape to return to the page. The left and right arrow keys turn pages. Visitors can switch between **EN** and **IT** below the page.

The example uses nine [Library of Congress photochrom prints](examples/CREDITS.md) from around 1890–1900. Three simulated album pages were composed from those scans. A second copy of the Amalfi file makes ten candidate files. The example opens with precomputed suggestions. To compare the images from scratch, choose **More actions → Run matching again**.

All nine placements and the duplicate are checked against the example layout. This is a controlled demonstration. It cannot predict how well the matcher will work on a family album photographed years after its prints were scanned.

## Use your own photos

Start with one or two pages. Select **New album**, enter a title and add images of whole pages in the first box and individual scans in the second. The editor sorts pages by filename, so names like `page-01.jpg` and `page-02.jpg` help keep them in order. The scans can be in any order.

Choose **Find matches** to compare the images automatically. To place a scan yourself, choose **Link manually**, drag a rectangle around the print on the page, select its scan and choose **Confirm match**.

- Check the picture and caption before confirming. Repeated details, reflections, bent pages and heavy cropping can cause missed or incorrect suggestions. [How matching works](docs/matching.md)
- Use **Change original** to choose a different scan, **Redraw area** to correct its outline or **Exclude** to skip it. A question mark indicates competing scans. The same original can be linked on several pages.
- Use **Add pages** or **Add photos** to add more files. Choose **Run matching again** to refresh suggestions while retaining decisions and manual edits.
- **More actions → Save project** saves all pages, scans, captions and decisions. Keep this ZIP intact for **Open project**. Save before closing the editor. There is no autosave.

### What leaves the editor

The editor works directly from disk. Its fonts, matching engine and example are embedded. Processing stays in the browser. The app has no upload step or account. Source links in the credits open external websites only when followed.

| File | Contents | Intended use |
| --- | --- | --- |
| [`.project.zip`](docs/project.md) (`.progetto.zip` in Italian) | Every page and original, including unplaced and rejected photos | Your private working copy |
| [`.album.zip`](docs/export.md) | Selected pages, confirmed links on those pages, their originals and an offline reader | A copy to review before sharing |
| `.json` from **Download JSON map** | The full project's confirmed map and filenames, without image bytes | Your own data workflow |

**Check the whole sheet before sharing it.** A visible print or handwritten note stays on a selected page even if the corresponding link is excluded. The viewer ZIP preserves included files byte for byte, including embedded metadata such as GPS coordinates. A photo on an omitted page can still be included if it is confirmed on another selected page. Reopening a project resets the export selection to all pages.

### Current limits

JPEG, PNG and WebP files, from 40 pixels per side to 48 megapixels per image. Up to 32 MiB per file and 200 MiB in total. Each project accepts at most 16 pages, 80 originals and 400 page–photo comparisons. Ten pages and forty photos fit. For bigger albums, work in sections. The automatic matcher proposes at most one placement of each original per page. Draw additional copies by hand.

## Build the editor

Use Node.js 22.14 or newer and npm.

```sh
npm ci
npm run build
```

Open `dist/Album-Relink.html`. No development server is needed. The standalone file can be copied to another computer on its own.

### Reproduce the checks

```sh
npx playwright install chromium firefox
npm test
npm run measure
npm run example:export
```

- `npm test` builds the editor and runs unit tests and offline browser flows in Chromium. These include renamed files, a missing scan, competing originals, manual corrections, cancellation, project recovery, narrow screens and exported ZIP contents. On Linux, two tests also run in Firefox. One covers duplicate review, project save, reopen and export. The other opens the exported album. Set `ALBUM_TEST_FIREFOX=1` to run them on other systems.
- `npm run measure` checks each placement and candidate against `examples/pages.json` in Chromium. It writes `examples/matches.json` only after the checks pass.
- `npm run example:export` rebuilds the editor, reviews the example in Chromium and writes a finished reader, both ZIPs and the documentation screenshots. It opens all nine links offline and compares every exported image with its source.
- `npm run kit` builds and verifies a portable ZIP with the editor, a finished album, an editable example and guides in both languages.
- `npm run examples` regenerates the simulated pages and recomputes matches. Run this only when intentionally changing the example.

## Contributing

A useful matching report includes the browser, page dimensions, print size, the region you expected and the suggestion you saw. A small synthetic example or a public image that you can redistribute is ideal. Keep personal photos, private captions and project archives out of public issues.

Software and original documentation are covered by the [MIT license](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md) and [print credits](examples/CREDITS.md) for the other material.
