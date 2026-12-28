// 称号。test(a: ゲーム, t: 合計の記録) が true になると手に入る。1 行足せば増える
import { COURSES } from './courses.js';
import { LAST, MAIN } from './story.js';
import { TOURS } from './tours.js';
import { GAMES } from '../games.js';
import { CLUB_LIST } from './clubs.js';
import { levelOf } from './gear.js';
const n = (k, v) => (a, t) => (t[k] || 0) >= v, own = (v) => (a) => CLUB_LIST.filter((c) => c.special && a.owns('club', c)).length >= v, wins = (a) => TOURS.filter((q) => a.best('tour.' + q.id) === 1).length, game = (k) => (a) => -(a.best('game.' + k) ?? 0) >= GAMES[k].good, lv = (v) => (a, t) => levelOf(t.xp).level >= v;
export const TITLE_COIN = 50;
export const TITLES = [
  ['first', 'はじめの一歩', 'はじめてホールを回る', n('plays', 1)], ['walk', 'お散歩ゴルファー', '50ホール回る', n('plays', 50)], ['trek', '旅するゴルファー', '300ホール回る', n('plays', 300)],
  ['world', '芝めぐり', `${COURSES.length}コースすべてで、1ホール以上回る`, (a) => COURSES.every((c) => c.holes.some((h) => a.best(`${c.id}/${h.no}`) != null))], ['all180', '一ホールのこらず', `${COURSES.length * 18}ホールすべてを回る`, (a) => COURSES.every((c) => c.holes.every((h) => a.best(`${c.id}/${h.no}`) != null))],
  ['nice', 'きもちいい音', 'ナイスショット100回', n('nices', 100)], ['nice2', '芯の達人', 'ナイスショット1000回', n('nices', 1000)],
  ['par', 'パー職人', 'パーを30回', n('pars', 30)], ['bird', 'ことりの友だち', 'バーディを10回', n('birds', 10)], ['bird2', 'ことりの王様', 'バーディを100回', n('birds', 100)], ['eagle', 'わしづかみ', 'イーグル以上を出す', n('eagles', 1)], ['eagle2', '大わしの相棒', 'イーグル以上を10回', n('eagles', 10)], ['ace', '奇跡の一打', 'ホールインワン', n('aces', 1)],
  ['chip', 'チップインの名手', 'グリーンの外から3回入れる', n('chips', 3)], ['long', 'ロングパットの鬼', '10mをこえるパットを5回入れる', n('longs', 5)], ['under', 'アンダーパー', '18ホールをパーより少なく回る', (a) => COURSES.some((c) => (a.best(c.id + '/r18') ?? 99) < 72)],
  ['wet', '雨の日も好き', '雨の中で18ホール回る', n('wet', 18)], ['gale', '風の子', '強風の中で18ホール回る', n('windy', 18)],
  ['rival', 'ライバルキラー', 'ライバルに10回勝つ', n('wins', 10)], ['cup', '優勝カップ', 'トーナメントで優勝する', (a) => wins(a) >= 1], ['cups', '七冠王', '7つの大会すべてで優勝する', (a) => wins(a) >= TOURS.length],
  ['story1', '旅のはじまり', 'ストーリーの第1章をクリア', (a) => a.cleared(0, 3)], ['story5', '半分の光', 'ストーリーの第8章をクリア', (a) => a.cleared(7, 3)], ['story10', '光るティーの勇者', 'ストーリーの第15章をクリア', (a) => a.cleared(MAIN, 3)], ['story20', '海をわたるチャンピオン', 'ストーリーをすべてクリア', (a) => a.cleared(LAST, 3)],
  ['putt', '小さな庭の常連', 'パターゴルフを45ホール回る', n('putts', 45)], ['near', 'ニアピン名人', 'ニアピンで目標をこえる', game('near')], ['drive', '飛ばし屋', 'ドラコンで目標をこえる', game('drive')], ['target', '的当て名人', '的当てで目標をこえる', game('target')],
  ['club5', 'クラブ集め', '特別なクラブを5本持つ', own(5)], ['club25', 'クラブ屋さん', '特別なクラブを25本持つ', own(25)], ['club50', 'クラブ博士', '特別なクラブを50本持つ', own(50)], ['club100', 'クラブの館長', '特別なクラブを100本持つ', own(100)], ['club150', '伝説のクラブ王', '特別なクラブを全部（150本）集める', own(150)],
  ['photo', 'カメラマン', '写真を10枚とる', n('photos', 10)], ['item', '道具じょうず', '使いきりの道具を20回使う', n('used', 20)], ['lv10', '一人前', 'レベル10になる', lv(10)], ['lv30', 'ふわっと名人', 'レベル30になる', lv(30)],
].map(([id, name, note, test]) => ({ id, name, note, test }));
