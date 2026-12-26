# 拾光小窝 · 100% 免费跨端联网与双端（安卓 `.apk` + 对象 iOS）完整打包指南

你的 Supabase 云端（`https://nanvqrbdbevnemrnmyex.supabase.co`）8 张数据表、Realtime 实时推送与图片存储桶已经全部就绪，Capacitor Android (`android/`) 与 iOS (`ios/`) 双端原生工程及全套奶油暖橘 PNG 桌面图标、暖米白启动页也已初始化完毕。

---

## 一、给对象的 iPhone（iOS）免费安装（两种方式）

### 方式 1（最推荐）：免签、永不掉签、0 费用原生全屏 App
> 无需 Mac 电脑、无需苹果开发者 $99 年费，绝不会 7 天闪退，且和你安卓 `.apk` 连接同一个 Supabase 云端秒级实时同步。

1. 将本目录 `d:\apps\my_apps\couple-space` 上传到你的 GitHub 私有仓库（`.gitignore` 已自动排除 `.env`）。
2. 打开 [https://vercel.com](https://vercel.com)（免费注册）→ **Add New Project** 导入你的仓库。
3. 在 **Environment Variables** 填入两项前端公开变量（**切勿填入 `SUPABASE_SECRET_KEY`**）：
   - `VITE_SUPABASE_URL` = `https://nanvqrbdbevnemrnmyex.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = `sb_publishable_Uo4jxTRroAhRlaSqZXwupw_x9mIoPYP`
4. 点击 **Deploy**，约 30 秒生成专属 HTTPS 网址。
5. 让对象在 iPhone 自带 **Safari** 打开该网址 → 点击底部 **「分享」** → 选择 **「添加到主屏幕」** → 点右上角 **「添加」**，桌面即刻出现专属「拾光小窝」高清图标，点开即为 100% 全屏无地址栏原生体验！

### 方式 2：编译 iOS `.ipa` 安装包（如果你有 Mac 或 AltStore/Sideloadly 自签工具）
- **GitHub 云端免费编译未签名 `.ipa`**：项目已配置 [.github/workflows/build-ios.yml](./.github/workflows/build-ios.yml)，在 GitHub 仓库配好上述两个 Secrets 后，进入 **Actions → Build iOS Unsigned IPA → Run workflow**，即可免费借用 GitHub macOS 机器产出 `couple-space-unsigned.ipa`，下载后配合 Sideloadly / AltStore 安装到 iPhone。
- **在 macOS 本地使用 Xcode 编译**：
  ```bash
  pnpm install
  pnpm run build
  node scripts/generate-icons.mjs
  npx cap sync ios
  npx cap open ios
  ```
  在 Xcode 中选择对象连接好的 iPhone（或 `Product -> Archive`）即可直接装机或导出 `.ipa`。

---

## 二、给你的安卓手机免费编译 `.apk` 安装包

### 方式 1（最省事，电脑无需装 Android Studio）：GitHub Actions 免费云编译 `.apk`
项目已配好 [.github/workflows/build-android.yml](./.github/workflows/build-android.yml)：
1. 将代码推送到 GitHub 仓库。
2. 进入仓库 **Settings → Secrets and variables → Actions**，新增两个 Secrets：
   - `VITE_SUPABASE_URL` = `https://nanvqrbdbevnemrnmyex.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = `sb_publishable_Uo4jxTRroAhRlaSqZXwupw_x9mIoPYP`
3. 进入 **Actions → Build Android APK → Run workflow**，约 3 分钟编译完毕。
4. 在构建页面底部的 **Artifacts** 下载 `拾光小窝-android-apk`，解压出 `app-debug.apk` 传到安卓手机点击安装即可！

### 方式 2：本地安装 Android Studio + JDK 21 后直接编译 `.apk`
```powershell
pnpm run build
node scripts/generate-icons.mjs
npx cap sync android
cd android
.\gradlew.bat assembleDebug
```
编译产物位于：`android\app\build\outputs\apk\debug\app-debug.apk`。
*(如需打开 Android Studio 图形化导出正式签名 Release `.apk`，运行 `npx cap open android` 后点击 `Build -> Generate Signed Bundle / APK`。)*

---

## 三、双人首次牵手配对
1. **你的安卓手机**打开「拾光小窝」→ 输入你们约定的恋爱暗号 → 设置**你的昵称、头像、代表色**与恋爱起始日 → 进入小窝。
2. **对象的 iPhone**打开「拾光小窝」→ 输入**同一个恋爱暗号** → 自动提示已找到你创建的小窝 → 设置**她的昵称与头像** → 点「牵手进入小窝」，双方瞬间进入实时同步！
