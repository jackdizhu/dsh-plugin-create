---
name: 缺陷报告
about: 创建缺陷报告帮助我们改进
title: '[缺陷] '
labels: ['bug']
assignees: ''
---
## 描述缺陷
清晰、简洁地描述这个缺陷是什么。
## 复现步骤
1. 使用模板创建 dsh 插件项目
2. 在项目根执行 `npx dsh-plugin-create <插件名> [选项]`（或用 `--local` 使用内置模板）
3. 填写/选择参数（如 description、author、mode、是否安装依赖）
4. 生成后运行 `scripts/auto-register.*` 完成安装、构建与注册
5. 看到如下问题：……
## 预期行为
清晰、简洁地描述你期望发生什么。
## 实际行为
实际发生了什么？必要时附上截图。
## 环境信息
- Node.js 版本：`node --version`
- 生成来源：`npx` 在线模板 / `--local` 内置模板 / `-t` 自定义模板
- 运行平台：`--mode host | client | both`
- 操作系统：Windows / macOS / Linux
- 是否复现于干净目录：是 / 否
## 日志 / 报错
粘贴相关终端日志或报错信息（注意脱敏，勿泄露隐私）。
## 其他补充
其他任何你认为有助于定位问题的信息。