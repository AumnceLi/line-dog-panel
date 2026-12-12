# 线条小狗面板（树莓派 4B + 触摸屏）备份

这套文件是树莓派 4B（1024×600 触摸屏）上「线条小狗」Home Assistant 面板的全部自写代码与配置。

## 目录

| 路径 | 内容 |
|---|---|
| `www/` | 自写 Lovelace 卡片（JS） |
| `ha/` | HA 的 YAML 配置（configuration / automations / scripts / secrets） |
| `hitokoto/j.json` | 每日一句语料库（一言 j 分类，网易云热评） |
| `lovelace-line-dog.json` | 面板布局（10 个页面，仅 `lovelace/config` 导出，可直接重新导入） |
| `bin/` | 系统脚本（看门狗、备份、关机、网络监控等） |
| `systemd/` | TouchKio kiosk 服务、ha-netd 服务、TouchKio 启动参数 |
| `crontab.txt` | 定时任务快照 |

## 自写卡片一览

| 卡片 | 作用 |
|---|---|
| `weather-bg.js` | 全局模块：动态天气背景、点击路由、左右滑动、浮动小狗、月亮相位、防烧屏 |
| `local-weather.js` | 本地天气卡（国内接口 + 缓存，点卡片进天气页） |
| `pomodoro.js` | 番茄钟（25/5/15，状态存 localStorage，跨重启保留） |
| `daily-dog.js` | 每日一句（一言语料库）+ 线条小狗 GIF，整卡点击换句 |
| `next-events.js` | 临近事件（合并假期、3 行大字） |
| `cartoon-calendar.js` | 卡通月历（事件标签） |
| `pi-live.js` / `pi-net.js` | 树莓派 CPU/温度/内存、网络状态 |
| `event-list.js` / `flip-countdown.js` / `sun-arc.js` | 日程列表、翻页倒计时、太阳轨迹 |

## 恢复步骤（新机器）

```bash
# 1. 装 HA（Docker），配置目录放到 ~/ha/config
# 2. 还原 YAML
cp ha/*.yaml ~/ha/config/

# 3. 还原创卡
cp www/*.js ~/ha/config/www/
mkdir -p ~/ha/config/www/hitokoto && cp hitokoto/j.json ~/ha/config/www/hitokoto/

# 4. 还原脚本
cp bin/*.sh bin/*.py ~/bin/ && chmod +x ~/bin/*.sh ~/bin/*.py

# 5. ha-netd（网络/天气/小狗位置本地服务）
sudo cp bin/ha-netd.py /usr/local/bin/
sudo cp systemd/ha-netd.service /etc/systemd/system/
sudo systemctl enable --now ha-netd

# 6. kiosk 服务
cp systemd/touchkio.service ~/.config/systemd/user/
cp systemd/Arguments.json ~/.config/touchkio/
systemctl --user enable --now touchkio

# 7. 定时任务
crontab crontab.txt

# 8. 面板布局
#    浏览器打开 HA → 编辑面板 → 右上角 ⋮ → 原始配置编辑器 → 粘贴 lovelace-line-dog.json
```

## 关键背景

- 触摸屏 1024×600，主界面两栏：每栏内容高 **552px**（顶部留 24px），两栏底边对齐在 576px
- 第二屏（左滑进入）：番茄钟 + 每日一句
- 卡片统一风格：毛玻璃 `rgba(255,253,248,.20)` + 3px 深色边 + 30px 圆角 + 羽化遮罩
- 字体：ZCOOL KuaiLe
- 米家插座每天 23:55 优雅关机 / 次日 07:30 来电开机，故 `crontab` 里没有凌晨任务
