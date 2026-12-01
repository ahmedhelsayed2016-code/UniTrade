import sharp from 'sharp';
import { fail } from '../services/market.js';
export async function decodeImages(values = []) {
  if (!Array.isArray(values) || values.length > 5) fail(400,'Upload up to five photos.');
  const results = [];
  for (const value of values) {
    if (typeof value !== 'string' || value.length > 7_000_000) fail(400,'Each image must be at most 5 MB.');
    const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
    if (!match) fail(400,'Choose JPG, PNG or WebP images.');
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 5 * 1024 * 1024 || buffer.toString('base64') !== match[2]) fail(400,'Invalid image data.');
    try {
      const img = sharp(buffer, { limitInputPixels: 20_000_000 });
      if ((await img.metadata()).format !== match[1]) throw new Error();
      results.push(await img.autoOrient().resize(1200,1200,{ fit:'inside', withoutEnlargement:true }).webp({ quality:80 }).toBuffer());
    } catch { fail(400,'Invalid image or image too large.'); }
  }
  return results;
}
