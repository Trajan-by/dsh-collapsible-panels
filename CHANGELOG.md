# Changelog

本项目遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 规范，版本号遵循 [Semantic Versioning](https://semver.org/lang/zh-CN/)。

## [Unreleased]

## [0.2.2] - 2026-12-23

### Added

- GitHub Actions CI 工作流，在 Node.js 20 / 22 上检查语法并运行测试。
- 零依赖行为测试（功能栏折叠、工作区折叠、状态持久化、窄条模式、英文界面、卸载清理）。
- 标准开源项目配套文件：`CONTRIBUTING.md`、`CODE_OF_CONDUCT.md`、`SECURITY.md`、issue 模板、PR 模板、`.editorconfig`。
- README 增加状态徽章、界面预览图、开发与贡献说明。

### Changed

- `package.json` 增加 `test` / `check` 脚本，版本升至 `0.2.2`。

## [0.2.1] - 2026-12-23

### Changed

- 工作区折叠按钮补充 `aria-label`，提升可访问性。
- 完善 README 兼容性说明，补充英文安装说明。

## [0.2.0] - 2026-12-23

### Added

- 新增「工作区」区域折叠：点击箭头或标题即可收起工作区与会话列表，状态独立保存在 `localStorage`。
- 边栏窄条模式下自动保持原生图标布局，不注入折叠控件。

### Fixed

- 修复工作区标题行与「功能栏」标题行在箭头对齐、文字起始位置和颜色深浅上的差异。

## [0.1.0] - 2026-12-23

### Added

- 初始版本：在 DSH 左侧边栏「新会话」下方增加可折叠的「功能栏」标题，折叠全部功能入口。
- 折叠状态保存在 `localStorage`，默认折叠。
