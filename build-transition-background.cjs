// One-time offline-tool setup (no plugin runtime dependencies):
//   npm install --prefix tools-local/offline-bake/npm --no-save --package-lock=false playwright@1.55.0 sharp@0.34.2
//   Set NODE_PATH to tools-local/offline-bake/npm/node_modules when running this script.
//   Set PLAYWRIGHT_BROWSERS_PATH to a workspace-local directory for both browser installation and generation.
//   node tools-local/offline-bake/npm/node_modules/playwright/cli.js install chromium --only-shell
//   The checked-in background was baked with BAKE_CHROMIUM_CHANNEL=msedge (Edge 158.0.4370.61).
//   The default bundled Chromium is for trying the script on other setups; identical bytes are not guaranteed across renderers.
// Generate: node build-transition-background.cjs
// Verify the existing asset without writing: node build-transition-background.cjs --check
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const { chromium } = require('playwright');
const sharp = require('sharp');

const output = path.join(__dirname, 'plugin/assets/transition-background.webp');

// Pixel reference: the original plugin/overlay.js makeMaterial, preserved verbatim.
// Only scene is exported, including its baked-in grain, not the live grain or particles.
function makeMaterial(){
  const scene=document.createElement('canvas');scene.width=1920;scene.height=960;
  const c=scene.getContext('2d');
  c.fillStyle='#59635e';c.fillRect(0,0,1920,960);
  c.save();c.filter='blur(17px)';
  c.fillStyle='#333d39';c.fillRect(70,40,340,740);c.fillStyle='#b2b7a6';c.fillRect(425,55,780,350);
  c.fillStyle='#7c8580';c.fillRect(1240,20,590,540);
  c.strokeStyle='#25302e';c.lineWidth=31;
  for(let y=180;y<790;y+=58){c.beginPath();c.moveTo(80,y+70);c.lineTo(410,y-95);c.stroke();}
  c.strokeStyle='#b5b5a4';c.lineWidth=11;c.beginPath();c.moveTo(1400,10);c.lineTo(1400,585);c.moveTo(1710,20);c.lineTo(1710,590);c.stroke();
  c.fillStyle='#384744';c.fillRect(280,405,1170,94);c.fillStyle='#262f31';c.fillRect(100,705,1650,255);
  c.strokeStyle='#3e332a';c.lineWidth=81;c.beginPath();c.moveTo(170,1030);c.lineTo(170,731);c.quadraticCurveTo(170,674,270,674);c.lineTo(1500,674);c.quadraticCurveTo(1660,674,1660,840);c.lineTo(1660,1020);c.stroke();
  c.strokeStyle='#aa773f';c.lineWidth=44;c.stroke();
  c.strokeStyle='#b0a084';c.lineWidth=10;c.beginPath();c.moveTo(170,720);c.lineTo(1460,720);c.stroke();
  c.restore();
  c.save();c.globalCompositeOperation='screen';
  for(const [x,y,rx,ry,color,alpha]of [[590,190,520,160,'#fffdf2',.95],[1710,210,280,355,'#fff2d5',1],[1390,90,180,390,'#f1d495',.6],[470,390,390,160,'#d2f0e9',.85],[1100,65,360,140,'#f9f1d8',.65],[1430,758,115,82,'#d6ebe4',.85]]){
    c.save();c.translate(x,y);c.scale(rx,ry);c.globalAlpha=alpha;
    const light=c.createRadialGradient(0,0,0,0,0,1);light.addColorStop(0,color);light.addColorStop(.3,color+'b8');light.addColorStop(1,color+'00');c.fillStyle=light;c.fillRect(-1,-1,2,2);c.restore();
  }
  c.filter='blur(22px)';c.fillStyle='#fffced';c.globalAlpha=.67;c.fillRect(450,92,630,35);c.fillRect(1730,85,56,330);c.restore();
  c.save();c.globalCompositeOperation='screen';c.filter='blur(8px)';c.globalAlpha=.6;c.fillStyle='#fff4d4';c.beginPath();c.moveTo(230,100);c.lineTo(600,44);c.lineTo(970,147);c.lineTo(720,183);c.lineTo(490,121);c.fill();
  c.globalAlpha=.48;c.fillStyle='#fff9e6';c.beginPath();c.moveTo(460,240);c.lineTo(1030,177);c.lineTo(1230,252);c.lineTo(985,279);c.lineTo(652,294);c.fill();
  c.filter='blur(3px)';c.globalAlpha=.5;c.fillStyle='#fffdf0';c.beginPath();c.moveTo(367,89);c.lineTo(632,74);c.lineTo(855,126);c.lineTo(667,136);c.fill();c.restore();
  c.save();c.filter='blur(12px)';c.strokeStyle='#1b272b99';c.lineWidth=18;for(let i=0;i<8;i++){c.beginPath();c.moveTo(92,190+i*49);c.lineTo(328,117+i*51);c.stroke();}c.restore();
  c.save();c.filter='blur(24px)';c.fillStyle='#1724256b';c.beginPath();c.moveTo(430,455);c.lineTo(1120,330);c.lineTo(1500,516);c.lineTo(940,629);c.fill();c.restore();
  const vignette=c.createRadialGradient(970,300,180,970,420,1120);vignette.addColorStop(0,'#0000');vignette.addColorStop(.65,'#070d1020');vignette.addColorStop(1,'#000b');c.fillStyle=vignette;c.fillRect(0,0,1920,960);
  const grain=document.createElement('canvas');grain.width=128;grain.height=128;const g=grain.getContext('2d'),pixels=g.createImageData(128,128);let seed=20261021;
  for(let i=0;i<pixels.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;const value=seed>>>24;pixels.data[i]=value;pixels.data[i+1]=value;pixels.data[i+2]=value;pixels.data[i+3]=95;}
  g.putImageData(pixels,0,0);c.globalAlpha=.18;c.fillStyle=c.createPattern(grain,'repeat');c.fillRect(0,0,1920,960);
  return {scene,grain};
}

