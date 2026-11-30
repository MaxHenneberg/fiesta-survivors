const {test} = require("node:test");
const assert = require("node:assert/strict");
const {selectFiles, useDirectoryHandle} = require("../import-loader.js");
const manifest = require("../import-files.json");

test("manifest has unique, relative conversion inputs scoped to the responsible exporter", () => {
  assert.deepEqual(Object.keys(manifest).sort(), ["game", "world"]);
  for (const paths of Object.values(manifest)) {
    assert.equal(paths.length, new Set(paths.map(x => x.toLowerCase())).size);
    for (const path of paths) assert.match(path, /^res[^/]+\/(?!.*\.\.)[^\\]+$/);
  }
  assert(manifest.world.includes("resmap/field/Job1_Dn01/Job1_Dn01.nif"));
  assert(!manifest.world.includes("resmap/field/Job1_Dn01/Job1_Dn01.shmd"));
  assert(!manifest.world.includes("resmap/fieldTexture/white_02.dds"));
});

test("directory selection opens only known files, shares directory lookups, and tolerates case differences", async () => {
  const reads = [], opens = [], listings = [];
  function dir(name, entries) {
    function find(key) {
      if (!(key in entries)) throw new DOMException(key, "NotFoundError");
      return entries[key];
    }
    return {kind: "directory",
      async getDirectoryHandle(key) {opens.push(name + "/" + key); return find(key);},
      async getFileHandle(key) {find(key); return {getFile: async () => {reads.push(key); return entries[key];}};},
      async *keys() {listings.push(name); yield* Object.keys(entries);}
    };
  }
  const root = dir("root", {ResChar: dir("ResChar", {"Model.NIF": 1, "Hat.dds": 2, "unused.nif": 3}),
    unrelated: dir("unrelated", {})});
  const files = await selectFiles(root, ["reschar/model.nif", "reschar/Hat.dds"],
    {optional: "reschar/Sound.wav"}, new AbortController().signal);
  assert.deepEqual([...reads].sort(), ["Hat.dds", "Model.NIF"]);
  assert.deepEqual(opens, ["root/reschar", "root/ResChar"]);
  assert.deepEqual(listings, ["root", "ResChar"]);
  assert.equal(files.get("reschar/model.nif"), 1);
  assert.equal(files.size, 2);
  await assert.rejects(selectFiles(root, ["reschar/absent.nif"], {}, new AbortController().signal), /Datei fehlt: reschar\/absent.nif/);
});

test("folder input ignores unrelated files and preserves optional audio", async () => {
  const sample = ["De/ResChar/Model.NIF", "De/Audio/Sound.wav", "De/unrelated.nif"]
    .map(webkitRelativePath => ({webkitRelativePath}));
  const files = await selectFiles(sample, ["reschar/model.nif"], {sound: "audio/sound.wav"}, new AbortController().signal);
  assert.deepEqual([...files.values()], sample.slice(0, 2));
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(selectFiles(sample, ["reschar/model.nif"], {}, controller.signal), {name: "AbortError"});
});


test("Windows selects the classic directory dialog before requesting an INI file", () => {
  assert.equal(useDirectoryHandle({platform: "Win32"}), false);
  assert.equal(useDirectoryHandle({userAgentData: {platform: "Windows"}}), false);
  assert.equal(useDirectoryHandle({platform: "Linux x86_64"}), true);
});
