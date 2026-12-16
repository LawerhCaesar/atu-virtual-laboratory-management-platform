window.YanksonBuild = {
  "scope": "Reviewed source assets; runtime deployment commit is reported separately.",
  "baseCommit": "05d72ec5a4a626f35060b7ab0b334eed799b5b66",
  "sha256": {
    "boot.mjs": "7a0f347c03d95db6a11f3340ad4aaea07e420d7c21edf3020b4f63e36674ee93",
    "engine.js": "7e34037a0d2c797f9594d8a9cca8dcb43ca1e8f60336bac74da27dfdb1360279",
    "ui.js": "74388242bae3fde02588507bd1f77b883099cb42d6baf4f764ea31284f1ecd3e",
    "practical.js": "634d829fa472ca33faeec45ecfa18dcd98e7edcfb8a731dda1f725532f08e3f9",
    "speech.js": "07348d2e06b5415e9411e8ce6dd721cf591fb114e91e313f0789f54ae50bfc21",
    "local-recognition.js": "d71ec848b778106d60129fc0a6b4967932e2fe2b6156feb776ea54ce628ca273",
    "evidence.js": "81b65a6c0e6fb54f8413eaab55629945a4d3739a2d1fa8e9632df9a6b4f00a9d",
    "teaching.mjs": "0959ad8a6105027b71a56d47790e75c1326b198b81378a53befabfcd4122499d",
    "workbench.mjs": "f22102d2ceddb09df8a4b28eb8db72da2d775b08dbc44068e1a02a7eccd4a7d6",
    "microphone.mjs": "4368d970e77d009c2a4b012160a5d97394eb56fd6b4e3bdc1be3b3feb8e99beb",
    "devices.js": "b260381f0c850d0b0a9d4c881b957678118b8dc90f32eff518cf141e2812d3df",
    "experiments.mjs": "ffd1b26d2bc86fe3a9680adefc596357452c30da0d2b8ed0782f81661cdde1f1",
    "layout.mjs": "089e006686dbc16915c622ae99d7156af1151274a32938e1b896270412140c8c",
    "electrical.mjs": "12b7c5b4a7ba4ae0cd269faa0dbe3890d1733bd261e4d19cdc260619b61c8afd",
    "guide.mjs": "986f627ae0c5ae65eab6e919913279288471171076cfe41138f51e4403d86d5c",
    "engine-stand.bundle.mjs": "92552819274ddfbbbfe1a9a5fa6b1f8677f5381636d49b00d26089239753e8db",
    "learning-guide.json": "d8d367fd3c388d90150c0a8cfac1021cc98faf012b0d30b37688d8817676ba93",
    "authenticated-starting-learning-guide.pdf": "c16d7d46ac50cc387d01ef2d2e0ab675d0734bd3991dece7fdbbe378a35af1ec"
  }
};
// Nested ES modules and guide data must use this release's content fingerprints too.
window.YanksonAssetURL = (name, base) => {
  const url = new URL(name, base);
  const hash = window.YanksonBuild.sha256[url.pathname.split('/').pop()];
  if (hash) url.searchParams.set('v', hash);
  return url.href;
};