async function renderAndVerify(browser) {
  const page = await browser.newPage();
  try {
    const { png, width, height, canvasDrawAndReadMs } = await page.evaluate(`(() => {
      const start = performance.now();
      const { scene } = (${makeMaterial.toString()})();
      const { width, height } = scene;
      globalThis.original = scene.getContext('2d').getImageData(0, 0, width, height);
      const canvasDrawAndReadMs = performance.now() - start;
      return { png: scene.toDataURL('image/png'), width, height, canvasDrawAndReadMs };
    })()`);
    if (width !== 1920 || height !== 960) throw new Error(`Unexpected Canvas size: ${width}×${height}`);

    const start = performance.now();
    const bytes = await sharp(Buffer.from(png.slice('data:image/png;base64,'.length), 'base64'))
      .webp({ lossless: true, effort: 6 }).toBuffer();
    const webpEncodeMs = performance.now() - start;

    const metrics = await page.evaluate(async (src) => {
      const { data: expected, width, height } = globalThis.original;
      const image = new Image();
      const start = performance.now();
      image.src = src;
      await image.decode();
      const webpDecodeMs = performance.now() - start;
      if (image.naturalWidth !== width || image.naturalHeight !== height) {
        throw new Error(`Unexpected WebP size: ${image.naturalWidth}×${image.naturalHeight}`);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      const { data: actual } = ctx.getImageData(0, 0, width, height);
      const webpDecodeDrawAndReadMs = performance.now() - start;

      for (let i = 0; i < expected.length; i++) {
        if (expected[i] === actual[i]) continue;
        const pixel = Math.floor(i / 4);
        throw new Error(`WebP differs at (${pixel % width}, ${Math.floor(pixel / width)}), RGBA channel ${i % 4}: ${actual[i]} !== ${expected[i]}`);
      }
      return { comparedRgbaBytes: expected.length, webpDecodeMs, webpDecodeDrawAndReadMs };
    }, `data:image/webp;base64,${bytes.toString('base64')}`);

    return { bytes, width, height, metrics: { canvasDrawAndReadMs, webpEncodeMs, ...metrics } };
  } finally {
    await page.close();
  }
}

async function main() {
  const args = process.argv.slice(2);
  const check = args.length === 1 && args[0] === '--check';
  if (args.length && !check) throw new Error('Usage: node build-transition-background.cjs [--check]');

  const browser = await chromium.launch({
    headless: true,
    channel: process.env.BAKE_CHROMIUM_CHANNEL,
    args: ['--disable-gpu', '--disable-accelerated-2d-canvas', '--force-color-profile=srgb'],
  });
  try {
    const first = await renderAndVerify(browser);
    const second = await renderAndVerify(browser);
    if (!first.bytes.equals(second.bytes)) throw new Error('Repeated renders did not produce identical WebP bytes');

    if (check) {
      if (!first.bytes.equals(await fs.readFile(output))) throw new Error('Existing asset differs from the regenerated WebP');
    } else {
      await fs.writeFile(output, first.bytes);
    }

    console.log(JSON.stringify({
      status: check ? 'verified' : 'generated',
      asset: 'plugin/assets/transition-background.webp',
      dimensions: `${first.width}×${first.height}`,
      bytes: first.bytes.length,
      sha256: createHash('sha256').update(first.bytes).digest('hex'),
      chromium: browser.version(),
      libwebp: sharp.versions.webp,
      runs: [first.metrics, second.metrics],
    }, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
