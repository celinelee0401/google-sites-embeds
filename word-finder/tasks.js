// Content of the class tasks. No code here: change the words freely.
const TASKS = {
  affirmation: {
    title: 'My Daily Affirmation',
    about: '寫一句今天送給自己的打氣話。先選心情，再點句框，最後填上字詞。',
    moods: [
      { zh: '考試緊張', frames: ['I can ___.', 'I am ready for ___.', 'I will ___ before the test.'], words: [['stay calm', '保持冷靜'], ['do my best', '盡力'], ['take a deep breath', '深呼吸'], ['study hard', '用功讀書'], ['the test', '考試']], ex: 'I can stay calm.' },
      { zh: '沒自信', frames: ['I believe in ___.', 'I am good at ___.', 'I am ___.'], words: [['myself', '我自己'], ['brave', '勇敢的'], ['special', '特別的'], ['drawing', '畫畫'], ['enough', '足夠好的']], ex: 'I believe in myself.' },
      { zh: '想放棄', frames: ['I will ___.', 'I can try ___.', 'I get better ___.'], words: [['keep going', '繼續前進'], ['again', '再一次'], ['one more time', '再試一次'], ['every day', '每天'], ['step by step', '一步一步']], ex: 'I get better every day.' },
      { zh: '心情不好', frames: ['It is OK to ___.', 'I can ___ when I feel sad.', 'Tomorrow will be ___.'], words: [['feel sad', '覺得難過'], ['take a break', '休息一下'], ['talk to a friend', '和朋友聊聊'], ['listen to music', '聽音樂'], ['a new day', '新的一天']], ex: 'Tomorrow will be a new day.' },
      { zh: '和朋友吵架', frames: ['I can ___.', 'I will ___ to my friend.', 'I am a ___ friend.'], words: [['say sorry', '道歉'], ['listen', '傾聽'], ['be kind', '友善'], ['good', '好的'], ['understand my friend', '理解朋友']], ex: 'I am a good friend.' },
      { zh: '壓力很大', frames: ['I can ___.', 'I have time to ___.', 'I do one thing ___.'], words: [['relax', '放鬆'], ['rest', '休息'], ['ask for help', '請人幫忙'], ['at a time', '一次（做一件）'], ['slow down', '慢下來']], ex: 'I can ask for help.' },
      { zh: '犯了錯', frames: ['I can learn from ___.', 'I am still ___.', 'I will ___ next time.'], words: [['my mistakes', '我的錯誤'], ['learning', '在學習'], ['do better', '做得更好'], ['be careful', '小心'], ['try again', '再試一次']], ex: 'I can learn from my mistakes.' },
      { zh: '想要更努力', frames: ['Today I will ___.', 'I can finish ___.', 'I work hard for ___.'], words: [['start early', '早點開始'], ['my homework', '我的作業'], ['practice English', '練習英文'], ['my dream', '我的夢想'], ['my goal', '我的目標']], ex: 'Today I will practice English.' },
      { zh: '想謝謝別人', frames: ['I am thankful for ___.', 'I have ___.', 'I will thank ___ today.'], words: [['my family', '我的家人'], ['my friends', '我的朋友'], ['a warm home', '溫暖的家'], ['good teachers', '好老師'], ['my mom', '我媽媽']], ex: 'I am thankful for my family.' },
    ],
    checks: ['用 I、It is OK 或 Tomorrow 開頭', '說「我可以、我會」，不說「我不能」', '是對現在的我有用的話'],
  },

  poster: {
    title: 'Movie Poster',
    about: '想一個 Macbeth 的電影續集，再寫成英文介紹。照著 5 個步驟做。',
    question: 'How did Fleance become the King of Scotland?',
    clues: [
      { page: 'p. 2', en: 'Banquo is “the father of kings.”', zh: '女巫說，Banquo 的後代會當國王。' },
      { page: 'p. 17', en: 'Fleance ran away.', zh: '有人殺了 Banquo，他的兒子 Fleance 在黑暗中逃走了。' },
      { page: 'p. 37', en: 'Malcolm is King of Scotland.', zh: 'Macbeth 死後，當上國王的是 Malcolm，不是 Fleance。' },
    ],
    ideas: [
      ['where', 'Fleance 逃去哪裡？'],
      ['who', '他遇到誰？誰幫了他？'],
      ['problem', '他遇到什麼困難？'],
      ['malcolm', '國王 Malcolm 後來怎麼了？'],
      ['how', 'Fleance 最後怎麼當上國王？'],
    ],
    genres: [
      { en: 'mystery', zh: '懸疑', words: [['secret', '祕密'], ['strange', '奇怪的'], ['a clue', '線索'], ['the truth', '真相'], ['find out', '發現']], frame: 'No one knew the truth about ___.' },
      { en: 'horror', zh: '恐怖', words: [['dark', '黑暗的'], ['a ghost', '鬼'], ['scream', '尖叫'], ['afraid', '害怕的'], ['blood', '血']], frame: 'One dark night, he saw ___.' },
      { en: 'psychological', zh: '心理', words: [['dream', '夢；作夢'], ['voice', '聲音'], ['afraid', '害怕的'], ['alone', '獨自'], ['imagine', '想像']], frame: 'Every night, he heard ___.' },
      { en: 'drama', zh: '戲劇', words: [['family', '家人'], ['cry', '哭'], ['promise', '承諾'], ['forgive', '原諒'], ['hope', '希望']], frame: 'He promised to ___.' },
      { en: 'romance', zh: '愛情', words: [['fall in love', '墜入愛河'], ['a princess', '公主'], ['marry', '結婚'], ['heart', '心'], ['smile', '微笑']], frame: 'He fell in love with ___.' },
      { en: 'fairy tale', zh: '童話', words: [['magic', '魔法'], ['once upon a time', '從前'], ['a witch', '女巫'], ['a wish', '願望'], ['happily', '快樂地']], frame: 'Once upon a time, there was ___.' },
      { en: 'comedy', zh: '喜劇', words: [['funny', '好笑的'], ['by mistake', '不小心'], ['laugh', '大笑'], ['silly', '傻傻的'], ['a joke', '笑話']], frame: 'By mistake, he ___.' },
      { en: 'action', zh: '動作', words: [['fight', '打鬥'], ['a sword', '劍'], ['run', '跑'], ['save', '拯救'], ['brave', '勇敢的']], frame: 'He picked up his sword and ___.' },
    ],
    parts: [
      ['title', 'Title', '片名', '短一點，讓人想看。', ['The Return of ___', 'The Last ___', 'King ___'], 1],
      ['setting', 'Setting', '時間和地點', '故事在哪裡？什麼時候？', ['Many years later, Fleance lived in ___.', 'It was a ___ night in ___.'], 2],
      ['characters', 'Characters', '角色', '有誰？他們是什麼樣的人？', ['Fleance was a ___ young man.', 'He met ___. She / He was ___.'], 2],
      ['plot', 'Plot', '劇情', '發生什麼事？遇到什麼困難？', ['He wanted to ___, but ___.', 'One day, ___.', 'Then, he ___.'], 4],
      ['ending', 'Ending', '結局', 'Fleance 怎麼當上國王？', ['At last, Fleance ___.', 'He became king because ___.', 'Will he ___?'], 3],
    ],
    goal: '目標：8–10 句，約 60–80 個英文字。',
    // Feedback types. G1 and G3 are from the approved writing-feedback bank.
    bank: {
      S1: { name: '看不出時間或地點', why: '先告訴觀眾故事在哪裡、什麼時候，大家才進得去故事。', bad: 'The pig built a house.', good: 'Long ago, the pig built a house near a forest.' },
      S2: { name: '不知道主角想要什麼', why: '主角想要一樣東西，故事才會往前走。', bad: 'Cinderella was a girl.', good: 'Cinderella was a kind girl. She wanted to go to the party.' },
      S3: { name: '事情跳太快', why: '兩件事中間要說「為什麼」或「怎麼做到的」。', bad: 'The wolf came. The pigs were safe.', good: 'The wolf came, but the brick house was strong. The pigs were safe.' },
      S4: { name: '還沒說 Fleance 怎麼當上國王', why: '這是整個故事要回答的問題，結局要說出方法。', bad: 'Cinderella was a princess.', good: 'The shoe fit Cinderella, so she married the prince and became a princess.' },
      S5: { name: '和小說的線索不合', why: '你可以自由想後續，但要接得上小說已經發生的事。再看一次步驟 1。', bad: '（小說：狼吃了奶奶）Grandma went shopping that day.', good: '（小說：狼吃了奶奶）The hunter heard a sound and saved Grandma.' },
      S6: { name: '感覺還不像你選的類型', why: '加一兩個有氣氛的字，觀眾就感覺得到。看步驟 3 的字詞。', bad: '（恐怖）He went into the house.', good: '（恐怖）He went into the dark, cold house.' },
      G1: { name: 'Because 自己當一句', why: 'Because 開頭的句子只有半句話。要接在前一句後面，或改用 This is because … 開頭。', bad: 'I like summer. Because I can swim.', good: 'I like summer. This is because I can swim.' },
      G3: { name: '說過去的事沒用過去式', why: '故事已經發生了，動詞要用過去式；否定句用 didn’t＋原形。', bad: 'Yesterday my dad cook dinner. He not use salt.', good: 'Yesterday my dad cooked dinner. He didn’t use salt.' },
    },
  },
};
if (typeof module !== 'undefined') module.exports = { TASKS };
