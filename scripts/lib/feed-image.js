const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

// RSS 2.0 limits the channel image to GIF, JPEG or PNG, at most 144 pixels wide. The blog's
// author image is WebP with the name and a caption below the portrait, which would be
// unreadable at that size, so the feed uses a square crop of the portrait alone.
// Keep the output path in step with BLOG_FEED_IMAGE_PATH in lib/blog/feed.ts.
const source = path.join(process.cwd(), 'public/images/profiles/eduardo-aparicio-cardenes-homepage-490px.webp');
const output = path.join(process.cwd(), 'public/generated/blog-feed/eduardo-aparicio-cardenes-144.png');

const writeFeedImage = async () => {
  if (fs.existsSync(output) && fs.statSync(output).mtimeMs >= fs.statSync(source).mtimeMs) return;
  fs.mkdirSync(path.dirname(output), { recursive: true });
  await sharp(source).extract({ left: 112, top: 50, width: 265, height: 265 }).resize(144, 144).png().toFile(output);
};

module.exports = { writeFeedImage };
