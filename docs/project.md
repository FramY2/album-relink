# Keep an editable copy

Choose **More actions → Save project** before closing the editor. To continue later, choose **More actions → Open project** and select the intact `.project.zip` file. Files saved in Italian use `.progetto.zip`. Both names work in either language. The project includes every page and every original, even photos you rejected or never placed. It preserves the order of the pages and photos, captions, marked corners, alternative matches and review decisions.

**Keep the project private.** It contains the original image bytes with any embedded metadata, including possible location data. For family viewing, create a separate [album export](export.md). Only confirmed links and the original photos they use go into that viewer, along with the selected page scans. The reader’s page selection and order do not remove or rearrange pages in the project. You cannot resume editing from the viewer ZIP.

## Project format

The ZIP contains a UTF-8 `project.json` and two folders named `pages` and `photos`. Each image has a numbered path such as `photos/0003.jpg`. Source filenames are stored without their directories. The project needs no links to the source files.

The **EN** and **IT** controls change the editor language without translating your title or captions. You can choose the viewer language separately at export.

The JSON has `format` set to `album-relink`, `version` set to `1`, a `title`, a `lang` of `it` or `en`, and three ordered arrays.

- `pages` and `photos` contain an `id`, a source `name`, a relative `path`, oriented pixel dimensions in `width` and `height`, and a `mime` type.
- `links` records each placement with an `id`, a `pageId`, a `photoId`, a `polygon` and a `status` of `suggested`, `ambiguous`, `confirmed` or `rejected`. A link may have a `caption` and a list of `candidates` with `photoId`, `score` and `inliers`. The optional flags `edited` and `captionEdited` protect manual choices and captions when matching is repeated. See [how matching works](matching.md) for what the scores mean.
- A polygon lists four corners in order around the print. Each `[x, y]` pair ranges from the top left at `[0, 0]` to the bottom right at `[1, 1]` of the oriented page.

## Limits

Projects can hold up to 16 pages and 80 photos with at most 400 page–photo comparisons. For example, 10 pages can be paired with 40 photos. Each JPEG, PNG or WebP image must be at least 40 pixels per side, at most 48 megapixels and at most 32 MiB. All images together can use up to 200 MiB. The reader checks the ZIP directory and declared sizes before extraction. It allows up to 2 MiB for project JSON, 4,000 placements and 203 MiB for the whole archive.
