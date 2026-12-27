# SmartPan

SmartPan 是一个轻量、可自托管的媒体工作台：把 **115 / 123 / 光鸭云盘** 映射为 **Emby** 可以直接播放的 `STRM` 媒体库，并提供目录整理、TMDB/JAV 刮削、海报墙、字幕下载、自动联动、WebDAV 和 Emby 反代。

![SmartPan 控制台](https://raw.githubusercontent.com/SmartSir-2016/SmartPan/main/docs/preview.png)

## Docker 镜像

```bash
docker pull smartsir2016/smartpan:1.0.7
docker pull smartsir2016/smartpan:latest
```

镜像架构：`linux/amd64`。

## 主要功能

- 支持 115、123、光鸭云盘多账号管理，123 云盘支持开放平台凭证、手机号密码或 App 扫码登录
- 多网盘目录浏览、STRM 媒体库、WebDAV 共享、Emby 反代
- 云端文件支持上传文件和文件夹，115 / 123 / 光鸭云盘支持离线下载和任务查看
- 支持 115 / 123 / 光鸭云盘之间互相复制或移动文件和文件夹，实时显示进度与传输速度
- 光鸭云盘非会员大文件播放客户端通道
- 目录整理、自动联动、海报墙、字幕和媒体库独立计划；自动联动支持 115 / 123 / 光鸭云盘离线完成后触发
- 支持 Docker 自托管部署

## 快速部署

```bash
mkdir -p smartpan/data smartpan/strm
cd smartpan
cp .env.example .env
docker compose up -d --build
```

首次打开 `http://<服务器 IP>:8080`，默认账号和密码均为 `smartpan`，登录后请立即到 **设置 → 管理登录** 修改。

## 项目地址

- GitHub：https://github.com/SmartSir-2016/SmartPan
- Release：https://github.com/SmartSir-2016/SmartPan/releases
- 完整文档：https://github.com/SmartSir-2016/SmartPan#readme

## License

PolyForm Noncommercial License 1.0.0。仅限非商业用途；商业使用需另行取得授权。
