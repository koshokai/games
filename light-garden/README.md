# 光の庭 / Light Garden / 光的花园

转动镜子，把光引到每一朵花上。6 章 72 关加无尽模式，日语为主，另有英语和中文。画面、关卡、声音全部由代码生成；字体随游戏打包（OFL 许可），运行时不联网。

| 文件 | 作用 |
|---|---|
| `text.js` | 全部文字（改完运行 `tools/fonts.sh`） |
| `engine.js` | 光线追踪、穷举求解、关卡生成 |
| `levels.js` | 固定下来的 72 关，由 `tools/bake.js` 生成 |
| `fx.js` | 背景着色器 |
| `game.js` `style.css` | 画面、操作、界面、声音 |
| `mobile/` | iOS / Android 工程（Capacitor，需要 Node 24） |
| `store/` | 商店文案、图标、截图、隐私政策 |

- 测试：`node tests/play.js [截图目录]`
- 安装包：推送后由 `.github/workflows/light-garden.yml` 自动构建；签名密钥只放在仓库的 Secrets 里（`LG_KEYSTORE_BASE64`、`LG_STORE_PASSWORD`、`LG_KEY_ALIAS`、`LG_KEY_PASSWORD`）
- 上架 iOS：Actions → “光の庭 iOS 上传” → Run workflow，需要 Secrets `ASC_KEY_ID`、`ASC_ISSUER_ID`、`ASC_KEY_P8`、`APPLE_TEAM_ID`
- `mobile/capacitor.config.json` 里的应用编号首次提交商店后就不能再改
