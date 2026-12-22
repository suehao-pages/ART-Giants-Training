HoopSlot V130 — Spiele 积分榜颜色修正
基于已验证部署的 V129。只调整 Volt Black（荧光青柠）和 Pink Noise（黑樱粉）主题中的非自队排名徽章。其他队伍深绿 / 深粉配浅色数字；SG ART Giants Düsseldorf 3 自队保留当前浅亮主题色。所有积分榜共用此规则，包括预赛A/B、Meisterrunde、Platzierungsrunde。其他四套主题不变。

更新：在 GitHub 同一个 commit 替换 index.html 和 service-worker.js，等待 Pages 部署，再完全关闭并重新打开 PWA。Supabase 无需任何改动，不要重新执行 V129 SQL。其余文件不动。

已用本地 Chromium 渲染器验证 6 套主题 × 4 种积分榜选择，确保自队颜色和其他主题未改变。生产前端尚未更改。
