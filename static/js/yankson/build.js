window.YanksonBuild = {
  "scope": "Reviewed source assets; runtime deployment commit is reported separately.",
  "baseCommit": "d0fe2e42875a8596fd4a415236bf70f677fcfc11",
  "sha256": {
    "boot.mjs": "7a0f347c03d95db6a11f3340ad4aaea07e420d7c21edf3020b4f63e36674ee93",
    "engine.js": "7e34037a0d2c797f9594d8a9cca8dcb43ca1e8f60336bac74da27dfdb1360279",
    "ui.js": "f9da7152fc125e59b2f02383cf14871d8d3d722c7698d755a8e36d5fbaae74c1",
    "practical.js": "d4fc83638f395f84da760f378ede1f52de6e11295d63cbbe6d0f99b35e4768ad",
    "speech.js": "ad9ac88fb5930d3c836e1dc2c904a929587908a812a7b3d0e26a96e33e0f8efd",
    "local-recognition.js": "165a0f25e45d30a94af41bc5bdf65889b7d5af9b2e03249c2b84ddc424e67e56",
    "evidence.js": "81b65a6c0e6fb54f8413eaab55629945a4d3739a2d1fa8e9632df9a6b4f00a9d",
    "teaching.mjs": "3c4c9638fbfba03b9497973e245769ffdf46a9652e2e6051cc2ac98c570603ea",
    "workbench.mjs": "29518a81ded308cc7dd91321b5f849f85f8b97f0fee8eeb2e4e134a88e122631",
    "microphone.mjs": "4368d970e77d009c2a4b012160a5d97394eb56fd6b4e3bdc1be3b3feb8e99beb",
    "devices.js": "b260381f0c850d0b0a9d4c881b957678118b8dc90f32eff518cf141e2812d3df",
    "experiments.mjs": "ffd1b26d2bc86fe3a9680adefc596357452c30da0d2b8ed0782f81661cdde1f1",
    "layout.mjs": "089e006686dbc16915c622ae99d7156af1151274a32938e1b896270412140c8c",
    "electrical.mjs": "12b7c5b4a7ba4ae0cd269faa0dbe3890d1733bd261e4d19cdc260619b61c8afd",
    "guide.mjs": "c61e00cd898af01b473b0509d3a7fd883cc9bc927e9aa2836d5adc26ba4228d1",
    "engine-stand.bundle.mjs": "92552819274ddfbbbfe1a9a5fa6b1f8677f5381636d49b00d26089239753e8db",
    "learning-guide.json": "fff0c3163b231f173f3bfabec0b65e2b3d7590d9df42ccebdffda76f0671b17e",
    "authenticated-starting-learning-guide.pdf": "525d9ddab6673d1ca9b07a6a42b2ad33519c73059c966914d250e2d64eab200f",
    "learning.mjs": "b9da391a9a070e81944c78b8e7fbdd2f93d4c9cca954874e3b110e53b4044d79",
    "signals.mjs": "cffb8e78611f255c74c5c52f8d744189ccc04293d57c65830a9dc67e346c6d7a",
    "signal-views.mjs": "0d59a27eaf18283b3f47226ac83307379ea6548bd8b6aadd450ce3e98a1d903f",
    "Engine-1NZ-bare.png": "abaa25c894f6726343a5ca47516e5860e9c2e1d1b3046ef406bb10c28060d55e"
  }
};
// Nested ES modules and guide data must use this release's content fingerprints too.
window.YanksonAssetURL = (name, base) => {
  const url = new URL(name, base);
  const hash = window.YanksonBuild.sha256[url.pathname.split('/').pop()];
  if (hash) url.searchParams.set('v', hash);
  return url.href;
};
