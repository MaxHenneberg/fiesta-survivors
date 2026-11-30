const assert = require('node:assert/strict');

module.exports = async function verifySkillBar(page) {
  const bar = page.locator('#skillBar');
  assert.match(await bar.locator('.skill-bar-slot').first().evaluate(e=>getComputedStyle(e).backgroundImage), /^url\("data:image\/png/);
  assert.equal(await bar.locator('[role=listitem]').count(), 1);
  await page.evaluate(()=>{
    const run=window.__testRun;
    run.phase='paused';
    run.ranks.fire=1;
    run.ranks.ice=1;
    run.spellClocks.fire=1.1;
    run.spellClocks.ice=0;
  });
  await page.waitForFunction(()=>document.querySelectorAll('#skillBar [role=listitem]').length===3);
  assert.equal(await bar.locator('[aria-label^="Feuerblitz"] .skill-bar-time').textContent(), '2');
  assert.equal(await bar.locator('[aria-label^="Eisblitz"] .skill-bar-time').textContent(), '');
  await page.waitForTimeout(500);
  assert.equal(await bar.locator('[aria-label^="Feuerblitz"] .skill-bar-time').textContent(), '2');
  await page.evaluate(()=>{
    const run=window.__testRun;
    run.start(0,0,0,'hunter');
    run.phase='paused';
    run.ranks.hunter_aimed=1;
    run.spellClocks.hunter_aimed=1.1;
  });
  await page.waitForFunction(()=>document.querySelectorAll('#skillBar [role=listitem]').length===1 && document.querySelector('#skillBar [aria-label^="Gezielter Schuss"]'));
  assert.equal(await bar.locator('[aria-label^="Gezielter Schuss"] .skill-bar-time').textContent(), '2');
  await page.evaluate(()=>window.__testRun.start(0,0,0,'mage'));
};
