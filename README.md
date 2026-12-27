# SmartPan

SmartPan 是一个轻量、可自托管的 Docker 影音工作台：连接 **115 / 123 / 光鸭云盘**，把网盘视频整理成 **Emby** 可直接播放的 **STRM 媒体库**，并提供目录整理、TMDB/JAV 刮削、海报墙、字幕下载、自动联动、WebDAV、本地挂载和 Emby 反代。

> STRM 媒体库只写入文本索引，视频仍然保存在你的网盘里。手动云端文件管理、跨盘复制或移动会直接操作网盘文件。

## 界面预览

![SmartPan 控制台](./docs/preview.png)

<table>
  <tr>
    <td width="50%"><img src="./docs/screenshots/libraries.png" alt="媒体库" width="100%"></td>
    <td width="50%"><img src="./docs/screenshots/organize.png" alt="目录整理" width="100%"></td>
  </tr>
  <tr>
    <td width="50%"><img src="./docs/screenshots/posterwall.png" alt="海报墙" width="100%"></td>
    <td width="50%"><img src="./docs/screenshots/automations.png" alt="自动联动" width="100%"></td>
  </tr>
</table>

## 主要功能

- **多网盘接入**：115 网盘（扫码 / Cookie）、123 云盘（开放平台凭证、手机号密码或 123 App 扫码）、光鸭云盘（短信验证码）；支持多账号。
- **STRM 媒体库**：递归扫描网盘视频，保留目录结构，生成 Emby 可读的 `.strm`，支持增量更新、电影多版本和电视剧季集。
- **目录整理**：识别片名、年份、TMDB ID、剧集季集和 JAV 番号，批量规范网盘文件名；支持重复冲突合并、手动识别和独立定时。
- **TMDB 刮削与海报墙**：写入 NFO、海报、背景图、logo、演员和分集信息；支持 OMDb 补全评分。
- **JAV 番号刮削**：按番号匹配并写入 NFO、封面、剧照和缩略图，支持多个刮削源和源优先级。
- **字幕下载**：支持 OpenSubtitles、Assrt、SubDL、射手影音、迅雷看看、SubHD、字幕库等来源，自动解包并对应 STRM。
- **自动联动**：按时间、间隔或 115 / 123 / 光鸭云盘离线下载完成触发，串行执行同步、刮削、Emby 刷库、整理和延时任务。
- **跨盘传输**：115、123、光鸭云盘之间可互相复制或移动文件和文件夹，任务列表显示实时进度和速度。
- **文件管理**：云端文件支持上传文件和文件夹；115、123、光鸭云盘支持离线下载和离线任务查看。
- **播放与共享**：服务端中转 / 302 直链、WebDAV、本地挂载、Emby 反代和播放令牌。

### 使用前说明

- 123 云盘支持 **手机号 / 账号密码登录**和 **123 App 扫码登录**（均无需开发者权益包）；也可以使用开放平台 Client ID / Client Secret，此时需要开通**开发者权益包**。网页端登录只保存登录凭证，不保存密码。
- 123 云盘账号密码或扫码登录使用网页端会话；123 云盘可能在手机 App 或其他设备重新登录后把该会话挤下线，此时需要重新登录 SmartPan。需要长期与 App 同时使用，建议改用开放平台 Client ID / Client Secret。
- 光鸭云盘非会员的网页接口限制单文件 10MB，大文件播放需要先在账号卡片启用“大文件播放”客户端通道。
- WebDAV 目前为只读。
- 跨盘传输会经过 SmartPan 中转，单个文件上限 5GB，会占用服务器临时磁盘和带宽。

## 部署

### 1. 准备目录

```bash
git clone https://github.com/SmartSir-2016/SmartPan.git
cd SmartPan
mkdir -p data strm
cp .env.example .env
```

Linux 下建议把数据目录交给容器用户（默认 UID/GID 为 1000）：

```bash
sudo chown -R 1000:1000 data strm
```

### 2. 启动

```bash
docker compose up -d --build
```

没有 Compose v2 插件时使用：

```bash
docker-compose up -d --build
```

启动后打开：

```text
http://<服务器 IP>:8080
```

默认账号密码均为：

```text
账号：smartpan
密码：smartpan
```

首次登录后请到 **设置 → 管理登录** 修改。群晖可使用 **Container Manager → 项目** 导入 `docker-compose.yml`。

### 3. 使用 Docker Hub 镜像

