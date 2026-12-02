/**
 * Rebuilds every brand asset in public/ from the masters in brand/.
 *
 *   brand/logo-master.png  book icon, transparent background, any size
 *   brand/hero-master.png  home-page hero background (sky on the left, building on the right)
 *
 * Run after replacing either master:   node scripts/build-brand-assets.js
 */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const root = path.join(__dirname, '..');
const p = (...parts) => path.join(root, ...parts);
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

async function cleanLogo(file) {
  // Background-removal tools leave faint haze around the shape and a body that is ~99% opaque.
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 24) data[i] = 0;
    else if (data[i] >= 248) data[i] = 255;
  }
  const trimmed = await sharp(data, { raw: info }).trim({ threshold: 1 }).png().toBuffer();
  const { width, height } = await sharp(trimmed).metadata();
  const side = Math.max(width, height);
  return sharp(trimmed).resize(side, side, { fit: 'contain', background: CLEAR }).png().toBuffer();
}

function writeIco(pngs, sizes, out) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = 6 + 16 * sizes.length;
  const dir = pngs.map((png, i) => {
    const e = Buffer.alloc(16);
    e[0] = sizes[i]; e[1] = sizes[i];
    e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6);
    e.writeUInt32LE(png.length, 8); e.writeUInt32LE(offset, 12);
    offset += png.length;
    return e;
  });
  const ico = Buffer.concat([header, ...dir, ...pngs]);
  for (const f of out) fs.writeFileSync(f, ico);
}

async function main() {
  const icon = await cleanLogo(p('brand/logo-master.png'));
  const square = (size, pad = 0) => sharp(icon)
    .resize(size - 2 * pad, size - 2 * pad, { fit: 'contain', background: CLEAR })
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: CLEAR });

  // Logo icon used in the UI (sharp up to ~96 CSS px on 2x screens)
  await square(192).webp({ quality: 88, alphaQuality: 90, effort: 6 }).toFile(p('public/logo-icon.webp'));

  // Favicons
  await square(192, 6).png({ compressionLevel: 9, palette: true }).toFile(p('public/favicon.png'));
  const touch = await square(180, 20).png().toBuffer();
  await sharp(touch).flatten({ background: '#FFFFFF' }).png({ compressionLevel: 9 }).toFile(p('public/apple-touch-icon.png'));
  const icoSizes = [16, 32, 48];
  const icoPngs = await Promise.all(icoSizes.map((s) => square(s).png().toBuffer()));
  writeIco(icoPngs, icoSizes, [p('public/favicon.ico'), p('src/app/favicon.ico')]);

  // Social preview, 1200x630
  const W = 1200, H = 630;
  const ogIcon = await square(200).png().toBuffer();
  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#F8FAFC"/>
    <rect y="${H - 14}" width="${W * 0.62}" height="14" fill="#2563EB"/>
    <rect x="${W * 0.62}" y="${H - 14}" width="${W * 0.14}" height="14" fill="#10B981"/>
    <rect x="${W * 0.76}" y="${H - 14}" width="${W * 0.24}" height="14" fill="#F59E0B"/>
    <text x="410" y="300" font-family="Plus Jakarta Sans, Segoe UI, Arial, sans-serif" font-size="104" font-weight="800" letter-spacing="-3">
      <tspan fill="#0F172A">Exam</tspan><tspan fill="#2563EB">Nation</tspan></text>
    <text x="${W / 2}" y="455" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="40" font-weight="700" letter-spacing="1" fill="#0F172A">Prepare. Practice. Prevail.</text>
    <text x="${W / 2}" y="510" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="500" fill="#475569">30 years of previous papers · real CBT mock tests · UPSC, KPSC, KEA, KSP</text>
  </svg>`;
  await sharp(Buffer.from(svg)).composite([{ input: ogIcon, left: 190, top: 150 }])
    .png({ compressionLevel: 9, palette: true }).toFile(p('public/og-image.png'));

  // Hero: full width for desktop, a narrower crop-friendly size for phones
  await sharp(p('brand/hero-master.png')).resize({ width: 1774, withoutEnlargement: true })
    .webp({ quality: 78, effort: 6 }).toFile(p('public/hero.webp'));
  await sharp(p('brand/hero-master.png')).resize({ width: 900 })
    .webp({ quality: 76, effort: 6 }).toFile(p('public/hero-900.webp'));

  for (const f of ['public/logo-icon.webp', 'public/favicon.png', 'public/apple-touch-icon.png', 'public/favicon.ico', 'public/og-image.png', 'public/hero.webp', 'public/hero-900.webp']) {
    console.log(`${f.padEnd(28)} ${(fs.statSync(p(f)).size / 1024).toFixed(1)} KB`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
