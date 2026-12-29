window.YanksonBuild = {
  "scope": "Reviewed source assets; runtime deployment commit is reported separately.",
  "baseCommit": "d0fe2e42875a8596fd4a415236bf70f677fcfc11",
  "sha256": {
    "boot.mjs": "7a0f347c03d95db6a11f3340ad4aaea07e420d7c21edf3020b4f63e36674ee93",
    "engine.js": "5a8632e030d262efc5c85895ec2cf41eef70a68297c74bbd10da18dc2fb26de4",
    "ui.js": "c70f13cda8ac2bd95dd06294801598ab516f76da441c73c1fb73c0be7c51d1ec",
    "practical.js": "5ed6195217679fa31cf4c9506f427f69387b52d1d29347b2eb08b1a465edd135",
    "speech.js": "43e599ee50686a95f23ee1f2c3977937bdc826c4c56944a8cb63852f38693921",
    "local-recognition.js": "165a0f25e45d30a94af41bc5bdf65889b7d5af9b2e03249c2b84ddc424e67e56",
    "evidence.js": "61133e66093b95fc19c778ca07ed2c00e0e323f098d2c1fd6d17184a980133c6",
    "teaching.mjs": "4e6b3aa86d0d32d98ff66bcdbf534aac0fdcebd08bd57e520645b5d6f44f427d",
    "workbench.mjs": "fe86bce68d0f84f61cf3caa39e4ad8b8debcf0f8b564a14a9f3fcd6b0e33e2ba",
    "microphone.mjs": "d8bd1393cf769523b28cab001014e840e709bbe14d8abf2f49b79a36ca5e2d23",
    "devices.js": "b260381f0c850d0b0a9d4c881b957678118b8dc90f32eff518cf141e2812d3df",
    "experiments.mjs": "a9cb2b6b2ed57d2ad3a698bd4aadd13f3eccb449e7d64f78012c38b2987b9fb2",
    "layout.mjs": "ada47d38063e08b91786fbf1fcc9242d5d2835430af31065829ce5ec6b44e5a5",
    "electrical.mjs": "12b7c5b4a7ba4ae0cd269faa0dbe3890d1733bd261e4d19cdc260619b61c8afd",
    "guide.mjs": "c61e00cd898af01b473b0509d3a7fd883cc9bc927e9aa2836d5adc26ba4228d1",
    "engine-stand.bundle.mjs": "92552819274ddfbbbfe1a9a5fa6b1f8677f5381636d49b00d26089239753e8db",
    "learning-guide.json": "fff0c3163b231f173f3bfabec0b65e2b3d7590d9df42ccebdffda76f0671b17e",
    "authenticated-starting-learning-guide.pdf": "525d9ddab6673d1ca9b07a6a42b2ad33519c73059c966914d250e2d64eab200f",
    "learning.mjs": "6b5370cbe61605c06421031c6ea21825158c44849ccac3459cac49ef2d5bbb64",
    "signals.mjs": "cffb8e78611f255c74c5c52f8d744189ccc04293d57c65830a9dc67e346c6d7a",
    "signal-views.mjs": "275d6454713bcdf57b1670023466de9c7ae423c7f1fd6a2f99674ffa801e37a5",
    "workspace.mjs": "cf84372b01beebbc6d90b00908b1b045e7a7f9467526d463e15ef0373e16c85d",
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
