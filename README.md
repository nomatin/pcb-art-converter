# PCB Art

A browser-based editor for turning grayscale artwork into a dot halftone for PCB silkscreen. It includes a sample image and processes user images locally in the browser.

## Use

1. Open `index.html`.
2. Drop an image onto the upload area or preview, or choose a file.
3. Set the board size in millimeters, then adjust the dot diameters, spacing, and tone controls. The solder mask selection changes the preview colors.
4. Download the SVG for vector artwork at the selected board size, or the PNG for a color preview.

The default minimum dot diameter and gap are both 0.15 mm. Check the geometry against your PCB manufacturer's requirements before production.

## Files

- `index.html` contains the editor interface.
- `styles.css` controls the layout and appearance.
- `halftone.js` generates the dots and SVG geometry.
- `app.js` handles uploads, the preview, and downloads.
- `assets/sample.png` is the included startup image.

## Publish on GitHub Pages

Push this repository to GitHub. Under **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/(root)**, and save. The site uses relative paths and requires no build step or server. The included sample image will be publicly accessible on a public site.
