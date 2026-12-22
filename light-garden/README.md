# 光的花园 / Light Garden / 光の庭

转动镜子，把光引到每一朵花上。画面、关卡和声音全部由代码生成，没有图片或音频素材（只从 Google Fonts 加载字体）。

- `engine.js` 光线追踪、穷举求解、关卡生成器（浏览器与 Node 共用）
- `levels.js` 固定下来的 6 关
- `game.js` 画面、操作、声音、中英日文字
- 测试：`node tests/play.js [截图目录]`，用真实点击通关全部关卡
