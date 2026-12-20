ARG NODE_IMAGE=node:22-alpine
FROM ${NODE_IMAGE}

RUN apk add --no-cache su-exec tzdata fuse3 rclone \
  && echo user_allow_other >> /etc/fuse.conf \
  && mkdir -p /app /data /strm /app/mounts \
  && chown -R node:node /app /data /strm /app/mounts

# RAR/7z 字幕压缩包需要 7zip；单独一层，避免让上面的 apk 缓存失效。
RUN (timeout 120 apk add --no-cache 7zip \
  || (sed -i 's#https://dl-cdn.alpinelinux.org#https://mirrors.aliyun.com#g' /etc/apk/repositories \
      && apk add --no-cache 7zip))

WORKDIR /app
ARG NPM_REGISTRY=https://registry.npmmirror.com

ENV NODE_ENV=production \
    PORT=8080 \
    HOST=0.0.0.0 \
    DATA_DIR=/data \
    STRM_DIR=/strm \
    TZ=Asia/Shanghai

# 只安装运行时依赖。这里故意不 COPY 完整 package.json：
# 每次发布都会改 package.json 的 version，如果先 COPY 它，npm 层每次都会失效并重新下载 sharp。
RUN npm config set fetch-retries 1 \
  && npm config set fetch-retry-mintimeout 2000 \
  && npm config set fetch-retry-maxtimeout 8000 \
  && npm config set fetch-timeout 30000 \
  && printf '%s\n' '{"name":"smartpan-build","private":true,"dependencies":{"sharp":"^0.35.6"}}' > package.json \
  && registry="${NPM_REGISTRY}" \
  && fallback="https://registry.npmjs.org" \
  && if [ "$registry" = "$fallback" ]; then fallback="https://registry.npmmirror.com"; fi \
  && (timeout 180 npm install --omit=dev --no-audit --no-fund --no-package-lock \
        --registry="${registry}" \
      || (rm -rf node_modules \
          && npm cache clean --force \
          && timeout 180 npm install --omit=dev --no-audit --no-fund --no-package-lock \
               --registry="${fallback}")) \
  && rm -f package.json package-lock.json \
  && npm cache clean --force

COPY package.json ./
COPY src ./src
COPY public ./public
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

RUN chmod +x /usr/local/bin/docker-entrypoint.sh \
  && chown -R node:node /app

VOLUME ["/data", "/strm"]
EXPOSE 8080 18096 5211

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/api/health >/dev/null 2>&1 || exit 1

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "src/server.js"]
