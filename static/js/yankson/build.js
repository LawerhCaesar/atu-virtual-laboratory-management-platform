window.YanksonBuild = {
  "scope": "Reviewed source assets; runtime deployment commit is reported separately.",
  "baseCommit": "d0fe2e42875a8596fd4a415236bf70f677fcfc11",
  "sha256": {
    "boot.mjs": "7a0f347c03d95db6a11f3340ad4aaea07e420d7c21edf3020b4f63e36674ee93",
    "engine.js": "5a8632e030d262efc5c85895ec2cf41eef70a68297c74bbd10da18dc2fb26de4",
    "ui.js": "f00cb7deb9ea692bda467fc69a2ba24b44ddbfc252f10f8df7219260e1e52600",
    "practical.js": "7c018bf542c579d30b06c130c980ace4974d0ea73afd66c7381b896dbfdfc335",
    "speech.js": "43e599ee50686a95f23ee1f2c3977937bdc826c4c56944a8cb63852f38693921",
    "local-recognition.js": "165a0f25e45d30a94af41bc5bdf65889b7d5af9b2e03249c2b84ddc424e67e56",
    "evidence.js": "61133e66093b95fc19c778ca07ed2c00e0e323f098d2c1fd6d17184a980133c6",
    "teaching.mjs": "815c72d99a428a6631c0d73d368eea224398ab5839605288c06c24ef0724f764",
    "workbench.mjs": "7a70f8f22e3aa6e8dd4c3a6c4111d03e4217df1e1ff4648e07b1209ecc15fc13",
    "microphone.mjs": "d8bd1393cf769523b28cab001014e840e709bbe14d8abf2f49b79a36ca5e2d23",
    "devices.js": "b260381f0c850d0b0a9d4c881b957678118b8dc90f32eff518cf141e2812d3df",
    "experiments.mjs": "a9cb2b6b2ed57d2ad3a698bd4aadd13f3eccb449e7d64f78012c38b2987b9fb2",
    "layout.mjs": "ada47d38063e08b91786fbf1fcc9242d5d2835430af31065829ce5ec6b44e5a5",
    "electrical.mjs": "12b7c5b4a7ba4ae0cd269faa0dbe3890d1733bd261e4d19cdc260619b61c8afd",
    "guide.mjs": "c61e00cd898af01b473b0509d3a7fd883cc9bc927e9aa2836d5adc26ba4228d1",
    "engine-stand.bundle.mjs": "92552819274ddfbbbfe1a9a5fa6b1f8677f5381636d49b00d26089239753e8db",
    "learning-guide.json": "fff0c3163b231f173f3bfabec0b65e2b3d7590d9df42ccebdffda76f0671b17e",
    "authenticated-starting-learning-guide.pdf": "525d9ddab6673d1ca9b07a6a42b2ad33519c73059c966914d250e2d64eab200f",
    "learning.mjs": "9395e9e6eaff2f86260d4b9c6bf121b2823050fc6b86f7d389f50d325269b4e6",
    "signals.mjs": "cffb8e78611f255c74c5c52f8d744189ccc04293d57c65830a9dc67e346c6d7a",
    "signal-views.mjs": "a7e308602d68799b781b1a0c75735b2286f8df00221648657258f37c8fa3b14c",
    "workspace.mjs": "22dfbdb896228346460fddc830b969533c1f44179f7753d26f9c2145d8ec3900",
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
