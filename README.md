# dsh-collapsible-panels

给 DeepSeek Harness（DSH）左侧边栏的「功能栏」和「工作区」加上可折叠标题栏的小插件。

纯客户端 UI 插件：不改动任何会话数据，不联网，所有折叠状态只保存在当前浏览器的 `localStorage` 中。

## 功能

### 功能栏

全局功能面板列表：插件、插件市场、自动化任务、上下文洞察、待处理、MCP 连接器、演示文稿……

- 在「新会话」下方增加一行「功能栏」标题与折叠箭头。
- 点击标题行即可折叠 / 展开下面的所有功能入口。
- 默认折叠；首次点击即展开。
- 状态保存在 `localStorage`（`dsh-collapsible-panels:collapsed`），刷新后仍生效。

### 工作区

边栏中部的「工作区」区域（分组切换 / 搜索 / 添加工作区按钮 + 工作区与会话列表）。

- 在原「工作区」标题行最左侧增加折叠箭头，标题与原本的右侧操作按钮保持原位。
- 点击箭头或「工作区」标题文字即可折叠 / 展开整个工作区区域：列表、搜索框和右侧操作按钮一并收起，只留标题行。
- 默认展开。
- 状态保存在 `localStorage`（`dsh-collapsible-panels:workspace-collapsed`），刷新后仍生效。
- 边栏本身收起成窄条时不会干扰原生的窄条图标。

## 兼容性

- 面向 DeepSeek Harness 桌面版 / Web 界面的左侧边栏。
- 纯客户端插件，无运行时依赖、无需构建；通过 DSH 的 sidebar 扩展点注入。
- 当 DSH 侧边栏结构调整导致标题行或列表节点找不到时，插件会安静退出该区域的增强，不影响 DSH 本身使用。

## 安装

在 DSH 中执行（把 `desktop` 换成你正在使用的 profile 名称）：

```powershell
dsh plugin --profile desktop add github:Trajan-by/dsh-collapsible-panels
```

安装后刷新界面或重启 DSH 生效。

也可以克隆本仓库后从本地目录安装：

```powershell
git clone https://github.com/Trajan-by/dsh-collapsible-panels.git
dsh plugin --profile desktop add .\dsh-collapsible-panels
```

## 卸载

```powershell
dsh plugin --profile desktop remove dsh-collapsible-panels
```

卸载后刷新界面或重启 DSH。

## 开发

- `client.js`：浏览器端 UI 增强（折叠栏注入、样式、状态持久化）。
- `index.js`：DSH 宿主端入口占位。
- `cordis.patch.yml`：DSH bundle 补丁声明。
- `package.json`：通过 `dsh.bundle` 与 `dsh.client` 声明可安装的 DSH 插件。

## English

A small client-side plugin for DeepSeek Harness: it adds collapsible sections to the sidebar's top function list (功能栏) and workspace tree (工作区). Each section's open/closed state is saved in `localStorage`; the narrow icon-only sidebar is left untouched. No runtime dependencies, no network access, no build step.

```bash
dsh plugin --profile desktop add github:Trajan-by/dsh-collapsible-panels
```

Refresh the UI or restart DSH after installing.

## License

MIT
