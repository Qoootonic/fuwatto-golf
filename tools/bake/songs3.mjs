// あとから足した 7 コースと、5 つのパターの庭の曲（すべてオリジナル）。書き方は songs2.mjs と同じ
export function songs3({ Song, lay, at, pad, comp, bass, drums, fill, spark, DR }) {
  const join = (...p) => p.flat(), W3 = [[2, 1, 1.3], [4, 0.85, 1.3]], crash = (S, bars, v = 60) => bars.forEach((b) => S.n('dr', b * S.beat, DR.C, 2, v)), tick = (S, off, bars, pat, vel = 60) => drums(S, off, bars, pat, vel);
  return {
    // ゆめいろ遊園地: 回転木馬のワルツ
    yuen() {
      const S = new Song({ bpm: 172, bars: 48, beat: 6 }), A = lay('F | F | Gm7 | C7 | Am7 | Dm7 | Gm7 C7 | F'), B = lay('Bb | F | G7 | C7 | Bb | Am7 D7 | Gm7 | C7'), all = join(A, A, B, A, B, A), ch = at(all);
      S.inst('cp', 82, 62, 58, 50, 30).inst('ac', 21, 80, 78, 45).inst('gl', 9, 78, 88, 60).inst('tb', 58, 96, 50, 35).inst('st', 48, 72, 64, 70).inst('fl', 73, 84, 44, 60).inst('tp', 56, 70, 74, 55).inst('dr', 'drum', 84, 64, 40);
      const a = 'C6/2 A5/1 F5/1 A5/1 C6/1 | F6/4 C6/2 | D6/2 Bb5/1 G5/1 Bb5/1 D6/1 | C6/4 r/2 | E6/2 C6/1 A5/1 C6/1 E6/1 | F6/2 D6/2 A5/2 | Bb5/2 D6/1 E6/2 C6/1 | F6/4 r/2', b = 'D6/4 F6/2 | C6/4 A5/2 | B5/2 D6/2 F6/2 | E6/3 D6/1 C6/2 | D6/2 F6/2 Bb5/2 | C6/2 A5/1 F#5/2 A5/1 | G5/2 Bb5/2 D6/2 | C6/2 E6/2 G5/2';
      S.mel('cp', 0, a, 80, { leg: 0.8 }); S.mel('gl', 0, a, 62); S.mel('fl', 8, a, 86, { harm: 'ac', chords: ch, grace: 1 }); S.mel('cp', 8, a, 52); S.mel('st', 16, b, 88); S.mel('tp', 16, b, 66, { up: -12 }); S.mel('cp', 24, a, 84, { harm: 'ac', chords: ch, leg: 0.8 }); S.mel('gl', 24, a, 60); S.mel('fl', 32, b, 90, { harm: 'st', chords: ch }); S.mel('tp', 40, a, 82, { harm: 'ac', chords: ch }); S.mel('gl', 40, a, 70); S.mel('cp', 40, a, 66);
      comp(S, 'ac', all, 0, W3, 62, { lo: 55, n: 3, strum: 0 }); bass(S, 'tb', all, 0, 'waltz', 86, 40); pad(S, 'st', join(A, B), 24, 40); drums(S, 0, 48, { K: 'x.....', t: '..o.o.' }, 50); drums(S, 16, 32, { S: '..,.,.', T: '..o.o.' }, 58); crash(S, [16, 24, 32, 40], 58); return S;
    },
    // こびとの庭: しのび足のピチカート
    kobito() {
      const S = new Song({ bpm: 108, bars: 32, swing: 0.28 }), A = lay('G | C | G | D7 | Em7 | C | Am7 D7 | G'), B = lay('Em7 | Bm7 | C | G | Am7 | D7 | G E7 | Am7 D7'), all = join(A, A, B, A), ch = at(all);
      S.inst('pz', 45, 98, 44, 50).inst('fg', 70, 88, 78, 45).inst('fl', 73, 86, 58, 60).inst('kl', 108, 84, 84, 50).inst('cl', 71, 80, 70, 50).inst('st', 48, 60, 64, 75).inst('bs', 32, 96, 64, 20).inst('dr', 'drum', 74, 64, 40);
      const a = 'B5/2 D6/1 B5/1 G5/2 r/2 | C6/2 E6/1 C6/1 G5/2 r/2 | B5/1 D6/1 G6/2 D6/2 B5/2 | A5/2 F#5/2 D5/2 r/2 | G5/2 B5/1 E6/1 D6/2 B5/2 | C6/2 G5/2 E5/2 G5/2 | A5/1 C6/1 E6/2 D6/1 C6/1 A5/2 | G5/4 r/4', b = 'E6/3 D6/1 B5/4 | D6/3 B5/1 F#5/4 | E6/2 C6/2 G5/2 C6/2 | D6/2 B5/2 G5/4 | C6/2 A5/1 C6/1 E6/4 | D6/2 A5/1 D6/1 F#6/4 | G6/2 D6/2 B5/2 G#5/2 | A5/2 C6/2 F#5/2 A5/2';
      S.mel('pz', 0, a, 94, { leg: 0.5 }); S.mel('fg', 0, a, 70, { up: -24, leg: 0.6 }); S.mel('cl', 8, a, 82, { leg: 0.7, harm: 'pz', chords: ch }); S.mel('fl', 16, b, 88, { grace: 1 }); S.mel('kl', 16, b, 62); S.mel('fl', 24, a, 86, { leg: 0.7, harm: 'cl', chords: ch }); S.mel('kl', 24, a, 72); S.mel('fg', 24, a, 66, { up: -24, leg: 0.6 });
      comp(S, 'pz', all, 0, [[2, 1, 0.5], [6, 0.9, 0.5]], 58, { lo: 57, n: 3, strum: 0 }); bass(S, 'bs', all, 0, 'two', 80, 36); pad(S, 'st', B, 16, 44); spark(S, 'kl', A, 8, 56, 76); drums(S, 0, 32, { w: 'x..o..o.', t: '..o...o.' }, 44); drums(S, 16, 16, { W: 'o,o,o,o,', K: 'o...o...' }, 50); return S;
    },
    // ビルまち: 夕ぐれのシティポップ
    machi() {
      const S = new Song({ bpm: 112, bars: 32 }), A = lay('Gmaj7 | A | F#m7 | Bm7 | Em7 | A7 | Dmaj7 | D7'), B = lay('Em7 | F#m7 | Gmaj7 | A7 | Em7 | F#m7 | Gmaj7 | Asus'), all = join(A, A, B, A), ch = at(all);
      S.inst('ep', 5, 80, 48, 45, 50).inst('sx', 65, 90, 66, 55).inst('sb', 36, 98, 64, 14).inst('cg', 27, 74, 88, 35, 40).inst('st', 48, 62, 64, 70).inst('br', 61, 68, 76, 50).inst('vb', 11, 78, 40, 55).inst('dr', 'drum', 96, 64, 26);
      const a = 'r/1 F#5/1 B5/2 D6/3 B5/1 | C#6/3 A5/3 E5/2 | r/1 A5/1 C#6/2 E6/3 C#6/1 | D6/3 B5/3 F#5/2 | r/1 G5/1 B5/2 D6/3 E6/1 | E6/3 C#6/3 A5/2 | F#5/2 A5/2 C#6/2 D6/2 | C6/5 A5/1 F#5/2', b = 'G5/2 B5/2 D6/2 E6/2 | E6/3 C#6/1 A5/4 | B5/2 D6/2 F#6/3 D6/1 | E6/5 C#6/3 | D6/2 B5/1 G5/1 E5/2 G5/2 | A5/2 C#6/2 E6/4 | F#6/3 D6/1 B5/4 | A5/4 D6/4';
      S.mel('vb', 0, a, 86, { leg: 1.1 }); S.mel('sx', 8, a, 88, { grace: 1, up: -12 }); S.mel('vb', 8, a, 56); S.mel('st', 16, b, 86); S.mel('br', 16, b, 60, { up: -12 }); S.mel('sx', 24, a, 92, { grace: 1, harm: 'vb', chords: ch }); S.mel('br', 24, a, 54, { up: -12 });
      comp(S, 'ep', all, 0, [[0, 1, 1.6], [3, 0.7, 0.8], [5, 0.8, 1.6]], 58, { lo: 55, strum: 0.02 }); comp(S, 'cg', all, 0, [[1, 0.6, 0.25], [2, 1, 0.4], [3.5, 0.6, 0.25], [5, 0.7, 0.3], [6, 1, 0.4], [7.5, 0.6, 0.25]], 56, { lo: 62, n: 3, strum: 0.02 }); bass(S, 'sb', all, 0, 'funk', 92, 33); pad(S, 'st', join(A, A), 0, 40); pad(S, 'st', A, 24, 44);
      drums(S, 0, 7, { K: 'x..x..x.', S: '..x...x.', H: 'xoxoxoxo' }, 70); fill(S, 7, 76); drums(S, 8, 7, { K: 'x..x..x.', S: '..x...x.', H: 'xoxoxoxo', O: '.......o' }, 72); fill(S, 15, 80); drums(S, 16, 7, { K: 'x...x.x.', S: '..x...x.', Y: 'xoxoxoxo', T: '..o...o.' }, 72); fill(S, 23, 84); drums(S, 24, 8, { K: 'x..x..x.', S: '..x...x.', H: 'xoxoxoxo', B: '..o...o.' }, 74); crash(S, [8, 16, 24], 60); return S;
    },
    // みつりん: マリンバと太鼓の探検
    mitsurin() {
      const S = new Song({ bpm: 104, bars: 32 }), A = lay('Am | Am | D | Em7 | Am | C | G | Am'), B = lay('F | G | Am | Am | F | G | Em7 | E7'), all = join(A, A, B, A), ch = at(all);
      S.inst('mb', 12, 100, 48, 45).inst('pf', 75, 92, 74, 65).inst('kl', 108, 88, 86, 45).inst('bs', 32, 104, 64, 20).inst('st', 48, 60, 64, 75).inst('co', 52, 56, 64, 80).inst('tk', 116, 94, 58, 45).inst('dr', 'drum', 92, 64, 38);
      const a = 'A5/2 C6/1 E6/1 D6/1 C6/1 A5/2 | G5/1 A5/1 C6/2 A5/4 | F#5/2 A5/1 D6/1 C6/1 A5/1 F#5/2 | G5/2 B5/2 E5/4 | E6/2 C6/1 A5/1 E6/1 D6/1 C6/2 | G5/1 C6/1 E6/2 G6/4 | D6/2 B5/1 G5/1 B5/1 D6/1 B5/2 | A5/6 r/2', b = 'A5/2 C6/2 F6/4 | D6/3 B5/1 G5/4 | E6/2 C6/2 A5/2 C6/2 | E6/6 r/2 | F6/2 C6/2 A5/2 C6/2 | D6/2 G5/2 B5/4 | G5/2 B5/2 D6/2 E6/2 | G#5/2 B5/2 E6/4';
      S.mel('kl', 0, a, 92, { leg: 0.7 }); S.mel('pf', 8, a, 90, { grace: 1 }); S.mel('mb', 8, a, 70, { up: -12, leg: 0.5 }); S.mel('pf', 16, b, 92, { grace: 1 }); S.mel('co', 16, b, 60, { up: -12 }); S.mel('pf', 24, a, 92, { grace: 1, harm: 'kl', chords: ch }); S.mel('mb', 24, a, 78, { leg: 0.5 });
      comp(S, 'mb', all, 0, [[0, 1, 0.4], [1, 0.6, 0.3], [1.5, 0.7, 0.3], [2.5, 0.7, 0.3], [3, 0.9, 0.4], [4, 0.8, 0.4], [5, 0.6, 0.3], [5.5, 0.7, 0.3], [6.5, 0.7, 0.3], [7, 0.9, 0.4]], 58, { lo: 52, n: 2, strum: 0 }); bass(S, 'bs', all, 0, 'calypso', 92, 33); pad(S, 'co', join(B, A), 16, 44, 52);
      for (let i = 4; i < 32; i++) for (const [t, k, v] of i % 4 === 3 ? [[0, 45, 84], [3, 45, 70], [4, 50, 74], [5, 50, 78], [6, 45, 84], [7, 45, 88]] : [[0, 45, 84], [3, 45, 64], [6, 50, 70]]) S.n('tk', i * 8 + t, k, 1, v); drums(S, 0, 32, { W: 'xoxoxoxo', c: '..x..xo.', l: 'x...o...' }, 54); drums(S, 8, 24, { K: 'x...x..o', w: '..o..o..' }, 62); crash(S, [16, 24], 50); return S;
    },
    // いにしえ遺跡: 砂の都。オーボエとハープと歌声
    iseki() {
      const S = new Song({ bpm: 88, bars: 32 }), A = lay('Dm | Eb | Dm | Cm | Bb | Gm | A7 | Dm'), B = lay('Bb | C | Dm | Dm | Gm | Bb | Eb | A7'), all = join(A, A, B, A), ch = at(all);
      S.inst('ob', 68, 92, 54, 70).inst('hp', 46, 92, 82, 65).inst('co', 52, 66, 64, 85).inst('st', 48, 72, 64, 75).inst('vc', 42, 88, 46, 60).inst('dl', 15, 78, 78, 55).inst('bs', 43, 88, 64, 40).inst('tk', 116, 84, 64, 60).inst('dr', 'drum', 82, 64, 50);
      const a = 'D5/3 F5/1 A5/4 | G5/3 Bb5/1 Eb5/4 | F5/2 A5/2 D6/2 A5/2 | G5/6 Eb5/2 | F5/2 Bb5/2 D6/4 | Bb5/3 D6/1 G5/4 | C#6/2 A5/2 G5/2 E5/2 | D5/6 r/2', b = 'D6/4 F6/2 D6/2 | E6/3 C6/1 G5/4 | F6/2 D6/2 A5/4 | D6/6 r/2 | Bb5/2 D6/2 G6/4 | F6/3 D6/1 Bb5/4 | G5/2 Bb5/2 Eb6/4 | E6/3 C#6/1 A5/4';
      S.mel('ob', 0, a, 88, { grace: 1 }); S.mel('vc', 8, a, 90, { up: -12 }); S.mel('dl', 8, a, 70, { leg: 0.8 }); S.mel('st', 16, b, 90); S.mel('co', 16, b, 70, { up: -12 }); S.mel('ob', 24, a, 92, { grace: 1, harm: 'st', chords: ch }); S.mel('dl', 24, a, 74, { leg: 0.8 });
      comp(S, 'hp', all, 0, [[0, 0.9, 4], [4, 0.7, 3.6]], 60, { lo: 50, strum: 0.5 }); bass(S, 'bs', all, 0, 'long', 78, 33); pad(S, 'co', join(A, B, A), 8, 42, 50); for (let i = 8; i < 32; i++) for (const [t, v] of [[0, 84], [2.5, 58], [4, 74], [6, 62]]) S.n('tk', i * 8 + t, i % 2 && t === 6 ? 45 : 40, 1.4, v); drums(S, 4, 28, { T: 'o..oo.o.', w: '....,...' }, 46); crash(S, [16, 24], 54); return S;
    },
    // マリンブルー海底: ゆらゆら光る水の中
    kaitei() {
      const S = new Song({ bpm: 84, bars: 24 }), A = lay('Dmaj7 | Gmaj7 | Dmaj7 | Gmaj7 | Em7 | A7 | F#m7 | Bm7'), B = lay('Gmaj7 | A | F#m7 | Bm7 | Em7 | Gmaj7 | Dmaj7 | A7'), all = join(A, B, A), ch = at(all);
      S.inst('vb', 11, 94, 52, 75, 30).inst('cr', 98, 66, 84, 80, 40).inst('wp', 89, 78, 64, 85, 40).inst('co', 52, 54, 64, 85).inst('hp', 46, 84, 42, 70).inst('fl', 73, 80, 72, 75).inst('bs', 35, 98, 64, 28, 30).inst('dr', 'drum', 66, 64, 60);
      const a = 'A5/4 F#5/2 C#6/2 | B5/6 D6/2 | A5/2 C#6/2 F#6/4 | D6/4 B5/4 | G5/2 B5/2 D6/4 | C#6/3 E6/1 A5/4 | C#6/4 A5/2 E5/2 | F#5/2 A5/2 D6/4', b = 'D6/3 F#6/1 D6/2 B5/2 | E6/4 C#6/4 | A5/2 C#6/2 E6/4 | D6/4 F#5/4 | G5/2 D6/2 B5/4 | F#6/3 D6/1 B5/4 | A5/2 F#5/2 A5/2 C#6/2 | E6/6 r/2';
      S.mel('vb', 0, a, 86, { leg: 1.4 }); S.mel('fl', 8, b, 84, { grace: 1 }); S.mel('cr', 8, b, 54, { leg: 1.3 }); S.mel('vb', 16, a, 90, { leg: 1.4, harm: 'cr', chords: ch }); S.mel('fl', 16, a, 62, { up: -12 });
      comp(S, 'hp', all, 0, [[0, 0.9, 5], [2, 0.6, 4], [4, 0.8, 4], [6, 0.6, 3]], 50, { lo: 55, n: 3, strum: 0.5 }); bass(S, 'bs', all, 0, 'long', 80, 36); pad(S, 'wp', all, 0, 50); pad(S, 'co', B, 8, 46, 60); spark(S, 'cr', A, 0, 44, 76); spark(S, 'cr', A, 16, 46, 76); drums(S, 8, 16, { t: 'o.....,.', W: ',.,.,.,.' }, 40); return S;
    },
    // てんくう浮島: 空へひろがる、最後のコースの曲
    sora() {
      const S = new Song({ bpm: 124, bars: 40 }), A = lay('C | G | Am | Em7 | F | C | Dm7 | G'), A2 = lay('C | G | Am | Em7 | F | C | Dm7 G | C'), B = lay('F | G | Em7 | Am | F | G | Ab | Bb'), all = join(A, A2, B, A, A2), ch = at(all);
      S.inst('st', 48, 88, 58, 70).inst('hn', 60, 86, 46, 65).inst('fl', 73, 86, 76, 65).inst('hp', 46, 82, 84, 65).inst('tp', 56, 78, 72, 60).inst('co', 52, 58, 64, 85).inst('bs', 43, 98, 64, 35).inst('gl', 9, 66, 90, 65).inst('ti', 47, 92, 64, 55).inst('dr', 'drum', 88, 64, 45);
      const h = 'G5/2 C6/2 E6/3 D6/1 | D6/4 B5/2 G5/2 | C6/2 E6/2 A6/3 G6/1 | G6/4 E6/2 B5/2 | A5/2 C6/2 F6/3 E6/1 | E6/4 C6/2 G5/2 |', a = h + 'F5/2 A5/2 D6/2 F6/2 | D6/6 r/2', a2 = h + 'A5/2 D6/2 G6/2 B5/2 | C6/6 r/2', b = 'F6/3 E6/1 C6/4 | D6/3 G6/1 B5/4 | E6/2 D6/2 B5/2 G5/2 | A5/2 C6/2 E6/4 | F6/3 G6/1 A6/4 | G6/2 D6/2 B5/4 | C6/2 Eb6/2 Ab6/4 | F6/4 D6/2 Bb5/2';
      S.mel('fl', 0, a, 86, { grace: 1 }); S.mel('hn', 8, a2, 90, { up: -12 }); S.mel('fl', 8, a2, 70); S.mel('st', 16, b, 94, { harm: 'st', chords: ch }); S.mel('hn', 16, b, 72, { up: -12 }); S.mel('st', 24, a, 96, { harm: 'st', chords: ch }); S.mel('tp', 24, a, 80, { up: -12 }); S.mel('st', 32, a2, 98, { harm: 'hn', chords: ch }); S.mel('tp', 32, a2, 86, { up: -12 }); S.mel('gl', 32, a2, 60);
      comp(S, 'hp', all, 0, [[0, 1, 2], [1, 0.6, 1.5], [2, 0.7, 1.5], [3, 0.6, 1.5], [4, 0.9, 2], [5, 0.6, 1.5], [6, 0.7, 1.5], [7, 0.6, 1.5]], 46, { lo: 55, n: 2, strum: 0.25 }); bass(S, 'bs', all, 0, 'two', 86, 36); pad(S, 'st', all.slice(0, 16), 0, 42); pad(S, 'co', all.slice(16), 16, 48, 60);
      for (const i of [15, 23, 31, 39]) for (let k = 0; k < 8; k++) S.n('ti', i * 8 + 4 + k / 2, 43, 0.5, 52 + k * 6); for (let i = 16; i < 40; i++) S.n('ti', i * 8, i % 2 ? 43 : 36 + 12, 2, 74); drums(S, 8, 32, { S: 'o.,,o.,,', T: '..o...o.' }, 46); drums(S, 16, 24, { K: 'x...x...', Y: 'x.o.x.o.' }, 60); crash(S, [16, 24, 32], 74); return S;
    },
    // ── パターゴルフ ──
    // おもちゃ箱: 音楽箱と鼓笛隊
    toy() {
      const S = new Song({ bpm: 132, bars: 32 }), A = lay('F | F | Bb | C7 | F | Dm | G7 C7 | F'), B = lay('C7 | F | C7 | F | Bb | F | G7 | C7'), all = join(A, A, B, A), ch = at(all);
      S.inst('mx', 10, 98, 54, 55).inst('pc', 72, 72, 78, 50).inst('tb', 58, 94, 46, 35).inst('cl', 71, 82, 72, 45).inst('xy', 13, 84, 84, 40).inst('pz', 45, 86, 60, 40).inst('tp', 56, 66, 70, 50).inst('dr', 'drum', 86, 64, 32);
      const a = 'F5/1 A5/1 C6/2 A5/2 C6/2 | F6/2 C6/2 A5/4 | D6/1 Bb5/1 F5/2 Bb5/2 D6/2 | C6/2 E6/2 G5/4 | A5/1 C6/1 F6/2 C6/2 A5/2 | D6/2 A5/2 F5/4 | B5/1 D6/1 F6/2 E6/1 C6/1 Bb5/2 | A5/2 C6/2 F6/2 r/2', b = 'Bb5/2 G5/2 C6/2 E6/2 | F6/2 C6/2 A5/4 | E6/2 C6/2 Bb5/2 G5/2 | A5/2 C6/2 F5/4 | D6/2 F6/2 Bb5/4 | C6/2 A5/2 F5/4 | D6/1 B5/1 G5/2 B5/2 D6/2 | C6/2 E6/2 G6/4';
      S.mel('mx', 0, a, 92, { leg: 0.9 }); S.mel('cl', 8, a, 86, { leg: 0.6, harm: 'xy', chords: ch }); S.mel('mx', 8, a, 60); S.mel('pc', 16, b, 80, { leg: 0.7 }); S.mel('cl', 16, b, 72, { up: -12 }); S.mel('xy', 24, a, 88, { leg: 0.5, harm: 'mx', chords: ch }); S.mel('tp', 24, a, 78, { leg: 0.6 }); S.mel('pc', 24, a, 58);
      comp(S, 'pz', all, 0, [[2, 1, 0.5], [6, 1, 0.5]], 66, { lo: 58, n: 3, strum: 0 }); bass(S, 'tb', all, 0, 'two', 84, 38); drums(S, 0, 8, { w: 'x.o.x.o.', t: '..o...o.' }, 48); drums(S, 8, 24, { K: 'x...x...', S: 'o.xoo.xo', T: '..o...o.' }, 54); crash(S, [16, 24], 56); return S;
    },
    // お祭りの夜店: 笛と太鼓のおはやし
    festa() {
      const S = new Song({ bpm: 126, bars: 32, swing: 0.24 }), A = lay('Am | Am | Dm | Am | Am | G | Em7 | Am'), B = lay('F | G | Am | Am | F | G | Em7 | Em7'), all = join(A, A, B, A), ch = at(all);
      S.inst('fe', 72, 90, 70, 60).inst('sm', 106, 98, 46, 40).inst('kt', 107, 88, 84, 50).inst('tk', 116, 108, 64, 45).inst('bs', 32, 94, 64, 20).inst('st', 48, 54, 64, 75).inst('dr', 'drum', 88, 64, 40);
      const a = 'A5/2 A5/1 C6/1 D6/1 C6/1 A5/2 | E6/2 D6/1 C6/1 A5/4 | D6/2 F6/1 D6/1 A5/2 D6/2 | C6/1 D6/1 C6/1 A5/1 E5/4 | A5/1 C6/1 E6/2 E6/1 D6/1 C6/2 | D6/2 B5/1 D6/1 G5/4 | E5/1 G5/1 B5/2 D6/1 B5/1 G5/2 | A5/4 A5/2 r/2', b = 'C6/3 A5/1 F5/2 A5/2 | B5/3 D6/1 G5/4 | E6/3 D6/1 C6/2 A5/2 | E5/2 A5/2 C6/4 | F6/2 C6/2 A5/2 C6/2 | D6/2 B5/1 D6/1 G6/4 | E6/2 B5/2 G5/2 B5/2 | E6/4 r/4';
      S.mel('fe', 0, a, 86, { grace: 1 }); S.mel('sm', 8, a, 94, { leg: 0.7 }); S.mel('fe', 8, a, 64); S.mel('kt', 16, b, 92, { grace: 1, leg: 1.2 }); S.mel('fe', 16, b, 74, { grace: 1 }); S.mel('fe', 24, a, 92, { grace: 1 }); S.mel('sm', 24, a, 84, { leg: 0.7 }); S.mel('kt', 24, a, 60, { up: -12 });
      comp(S, 'sm', all, 0, [[0, 1, 0.6], [2, 0.8, 0.5], [3, 0.6, 0.4], [4, 0.9, 0.6], [6, 0.8, 0.5]], 60, { lo: 50, n: 2, strum: 0.05 }); bass(S, 'bs', all, 0, 'two', 82, 33); pad(S, 'st', B, 16, 44);
      for (let i = 0; i < 32; i++) for (const [t, k, v] of i % 4 === 3 ? [[0, 43, 98], [2, 43, 84], [3, 43, 78], [4, 43, 94], [5, 43, 78], [6, 43, 92], [7, 43, 98]] : [[0, 43, 98], [2, 43, 74], [3, 43, 66], [4, 43, 88], [6, 48, 74]]) S.n('tk', i * 8 + t, k, 1, v); drums(S, 0, 32, { w: '..x...x.', t: 'x.oox.oo' }, 50); return S;
    },
    // 恐竜の谷: のっしのっし、大きな足音
    dino() {
      const S = new Song({ bpm: 98, bars: 32 }), A = lay('Cm | Cm | Fm | G7 | Ab | Fm | G7 | Cm'), B = lay('Eb | Bb | Fm | Cm | Eb | Bb | Ab | G7'), all = join(A, A, B, A), ch = at(all);
      S.inst('tb', 58, 104, 50, 45).inst('bn', 70, 88, 76, 45).inst('hn', 60, 88, 46, 60).inst('mb', 12, 90, 84, 45).inst('st', 48, 74, 64, 70).inst('oc', 79, 82, 70, 60).inst('tk', 116, 104, 64, 55).inst('dr', 'drum', 90, 64, 40);
      const a = 'C5/2 C5/1 Eb5/1 G5/2 C5/2 | Eb5/2 G5/2 C6/4 | Ab5/2 F5/1 Ab5/1 C6/2 F5/2 | G5/3 F5/1 D5/2 B5/2 | C6/2 Ab5/2 Eb5/4 | F5/1 Ab5/1 C6/2 F6/4 | D6/2 B5/2 G5/2 F5/2 | Eb5/2 C5/2 C6/2 r/2', b = 'G5/2 Bb5/2 Eb6/4 | D6/3 Bb5/1 F5/4 | Ab5/2 C6/2 F6/2 C6/2 | Eb6/3 C6/1 G5/4 | Bb5/2 Eb6/2 G6/4 | F6/3 D6/1 Bb5/4 | C6/2 Eb6/2 Ab5/4 | B5/2 D6/2 G6/4';
      S.mel('tb', 0, a, 94, { up: -24, leg: 0.7 }); S.mel('bn', 0, a, 66, { up: -12, leg: 0.7 }); S.mel('hn', 8, a, 90, { up: -12 }); S.mel('mb', 8, a, 74, { leg: 0.5 }); S.mel('oc', 16, b, 88, { grace: 1 }); S.mel('st', 16, b, 72, { up: -12 }); S.mel('hn', 24, a, 94, { up: -12, harm: 'bn', chords: ch }); S.mel('mb', 24, a, 84, { leg: 0.5 });
      comp(S, 'mb', all, 0, [[2, 1, 0.5], [3, 0.6, 0.4], [6, 1, 0.5]], 60, { lo: 55, n: 3, strum: 0 }); bass(S, 'tb', all.slice(8), 8, 'two', 88, 36); pad(S, 'st', join(B, A), 16, 42, 52); for (let i = 0; i < 32; i++) { S.n('tk', i * 8, 36, 2, 100); S.n('tk', i * 8 + 4, 38, 2, 86); if (i % 4 === 3) for (const t of [5, 6, 7]) S.n('tk', i * 8 + t, 43, 1, 80 + t); } drums(S, 8, 24, { c: '..x..xo.', w: 'o..o..o.' }, 54); drums(S, 16, 16, { S: '..o...o.' }, 50); crash(S, [16, 24], 60); return S;
    },
    // ふしぎな図書館: チェンバロとチェレスタのワルツ
    book() {
      const S = new Song({ bpm: 126, bars: 48, beat: 6 }), A = lay('Em | Am | B7 | Em | C | Am | B7 | Em'), B = lay('G | D | Am | Em | C | G | F#dim | B7'), all = join(A, A, B, A, B, A), ch = at(all);
      S.inst('hc', 6, 80, 46, 50).inst('ce', 8, 92, 82, 65).inst('vc', 42, 88, 52, 60).inst('vl', 40, 74, 76, 65).inst('st', 49, 60, 64, 80).inst('bs', 32, 94, 64, 24).inst('fl', 73, 78, 70, 65).inst('dr', 'drum', 62, 64, 60);
      const a = 'E6/2 B5/2 G5/2 | A5/2 C6/2 E6/2 | D#6/3 B5/1 F#5/2 | G5/4 B5/2 | C6/2 E6/2 G6/2 | E6/2 C6/2 A5/2 | B5/2 A5/2 D#6/2 | E6/4 r/2', b = 'D6/4 B5/2 | A5/2 D6/2 F#6/2 | E6/4 C6/2 | B5/4 G5/2 | G5/2 C6/2 E6/2 | D6/2 B5/2 G5/2 | A5/2 C6/2 D#6/2 | F#6/2 D#6/2 B5/2';
      S.mel('ce', 0, a, 88, { leg: 1.2 }); S.mel('vc', 8, a, 88, { up: -24 }); S.mel('ce', 8, a, 60); S.mel('vl', 16, b, 84); S.mel('fl', 16, b, 56, { up: 0 }); S.mel('ce', 24, a, 90, { leg: 1.2, harm: 'fl', chords: ch }); S.mel('vl', 32, b, 88, { harm: 'vc', chords: ch }); S.mel('vl', 40, a, 86); S.mel('ce', 40, a, 78, { harm: 'ce', chords: ch });
      comp(S, 'hc', all, 0, [[0, 0.9, 1], [1, 0.6, 1], [2, 0.75, 1], [3, 0.7, 1], [4, 0.75, 1], [5, 0.6, 1]], 50, { lo: 52, n: 2, strum: 0 }); bass(S, 'bs', all, 0, 'waltz', 80, 33); pad(S, 'st', join(B, A, B, A), 16, 44, 52); drums(S, 16, 32, { t: 'o.....', w: '..,.,.' }, 40); return S;
    },
    // 時計じかけの塔: チクタク、歯車のリズム
    clock() {
      const S = new Song({ bpm: 120, bars: 32 }), A = lay('Gm | Gm | Cm | D7 | Gm | Eb | Cm D7 | Gm'), B = lay('Eb | Bb | F | Gm | Eb | Bb | Cm | D7'), all = join(A, A, B, A), ch = at(all);
      S.inst('mb', 12, 96, 50, 45).inst('gl', 9, 74, 86, 60).inst('pz', 45, 92, 42, 45).inst('st', 48, 74, 64, 70).inst('cl', 71, 82, 74, 50).inst('tb', 14, 74, 64, 70).inst('bs', 32, 102, 64, 20).inst('dr', 'drum', 88, 64, 34);
      const a = 'G5/1 Bb5/1 D6/1 Bb5/1 G5/1 Bb5/1 D6/2 | G6/2 D6/2 Bb5/4 | C6/1 Eb6/1 G6/1 Eb6/1 C6/2 G5/2 | F#5/2 A5/2 D6/4 | Bb5/1 D6/1 G6/1 D6/1 Bb5/2 D6/2 | Eb6/2 Bb5/2 G5/4 | C6/2 Eb6/2 D6/2 F#5/2 | G5/4 G6/2 r/2', b = 'G5/2 Bb5/2 Eb6/4 | F6/3 D6/1 Bb5/4 | C6/2 A5/2 F5/2 A5/2 | D6/3 Bb5/1 G5/4 | Eb6/2 G6/2 Bb5/4 | D6/2 F6/2 D6/2 Bb5/2 | Eb6/3 C6/1 G5/4 | A5/2 C6/2 F#6/4';
      S.mel('mb', 0, a, 92, { leg: 0.5 }); S.mel('cl', 8, a, 82, { leg: 0.7 }); S.mel('gl', 8, a, 64, { leg: 0.7 }); S.mel('st', 16, b, 90); S.mel('cl', 16, b, 66, { up: -12 }); S.mel('mb', 24, a, 92, { leg: 0.5, harm: 'pz', chords: ch }); S.mel('st', 24, a, 66, { leg: 0.6 }); S.mel('gl', 24, a, 66, { leg: 0.7 });
      comp(S, 'pz', all, 0, [[0, 1, 0.4], [2, 0.7, 0.4], [4, 0.9, 0.4], [6, 0.7, 0.4]], 62, { lo: 55, n: 3, strum: 0 }); bass(S, 'bs', all, 0, 'two', 86, 33); for (const i of [0, 8, 16, 24]) S.n('tb', i * 8, 55, 8, 84); tick(S, 0, 32, { w: 'x...x...', R: '..o...o.' }, 62); drums(S, 8, 24, { K: 'x...x...', H: '.o.o.o.o', S: '..,...,.' }, 56); drums(S, 24, 8, { T: '..o...o.' }, 52); crash(S, [16, 24], 54); return S;
    },
  };
}
