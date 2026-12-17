window.YanksonBuild = {
  "scope": "Reviewed source assets; runtime deployment commit is reported separately.",
  "baseCommit": "05d72ec5a4a626f35060b7ab0b334eed799b5b66",
  "sha256": {
    "boot.mjs": "7a0f347c03d95db6a11f3340ad4aaea07e420d7c21edf3020b4f63e36674ee93",
    "engine.js": "7e34037a0d2c797f9594d8a9cca8dcb43ca1e8f60336bac74da27dfdb1360279",
    "ui.js": "74388242bae3fde02588507bd1f77b883099cb42d6baf4f764ea31284f1ecd3e",
    "practical.js": "1ac4bd9540f366ff70dd1113ae4337a388c0247e7bbb0eaf283ec85c799ae05e",
    "speech.js": "01bb3096bc097670c652a644df30b722160e0e026ab442f4cd7ffb50ff2e101e",
    "local-recognition.js": "165a0f25e45d30a94af41bc5bdf65889b7d5af9b2e03249c2b84ddc424e67e56",
    "evidence.js": "81b65a6c0e6fb54f8413eaab55629945a4d3739a2d1fa8e9632df9a6b4f00a9d",
    "teaching.mjs": "0959ad8a6105027b71a56d47790e75c1326b198b81378a53befabfcd4122499d",
    "workbench.mjs": "29518a81ded308cc7dd91321b5f849f85f8b97f0fee8eeb2e4e134a88e122631",
    "microphone.mjs": "4368d970e77d009c2a4b012160a5d97394eb56fd6b4e3bdc1be3b3feb8e99beb",
    "devices.js": "b260381f0c850d0b0a9d4c881b957678118b8dc90f32eff518cf141e2812d3df",
    "experiments.mjs": "ffd1b26d2bc86fe3a9680adefc596357452c30da0d2b8ed0782f81661cdde1f1",
    "layout.mjs": "089e006686dbc16915c622ae99d7156af1151274a32938e1b896270412140c8c",
    "electrical.mjs": "12b7c5b4a7ba4ae0cd269faa0dbe3890d1733bd261e4d19cdc260619b61c8afd",
    "guide.mjs": "986f627ae0c5ae65eab6e919913279288471171076cfe41138f51e4403d86d5c",
    "engine-stand.bundle.mjs": "92552819274ddfbbbfe1a9a5fa6b1f8677f5381636d49b00d26089239753e8db",
    "learning-guide.json": "fff0c3163b231f173f3bfabec0b65e2b3d7590d9df42ccebdffda76f0671b17e",
    "authenticated-starting-learning-guide.pdf": "525d9ddab6673d1ca9b07a6a42b2ad33519c73059c966914d250e2d64eab200f"
  }
};
// Nested ES modules and guide data must use this release's content fingerprints too.
window.YanksonAssetURL = (name, base) => {
  const url = new URL(name, base);
  const hash = window.YanksonBuild.sha256[url.pathname.split('/').pop()];
  if (hash) url.searchParams.set('v', hash);
  return url.href;
};
