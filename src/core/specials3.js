// 特別なクラブの見た目（その 3・100 本）。形は tools/bake/specials3.mjs、書き方は specials2.js と同じ（'形 材質 色 a の色 b の色 つや'）
//  I / W / P(id, 表示名, メインの色, もようの色, グリップの色, 並び)。シャフトは白とメインの色のしま
export function more({ iron, wood, putter, EYE, CH }) {
  const C = (m, s, g) => ({ main: ['メイン', m], sub: ['もよう', s], grip: ['グリップ', g] }), eye = `eye p ${EYE}`, ku = 'kuchi p #5a2a30 - - 0.3', no = 'nose p #3a2630 - - 0.12', K = [eye, CH];
  const I = (id, label, m, s, g, rows, sh = m) => iron(id, label, ['#ffffff', sh, 6], '#ffd166', C(m, s, g), rows), W = (id, label, m, s, g, rows, sh = m, fa) => wood(id, label, ['#ffffff', sh, 6], '#ffd166', C(m, s, g), rows, fa), P = (id, label, m, s, g, rows, sh = m) => putter(id, label, ['#ffffff', sh, 5], C(m, s, g), rows);
  // ── ドライバー ──
  W('ryusei', 'りゅうせいドライバー', '#2f56d8', '#ffd23c', '#1d2f7a', ['body p $main #ff8a2b $sub 0.16', 'hoshi p $sub - - 0.18', eye, 'kona g #fff2a8 - - 0.2'], '#2f56d8', '#ffe04a');
  W('racer', 'レーシングドライバー', '#e8262f', '#ffffff', '#23262f', ['body p $main $sub #1a2233 0.08', 'tire p #1f2128 #dfe3ea - 0.55', 'wing p #23262f $main - 0.2', 'met p $sub #1a2233 - 0.1'], '#e8262f', '#ffffff');
  W('raion', 'ライオンドライバー', '#f4b53c', '#fff0cc', '#8a4a16', ['body p $main $sub - 0.42', 'mane p #b85a1c #8f3f10 - 0.5', 'ear p $main #ffd9b0 - 0.42', eye, no, CH]);
  W('hayabusa', 'はやぶさドライバー', '#4d5f7c', '#f6f1e4', '#2c3a52', ['body p $main $sub #6b5a48 0.32', 'tsubasa p #33435e #5d7496 - 0.35', eye, 'beak p #f5b52c #3a3f4c - 0.25', 'ashi p #f5b52c - - 0.35']);
  W('hikouki', 'ひこうきドライバー', '#f7fafe', '#2f8fe0', '#1f5fa8', ['body p $main #1f3350 #d5dde8 0.1', 'tsubasa p #e3e9f2 $sub - 0.18', 'engine p $sub #2a303c - 0.18'], '#2f8fe0', '#2f8fe0');
  W('zou', 'ぞうドライバー', '#8fa3bd', '#f3c4cf', '#5a6d88', ['body p $main #ffffff #ffffff 0.45', 'ear p $main $sub - 0.45', 'tail p $main #71859f - 0.45', 'kiba p #fffaf0 - - 0.2', eye, CH]);
  W('kikyu', 'ききゅうドライバー', '#ff5f6a', '#fff3d0', '#b8323e', ['body p $main $sub #ffc93c 0.28', 'kago p #b9803e #8a5a26 - 0.6', 'nawa p #7a5a34 - - 0.6']);
  W('kaizoku', 'かいぞくせんドライバー', '#9a5a2c', '#ffcf5a', '#4a2a16', ['body p $main #6e3d1b $sub 0.4', 'hobashira p #5a3a20 - - 0.4', 'ho c #fff8e6 #2a2d3a - 0.7', 'hata c #23262f - - 0.6'], '#d8323c');
  W('takara', 'たからばこドライバー', '#a3552a', '#ffcf3a', '#6b2f16', ['body p $main $sub #6e3517 0.35', 'kana m $sub #5a3a14 - 0.2', 'hoseki p #ff4f6d #ffd23c #4fd0ff 0.06'], '#ffcf3a');
  W('kujaku', 'くじゃくドライバー', '#1f7fd0', '#24b89a', '#155a96', ['body p $main - - 0.2', 'hane p $sub #ffd23c #2340b8 0.25', eye, 'beak p $main #ffb52c - 0.25'], '#24b89a');
  W('unicorn', 'ユニコーンドライバー', '#ffffff', '#ff9ecb', '#b07fe0', ['body p $main #ffe3ee - 0.3', 'ear p $main $sub - 0.35', 'tsuno m #ffd86a #ffb0d8 - 0.2', 'mane p $sub #8fdcff #c9a8ff 0.3', eye, CH], '#ff9ecb', '#ff9ecb');
  W('mogura', 'もぐらドライバー', '#7a5a4c', '#ffb9a8', '#4d362d', ['body p $main $sub - 0.55', 'te p $sub #fffaf0 - 0.4', 'met p #ffc62b - - 0.18', 'light g #fff6c0 - - 0.1', eye, 'nose p #ff7f8f - - 0.2', CH], '#ffc62b');
  // ── 3番ウッド ──
  W('cheetah', 'チーターウッド', '#f6b94a', '#4a2c18', '#8a5a1c', ['body p $main #fff4dc $sub 0.38', 'ear p $main #ffe0b8 - 0.4', 'tail p $main $sub - 0.4', eye, no, CH]);
  W('risu', 'りすウッド', '#d07a35', '#fff0d8', '#7d4218', ['body p $main $sub #7a3d16 0.42', 'ear p $main #ffd9b0 - 0.42', 'tail p $main #8f4a1c - 0.55', eye, no, CH, 'mi p #a8662c #6e3f1a - 0.25']);
  W('kitsune', 'きつねウッド', '#f08a2c', '#fffaf0', '#8f4412', ['body p $main $sub #3a2a26 0.4', 'ear p $main #ffe3cc #3a2a26 0.4', 'tail p $main $sub - 0.5', eye, no, CH]);
  W('tanuki', 'たぬきウッド', '#a9825c', '#f3e2c4', '#5e452e', ['body p $main $sub #4a3424 0.48', 'ear p #6e4f36 #e3c4a0 - 0.5', 'tail p $main #4a3424 - 0.52', eye, no, CH, 'ha p #4cae4a - - 0.3'], '#4cae4a');
  W('kangaru', 'カンガルーウッド', '#cf8a55', '#ffe9cf', '#83502a', ['body p $main $sub - 0.45', 'ear p $main #ffc9b8 - 0.45', 'tail p $main - - 0.45', 'glove p #e8262f #ffffff - 0.14', eye, no, CH], '#e8262f');
  W('fukuro', 'ふくろうウッド', '#8c6a48', '#fff0d2', '#4e3822', ['body p $main $sub #6a4c30 0.5', 'ear p #6a4c30 - - 0.5', 'tsubasa p #7a5a3a #a98a62 - 0.5', eye, 'beak p #ffb52c - - 0.25', 'hon p #3f6fd0 #fff8e6 - 0.35'], '#3f6fd0');
  W('tonakai', 'トナカイウッド', '#a8693c', '#f7e3c8', '#5f3718', ['body p $main $sub - 0.45', 'ear p $main #ffd0b8 - 0.45', 'tsuno p #e3c290 - - 0.4', 'mafura c #2f9e4a #ffffff - 0.7', eye, 'nose p #f0302f - - 0.08', CH], '#2f9e4a');
  W('kuma', 'くまウッド', '#a86a3a', '#f3d8ae', '#5f3a1c', ['body p $main $sub - 0.5', 'ear p $main $sub - 0.5', eye, no, CH, 'tsubo p #d9793a #ffc62b - 0.2'], '#ffc62b');
  W('kabocha', 'かぼちゃウッド', '#ff8f1f', '#ffe04a', '#4f7d2c', ['body p $main $sub #d96a10 0.22', 'heta p #4f9a3c - - 0.4', 'tsuru p #6fbf4a - - 0.35']);
  // ── 5番ウッド ──
  W('inoshishi', 'いのししウッド', '#8a5a3c', '#5e3a24', '#4a2c1a', ['body p $main - $sub 0.5', 'ear p $main #e8b8a0 - 0.5', 'tategami p $sub - - 0.6', 'hana p #f0a890 #5e3a24 - 0.3', 'kiba p #fffaf0 - - 0.15', eye, CH]);
  W('iruka', 'いるかウッド', '#4c9fe0', '#f4fbff', '#2a6cab', ['body p $main $sub - 0.12', eye, 'awa p #d9f4ff - - 0.05', 'ball p #ffffff #ff5f6a - 0.2']);
  W('panda', 'パンダウッド', '#ffffff', '#23262f', '#3f9e4c', ['body p $main $sub - 0.45', 'ear p $sub - - 0.5', 'eye p #0c0f18 #ffffff - 0.05', no, CH, 'sasa p #4cae4a - - 0.35'], '#3f9e4c');
  W('hitsuji', 'ひつじウッド', '#fffdf6', '#f6d3b8', '#8fb8e0', ['body p $sub $main - 0.65', 'ke p $main - - 0.65', 'ear p $sub - - 0.5', eye, no, CH], '#8fb8e0');
  W('koala', 'コアラウッド', '#a3adbd', '#f7f3ee', '#6a7488', ['body p $main $sub - 0.52', 'ear p $main #ffd5dc - 0.52', 'hana p #2f3340 #8a92a6 - 0.15', eye, CH, 'ha p #5cb84a - - 0.35'], '#5cb84a');
  W('hamu', 'ハムスターウッド', '#f2b264', '#ffffff', '#c4762c', ['body p $main $sub - 0.5', 'ear p $main #ffc4b8 - 0.5', eye, 'nose p #ff8f9c - - 0.2', CH, 'tane p #2f3038 #ffc9b0 #ffffff 0.35']);
  W('tsubame', 'つばめウッド', '#27408f', '#ffffff', '#1a2a62', ['body p $main $sub #e0503a 0.22', 'tsubasa p #1d3178 - - 0.24', 'tail p $main - - 0.24', 'oba p #1d3178 - - 0.24', eye, 'beak p #2a2d3a - - 0.3']);
  W('buta', 'ちょきんばこウッド', '#ff9fb4', '#7a2f44', '#d9607c', ['body p $main $sub - 0.12', 'ear p $main #ff7f9c - 0.14', 'hana p #ff85a0 #a8405c - 0.14', eye, CH, 'coin m #ffcf3a #c98a1c - 0.18']);
  // ── 4番ユーティリティ ──
  W('kirin', 'きりんユーティリティ', '#ffd766', '#b56a2a', '#8a4f1c', ['body p $main #fff3d6 $sub 0.42', 'ear p $main #ffe3c0 - 0.42', 'tsuno p $sub - - 0.42', eye]);
  W('azarashi', 'あざらしユーティリティ', '#f2f6fb', '#9fb0c4', '#5f8fc0', ['body p $main $sub - 0.35', 'hire p $main - - 0.35', 'hige p #4a5468 - - 0.4', eye, no, CH], '#5f8fc0');
  W('wani', 'わにユーティリティ', '#55b04a', '#fff0b8', '#2f7a34', ['body p $main $sub #3c8a38 0.35', 'sebire p #ffb52c - - 0.35', 'ha p #ffffff - - 0.12', 'eye p #ffd23c #1b2338 - 0.08']);
  W('nasu', 'なすユーティリティ', '#5a2f96', '#c9a8ff', '#3f8f3c', ['body p $main $sub - 0.08', 'heta p #4f9a48 - - 0.4', 'eye p #ffffff #1b2338 - 0.08', CH]);
  W('morokoshi', 'とうもろこしユーティリティ', '#ffd22e', '#fff6d0', '#4f9a3c', ['body p $main $sub - 0.18', 'kawa p #6fbf4a #4f9a3c - 0.45', 'hige p #d99a4a - - 0.55', eye]);
  W('sensuikan', 'せんすいかんユーティリティ', '#ffc62b', '#e8502c', '#c23a1c', ['body p $main $sub $sub 0.16', 'mado m #dfe3ea #2f7fb8 #ffffff 0.16', 'periscope m #aab4c4 #23466e - 0.24', 'screw m $sub - - 0.24']);
  W('bulldozer', 'ブルドーザーユーティリティ', '#ffb81f', '#2a3546', '#23262f', ['body p $main $sub #3a4152 0.2', 'kyata p #2a2d36 #8a93a3 #dfe3ea 0.5', 'blade m #c3cad6 - - 0.3', 'entotsu p #ffb81f #3a4152 - 0.3']);
  W('ahiru', 'あひるユーティリティ', '#fffdf4', '#ff9a2b', '#3f8fe0', ['body p $main - - 0.4', 'hane p #f1eee0 - - 0.42', 'beak p $sub #c96a10 - 0.25', eye, CH, 'boshi p #f6dc8c #3f8fe0 - 0.55'], '#3f8fe0');
  W('daruma', 'だるまユーティリティ', '#e02a2a', '#fff3dc', '#a01c1c', ['body p $main $sub #ffcf3a 0.16', eye, 'mayu p #23232b - - 0.3', 'kuchi p #c4242c - - 0.3'], '#e02a2a');
  // ── 5番ユーティリティ ──
  W('inu', 'こいぬユーティリティ', '#d99a5a', '#fffaf0', '#c4332e', ['body p $main $sub - 0.45', 'ear p #9a6030 - - 0.48', 'tail p $main - - 0.45', 'hone p #fffdf4 - - 0.3', 'kubiwa p #e8332e - - 0.25', eye, no, CH], '#e8332e');
  W('kuroneko', 'くろねこユーティリティ', '#2a2c38', '#f6f3ee', '#d8324a', ['body p $main $sub - 0.4', 'ear p $main #ff9dab - 0.4', 'tail p $main - - 0.4', 'eye p #ffd83c #14161f - 0.06', 'nose p #ff9dab - - 0.2', CH, 'ribbon c #e8324a - - 0.5', 'suzu m #ffcf3a #8a5a14 - 0.18'], '#e8324a');
  W('momo', 'ももユーティリティ', '#ff9fae', '#f06f86', '#e0607c', ['body p $main $sub #ffc9b0 0.5', 'ha p #5cb84a #8fdc6a - 0.35', eye, CH]);
  W('yakiimo', 'やきいもユーティリティ', '#8c3a5a', '#ffd257', '#5a2238', ['body p $main $sub #5e2238 0.55', 'kami c #e8dcc4 #cfa878 - 0.75', eye, 'yuge p #f4f6fa - - 0.6']);
  W('kani', 'かにユーティリティ', '#f0502f', '#ffe3cc', '#b02f18', ['body p $main $sub #ff8a5f 0.22', 'hasami p $main #ffe3cc - 0.22', 'ashi p #d9401f - - 0.28', 'jiku p $main - - 0.25', 'eye p #ffffff #1b2338 - 0.06']);
  W('basu', 'まちのバスユーティリティ', '#2fa07a', '#ffffff', '#1d6b50', ['body p $main #1f3346 $sub 0.12', 'tire p #1f2128 #dfe3ea - 0.5', 'light g #fff6c0 - - 0.1', 'kanban p #23262f #ffb52c - 0.3']);
  W('tobiuo', 'とびうおユーティリティ', '#3f7fc8', '#eef8ff', '#2a568f', ['body p $main $sub #2f64a6 0.14', 'hane p #a9e0ff #5fb0e8 - 0.12', 'sebire p #7fcaf4 - - 0.14', eye, 'shibuki p #d9f4ff - - 0.05']);
  W('kazaguruma', 'かざぐるまユーティリティ', '#ffffff', '#ff6f8f', '#3f9ad6', ['body p $main $sub - 0.25', 'hane1 p #ff5f7a - - 0.22', 'hane2 p #ffd23c - - 0.22', 'jiku p #3f9ad6 - - 0.2'], '#3f9ad6');
  // ── 5番アイアン ──
  I('shuriken', 'しゅりけんアイアン', '#4a5162', '#dfe6f2', '#2a2d3a', ['back m $main $sub #23262f 0.2', 'ring m #d8323c - - 0.25'], '#d8323c');
  I('hanabi', 'はなびアイアン', '#1c2358', '#ffd23c', '#3a3fa8', ['back p $main - - 0.3', 'hi1 g $sub - - 0.2', 'hi2 g #ff5f8f - - 0.2'], '#ff5f8f');
  I('guitar', 'ギターアイアン', '#e8963a', '#7a3f16', '#5a2f12', ['back p $main $sub #fff3d0 0.1', 'ana p #2a1810 - - 0.6', 'koma p #3a2214 - - 0.3', 'gen m #f1f3f7 - - 0.15']);
  I('shizuku', 'しずくアイアン', '#4fb4f2', '#e6f8ff', '#2f7fc0', ['back p $main $sub - 0.05', ...K, ku]);
  I('take', 'たけアイアン', '#6cbf4e', '#3f8f34', '#2f6b2a', ['back p $main #a9dc7a $sub 0.2', 'ha p #3f9e3c - - 0.35']);
  I('medal', 'きんメダルアイアン', '#2f6fe0', '#ffffff', '#c4242c', ['back p #e8a51c $main $sub 0.4', 'men m #ffcf3a #b87a1e - 0.18', 'star m #fff0a8 - - 0.16'], '#ffcf3a');
  // ── 6番アイアン ──
  I('tokei', 'めざましどけいアイアン', '#ff5f6a', '#fffdf4', '#b8323e', ['back p $main #dfe3ea - 0.16', 'ban p $sub #5a6172 #23262f 0.25', 'hari p #23262f - - 0.25']);
  I('kasa', 'あまがさアイアン', '#3f8fe0', '#ffffff', '#c98a4a', ['back p $main #dfe3ea $sub 0.2', 'e p #c98a4a - - 0.35']);
  I('saboten', 'サボテンアイアン', '#4fae5a', '#3a8f48', '#d9793a', ['back p $main $sub - 0.4', 'hana p #ff7fb0 #ffe04a - 0.35', 'toge p #fff8d8 - - 0.4', ...K]);
  I('cookie', 'クッキーアイアン', '#dda35a', '#c4863c', '#7a4520', ['back p $main $sub - 0.65', 'chip p #5a2f1a - - 0.25']);
  I('hasu', 'はすのはアイアン', '#4fae5c', '#8fdc8a', '#e0709c', ['back p $main $sub #3a8f48 0.3', 'hana p #ff9fc4 - - 0.35', 'hana2 p #ffd0e2 #ffd23c - 0.35', 'tsuyu p #dff8ff - - 0.04']);
  I('koma', 'こまアイアン', '#e0322e', '#ffd23c', '#2f8f4a', ['back p $main $sub #2f9e5a 0.12', 'jiku p #e6b87c - - 0.4']);
  // ── 7番アイアン ──
  I('hachinosu', 'はちのすアイアン', '#e8961f', '#ffd23c', '#4a2c18', ['back p $main $sub - 0.14', 'bee p #ffcf2e #2a2018 - 0.3', 'hane p #eaf8ff - - 0.08']);
  I('kagi', 'ひみつのかぎアイアン', '#ffcf5a', '#a86c1c', '#7a2f8a', ['back m $main $sub - 0.18', 'hoseki p #ff4f8f - - 0.06'], '#7a2f8a');
  I('ringo', 'りんごアイアン', '#e8303a', '#ffd0c8', '#8f1c24', ['back p $main $sub - 0.1', 'kuki p #7a4a24 - - 0.5', 'ha p #5cb84a - - 0.3', ...K, ku]);
  I('yotsuba', 'よつばアイアン', '#3fae54', '#a9e88f', '#2a7a3a', ['back p $main $sub - 0.25', 'tentou p #f0302f #23262f #23262f 0.12']);
  I('kurage', 'くらげアイアン', '#b9a0ff', '#e8defF', '#7a5cd0', ['back p $main #d6c6ff #ffffff 0.08', ...K]);
  I('sunadokei', 'すなどけいアイアン', '#d9f2fb', '#ffcf7a', '#8a5a2c', ['back p $main $sub - 0.06', 'waku p #a8703a - - 0.35', 'bou m #ffcf5a - - 0.2']);
  // ── 8番アイアン ──
  I('budou', 'ぶどうアイアン', '#7a3fb8', '#d9b8ff', '#4f8f3c', ['back p $main $sub - 0.1', 'ha p #5cb84a #3a8f3c - 0.4', 'tsuru p #8a5a2c - - 0.5']);
  I('pan', 'しょくパンアイアン', '#fff0cc', '#c9803a', '#8a4f1c', ['back p $main $sub - 0.55', ...K, ku]);
  I('yama', 'おやまアイアン', '#4f86c8', '#ffffff', '#2f5f96', ['back p $main $sub #7fb0e4 0.4', 'kumo p #ffffff - - 0.5', 'hi p #ff7a3a - - 0.3']);
  I('hyotan', 'ひょうたんアイアン', '#e6a64a', '#ffe9b8', '#c4242c', ['back p $main $sub - 0.12', 'himo c #d62f3a - - 0.6'], '#d62f3a');
  I('kumo', 'くもとにじアイアン', '#ffffff', '#9fd4ff', '#5fa8e8', ['back p $main - - 0.55', ...K, ku, 'niji p #ffd23c #ff6f8f #5fb8ff 0.25'], '#5fa8e8');
  I('obake', 'おばけアイアン', '#f4f2ff', '#ff7f9c', '#6a5ab0', ['back p $main - - 0.3', ...K, 'kuchi p #4a2a4c $sub - 0.3'], '#6a5ab0');
  // ── 9番アイアン ──
  I('medama', 'めだまやきアイアン', '#fffdf6', '#e8b87a', '#3a3f4c', ['back p $main $sub - 0.2', 'kimi p #ffb01f #ffe9a8 - 0.06'], '#ffb01f');
  I('macaron', 'マカロンアイアン', '#9fe0cc', '#fff6ea', '#4fae94', ['back p $main $sub #7fcab4 0.5', ...K]);
  I('hane', 'はねアイアン', '#f4faff', '#7fc0f0', '#4a7fb8', ['back p $main $sub #c3d6ea 0.4', 'jiku p #fffdf0 - - 0.3'], '#7fc0f0');
  I('tate', 'きしのたてアイアン', '#2f56b8', '#dfe3ea', '#23387a', ['back m $main $sub #e8edf6 0.2', 'star m #ffcf3a - - 0.18']);
  I('kinchaku', 'きんちゃくアイアン', '#d8324a', '#ffd9e0', '#8f1c30', ['back c $main #f06a7f $sub 0.6', 'himo c #ffcf3a - - 0.5', 'mon m #ffcf3a #8a5a14 - 0.2']);
  I('dango', 'さんしょくだんごアイアン', '#fffdf4', '#ffa9c0', '#5f9a4a', ['back p $main $sub #a3d27a 0.4', eye, CH, 'kushi p #e3c290 - - 0.5'], '#ffa9c0');
  I('nokogiri', 'のこぎりアイアン', '#c9d0dc', '#ffffff', '#a8622c', ['back m $main $sub #8a93a3 0.2', 'e p #c98a4a #a8662c - 0.4', 'neji m #dfe3ea - - 0.2'], '#c98a4a');
  // ── ピッチングウェッジ ──
  I('cheese', 'チーズウェッジ', '#ffd23c', '#eda81f', '#c97a14', ['back p $main $sub - 0.35']);
  I('melon', 'メロンウェッジ', '#8fd06a', '#eaf8d0', '#4f8f3c', ['back p $main $sub - 0.45', 'tsuru p #6a9a4a - - 0.5', 'ha p #4f9a3c - - 0.4']);
  I('ice', 'アイスクリームウェッジ', '#e8b06a', '#b8783a', '#ff8fb0', ['back p $main $sub - 0.55', 'dama p #ffc4d8 #ffffff - 0.4', 'cherry p #e02a3c #5c8f3c - 0.1'], '#ff8fb0');
  I('senbei', 'おせんべいウェッジ', '#d9924a', '#b06a2a', '#23322a', ['back p $main $sub - 0.5', 'nori p #1f2e26 #35493c - 0.45', ...K]);
  I('sasabune', 'ささぶねウェッジ', '#5cb84a', '#b8e88f', '#3f8f34', ['back p $main $sub #3f9238 0.35', 'obi p #ffe9b8 - - 0.4']);
  I('megane', 'むしめがねウェッジ', '#c9efff', '#ffffff', '#5a2f16', ['back p #dfe3ea $main $sub 0.04', 'waku m #ffcf5a - - 0.18', 'e p #8a4a24 #ffcf5a - 0.3'], '#8a4a24');
  I('ninjin', 'にんじんウェッジ', '#ff8426', '#d9600f', '#3f8f3c', ['back p $main $sub - 0.25', 'ha p #4fae48 - - 0.4', ...K, ku]);
  I('candy', 'キャンディウェッジ', '#ff6f9f', '#ffffff', '#4fc0d8', ['back p $main $sub #ffd0e0 0.06'], '#4fc0d8');
  // ── アプローチウェッジ ──
  I('choco', 'いたチョコウェッジ', '#6b3a20', '#4d2713', '#d8323c', ['back p $main #6b3a20 $sub 0.2', 'gin m #dfe3ea #d8323c - 0.22'], '#d8323c');
  I('purin', 'プリンウェッジ', '#ffdf7a', '#8a4414', '#c4762c', ['back p $main $sub - 0.12', ...K, ku, 'cream p #fffdf6 - - 0.4', 'cherry p #e02a3c #5c8f3c - 0.1']);
  I('yunomi', 'ゆのみウェッジ', '#f3f0e4', '#3f6fb0', '#2f5288', ['back p $main $sub #7a9a5a 0.2', 'ume p #ff7f9c #ffd23c - 0.3', 'yuge p #e8eef6 - - 0.6'], '#3f6fb0');
  I('hotcake', 'ホットケーキウェッジ', '#ffe3a0', '#c97a32', '#8a4f1c', ['back p $main $sub - 0.5', 'mitsu p #b8601a - - 0.06', 'butter p #fff3a0 - - 0.25']);
  I('kumade', 'くまでウェッジ', '#d9a35c', '#8a5a2c', '#c4242c', ['back p $main $sub - 0.45', 'fuku p #d8323c #ffcf3a - 0.25'], '#d8323c');
  I('gamaguchi', 'がまぐちウェッジ', '#3f7f6a', '#f3e2b8', '#2a5a4a', ['back c $main $sub - 0.6', 'kane m #ffcf3a - - 0.18']);
  // ── サンドウェッジ ──
  I('hitode', 'ひとでサンド', '#ff8a5f', '#ffd9c0', '#c9502f', ['back p $main $sub - 0.5', ...K, ku]);
  I('sunashiro', 'すなのおしろサンド', '#ecc98a', '#a87a3c', '#3f8fe0', ['back p $main $sub #d9b06c 0.75', 'hata p #dfe3ea #ff4f5e - 0.4', 'kai p #ffb7a0 - - 0.3'], '#3f8fe0');
  I('yadokari', 'やどかりサンド', '#f3d3a0', '#c97a4a', '#d9502f', ['back p $main $sub #f0704a 0.3', 'hasami p #f0704a - - 0.28', 'me p #f0704a - - 0.3', eye], '#f0704a');
  I('frypan', 'フライパンサンド', '#3a3f4c', '#23262f', '#1f2128', ['back m $main $sub - 0.3', 'shiro p #fffdf6 - - 0.25', 'kimi p #ffb01f #ffe9a8 - 0.06', 'e p #23262f - - 0.4'], '#ff7a3a');
  I('parasol', 'ビーチパラソルサンド', '#ff5f6a', '#fffaf0', '#3fb0c8', ['back c $main $sub #ffcf3a 0.5', 'tama p #ffcf3a - - 0.2'], '#3fb0c8');
  I('kakigori', 'かきごおりサンド', '#f4fbff', '#ff5f7a', '#4fb0e8', ['back p $sub $main #8fd6fa 0.3', 'fuchi p #ffffff - - 0.15', 'saji p #7fd0f4 - - 0.2', eye], '#4fb0e8');
  // ── パター ──
  P('jishaku', 'じしゃくパター', '#e8262f', '#dfe3ea', '#a01c24', ['body p $main $sub #2f56d8 0.16', 'kira g #ffe04a - - 0.2']);
  P('kisha', 'きかんしゃパター', '#2a3546', '#1a2233', '#c4242c', ['body p $main #ffe98a #ffe98a 0.2', 'entotsu m #d8a23c - - 0.22', 'tire p #23262f #d8323c - 0.3', 'light g #fff6c0 - - 0.1', 'kemuri p #f4f6fa - - 0.7'], '#d8323c');
  P('oshiro', 'おとぎのしろパター', '#fbf4f8', '#5a4a7a', '#8f6cd0', ['body p $main $sub #e6d8e4 0.5', 'yane p #6f8ff0 - - 0.25', 'hata p #ffcf3a - - 0.4'], '#8f6cd0');
}