镜像地址：[smartsir2016/smartpan](https://hub.docker.com/r/smartsir2016/smartpan)

```bash
docker pull smartsir2016/smartpan:latest
docker tag smartsir2016/smartpan:latest smartpan:latest
docker compose up -d --no-build
```

如需本地挂载功能，使用 FUSE 配置：

```bash
docker compose -f docker-compose.yml -f docker-compose.fuse.yml up -d --build
```

### 4. 基本配置

1. 在 **设置 → 播放地址** 填写播放地址，例如 `http://192.168.1.10:8080`，不要填写 `localhost`。
2. 在 **设置 → 网盘账号** 添加 115、123 或光鸭云盘账号。
3. 在 **媒体库** 选择网盘目录，创建媒体库并同步 STRM。
4. 让 Emby 扫描本地 `strm` 目录，或配置 Emby API Key 后刷新媒体库。

## JAV 刮削

- 在 **海报墙 → 刮削设置** 勾选需要 JAV 刮削的媒体库；未选中的媒体库继续使用 TMDB。
- 可用源：**JavBus、JavDB、JAV321、AVSOX**；支持拖拽调整优先级，前一个失败会自动尝试下一个。
- 按番号匹配，自动忽略下载站前缀；支持在目录整理设置中追加自定义番号前缀。
- JAV 写入的 NFO 包含番号，可写入封面、剧照和 `thumb.jpg`。
- 海报比例可按 JAV 单独设置：右侧裁切 2:3、居中裁切 2:3、补齐 2:3 或保持原图。
- JavDB 需要登录时，可在设置中填写 JavDB Cookie；Cookie 与出口 IP、User-Agent 相关，失效后需要重新复制。
- JAV 刮削不需要 TMDB API Key。

![刮削设置](./docs/screenshots/scraper-settings.png)

![JAV 详情](./docs/screenshots/jav-detail.png)

## 自动联动

自动联动用于把多个任务串成一条流程，支持以下触发条件：

- 每天定时
- 每周定时
- 固定间隔
- 115 / 123 / 光鸭云盘离线下载完成

可串联的任务包括：

- 执行 STRM 同步
- 刮削本地 STRM 元数据
- Emby 全局或指定媒体库刷库
- 刷新整理目录
- 执行整理任务
- 延时等待

联动会按顺序串行执行，支持页面进度、任务日志和下次执行时间；启用后会接管相关媒体库和整理目录的独立定时，停用后恢复原计划。

## 部署常见问题

### 115 登录失效

重新扫码登录；也可以到 **设置 → 测试连接** 检查 Cookie 是否有效。

### STRM 已生成，但 Emby 播放失败

- 确认播放地址不是 `localhost`，并且 Emby 容器可以访问；
- 浏览器直接打开 STRM 中的地址测试；
- 尝试把媒体库切换为 **服务端中转**；
- 重置播放令牌后需要重新同步；
- 查看日志：`docker logs -f smartpan`。

### Emby 扫描不到内容

- 确认 Emby 媒体库指向的是宿主机上的 `strm` 目录；
- 在 Emby 中手动扫描；
- 配置 Emby API Key 后点击刷新媒体库；
- 检查 `.strm` 文件是否已经生成。

### 无法获取媒体信息 / ffprobe 失败

优先使用 **服务端中转**；如果使用 302 直链，确认 Emby 能访问网盘 CDN，并确保播放器使用的 User-Agent 能解析临时地址。

### 端口被占用

修改 `.env` 中的 `SMARTPAN_PORT`，或修改 Compose 的端口映射。

### Docker 拉取或构建失败

网络无法访问 Docker Hub 时，可先直接拉取镜像：

```bash
docker pull smartsir2016/smartpan:latest
```

如果本地构建时 `node:22-alpine` 拉取失败，可在 `.env` 中设置镜像源后重新构建：

```bash
NODE_IMAGE=docker.1ms.run/library/node:22-alpine
```

### 构建时 npm 安装超时

```bash
NPM_REGISTRY=https://registry.npmmirror.com docker compose build
```

### 看不到 Docker Compose 的 `-d` 参数

说明系统安装的是旧版 Compose：

```bash
docker-compose up -d --build
```

### 权限或挂载问题

确认 `data`、`strm` 目录对容器用户可写；本地挂载还需要 `/dev/fuse` 和对应的 FUSE Compose 配置。

## 免责声明

SmartPan 是个人自托管工具，与 115 云盘、123 云盘、光鸭云盘及 Emby 官方均无关联。请遵守相关网盘的服务条款和当地法律法规，仅管理你有权访问的内容。因使用本工具导致的账号限制、数据丢失或其他损失，由使用者自行承担。

## 支持SmartPan

如果这个项目对你有帮助，欢迎 Star 或赞赏支持。

<img src="./docs/donate.png" alt="SmartPan 赞赏码" width="350" />

## License

[PolyForm Noncommercial License 1.0.0](./LICENSE)

SmartPan 采用 PolyForm Noncommercial License 1.0.0，仅限非商业用途。商业使用需要另行取得授权。

第三方依赖（如 `sharp`）仍适用各自的许可证；本项目不重新授权这些第三方组件。
