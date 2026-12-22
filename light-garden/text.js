/* 全部文字。日语为主；改完运行 tools/fonts.sh 更新字体子集 */
const TEXT = {
  ja: { title: '光の庭', sub: ['鏡を回して、', '花をぜんぶ起こそう'], start: 'はじめる', cont: 'つづける', map: '庭をえらぶ', next: 'つぎの庭', endless: '終わらない庭', again: 'もうひとつ',
    ch: ['はじまりの光', '紗の鏡', '色の葉', '蔓の糸', '双子の茸', '眠る蛾'],
    intro: ['鏡を回し、光を花へ届ける', '光の半分を返し、半分を通す', '決まった色の光だけを通す', '蔓で結ばれた鏡は、いっしょに回る', '片方に入った光は、もう片方から出る', '眠る蛾は、照らさずそっとしておく'],
    say: [['タップで少し回る。押して引くと、指のほうを向く', '光は何度でも曲がれる', 'プリズムは光を赤・緑・青に分ける', '輪は花の好きな色。赤と緑で黄色', '光は花を通りぬけて進む', '輪が三色なら、三つの光がそろって咲く'], ['紗の鏡は光を二つに分ける'], ['葉と同じ色の光だけが通る'], ['同じ蔓の鏡は同時に回る'], ['光は向きを変えずに、もう一方から出る'], ['蛾に光が当たると、庭は完成しない']],
    hint: '鏡をひとつ合わせました', win: '開花', gold: '最少の手で咲きました', moves: n => n + ' 手', nth: n => '終わらない庭 ' + n, all: 'すべての庭が咲きました', menu: '庭をえらぶ', sound: '音', marks: '色のしるし', reset: 'やり直す', hintBtn: 'ヒント', close: '閉じる', prev: '前の章', fwd: '次の章' },
  en: { title: 'Light Garden', sub: ['Turn the mirrors.', 'Wake every flower.'], start: 'Begin', cont: 'Continue', map: 'Gardens', next: 'Next garden', endless: 'Endless garden', again: 'Another garden',
    ch: ['First Light', 'Veil Mirrors', 'Tinted Leaves', 'Vines', 'Twin Mushrooms', 'Sleeping Moths'],
    intro: ['Turn the mirrors and bring light to the flowers', 'Half the light turns, half passes through', 'Only one colour of light gets through', 'Mirrors joined by a vine turn together', 'Light enters one and leaves the other', 'Let the moths sleep. Keep light off them'],
    say: [['Tap to turn a little. Drag outward to point the mirror', 'Light can turn many corners', 'A prism splits light into red, green and blue', 'The ring shows what a flower needs. Red and green make yellow', 'Light passes through flowers and travels on', 'A ring of three colours needs all three lights at once'], ['A veil mirror splits light in two'], ['Only light of the leaf’s colour passes'], ['Mirrors on one vine turn together'], ['Light leaves the other twin in the same direction'], ['The garden stays unfinished while a moth is lit']],
    hint: 'One mirror set for you', win: 'Bloom', gold: 'Fewest moves', moves: n => n + (n === 1 ? ' move' : ' moves'), nth: n => 'Endless ' + n, all: 'Every garden is in bloom', menu: 'Gardens', sound: 'Sound', marks: 'Colour marks', reset: 'Restart', hintBtn: 'Hint', close: 'Close', prev: 'Previous chapter', fwd: 'Next chapter' },
  zh: { title: '光的花园', sub: ['转动镜子，', '叫醒每一朵花'], start: '开始', cont: '继续', map: '选花园', next: '下一片花园', endless: '无尽花园', again: '再来一片',
    ch: ['初光', '纱镜', '滤色叶', '藤蔓', '双生蘑菇', '睡蛾'],
    intro: ['转动镜子，把光送到花上', '一半的光被反射，一半穿过去', '只让一种颜色的光通过', '同一根藤上的镜子会一起转', '光从一朵进去，从另一朵出来', '别照到睡着的蛾'],
    say: [['点一下转一格，按住往外拖，镜子就朝向手指', '光可以转很多次弯', '棱镜把光分成红、绿、蓝', '光环是花要的颜色，红加绿是黄', '光会穿过花继续往前', '三色光环要三种光一起到'], ['纱镜把一束光分成两束'], ['只有和叶子同色的光能通过'], ['同一根藤上的镜子同时转'], ['光从另一朵出来，方向不变'], ['蛾被照到时，花园不算完成']],
    hint: '转好了一面镜子', win: '花开', gold: '用了最少的步数', moves: n => n + ' 步', nth: n => '无尽花园 ' + n, all: '所有花园都开了', menu: '选花园', sound: '声音', marks: '颜色标记', reset: '重来', hintBtn: '提示', close: '关闭', prev: '上一章', fwd: '下一章' }
};
