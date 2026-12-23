# 参与贡献

感谢你愿意改进 `dsh-collapsible-panels`！无论是报告问题、改进文档还是提交代码，都很有帮助。

## 报告问题

- 先搜索已有 [Issues](https://github.com/Trajan-by/dsh-collapsible-panels/issues)，避免重复。
- 使用仓库的 issue 模板，附上 DSH 版本、插件版本、操作系统、复现步骤和截图。
- 截图前请先隐去会话名、工作区名、本地路径等隐私信息。

## 本地开发

要求：Node.js 20 或更高版本。运行时本身零依赖、无需构建。

```bash
git clone https://github.com/Trajan-by/dsh-collapsible-panels.git
cd dsh-collapsible-panels
npm test
```

在 DSH 中手动验证：

```bash
dsh plugin --profile desktop add .
```

安装后刷新界面或重启 DSH。修改 `client.js` 后需要重新加载界面才能看到效果。

## 目录结构

| 路径 | 用途 |
| --- | --- |
| `client.js` | 浏览器端 UI 增强：注入折叠标题、样式与状态持久化 |
| `index.js` | DSH 宿主端入口占位 |
| `cordis.patch.yml` | DSH bundle 补丁声明 |
| `test/` | 使用 Node 内置测试运行器的零依赖测试 |
| `.github/` | CI 工作流与 issue / PR 模板 |

## 代码约定

- 保持**零运行时依赖、无构建步骤**；样式用原生 CSS 字符串注入，不引入框架或工具链。
- 只操作 DSH 侧边栏的 DOM 结构，不读写会话数据、不发起网络请求；折叠状态只写入 `localStorage`。
- DSH 的 CSS class 名带哈希前缀，请继续用 `[class*="_sectionHeader"]` 这类子串选择器，并在找不到节点时安静退出，不影响 DSH 本身。
- 新增行为时请同步补充 `test/client.test.mjs`。

## 提交与 Pull Request

- 从 `main` 创建分支，例如 `fix/workspace-toggle` 或 `feat/xxx`。
- 提交信息采用 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/v1.0.0/)：`feat:`、`fix:`、`docs:`、`test:`、`chore:`。
- 提交前运行 `npm test`；界面改动请在 PR 中附上截图或录屏。
- 在 PR 描述里写清改动目的和验证方式。

## 行为准则

参与本项目即表示你同意遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。
