const assert = require('node:assert/strict');

module.exports = async function verifyMinimap(page) {
  await page.locator('#selectMage').click();
  await page.locator('#start').click();
  await page.locator('#shadowSelect').click();
  await page.locator('#worldmapGo').click();
  await page.locator('#map:visible').waitFor();
  await page.evaluate(() => {
    const run = window.__testRun;
    run.enemies = [];
    run.spawnClock = 999;
    run.player.inv = 999;
  });
  await page.waitForFunction(() => {
    const pixels = document.querySelector('#map').getContext('2d').getImageData(0, 0, 138, 138).data;
    const black = pixels[0] === 0 && pixels[1] === 0 && pixels[2] === 0 && pixels[3] === 255;
    let player = false;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] > 200 && pixels[i + 1] > 150 && pixels[i + 2] < 220) player = true;
    }
    return black && player;
  });
  const initial = await page.locator('#map').evaluate(canvas => canvas.toDataURL());
  await page.evaluate(() => { window.__testRun.player.x += 5; });
  await page.waitForFunction(previous => document.querySelector('#map').toDataURL() !== previous, initial);
  assert.equal(await page.locator('.mini span').count(), 1);
  await page.locator('#pause').click();
  await page.getByRole('button', {name: 'Run beenden & Beute sichern'}).click();
};
