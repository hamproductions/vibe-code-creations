const o = (ja, en, x, y, f, t) => ({ ja, en, x, y, f, t });
const scale = (ja, en, agree, disagree) => {
  const times = (points, k) => Object.fromEntries(Object.entries(points).map(([name, p]) => [name, p * k]));
  const step = ([jaLabel, enLabel], v, k) => o(jaLabel, enLabel, v.x * k, v.y * k, times(v.f, k), times(v.t, k));
  return { ja, en, options: [
    step(['すごくそう思う', 'Strongly agree'], agree, 1),
    step(['ややそう思う', 'Somewhat agree'], agree, .5),
    o('どちらとも言えない', 'Hard to say', 0, .3, { conditional: .3 }, { wait: 1 }),
    step(['あまりそう思わない', 'Somewhat disagree'], disagree, .5),
    step(['まったくそう思わない', 'Strongly disagree'], disagree, 1)
  ] };
};
const SKIP = 9;
const SKIPPED = o('この中にはない（とばす）', 'None of these (skip)', 0, 0, {}, {});
const optionAt = (q, choice) => choice === SKIP ? SKIPPED : QUESTIONS[q]?.options[choice];
const QUESTIONS = [
  { ja: '卒業ライブの帰り道を想像してください。頭の中をいちばん占めているのは？', en: 'Imagine walking home from a graduation live. What\'s on your mind the most?', options: [
    o('最高だった。次のライブはいつ？', 'That was amazing. When is the next one?', 2, 1, { enjoy: 2 }, { pure: 2, fresh: 1 }),
    o('バトンを受け取った後輩の顔', 'The faces of the juniors who took up the torch', 2, 0, { succession: 2 }, { inh: 2, inhf: 1 }),
    o('自分の青春まで一区切りした気がする', 'It feels like my own school days just ended', -2, 1, { person: 2 }, { m102: 1, oshi: 1, k103: 1 }),
    o('寂しい。卒業しても、またどこかで会いたい', 'I miss them already. I hope we still get to see them', 0, 1, { permanence: 1 }, { alumni: 2 }),
    o('どうして終わらなきゃいけないの', 'Why does it have to end at all?', 0, -1.5, { permanence: 1, conditional: 1 }, { eternal: 2, abolish: 1, chard: 1 }),
    o('寂しい。でも、いい卒業だった', 'Sad, but it was a good send-off', .5, 1.5, { succession: .5, person: .5 }, { inh: 1, k103: 1, alumni: .5 }),
    o('いいライブだった。それより、おなかがすいた', 'Good show. Mostly I\'m hungry', 1, 1.5, { enjoy: 1 }, { pure: 1 })
  ] },
  { ja: '102期（梢・綴理・慈）が卒業した2025年の春。あなたは？', en: 'Spring 2025: the 102nd class (Kozue, Tsuzuri, Megumi) graduated. How was it for you?', options: [
    o('あの3人と一緒に、自分も卒業した', 'I graduated along with those three', -3, 1.5, { person: 2 }, { m102: 4 }),
    o('推しの番が来たら自分も降りる、と覚悟した', "I made up my mind to leave when my oshi\'s turn came", -2, .5, { person: 2 }, { oshi: 4 }),
    o('寂しい。でも残る103期を見届けようと思った', 'It hurt, but I wanted to see the 103rd through', -1, 1, { person: 1 }, { k103: 2 }),
    o('受け継がれていく姿に、いちばん胸が熱くなった', 'Watching the club get passed on moved me the most', 2, .5, { succession: 2 }, { inh: 2, inhf: 1 }),
    o('泣いた。次の配信もちゃんと楽しんだ', 'I cried, then enjoyed the next stream just fine', 2, 1.5, { enjoy: 2 }, { pure: 2, fresh: 1 }),
    o('卒業させる必要があったのか、今も引っかかる', 'I still wonder whether they had to graduate', 0, -1.5, { permanence: 1, conditional: 1 }, { abolish: 1, chard: 1, csoft: 1, eternal: 1 }),
    o('まだ追っていなかった', "I wasn\'t following yet", 0, 0, {}, {}),
    o('寂しかったけれど、ふつうに見送った', 'I was sad, but I just saw them off', 1, 1.5, { enjoy: .5, succession: .5 }, { inh: 1, pure: 1, csoft: .5 })
  ] },
  { ja: '2026年春には103期（花帆・さやか・瑠璃乃）も卒業し、初期の6人全員が旅立ちました。あなたは？', en: 'In spring 2026 the 103rd class (Kaho, Sayaka, Rurino) graduated too, so all of the first six have moved on. How about you?', options: [
    o('その頃にはもう離れていた', 'I had already left by then', -3, 1, { person: 1 }, { m102: 3, k103: -3 }),
    o('6人の物語を見届けた。ここで本を閉じる', 'I saw their story through. I\'m closing the book here', -3, .5, { person: 2 }, { k103: 4 }),
    o('推しがいなくなった場所には、もう残れない', "My oshi isn\'t there anymore, so I can\'t stay", -2.5, 1, { person: 2 }, { oshi: 4 }),
    o('あの6人こそが蓮ノ空。そこは譲れない', 'Those six are Hasunosora. I won\'t budge on that', -1.5, -2.5, { person: 3 }, { orig: 4 }),
    o('楽しみに、次の章のページをめくる', 'I look forward to the next chapter', 2.5, .5, { succession: 1, enjoy: 1 }, { fresh: 2, inh: 1, inhf: 1 }),
    o('次の章も追う。でも卒業には納得していない', "I\'ll follow the next chapter too, but I\'m not OK with graduation", 2.5, -1, { conditional: 2 }, { chard: 2, csoft: 2 }),
    o('卒業しても、6人の活動は続けてほしい', 'Even after graduation, I want the six to stay active', 0, .5, { permanence: 2 }, { alumni: 3 }),
    o('寂しいけれど、これからもゆるく追う', "I'm sad, but I'll keep following casually", 1.5, 1.5, { enjoy: 1, conditional: .5 }, { pure: 1, wait: 1, fresh: 1 })
  ] },
  scale('推しが卒業する日は、自分のファン活動の最終日だと思う。', 'The day my oshi graduates will be my last day as a fan.',
    { x: -2.5, y: .5, f: { person: 2 }, t: { oshi: 4 } },
    { x: 1.5, y: 0, f: {}, t: {} }),
  { ja: '106期の最初の曲が公開されたら、最初のひとことは？', en: "The 106th class\'s first song drops. Your first reaction?", options: [
    o('いい曲！この子たちも好きになりそう', "Great song! I think I\'m going to love them", 2, 1, { enjoy: 2 }, { fresh: 3 }),
    o('とりあえず何回か聴いてから考える', "I\'ll play it a few times before I decide", .5, 2, { conditional: 1 }, { wait: 3 }),
    o('悪くない。でも蓮ノ空といえば初期の6人', "Not bad. But to me, Hasunosora means the first six", -1.5, -2, { person: 2 }, { orig: 3 }),
    o('曲はいい。でも卒業の仕組みはやっぱり認めない', 'Good song. I still don\'t accept the graduation system', 1.5, -2, { conditional: 2 }, { chard: 3 }),
    o('聴けない。前のメンバーの曲に戻る', "I can\'t listen to it. Back to the previous members' songs", -2, 0, { permanence: 1, person: 1 }, { eternal: 2, m102: 1, oshi: 1 }),
    o('たぶん聴かないと思う', "I probably won't listen to it", -2, 1.5, { person: .5 }, { m102: 1, k103: 1 })
  ] },
  { ja: '卒業した子のグッズや新しい供給が減りそうです。どう思いますか？', en: 'It looks like there will be less merch and new content for the graduates. What do you think?', options: [
    o('仕方ない。今いる子たちを推していく', "That\'s how it goes. I\'ll back the current members", 2, .5, { enjoy: 1, succession: 1 }, { fresh: 3, inh: 1, inhf: 1 }),
    o('卒業はいい。でも供給は続けてほしい', "Graduating is fine, but keep the merch and content coming", 0, .5, { permanence: 2 }, { alumni: 4 }),
    o('だから卒業なんてさせなければよかった', 'This is why they shouldn\'t have made them graduate', -1, -1.5, { permanence: 2 }, { abolish: 2, eternal: 2 }),
    o('運営のやり方には文句がある。それでも応援は続ける', "I don\'t like how they run this, but I\'m still cheering", 1.5, -.5, { conditional: 2 }, { csoft: 3, chard: 1 }),
    o('手元の思い出があれば十分', 'The memories I already have are enough', -2, 2, { person: 1 }, { m102: 2, k103: 2, oshi: 1 }),
    o('グッズはもともとあまり気にしていない', 'I never cared much about merch', .5, 1, { enjoy: .5 }, { pure: 1 })
  ] },
  scale('卒業せず、同じメンバーのままずっと活動してほしい。', 'I wish the same members could stay forever, without graduating.',
    { x: -1, y: 0, f: { permanence: 2 }, t: { eternal: 4, abolish: 1 } },
    { x: 1, y: 0, f: { succession: 1 }, t: { inh: 1, inhf: 1 } }),
  scale('卒業の進め方や見せ方に不満がある。', "I\'m unhappy with how graduations are handled.",
    { x: 0, y: -1, f: { conditional: 2 }, t: { csoft: 2, chard: 1 } },
    { x: .5, y: .8, f: { enjoy: 1 }, t: { pure: 1, inh: .5 } }),
  { ja: 'タイムラインで「卒業制度、正直どうなの」論争が始まりました。', en: 'A "be honest, is graduation a good idea?" fight breaks out on your timeline.', options: [
    o('そっと閉じて、曲を聴く', 'Close the app and put a song on', .5, 2, { enjoy: 2 }, { pure: 3, wait: 1 }),
    o('どっちの言い分にも少しうなずく', 'Find myself half agreeing with both sides', .5, 2, { succession: 1, conditional: 1 }, { inh: 1, wait: 2, csoft: 1 }),
    o('「もう終わった」にはイラッとする。でも書かない', 'Get annoyed at "it\'s already over", but post nothing', 1.5, .5, { succession: 2 }, { inh: 2, inhf: 1 }),
    o('制度を褒める人に、長文で返したくなる', 'Feel like writing a long reply to people praising the system', 0, -3, { permanence: 1, conditional: 1 }, { abolish: 2, chard: 3 }),
    o('「世代交代こそ蓮ノ空だろ」と長文を書きたくなる', 'Feel like writing a long post: "Changing generations is what Hasunosora is!"', 2, -3, { succession: 3 }, { inhf: 4 }),
    o('「原点の6人を忘れないで」と書きたくなる', 'Feel like posting "Don\'t forget the original six"', -1, -2.5, { person: 2 }, { orig: 3 })
  ] },
  { ja: '友達が「卒業を機に降りるね」と言いました。あなたは？', en: 'A friend says, "This graduation is where I leave the fandom." What goes through your mind?', options: [
    o('今までありがとう。また語ろうね', "Thanks for everything. Let\'s still talk Hasunosora sometime", 1, 2, { succession: 1 }, { inh: 3, pure: 1 }),
    o('わかる。自分もそうするかも', 'I get it. I might do the same', -2.5, 1.5, { person: 2 }, { m102: 1, oshi: 1, k103: 1 }),
    o('蓮ノ空の何を見てきたの？', 'What have you been watching all this time?', 2.5, -3, { succession: 3 }, { inhf: 4 }),
    o('降りたくなる仕組みのほうが悪いよね', "The system that makes people want to leave is the real problem", 0, -1.5, { permanence: 1, conditional: 1 }, { abolish: 2, chard: 2 }),
    o('もう少し様子を見てからでもいいんじゃない？', 'Why not wait and see a bit longer?', 1, 1.5, { conditional: 1 }, { wait: 2, csoft: 1 })
  ] },
  { ja: '2027年1月から106期の新章とTVアニメが始まります。今の気持ちは？', en: 'The 106th class\'s new chapter and a TV anime start in January 2027. How do you feel right now?', options: [
    o('楽しみ。全部追う', "Can\'t wait. I\'m following all of it", 2.5, 1, { enjoy: 2 }, { fresh: 1, pure: 2 }),
    o('内容を見てから決める', "I\'ll decide once I\'ve seen it", .5, 1.5, { conditional: 1 }, { wait: 3 }),
    o('自分の物語は一区切り。遠くから幸せを願う', 'My chapter is closed. I wish them well from afar', -3, 2, { person: 1 }, { m102: 1.5, k103: 1.5, oshi: 1 }),
    o('追うけれど、また卒業させるのかと身構える', "I\'ll follow, braced for yet another graduation", 2, -1.5, { conditional: 2 }, { chard: 2, csoft: 2 }),
    o('また卒業させるなら、もう追えない', "If they\'re going to make them graduate again, I can\'t keep following", -3, -1.5, { permanence: 2 }, { abolish: 3, eternal: 1 }),
    o('受け継がれた先が見られる。本番はここから', 'Now we get to see what was passed on. This is the main event', 2.5, 0, { succession: 2 }, { inh: 2, inhf: 2 }),
    o('とりあえずアニメだけ見る', "I'll just watch the anime for now", .5, 1.5, { conditional: .5, enjoy: .5 }, { wait: 1, pure: 1 })
  ] },
  scale('世代が入れ替わっていくことが、この作品のいちばんの魅力だ。', 'The change of generations is the best thing about this series.',
    { x: 1.5, y: 0, f: { succession: 2 }, t: { inh: 1.5, inhf: 1.5 } },
    { x: -1, y: 0, f: { permanence: 1, person: 1 }, t: { eternal: 1, orig: 1 } }),
  { ja: '公式がひとつだけ願いを叶えてくれるなら？', en: 'If the official team granted you just one wish, what would it be?', options: [
    o('卒業制度をなくしてほしい', 'Scrap the graduation system', -.5, -2, { permanence: 1, conditional: 1 }, { abolish: 3, chard: 2, eternal: 1 }),
    o('みんながずっと一緒にいられる世界にして', 'Make it a world where everyone can stay together forever', -1, 0, { permanence: 2 }, { eternal: 3 }),
    o('卒業した子の活動やグッズを続けて', "Keep the graduates' activities and merch going", 0, .5, { permanence: 2 }, { alumni: 3 }),
    o('卒業の描き方を、もっと丁寧に', 'Portray graduations with more care', .5, 0, { conditional: 2 }, { csoft: 2 }),
    o('自分が好きだった頃の曲や映像を、いつまでも残して', 'Keep the songs and videos from my favorite era available forever', -1.5, 1.5, { person: 2 }, { m102: 2, k103: 2, oshi: 1, orig: 1 }),
    o('楽しい曲とライブをもっと', 'More fun songs and lives', 1.5, 1.5, { enjoy: 2 }, { pure: 3 }),
    o('今のメンバーの出番をもっと', 'More spotlight for the current members', 1, .5, { enjoy: 2 }, { fresh: 4 }),
    o('この先の世代にも、ずっと受け継いでいって', 'Keep passing it on to the generations still to come', 2, 0, { succession: 2 }, { inh: 2, inhf: 2 })
  ] }
];
