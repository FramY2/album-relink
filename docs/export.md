# Reading an exported album

The viewer starts in the language selected at export. Use **EN** or **IT** below the page to switch controls without changing the displayed page, markers or captions.

In the editor, choose **Export album**, select and order the pages, then choose English or Italian for the viewer controls. This setting is independent of the editor language and leaves the title, captions and page images intact. Choose **Download album** to save the `.album.zip` file.

Extract the entire ZIP and open `index.html` in a browser. Keep the two image folders beside the HTML file. The viewer runs offline. To pass the album on, share the whole ZIP.

Use the arrow keys to turn pages. Home and End take you to the first and last pages. Select a marked photo or use Tab and Enter to open its original. Select **100%** for actual pixels and scroll to see details. Escape returns to the same photo on the page. You can also enlarge the page itself, even when it has no linked photos.

Some browsers open local downloads in a new tab. Use **Save image as** there or copy the file from the extracted folder.

**Before sharing**, review the page images, original filenames, captions and embedded image metadata. The archive keeps the original bytes, including any location or camera data. Each selected page is included in full, so a print can still be visible even when its separate original is excluded. Uncheck an entire page if it contains private details. The arrows in the export dialog set the reading order. An original used on an omitted page can still appear if a confirmed link on a selected page uses it.

Page selection and order apply to the reading copy. The editor remembers the last download settings for the current session. Reopening a project selects all pages again. **More actions → Download JSON map** describes the full project’s confirmed links. For a selected subset, use the manifest inside its viewer ZIP.

## Manifest version 1

`manifest.json` is UTF-8. Its top-level fields are `version`, `title`, `lang`, `pages`, `photos` and `links`. The viewer embeds the same data in `index.html` so it can work from disk. Editing only the JSON file will leave the viewer unchanged.

- `pages` lists scans in viewing order. `photos` includes each original referenced by a confirmed link once. Both arrays contain objects with an `id`, a source filename in `name`, a relative `path`, oriented pixel dimensions in `width` and `height`, and the image type in `mime`. Paths use numbered filenames such as `pages/0001.jpg` and `photos/0001.webp`.
- Each entry in `links` has an `id`, a `pageId`, a `photoId`, a `polygon`, the status `confirmed` and an optional `caption`. Several entries can refer to the same photo. Match IDs within their respective arrays.
- Each polygon contains four ordered `[x, y]` pairs relative to the oriented page. The top left is `[0, 0]` and the bottom right is `[1, 1]`. Multiply each x by the displayed scan width and each y by its height to place the corners.
