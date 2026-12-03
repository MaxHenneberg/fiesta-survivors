const assert = require("node:assert/strict");
const path = require("node:path");

module.exports = async function verifyForge(page, screenshots) {
  for (const [weapon, roll, expected, width] of [[0,.5,1,1100],[6,.99,7,1440],[6,.01,8,1440]]) {
    const material = weapon===0?"Elrue":"Xir";
    await page.evaluate(({weapon,material})=>{
      localStorage.setItem("fiesta-survivors.gear.v2",JSON.stringify({version:1,weapon,runs:1,materials:{[material]:2}}));
    },{weapon,material});
    await page.setViewportSize({width,height:800});
    await page.reload();await page.locator("#forgeOpen:visible").click();
    const chance=await page.evaluate(level=>FiestaBalance.player.enhancement.tiers[1].weapon.success_rate[level],weapon);
    assert.match(await page.locator("#forgeStats").innerText(),new RegExp(Math.round(chance*100)+" % Erfolg"));
    const board=page.locator("#forgeBoard");
    assert((await board.boundingBox()).width<=width);
    await page.locator("#forgeWeaponSlot").hover();
    assert(await page.locator("#weaponTooltip").isVisible());
    const damage=await page.evaluate(rank=>FiestaBalance.player.weapon_power.shortstaff+
      FiestaForge.bonus(rank,FiestaBalance.player.weapon_power.shortstaff),weapon);
    assert.equal(await page.locator("#tooltipDamage").innerText(),"Waffenschaden: "+damage);
    assert.equal(await page.locator("#tooltipBonus").innerText(),weapon?`Verstärkung: +${await page.evaluate(rank=>FiestaForge.bonus(rank,FiestaBalance.player.weapon_power.shortstaff),weapon)}`:"");
    await page.locator(".forgeSlot").nth(2).click();
    assert.equal(await page.locator(".forgeSlot").nth(2).getAttribute("aria-pressed"),"true");
    await page.evaluate(values=>{
      const original=Math.random;
      Math.random=()=>{
        const value=values.shift();
        if(!values.length)Math.random=original;
        return value;
      };
    },chance<1?[0,roll]:[roll]);
    await page.locator("#enhance").click();
    assert(await page.locator("#enhance").isDisabled());
    await page.waitForFunction(()=>["success","double"].includes(document.querySelector("#forgeBoard").dataset.phase));
    await page.waitForTimeout(300);
    await page.screenshot({path:path.join(screenshots,"forge-"+weapon+"-"+expected+".png")});
    await page.waitForFunction(()=>document.querySelector("#forgeBoard").dataset.phase==="complete");
    assert.equal(await page.locator("#forgeWeapon").innerText(),"Kurzstab +"+expected);
    const profile=await page.evaluate(()=>JSON.parse(localStorage.getItem("fiesta-survivors.gear.v2")));
    assert.equal(profile.materials[material],1);
    assert.equal(profile.weapon,expected);
    await page.keyboard.press("Escape");
    assert(await page.locator("#forge").isHidden());
    assert(await page.locator("#forgeOpen").evaluate(b=>b===document.activeElement));
  }
};
