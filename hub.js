(() => {
  "use strict";
  const currencies = {
    copper: {name: "Kupfer", color: "#e5a181", floor: .055},
    silver: {name: "Silber", color: "#dce9f5", floor: .019},
    gold: {name: "Gold", color: "#ffd15a", floor: .006},
    gem: {name: "Gem", color: "#a7edff", floor: .002}
  };
  const scrolls = {
    vitality: {name: "Schriftrolle der Vitalität", detail: "+12 maximale Lebenspunkte", hp: 12, price: {copper: 55, silver: 3}},
    power: {name: "Schriftrolle der Stärke", detail: "+8 % verursachter Schaden", damage: 8, price: {copper: 65, silver: 6, gold: 2}},
    speed: {name: "Schriftrolle der Eile", detail: "+8 % Lauftempo", speed: .08, price: {silver: 10, gold: 4, gem: 1}}
  };
  const ids = Object.keys(currencies);
  const maxBalance = 999999;
  const amount = value => Number.isSafeInteger(value) ? Math.min(maxBalance, Math.max(0, value)) : 0;
  function restore(saved) {
    return {
      wallet: Object.fromEntries(ids.map(id => [id, amount(saved?.wallet?.[id])])),
      scrolls: Object.keys(scrolls).filter(id => Array.isArray(saved?.scrolls) && saved.scrolls.includes(id))
    };
  }
  function credit(account, id, quantity = 1) {
    const count = amount(quantity);
    if (!Object.hasOwn(currencies, id) || count === 0) return 0;
    const before = account.wallet[id];
    account.wallet[id] = amount(before + count);
    return account.wallet[id] - before;
  }
  function describe(values) {
    return ids.filter(id => values[id] !== undefined).map(id => `${values[id].toLocaleString("de-DE")} ${currencies[id].name}`).join(" · ");
  }
  function affordable(account, price) {
    return Object.entries(price).every(([id, value]) => account.wallet[id] >= value);
  }
  function pay(account, price) {
    if (!affordable(account, price)) return false;
    for (const [id, value] of Object.entries(price)) account.wallet[id] -= value;
    return true;
  }
  function buyScroll(account, id) {
    if (!Object.hasOwn(scrolls, id) || account.scrolls.includes(id) || !pay(account, scrolls[id].price)) return false;
    account.scrolls.push(id);
    return true;
  }
  function buffs(account) {
    const active = account.scrolls.map(id => scrolls[id]);
    return {
      hp: active.reduce((sum, scroll) => sum + (scroll.hp || 0), 0),
      damage: active.reduce((sum, scroll) => sum + (scroll.damage || 0), 0),
      speed: active.reduce((sum, scroll) => sum + (scroll.speed || 0), 0)
    };
  }
  function forgePrice(rank, tier) {
    if (rank < 3) return {copper: (rank + 1) * 8 * tier};
    if (rank < 6) return {copper: 8 * tier, silver: (rank - 1) * tier};
    if (rank < 9) return {silver: 2 * tier, gold: (rank - 4) * tier};
    return {gold: 2 * tier, gem: (rank - 8) * tier};
  }
  function roll(random, boss) {
    let chance = random();
    for (const id of [...ids].reverse()) {
      if (boss && id === "copper") return id;
      chance -= currencies[id].floor * (boss ? 10 : 1);
      if (chance < 0) return id;
    }
    return null;
  }
  const api = {currencies, scrolls, ids, restore, credit, describe, affordable, pay, buyScroll, buffs, forgePrice, roll};
  if (typeof module !== "undefined") module.exports = api;
  else window.FiestaHub = api;
})();
