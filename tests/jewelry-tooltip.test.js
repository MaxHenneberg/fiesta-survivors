const {test}=require('node:test'),assert=require('node:assert/strict');
const forge=require('../forge'),balance=require('../balancing');
const lines=(p,cls,id='life_ring')=>forge.equipmentTooltip(p,cls,'jewelry',id);
test('set tooltip lists the real items and class-specific equipped states',()=>{
 const p=forge.fresh();forge.unlockAll(p);forge.toggleJewelry(p,'mage','life_ring');forge.toggleJewelry(p,'mage','power_ring');
 let rows=lines(p,'mage'),text=rows.map(row=>row[0]);assert(text.includes('[Schmuckset]'));assert(text.includes('Gabriels Silberring (angelegt)'));assert(text.includes('Gabriels Goldring (angelegt)'));assert(text.includes('Gabriels Halskette'));assert(text.includes('2 Teile (2/3 · aktiv)'));assert(text.includes('3 Teile (2/3 · nicht aktiv)'));assert(text.includes('Blitz: +2 Übersprünge'));assert.equal(rows.filter(row=>row[1]==='tip-set-worn').length,2);
 forge.toggleJewelry(p,'mage','life_amulet');const saved=forge.restore(JSON.parse(JSON.stringify(p)));rows=lines(saved,'mage');text=rows.map(row=>row[0]);assert(text.includes('3 Teile (3/3 · aktiv)'));assert.equal(rows.filter(row=>row[1]==='tip-set-worn').length,3);assert.equal(forge.jewelryStats(saved,'mage').lightningPulse,true);
 for(const [cls,trigger] of [['hunter','Mehrfachschuss'],['fighter','Dreifachschlag'],['cleric','Doppelschlag']]){for(const id of Object.keys(forge.jewelryItems()))forge.toggleJewelry(saved,cls,id);rows=lines(saved,cls);text=rows.map(row=>row[0]);assert(text.includes(trigger+': +2 Ziele'));assert.equal(rows.filter(row=>row[1]==='tip-set-worn').length,3);assert.equal(forge.jewelryStats(saved,cls).lightningPulse,true);}
});
