// One-time offline-tool setup (no plugin runtime dependencies):
//   npm install --prefix tools-local/offline-bake/npm --no-save --package-lock=false playwright@1.62.1 sharp@0.35.6
//   Set NODE_PATH to tools-local/offline-bake/npm/node_modules when running this script.
//   Set PLAYWRIGHT_BROWSERS_PATH to a workspace-local directory for both browser installation and generation.
//   node tools-local/offline-bake/npm/node_modules/playwright/cli.js install chromium --only-shell
//   The checked-in background was baked with BAKE_CHROMIUM_CHANNEL=msedge (Edge 159.0.4402.55).
//   The default bundled Chromium is for trying the script on other setups; identical bytes are not guaranteed across renderers.
// Generate: node build-transition-background.cjs
// Verify the existing asset without writing: node build-transition-background.cjs --check
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { chromium } = require('playwright');
const sharp = require('sharp');

const output = path.join(__dirname, 'plugin/assets/transition-background.webp');

// Keep only low-frequency light and architecture here. The overlay draws the sharp details separately.
function makeMaterial(){
  const scene=document.createElement('canvas');scene.width=1920;scene.height=960;
  const c=scene.getContext('2d');
  c.fillStyle='#59635e';c.fillRect(0,0,1920,960);
  c.save();c.filter='blur(26px)';
  c.fillStyle='#343434';c.fillRect(70,40,340,740);c.fillStyle='#bfbcb1';c.fillRect(425,55,780,350);
  c.fillStyle='#9c9e93';c.fillRect(1240,20,590,540);
  c.strokeStyle='#25302e';c.lineWidth=31;
  for(let y=180;y<790;y+=58){c.beginPath();c.moveTo(80,y+70);c.lineTo(410,y-95);c.stroke();}
  c.strokeStyle='#b5b5a4';c.lineWidth=11;c.beginPath();c.moveTo(1400,10);c.lineTo(1400,585);c.moveTo(1710,20);c.lineTo(1710,590);c.stroke();
  c.fillStyle='#6c6d64';c.fillRect(195,411,1430,127);c.fillStyle='#27262a';c.fillRect(90,698,1625,280);
  c.strokeStyle='#3e332a';c.lineWidth=81;c.beginPath();c.moveTo(170,1030);c.lineTo(170,731);c.quadraticCurveTo(170,674,270,674);c.lineTo(1500,674);c.quadraticCurveTo(1660,674,1660,840);c.lineTo(1660,1020);c.stroke();
  c.strokeStyle='#aa773f';c.lineWidth=36;c.stroke();
  c.strokeStyle='#b0a084';c.lineWidth=10;c.beginPath();c.moveTo(170,720);c.lineTo(1460,720);c.stroke();
  c.restore();
  c.save();c.filter='blur(28px)';
  c.fillStyle='#9ba098';c.fillRect(290,457,376,110);
  c.fillStyle='#31302e';c.fillRect(286,661,535,274);
  c.fillStyle='#92653688';c.fillRect(990,672,55,261);
  c.fillStyle='#10161e';c.fillRect(394,756,590,210);
  c.fillStyle='#9d6232';c.fillRect(1275,658,268,39);
  c.restore();
  c.save();c.globalCompositeOperation='screen';
  for(const [x,y,rx,ry,color,alpha]of [[660,97,740,235,'#fffdf2',.95],[1720,180,330,480,'#fff2d5',1],[1370,135,185,400,'#ffce58',.77],[470,390,390,160,'#d2f0e9',.85],[1100,65,360,140,'#f9f1d8',.65],[1406,755,116,84,'#d6ebe4',.85]]){
    c.save();c.translate(x,y);c.scale(rx,ry);c.globalAlpha=alpha;
    const light=c.createRadialGradient(0,0,0,0,0,1);light.addColorStop(0,color);light.addColorStop(.3,color+'b8');light.addColorStop(1,color+'00');c.fillStyle=light;c.fillRect(-1,-1,2,2);c.restore();
  }
  c.filter='blur(22px)';c.fillStyle='#fffced';c.globalAlpha=.75;c.fillRect(405,140,446,23);c.fillRect(1687,12,82,404);c.restore();
  c.save();c.globalCompositeOperation='screen';c.filter='blur(24px)';c.globalAlpha=.6;c.fillStyle='#fff4d4';c.beginPath();c.moveTo(230,100);c.lineTo(600,44);c.lineTo(970,147);c.lineTo(720,183);c.lineTo(490,121);c.fill();
  c.globalAlpha=.48;c.fillStyle='#fff9e6';c.beginPath();c.moveTo(460,240);c.lineTo(1030,177);c.lineTo(1230,252);c.lineTo(985,279);c.lineTo(652,294);c.fill();
  c.filter='blur(18px)';c.globalAlpha=.5;c.fillStyle='#fffdf0';c.beginPath();c.moveTo(367,89);c.lineTo(632,74);c.lineTo(855,126);c.lineTo(667,136);c.fill();c.restore();
  c.save();c.filter='blur(16px)';c.lineWidth=31;c.strokeStyle='#675f5045';
  c.beginPath();c.moveTo(534,-6);c.lineTo(1088,165);c.stroke();c.restore();
  c.save();c.filter='blur(20px)';c.strokeStyle='#1b272b99';c.lineWidth=18;for(let i=0;i<8;i++){c.beginPath();c.moveTo(92,190+i*49);c.lineTo(328,117+i*51);c.stroke();}c.restore();
  c.save();c.filter='blur(24px)';c.fillStyle='#27211b33';c.beginPath();c.moveTo(430,455);c.lineTo(1120,330);c.lineTo(1500,516);c.lineTo(940,629);c.fill();c.restore();
  const vignette=c.createRadialGradient(970,300,180,970,420,1120);vignette.addColorStop(0,'#0000');vignette.addColorStop(.65,'#070d1020');vignette.addColorStop(1,'#000b');c.fillStyle=vignette;c.fillRect(0,0,1920,960);
  return scene.toDataURL('image/png');
}

async function bake(browser) {
  const page = await browser.newPage();
  try {
    const png = await page.evaluate(makeMaterial);
    const bytes = Buffer.from(png.slice('data:image/png;base64,'.length), 'base64');
    return await sharp(bytes).resize(960, 480).webp({quality: 91, effort: 6}).toBuffer();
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
    const first = await bake(browser);
    const second = await bake(browser);
    if (!first.equals(second)) throw new Error('Repeated renders did not produce identical WebP bytes');

    if (check) {
      if (!first.equals(await fs.readFile(output))) throw new Error('Existing asset differs from the regenerated WebP');
    } else {
      await fs.writeFile(output, first);
    }

    console.log(JSON.stringify({
      status: check ? 'verified' : 'generated',
      asset: 'plugin/assets/transition-background.webp',
      dimensions: '960×480',
      bytes: first.length,
      sha256: createHash('sha256').update(first).digest('hex'),
      chromium: browser.version(),
      libwebp: sharp.versions.webp,
    }, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
