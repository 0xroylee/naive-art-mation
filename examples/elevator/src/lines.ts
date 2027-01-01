import type { Route } from './director'

export const labels = {
  start: ['搭電梯', '乗る', 'Step inside'],
  hide: ['藏起袋子', 'かばんを隠す', 'Hide the bag'],
  sleep: ['假裝睡著', '寝たふり', 'Pretend to sleep'],
  share: ['給牠一塊', 'ひとつあげる', 'Offer a biscuit'],
  wait: ['保持不動', 'じっとする', 'Stay still'],
  retry: ['再搭一次', 'もう一度', 'Ride again'],
  pause: ['暫停', '一時停止', 'Pause'],
  resume: ['繼續', '再生', 'Resume'],
  skip: ['下一幕', '次の場面', 'Next scene'],
  treat: ['封口費', '口止め料', 'Hush money'],
  nap: ['睡過站了', '寝過ごし', 'Out cold'],
  sneeze: ['露餡了', 'くしゃみ', 'A dead giveaway'],
  intro: ['最後一班電梯', '最後のエレベーター', 'The Last Elevator'],
} as const
export type Line = readonly [string, string, string]
export function caption(t: number, route: Route): Line {
  if (t < 3.4) return ['「辛苦了。」', '「お疲れさまです」', '“Long day?”']
  if (t < 6) return ['她只想安靜地回家。', '静かに帰りたい。', 'Just one quiet ride home.']
  if (t < 9.45) return ['袋子裡有狗餅乾。', 'かばんの中は犬用ビスケット。', 'Dog biscuits. In her bag.']
  if (t <= 12) return ['肯的肩膀抬起來了。', 'ケンの肩が上がった。', 'Ken raises one shoulder.']
  if (t < 15)
    return route.choice === 'sleep'
      ? ['「呼⋯⋯」', '「すう……」', '“Zzz…”']
      : ['藏好。別出聲。', '見えなければ大丈夫。', 'Out of sight. Almost.']
  if (t < 19.5)
    return ['他轉頭了。肩膀卻沒動。', '顔はそっぽ。肩はそのまま。', 'He turns away. His shoulder stays up.']
  if (t <= 21) return ['肩膀放下了。就是現在。', '肩が下がった。今だ。', 'His shoulder drops. Now.']
  if (route.ending === 'treat') {
    if (t < 25) return ['「只准一塊。」', '「ひとつだけね」', '“Just one.”']
    if (t < 31) return ['「我們有個秘密。」', '「内緒だよ」', '“Our little secret.”']
    return ['「明天也搭這班？」', '「明日もこの時間？」', '“Same time tomorrow?”']
  }
  if (route.ending === 'nap') {
    if (t < 28) return ['她真的睡著了。', '本当に寝てしまった。', 'She actually falls asleep.']
    return ['「小姐，已經到頂樓了。」', '「終点ですよ」', '“Miss? This is the top floor.”']
  }
  if (t < 25.8) return ['鼻子好癢。', '鼻がむずむず。', 'A tickle in Ken’s nose.']
  if (t < 28) return ['「哈啾！」', '「ハクション！」', '“Achoo!”']
  return ['「我的鬍子還正嗎？」', '「ひげ、曲がってない？」', '“Is my moustache straight?”']
}
