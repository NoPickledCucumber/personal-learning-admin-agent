# 项目约定

- Windows 本机样板使用 Node.js 24+、Fastify、React 和 Vite。首次运行用 `pnpm install --frozen-lockfile` 安装，之后用 `pnpm dev` 启动，用 `pnpm test` 验证。
- 本机笔记服务只监听回环地址，运行数据默认放在 `data/`。测试使用独立临时目录。
- `README.md` 记录整体产品需求和阶段验收。
