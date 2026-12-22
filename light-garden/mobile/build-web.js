// 把游戏复制进 www/，只带运行需要的文件
const fs = require('fs'), path = require('path'), src = path.join(__dirname, '..'), out = path.join(__dirname, 'www');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });
['index.html', 'style.css', 'text.js', 'fx.js', 'engine.js', 'levels.js', 'game.js'].forEach(f => fs.copyFileSync(path.join(src, f), path.join(out, f)));
fs.readdirSync(path.join(src, 'fonts')).forEach(f => fs.copyFileSync(path.join(src, 'fonts', f), path.join(out, 'fonts', f)));
