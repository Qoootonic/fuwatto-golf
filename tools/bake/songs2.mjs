// コースごとの曲（すべてオリジナル）。1 コースに 1 曲。道具（Song・伴奏・太鼓）は music.mjs から受け取る
//  譜面は「音名/長さ」。長さは 8 分音符いくつ分か。beat: 6 は 3 拍子（または 8 分の 6 拍子）
export function songs({ Song, lay, at, pad, comp, bass, drums, fill, spark, DR }) {
  // 8 小節ずつの部分を並べる。parts は使う和音の並び
  const join = (...p) => p.flat(), W3 = [[0, 0, 0], [2, 1, 1.3], [4, 0.85, 1.3]].slice(1), crash = (S, bars, v = 60) => bars.forEach((b) => S.n('dr', b * S.beat, DR.C, 2, v));
  return {
    // はなぞの: 花のワルツ
    hana() {
      const S = new Song({ bpm: 144, bars: 48, beat: 6 }), A = lay('D | Bm7 | Em7 | A7 | D | F#m7 | G A7 | D'), B = lay('G | A7 | F#m7 | Bm7 | Em7 | A7 | Dmaj7 | A7'), all = join(A, A, B, A, B, A), ch = at(all);
      S.inst('fl', 73, 92, 52, 60).inst('ob', 68, 80, 78, 60).inst('hp', 46, 92, 84, 60).inst('st', 48, 70, 64, 75).inst('pz', 45, 84, 40, 50).inst('bs', 32, 100, 64, 20).inst('gl', 9, 60, 90, 60).inst('dr', 'drum', 70, 64, 40);
      const a = 'F#5/2 A5/2 D6/2 | C#6/2 B5/4 | G5/2 B5/2 E6/2 | D6/2 C#6/4 | F#5/2 A5/2 D6/2 | E6/2 C#6/2 A5/2 | B5/2 D6/1 C#6/2 E6/1 | D6/4 r/2', b = 'B5/4 D6/2 | C#6/2 B5/2 A5/2 | A5/4 C#6/2 | B5/2 A5/2 F#5/2 | G5/2 A5/2 B5/2 | C#6/4 E6/2 | F#6/4 D6/2 | E6/2 D6/2 C#6/2';
      S.mel('fl', 0, a, 84, { grace: 1 }); S.mel('ob', 8, a, 84, { harm: 'fl', chords: ch }); S.mel('st', 16, b, 86); S.mel('fl', 24, a, 90, { harm: 'ob', chords: ch, grace: 1 }); S.mel('gl', 24, a, 56, { up: 12, leg: 0.6 }); S.mel('ob', 32, b, 86); S.mel('st', 32, b, 62, { up: -12 }); S.mel('st', 40, a, 84); S.mel('fl', 40, a, 90, { harm: 'ob', chords: ch });
      comp(S, 'pz', all, 0, W3, 62, { lo: 55, strum: 0 }); comp(S, 'hp', all, 0, [[0, 0.8, 5]], 56, { lo: 55, strum: 0.5 }); bass(S, 'bs', all, 0, 'waltz', 80); pad(S, 'st', join(A, B), 8, 38); spark(S, 'gl', A, 0, 44, 74); drums(S, 16, 32, { t: '..o.o.' }, 40); return S;
    },
    // しおかぜ: 南の島のスチールドラム
    umi() {
      const S = new Song({ bpm: 108, bars: 32 }), A = lay('G | Em7 | C | D7 | G | G | Am7 D7 | G'), B = lay('C | D7 | Bm7 | Em7 | C | G | Am7 | D7'), all = join(A, A, B, A), ch = at(all);
      S.inst('sd', 114, 96, 54, 55).inst('mb', 12, 82, 86, 45).inst('uk', 24, 88, 40, 30).inst('bs', 33, 104, 64, 14).inst('st', 89, 50, 64, 70).inst('pf', 75, 78, 72, 60).inst('dr', 'drum', 88, 64, 30);
      const a = 'D5/2 G5/1 B5/2 A5/1 G5/2 | B5/3 A5/1 G5/2 D5/2 | E5/2 G5/1 C6/2 B5/1 A5/2 | A5/5 F#5/1 A5/2 | D5/2 G5/1 B5/2 A5/1 G5/2 | B5/3 D6/3 B5/2 | C6/2 A5/1 G5/1 F#5/2 A5/2 | G5/6 r/2', b = 'E6/3 D6/1 C6/2 G5/2 | F#5/2 A5/1 D6/5 | D6/3 C6/1 B5/2 F#5/2 | G5/1 A5/1 B5/2 E6/4 | E6/2 D6/1 C6/2 A5/1 G5/2 | B5/3 D6/5 | C6/2 B5/1 A5/2 G5/1 E5/2 | F#5/2 A5/2 C6/2 D6/2';
      S.mel('sd', 0, a, 90); S.mel('sd', 8, a, 92, { harm: 'mb', chords: ch }); S.mel('pf', 16, b, 90, { grace: 1 }); S.mel('mb', 16, b, 64, { leg: 0.5 }); S.mel('sd', 24, a, 96, { harm: 'sd', chords: ch }); S.mel('mb', 24, a, 62, { up: 12, leg: 0.5 });
      comp(S, 'uk', all, 0, [[1, 0.8, 0.5], [2, 1, 0.6], [3, 0.7, 0.4], [5, 0.8, 0.5], [6, 1, 0.6], [7, 0.75, 0.4]], 64, { lo: 60, strum: 0.04, down: (t) => t % 2 === 1 }); bass(S, 'bs', all, 0, 'calypso', 90, 36); pad(S, 'st', join(A, B, A), 8, 38); spark(S, 'mb', A, 0, 54); spark(S, 'mb', B, 16, 54);
      drums(S, 0, 8, { K: 'x...x...', W: 'xoxoxoxo', c: '...x..xo' }, 58); drums(S, 8, 24, { K: 'x..xx..x', R: '..x...x.', W: 'xoxoxoxo', c: '...x..xo', l: '......,x' }, 60); crash(S, [16, 24]); return S;
    },
    // もみじ谷: 秋の夕ぐれ。ギターと木管
    momiji() {
      const S = new Song({ bpm: 88, bars: 32 }), A = lay('Am | Em7 | F | C | Dm7 | Am7 | F E7 | Am'), B = lay('F | G | C | Am7 | Dm7 | G | E7 | E7'), all = join(A, A, B, A), ch = at(all);
      S.inst('eh', 69, 92, 56, 60).inst('gt', 24, 92, 44, 40).inst('vl', 40, 74, 80, 65).inst('ac', 21, 58, 86, 55).inst('bs', 32, 98, 64, 20).inst('st', 49, 60, 64, 75).inst('dr', 'drum', 70, 64, 35).inst('cl', 71, 80, 70, 55);
      const a = 'A5/3 B5/1 C6/2 E6/2 | D6/3 B5/1 G5/4 | A5/2 C6/2 F5/2 A5/2 | G5/6 E5/2 | F5/2 A5/2 D6/2 C6/2 | B5/1 C6/1 A5/2 E5/4 | F5/2 A5/2 G#5/2 B5/2 | A5/6 r/2', b = 'C6/3 A5/1 F5/2 C6/2 | B5/3 D6/5 | E6/3 D6/1 C6/2 G5/2 | A5/6 E5/2 | F5/2 A5/2 C6/2 D6/2 | B5/3 A5/1 G5/4 | G#5/2 B5/2 D6/2 E6/2 | D6/2 B5/2 G#5/4';
      S.mel('eh', 0, a, 86, { grace: 1, up: -12 }); S.mel('vl', 8, a, 84); S.mel('cl', 8, a, 62, { up: -12 }); S.mel('cl', 16, b, 88); S.mel('ac', 16, b, 60, { harm: 'ac', chords: ch }); S.mel('vl', 24, a, 90, { harm: 'eh', chords: ch });
      comp(S, 'gt', all, 0, [[0, 0.9, 7]], 62, { lo: 48, strum: 1, n: 4 }); comp(S, 'gt', all, 0, [[4, 0.8, 3.6], [5.5, 0.6, 2]], 54, { lo: 57, strum: 0.5, n: 3 }); bass(S, 'bs', all, 0, 'two', 78, 33); pad(S, 'st', all.slice(8), 8, 44); drums(S, 8, 24, { K: 'o...o...', P: '..o...o.', W: ',,,,,,,,' }, 50); return S;
    },
    // さくら里: 琴と尺八。春のかすみ
    sakura() {
      const S = new Song({ bpm: 80, bars: 24 }), A = lay('D | Bm7 | G | A | D | F#m7 | G A | D'), B = lay('G | A | F#m7 | Bm7 | Em7 | G | A | A7'), all = join(A, B, A), ch = at(all);
      S.inst('kt', 107, 100, 48, 55).inst('sh', 77, 88, 74, 70).inst('st', 49, 64, 64, 80).inst('hp', 46, 78, 84, 65).inst('bs', 32, 92, 64, 24).inst('fl', 73, 74, 60, 65).inst('dr', 'drum', 60, 64, 60);
      const a = 'D5/2 E5/2 F#5/2 A5/2 | B5/3 A5/1 F#5/4 | B5/2 D6/2 B5/2 A5/2 | E5/6 r/2 | F#5/2 A5/2 B5/2 D6/2 | E6/3 D6/1 B5/2 A5/2 | B5/2 D6/2 A5/2 E5/2 | D5/6 r/2', b = 'D6/4 B5/2 D6/2 | E6/6 D6/1 B5/1 | A5/3 B5/1 A5/2 E5/2 | F#5/6 A5/2 | B5/2 E5/2 B5/2 D6/2 | D6/3 B5/1 A5/2 B5/2 | A5/3 B5/1 A5/2 E5/2 | E5/2 A5/2 B5/2 A5/2';
      S.mel('kt', 0, a, 92, { grace: 1, leg: 1.6 }); S.mel('sh', 8, b, 86, { grace: 1 }); S.mel('kt', 8, b, 56, { up: -12, leg: 1.4 }); S.mel('sh', 16, a, 88, { grace: 1 }); S.mel('fl', 16, a, 60, { up: 12 }); S.mel('kt', 16, a, 66, { up: -12, leg: 1.4 });
      comp(S, 'hp', all, 0, [[0, 0.9, 7], [4.5, 0.65, 3]], 54, { lo: 52, strum: 0.5 }); bass(S, 'bs', all, 0, 'long', 74); pad(S, 'st', all, 0, 42); spark(S, 'kt', A, 0, 46, 74); spark(S, 'kt', A, 16, 50, 74); drums(S, 8, 16, { t: 'o.......' }, 44); return S;
    },
    // たけのね古都: 三味線・尺八・太鼓。都節の音階
    take() {
      const S = new Song({ bpm: 92, bars: 32 }), A = lay('Am | Am | F | Esus | Am | F | Esus | Am'), B = lay('Dm | Am | F | Esus | Dm | Am | F | Esus'), all = join(A, A, B, A);
      S.inst('sm', 106, 98, 46, 45).inst('sh', 77, 96, 76, 70).inst('kt', 107, 92, 84, 55).inst('tk', 116, 96, 64, 60).inst('st', 48, 58, 64, 80).inst('bs', 32, 96, 64, 24).inst('dr', 'drum', 82, 64, 55);
      const a = 'E5/2 A5/1 B5/1 C6/2 B5/2 | A5/3 B5/1 A5/2 E5/2 | F5/2 A5/2 C6/2 A5/2 | B5/6 r/2 | C6/2 B5/1 A5/1 E6/2 C6/2 | A5/2 F5/2 A5/4 | B5/2 A5/1 F5/1 E5/4 | A5/6 r/2', b = 'D6/3 F6/1 E6/2 D6/2 | C6/3 B5/1 A5/4 | C6/2 A5/2 F5/2 A5/2 | B5/4 E5/4 | F5/2 A5/2 D6/2 F6/2 | E6/3 C6/1 A5/4 | A5/2 C6/2 F6/2 C6/2 | E6/3 D6/1 B5/4';
      S.mel('kt', 0, a, 92, { grace: 1, leg: 1.4 }); S.mel('sh', 8, a, 90, { grace: 1 }); S.mel('sm', 8, a, 72, { up: -12 }); S.mel('sh', 16, b, 92, { grace: 1 }); S.mel('sm', 24, a, 90); S.mel('sh', 24, a, 84, { grace: 1 });
      comp(S, 'sm', all.slice(0, 24), 0, [[0, 1, 0.8], [2, 0.7, 0.6], [3, 0.8, 0.6], [6, 0.8, 0.7]], 62, { lo: 50, n: 2, strum: 0.06 }); comp(S, 'kt', all.slice(8), 8, [[1, 0.8, 1], [5, 0.9, 1]], 54, { lo: 62, n: 3, strum: 0.12 }); bass(S, 'bs', all, 0, 'long', 78, 33); pad(S, 'st', all, 0, 36, 52);
      for (let i = 0; i < 32; i++) for (const [t, k, v] of i % 4 === 3 ? [[0, 41, 88], [4, 41, 70], [5, 41, 60], [6, 41, 78], [7, 41, 84]] : [[0, 41, 86], [3, 41, 58], [4, 41, 72]]) if (i > 3) S.n('tk', i * 8 + t, k, 1.5, v); drums(S, 0, 32, { w: '......o.' }, 56); drums(S, 24, 8, { w: '..o...oo' }, 54); return S;
    },
    // あかね砂漠: 口笛とギターの西部劇
    akane() {
      const S = new Song({ bpm: 104, bars: 32 }), A = lay('Em | Em | C | D | Em | G | C D | Em'), B = lay('C | G | D | Em | C | G | Am7 | B7'), all = join(A, A, B, A), ch = at(all);
      S.inst('wh', 78, 94, 60, 75).inst('tw', 27, 92, 40, 60).inst('gt', 25, 88, 82, 40).inst('hm', 22, 74, 76, 55).inst('bs', 32, 104, 64, 20).inst('st', 48, 62, 64, 75).inst('tp', 56, 76, 54, 60).inst('dr', 'drum', 88, 64, 45);
      const a = 'E5/3 G5/1 B5/4 | A5/1 G5/1 E5/6 | E5/2 G5/2 C6/2 B5/2 | A5/5 r/1 F#5/2 | B5/3 D6/1 E6/4 | D6/1 B5/1 G5/2 D5/4 | E5/2 G5/2 F#5/2 D5/2 | E5/6 r/2', b = 'G5/2 C6/2 E6/4 | D6/3 B5/1 G5/4 | F#5/2 A5/2 D6/4 | B5/3 G5/1 E5/4 | E6/3 D6/1 C6/2 G5/2 | B5/3 A5/1 G5/4 | A5/2 C6/2 E6/2 C6/2 | D#6/2 B5/2 F#5/2 B5/2';
      S.mel('wh', 0, a, 88, { grace: 1 }); S.mel('tw', 8, a, 92, { up: -12, leg: 1.1 }); S.mel('hm', 8, a, 60); S.mel('tp', 16, b, 86); S.mel('st', 16, b, 70, { up: -12 }); S.mel('wh', 24, a, 92, { grace: 1 }); S.mel('tw', 24, a, 78, { up: -12, leg: 1.1 });
      comp(S, 'gt', all, 0, [[0, 0.9, 0.8], [1.5, 0.6, 0.4], [2, 1, 0.8], [3.5, 0.6, 0.4], [4, 0.85, 0.8], [5.5, 0.6, 0.4], [6, 1, 0.8], [7.5, 0.6, 0.4]], 60, { lo: 52, strum: 0.04 }); bass(S, 'bs', all, 0, 'two', 88, 33); pad(S, 'st', join(A, B, A), 8, 42);
      drums(S, 0, 8, { w: 'x..xx..x' }, 50); drums(S, 8, 24, { K: 'x...x...', R: '..x...x.', w: 'x..xo..x', T: '..o...o.' }, 64); crash(S, [16, 24], 56); return S;
    },
    // こなゆき: チェレスタと鈴
    yuki() {
      const S = new Song({ bpm: 96, bars: 32 }), h = 'Fmaj7 | C/E | Dm7 | Am7 | Bbmaj7 | F/A | ', A = lay(h + 'Gm7 | C7'), A2 = lay(h + 'Gm7 C7 | F'), B = lay('Bbmaj7 | C7 | Am7 | Dm7 | Gm7 | C7 | F | C7'), all = join(A, A2, B, A2), ch = at(all);
      S.inst('ce', 8, 98, 54, 65).inst('mx', 10, 78, 84, 65).inst('st', 49, 68, 64, 80).inst('hp', 46, 82, 42, 60).inst('fl', 73, 82, 72, 65).inst('bs', 32, 92, 64, 24).inst('co', 52, 46, 64, 85).inst('dr', 'drum', 74, 64, 50);
      const a = 'C6/2 A5/2 F5/2 A5/2 | G5/2 C6/2 E6/4 | F6/2 E6/2 D6/2 A5/2 | C6/6 r/2 | D6/2 Bb5/2 F5/2 Bb5/2 | C6/2 A5/2 F5/4 |', a1 = a + 'G5/2 Bb5/2 D6/2 F6/2 | E6/5 r/3', a2 = a + 'G5/2 Bb5/2 E6/2 G5/2 | F5/6 r/2', b = 'D6/3 F6/1 D6/2 Bb5/2 | C6/2 E6/2 G5/4 | C6/3 E6/1 C6/2 A5/2 | D6/2 A5/2 F5/4 | Bb5/2 D6/2 G5/2 Bb5/2 | E6/2 D6/2 C6/2 Bb5/2 | A5/4 C6/4 | Bb5/2 G5/2 E5/2 G5/2';
      S.mel('ce', 0, a1, 90, { leg: 1.4 }); S.mel('ce', 8, a2, 90, { leg: 1.4, harm: 'mx', chords: ch }); S.mel('fl', 16, b, 86, { grace: 1 }); S.mel('mx', 16, b, 52); S.mel('st', 24, a2, 80); S.mel('ce', 24, a2, 92, { leg: 1.4, harm: 'fl', chords: ch });
      comp(S, 'hp', all, 0, [[0, 0.9, 6], [4, 0.75, 4]], 56, { lo: 53, strum: 0.5 }); bass(S, 'bs', all, 0, 'long', 76); pad(S, 'st', all.slice(0, 24), 0, 42); pad(S, 'co', all.slice(16), 16, 44, 60); drums(S, 8, 24, { T: 'xoxoxoxo', t: 'o.......' }, 36); drums(S, 16, 16, { K: 'o...o...' }, 50); return S;
    },
    // つきあかり: 夜の湖のジャズ
    tsuki() {
      const S = new Song({ bpm: 76, bars: 24, swing: 0.3 }), A = lay('Dm9 | G7 | Cmaj7 | Am7 | Dm9 | Fm6 | Em7 A7 | Dm7 G7'), B = lay('Fmaj7 | Em7 | Dm7 | Cmaj7 | Fm6 | Em7 A7 | Dm7 | G7'), all = join(A, B, A), ch = at(all);
      S.inst('vb', 11, 94, 54, 65).inst('pf', 0, 82, 80, 55).inst('ep', 4, 64, 46, 50, 30).inst('bs', 32, 106, 64, 18).inst('st', 89, 52, 64, 80).inst('sx', 66, 80, 70, 65).inst('dr', 'drum', 74, 64, 45);
      const a = 'E5/3 F5/1 A5/4 | B5/3 A5/1 F5/4 | G5/3 B5/1 E6/4 | C6/2 B5/2 G5/4 | F5/2 A5/2 C6/2 E6/2 | D6/3 C6/1 Ab5/4 | B5/2 G5/2 C#6/2 E6/2 | D6/4 B5/2 r/2', b = 'C6/3 E6/1 C6/2 A5/2 | B5/3 D6/1 B5/2 G5/2 | A5/3 C6/1 A5/2 F5/2 | G5/6 E5/2 | Ab5/2 C6/2 D6/4 | B5/2 D6/2 C#6/2 A5/2 | F5/2 A5/2 C6/2 D6/2 | B5/5 r/3';
      S.mel('vb', 0, a, 84, { leg: 1.2 }); S.mel('sx', 8, b, 80, { grace: 1, up: -12 }); S.mel('vb', 16, a, 88, { leg: 1.2, harm: 'pf', chords: ch }); comp(S, 'pf', all, 0, [[0, 0.9, 2.6], [3, 0.6, 3.6]], 50, { lo: 55, strum: 0.04 }); comp(S, 'ep', all, 0, [[4.99, 0.8, 2.6]], 46, { lo: 60, strum: 0.02 }); bass(S, 'bs', all, 0, 'walk', 78, 36); pad(S, 'st', all, 0, 40); drums(S, 0, 24, { Y: 'x.oxo.ox', P: '..x...x.', K: ',...,...' }, 42); return S;
    },
    // ほのお山: 太鼓と金管。もえる大地
    kazan() {
      const S = new Song({ bpm: 132, bars: 32 }), A = lay('Dm | Dm | Bb | C | Dm | F | Gm7 A7 | Dm'), B = lay('Bb | C | Am7 | Dm | Gm7 | Bb | A7 | A7'), all = join(A, A, B, A), ch = at(all);
      S.inst('hn', 60, 92, 54, 60).inst('br', 61, 84, 76, 50).inst('od', 29, 58, 38, 30).inst('st', 48, 78, 64, 65).inst('ts', 44, 56, 84, 60).inst('bs', 33, 108, 64, 12).inst('tk', 116, 100, 64, 55).inst('dr', 'drum', 96, 64, 35);
      const a = 'D5/2 D5/1 F5/1 A5/2 G5/1 F5/1 | A5/3 G5/1 F5/2 D5/2 | F5/2 Bb5/2 D6/2 Bb5/2 | C6/3 Bb5/1 G5/4 | D6/2 D6/1 C6/1 A5/2 F5/2 | A5/3 C6/1 F6/4 | D6/2 Bb5/2 C#6/2 E6/2 | D6/6 r/2', b = 'F6/3 D6/1 Bb5/4 | E6/3 C6/1 G5/4 | E6/3 C6/1 A5/4 | F5/2 A5/2 D6/4 | D6/2 C6/1 Bb5/1 G5/4 | D6/2 F6/2 D6/2 Bb5/2 | C#6/3 E6/1 A5/4 | E6/2 C#6/2 A5/2 G5/2';
      S.mel('hn', 0, a, 94, { up: -12 }); S.mel('br', 8, a, 92, { leg: 0.85, harm: 'hn', chords: ch }); S.mel('st', 16, b, 92, { harm: 'st', chords: ch }); S.mel('hn', 16, b, 76, { up: -12 }); S.mel('br', 24, a, 98, { leg: 0.85, harm: 'hn', chords: ch }); S.mel('st', 24, a, 74, { up: 12 });
      comp(S, 'od', all, 0, [[0, 1, 0.6], [1, 0.7, 0.4], [2, 0.8, 0.4], [3, 1, 0.8], [5, 0.7, 0.4], [6, 1, 0.8], [7, 0.7, 0.4]], 66, { lo: 45, n: 2, strum: 0 }); pad(S, 'ts', all, 0, 46, 60); bass(S, 'bs', all, 0, 'funk', 90, 36);
      for (let i = 0; i < 32; i++) for (const [t, k, v] of i % 4 === 3 ? [[0, 38, 96], [2, 38, 76], [3, 38, 84], [4, 43, 80], [5, 43, 84], [6, 38, 92], [7, 38, 98]] : [[0, 38, 96], [3, 38, 80], [6, 43, 76]]) S.n('tk', i * 8 + t, k, 1.2, v); drums(S, 8, 7, { K: 'x..x..x.', S: '..x...x.', H: 'xoxoxoxo' }, 70); fill(S, 15, 80); drums(S, 16, 7, { K: 'x...x...', S: '....x...', Y: 'xoxoxoxo' }, 70); fill(S, 23, 86); drums(S, 24, 8, { K: 'x..x..x.', S: '..x...x.', H: 'xoxoxoxo' }, 74); crash(S, [8, 16, 24], 78); return S;
    },
    // ── パターゴルフ ──
    // おかしの国: おもちゃの行進
    candy() {
      const S = new Song({ bpm: 126, bars: 32, swing: 0.2 }), A = lay('C | F | C | G7 | C | F | C G7 | C'), B = lay('F | C | D7 | G7 | F | C A7 | Dm7 | G7'), all = join(A, A, B, A), ch = at(all);
      S.inst('xy', 13, 92, 56, 40).inst('gl', 9, 74, 84, 55).inst('fg', 70, 88, 44, 40).inst('pz', 45, 92, 64, 45).inst('mx', 10, 84, 74, 55).inst('oc', 79, 80, 60, 50).inst('dr', 'drum', 82, 64, 30);
      const a = 'G5/1 E5/1 G5/1 C6/1 G5/2 E5/2 | A5/1 F5/1 A5/1 C6/1 A5/4 | G5/1 E5/1 G5/1 C6/1 E6/2 C6/2 | D6/2 B5/2 G5/4 | E6/1 D6/1 C6/1 G5/1 E5/2 G5/2 | A5/1 C6/1 F6/2 C6/2 A5/2 | G5/2 C6/2 B5/2 D6/2 | C6/2 r/2 C6/2 r/2', b = 'A5/2 C6/2 F6/2 C6/2 | G5/2 C6/2 E6/4 | F#5/2 A5/2 D6/2 C6/2 | B5/2 D6/2 G5/4 | A5/1 C6/1 F6/2 A5/2 C6/2 | G5/2 E6/2 C#6/2 A5/2 | D6/2 A5/2 F5/2 A5/2 | B5/1 A5/1 G5/1 A5/1 B5/2 D6/2';
      S.mel('xy', 0, a, 88, { leg: 0.6 }); S.mel('oc', 8, a, 84, { harm: 'xy', chords: ch }); S.mel('mx', 16, b, 88); S.mel('oc', 16, b, 56); S.mel('xy', 24, a, 92, { leg: 0.6, harm: 'gl', chords: ch }); S.mel('oc', 24, a, 74); comp(S, 'pz', all, 0, [[2, 1, 0.5], [6, 1, 0.5]], 72, { lo: 60, n: 3, strum: 0 }); bass(S, 'fg', all, 0, 'long', 84, 40); bass(S, 'pz', all, 0, 'two', 80, 38); spark(S, 'gl', A, 0, 52, 76); spark(S, 'gl', B, 16, 52, 76); drums(S, 0, 8, { w: 'x...o...', t: '..o...o.' }, 54); drums(S, 8, 24, { K: 'x...x...', S: '..,...,.', w: 'x.o.o.o.', t: '..o...o.' }, 56); return S;
    },
    // みなとのぼうけん: 船乗りのジグ（8 分の 6）
    port() {
      const S = new Song({ bpm: 168, bars: 48, beat: 6 }), A = lay('D | D | G | A7 | D | Bm7 | G A7 | D'), B = lay('G | D | Em7 | A7 | G | D | Em7 | A7'), all = join(A, A, B, A, B, A), ch = at(all);
      S.inst('ac', 21, 84, 54, 40).inst('fd', 110, 82, 78, 45).inst('wh', 72, 74, 66, 55).inst('gt', 25, 84, 42, 30).inst('bs', 32, 102, 64, 18).inst('dr', 'drum', 88, 64, 35);
      const a = 'F#5/2 A5/1 D6/2 A5/1 | B5/1 A5/1 F#5/1 D5/3 | G5/2 B5/1 D6/2 B5/1 | A5/3 C#6/2 E6/1 | D6/2 C#6/1 D6/2 A5/1 | B5/1 A5/1 F#5/1 B5/3 | G5/1 B5/1 D6/1 C#6/1 B5/1 A5/1 | D6/4 r/2', b = 'B5/2 D6/1 G6/3 | F#6/2 D6/1 A5/3 | G5/2 B5/1 E6/2 D6/1 | C#6/3 A5/3 | B5/2 D6/1 G6/2 D6/1 | F#6/1 E6/1 D6/1 A5/3 | E6/1 D6/1 B5/1 G5/2 B5/1 | C#6/2 B5/1 A5/3';
      S.mel('ac', 0, a, 88); S.mel('fd', 8, a, 86, { harm: 'ac', chords: ch }); S.mel('wh', 16, b, 82); S.mel('ac', 16, b, 70, { up: -12 }); S.mel('fd', 24, a, 90); S.mel('ac', 24, a, 78, { harm: 'ac', chords: ch }); S.mel('fd', 32, b, 86, { harm: 'wh', chords: ch }); S.mel('ac', 40, a, 90, { harm: 'fd', chords: ch }); S.mel('wh', 40, a, 72);
      comp(S, 'gt', all, 0, [[0, 1, 1.4], [2, 0.6, 0.6], [3, 0.95, 1.4], [5, 0.6, 0.6]], 66, { lo: 52, strum: 0.04 }); bass(S, 'bs', all, 0, 'jig', 88, 36); drums(S, 8, 40, { K: 'x..x..', T: 'o.xo.x', S: '..,..o' }, 60); crash(S, [16, 32], 56); return S;
    },
    // おばけやしき: ひょうきんなおばけのワルツ
    ghost() {
      const S = new Song({ bpm: 138, bars: 48, beat: 6 }), A = lay('Am | Am | F7 | E7 | Am | Bdim | E7 | Am'), B = lay('Dm | Am | Bdim | E7 | Dm | Am | F7 | E7'), all = join(A, A, B, A, B, A), ch = at(all);
      S.inst('fg', 70, 94, 50, 50).inst('cl', 71, 86, 74, 55).inst('ce', 8, 88, 84, 65).inst('oc', 78, 74, 62, 80).inst('pz', 45, 92, 42, 50).inst('or', 19, 46, 64, 80).inst('bs', 32, 100, 64, 24).inst('dr', 'drum', 76, 64, 50);
      const a = 'A5/2 r/1 A5/1 C6/2 | B5/2 A5/2 E5/2 | F5/2 A5/2 D#6/2 | E6/4 r/2 | C6/2 r/1 C6/1 A5/2 | B5/2 D6/2 F5/2 | G#5/2 B5/2 D6/2 | C6/2 A5/2 r/2', b = 'D6/4 F6/2 | E6/4 C6/2 | D6/2 B5/2 G#5/2 | B5/4 E5/2 | F5/2 A5/2 D6/2 | C6/2 A5/2 E5/2 | D#6/2 C6/2 A5/2 | G#5/2 B5/2 E6/2';
      S.mel('fg', 0, a, 90, { up: -24, leg: 0.6 }); S.mel('cl', 8, a, 86, { up: -12, leg: 0.7 }); S.mel('ce', 8, a, 62); S.mel('oc', 16, b, 88, { grace: 1 }); S.mel('ce', 24, a, 88, { harm: 'ce', chords: ch }); S.mel('fg', 24, a, 70, { up: -24, leg: 0.6 }); S.mel('oc', 32, b, 88, { grace: 1 }); S.mel('cl', 32, b, 62, { up: -12 }); S.mel('cl', 40, a, 88, { leg: 0.7, harm: 'ce', chords: ch });
      comp(S, 'pz', all, 0, W3, 70, { lo: 55, n: 3, strum: 0 }); bass(S, 'bs', all, 0, 'waltz', 86, 33); pad(S, 'or', join(B, A, B), 16, 40, 52); drums(S, 8, 40, { w: '..o.o.', R: 'o.....' }, 52); drums(S, 24, 24, { M: 'o.....' }, 40); return S;
    },
    // ほしぞらステーション: ふわふわの電子音
    space() {
      const S = new Song({ bpm: 112, bars: 32 }), A = lay('Fmaj7 | G | Em7 | Am7 | Fmaj7 | G | C | C'), B = lay('Dm7 | Em7 | Fmaj7 | G | Dm7 | Em7 | F | Gsus'), all = join(A, A, B, A), ch = at(all);
      S.inst('ld', 80, 62, 56, 60, 30).inst('bp', 88, 78, 64, 75, 40).inst('sb', 38, 88, 64, 14).inst('ar', 81, 38, 88, 60, 30).inst('ce', 98, 74, 40, 70).inst('wp', 89, 70, 64, 80).inst('dr', 'drum', 88, 64, 30);
      const a = 'A5/3 C6/3 E6/2 | D6/3 B5/3 G5/2 | G5/3 B5/3 D6/2 | C6/5 r/1 E5/1 G5/1 | A5/3 C6/3 E6/2 | D6/3 G6/3 D6/2 | E6/3 C6/3 G5/2 | C6/6 r/2', b = 'F5/2 A5/2 C6/2 D6/2 | E6/3 D6/1 B5/4 | A5/2 C6/2 E6/2 C6/2 | D6/5 B5/3 | D6/2 C6/2 A5/2 F5/2 | G5/2 B5/2 E6/4 | F6/3 E6/1 C6/4 | D6/4 G5/4';
      S.mel('ld', 0, a, 80); S.mel('ld', 8, a, 82, { harm: 'ld', chords: ch }); S.mel('ce', 8, a, 58); S.mel('bp', 16, b, 88); S.mel('ce', 16, b, 76); S.mel('ld', 24, a, 88, { harm: 'ce', chords: ch });
      all.forEach((b, i) => { const c = b[0].pcs; for (let q = 0; q < 16; q++) S.n('ar', i * 8 + q / 2, 72 + ((c[[0, 1, 2, 1][q % 4] % c.length] + 12) % 12) + (q % 8 > 3 ? 12 : 0), 0.4, q % 4 ? 50 : 64, 0.3); }); bass(S, 'sb', all, 0, 'funk', 78, 36); pad(S, 'wp', all, 0, 46); drums(S, 0, 8, { K: 'x...x...', H: '..o...o.' }, 60); drums(S, 8, 24, { K: 'x...x...', B: '..x...x.', H: '.oxo.oxo' }, 64); crash(S, [16, 24], 54); return S;
    },
  };
}
