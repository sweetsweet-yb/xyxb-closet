# 雪宝 Closet

温柔、清爽的响应式个人物品收纳簿，可同时记录衣物与日常用品。第一阶段包括物品管理、多张照片、收藏、衣物季节/颜色、日用品分类、分层收纳位置，以及按名称/类别/颜色/备注/位置搜索。

## 本地运行

需要 Node.js 20.19+ 或 22.12+。

```bash
npm install
npm run dev
```

打开 Vite 输出的本地网址。没有 Supabase 环境变量时使用本机 `localStorage`，并展示衣物与日用品示例；数据留在当前浏览器，不会自动跨设备同步。可以复制 `.env.example` 为 `.env.local` 配置云端。

## Supabase 云端设置

1. 创建 Supabase 项目，在 Authentication 的 Providers 中启用 Email。建议开启邮箱确认，并配置正确的 Site URL 和 Redirect URLs。
2. 在 Supabase SQL Editor 中运行 [`supabase/schema.sql`](supabase/schema.sql)。脚本只创建 `closet_places`、`closet_items` 表、各自的 RLS policy 与私有 `closet-photos` bucket；不会修改现有数据表。
3. 从项目的 API 设置复制 Project URL 和 anon/public key，填入 `.env.local`：

   ```dotenv
   VITE_SUPABASE_URL=https://你的项目.supabase.co
   VITE_SUPABASE_ANON_KEY=你的公开anon或publishable key
   ```

4. 重启开发服务器。第一次使用时创建邮箱账户，登录后衣物、日用品与照片保存在云端，同一账户可在多台设备登录同步。

只把公开 anon/publishable key 放在浏览器端，并依赖 RLS 隔离用户数据。绝不要放入 `service_role` key 或数据库密码。照片 bucket 是私有的；图片通过限时签名 URL 显示，单张最多 8 MB。衣物与日用品共享收纳位置和收藏功能。

### 从手机本地模式迁移

保留原来使用的手机、浏览器和网站地址，不要清除浏览器网站数据。配置 Supabase 并部署后，在同一手机上登录账号；如果检测到本地资料，页面会显示迁移提示。建议先下载包含照片的 JSON 备份，再手动选择“导入到云端”。导入会复制位置、物品和照片到当前账号，不会清除手机原始资料；失败时可以重试。若稍后再处理，可点页面上的“从手机导入旧资料”。

## 发布

项目使用标准 Vite 构建，可部署到 Vercel：Framework Preset 选 Vite，Build Command 为 `npm run build`，Output Directory 为 `dist`，并在 Vercel 项目环境变量中设置上面的两个 `VITE_` 值。部署不会由本项目自动触发。需要在 Supabase Auth URL 配置中加入最终网站域名。

## 目录

- `src/`：React + TypeScript 页面与云端/本地数据层。
- `supabase/schema.sql`：可重复运行的表、RLS 与私有照片 bucket 初始化脚本。
- `.env.example`：公开变量名称示例，不包含真实密钥。
