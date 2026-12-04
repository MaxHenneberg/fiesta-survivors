// Directory handles give desktop browsers direct access to the known files.
// A folder-input FileList remains supported on browsers without directory handles.
const FiestaImport = (() => {
  const missing = path => Error("Datei fehlt: " + path + ". Bitte den Fiesta-Sprachordner mit reschar und resmap auswählen.");

  function useDirectoryHandle(platform) {
    // On Windows the native handle API rejects the required RouCos03.ini.
    // The ordinary directory input accepts the selected game folder in one dialog.
    return !/^Win/i.test(platform.userAgentData?.platform || platform.platform || "");
  }

  function indexSelection(files, wanted) {
    const result = new Map();
    for (const file of files) {
      const relative = file.webkitRelativePath;
      const path = relative.slice(relative.indexOf("/") + 1).toLowerCase();
      if (wanted.has(path)) result.set(path, file);
    }
    return result;
  }

  async function readDirectory(root, paths, signal) {
    const directories = new Map([["", Promise.resolve(root)]]);
    const listings = new WeakMap();
    async function child(parent, name, dir) {
      const find = candidate => dir ? parent.getDirectoryHandle(candidate) : parent.getFileHandle(candidate);
      try {
        return await find(name);
      } catch (e) {
        if (e.name !== "NotFoundError") throw e;
        // Manifest case comes from the reference client. Only consult this
        // one directory if the installed spelling differs on a case-sensitive disk.
        if (!listings.has(parent)) listings.set(parent, (async () => {
          const names = new Map();
          for await (const key of parent.keys()) names.set(key.toLowerCase(), key);
          return names;
        })());
        const actual = (await listings.get(parent)).get(name.toLowerCase());
        if (actual === undefined) throw e;
        return find(actual);
      }
    }
    function directory(path) {
      const key = path.toLowerCase();
      if (!directories.has(key)) {
        const split = path.lastIndexOf("/");
        directories.set(key, directory(split < 0 ? "" : path.slice(0, split))
          .then(parent => child(parent, path.slice(split + 1), true)));
      }
      return directories.get(key);
    }
    const selected = new Map();
    let next = 0;
    async function lookup() {
      while (!signal.aborted && next < paths.length) {
        const path = paths[next++], split = path.lastIndexOf("/");
        try {
          const parent = await directory(path.slice(0, split));
          const handle = await child(parent, path.slice(split + 1), false);
          selected.set(path.toLowerCase(), await handle.getFile());
        } catch (e) {
          if (e.name !== "NotFoundError") throw e;
        }
      }
    }
    await Promise.all(Array.from({length: Math.min(8, paths.length)}, lookup));
    return selected;
  }

  async function selectFiles(selection, sources, media, signal) {
    const paths = [...new Set([...sources, ...Object.values(media)])];
    const files = selection.kind === "directory"
      ? await readDirectory(selection, paths, signal)
      : indexSelection(selection, new Set(paths.map(path => path.toLowerCase())));
    if (signal.aborted) throw signal.reason;
    for (const path of sources) if (!files.has(path.toLowerCase())) throw missing(path);
    return files;
  }

  function convert(group, sources, files, signal, progress, libraryId) {
    return new Promise((resolve, reject) => {
      const worker = new Worker("import-worker.js");
      const abort = () => { finish(); reject(signal.reason); };
      function finish() {
        worker.terminate();
        signal.removeEventListener("abort", abort);
      }
      signal.addEventListener("abort", abort, {once: true});
      worker.onerror = event => { finish(); reject(Error(event.message)); };
      worker.onmessage = ({data}) => {
        if (data.text) { progress(data.text, data.p); return; }
        finish();
        if (data.error) reject(Error(data.error));
        else resolve(data.converted);
      };
      worker.postMessage({group, sources, libraryId, files: sources.map(path => files.get(path.toLowerCase()))});
    });
  }

  async function convertGroups(manifest, files, signal, progress) {
    const paths = [...new Set([...manifest.world, ...manifest.game])];
    if (navigator.hardwareConcurrency < 2 || navigator.deviceMemory <= 2) {
      return convert("all", paths, files, signal, progress);
    }
    const fractions = {world: 6, game: 6};
    async function group(name) {
      const pack = await convert(name, manifest[name], files, signal, (text, p) => {
        fractions[name] = p;
        progress(text, (fractions.world + fractions.game) / 2);
      });
      fractions[name] = 95;
      return pack;
    }
    const [world, game] = await Promise.all([group("world"), group("game")]);
    return {...world, ...game, textures: {...world.textures, ...game.textures},
      sources: [...new Set([...world.sources, ...game.sources])].sort()};
  }
  return {useDirectoryHandle, selectFiles, convert, convertGroups};
})();
if (typeof module !== "undefined") module.exports = FiestaImport;
