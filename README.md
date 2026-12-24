# TokenScope · Codex 本地用量看板

按项目、会话、提问和模型调用查看输入、缓存、未缓存输入、输出与推理用量。并持续监控优化效果，降低token浪费。展开工具调用可检查参数、返回内容和来源占比，也可导出 CSV。
<img width="2560" height="1270" alt="image" src="https://github.com/user-attachments/assets/f98d427d-f7e1-4321-a87b-0495dfd29309" />

> **当前仅支持 Windows，仅读取当前用户默认的 `%USERPROFILE%\.codex`。**
> 看板不跟随自定义 `CODEX_HOME`，暂不支持 WSL、macOS、Linux、其他 Windows 账户目录或仅保存在云端的会话。运行期间无需 GitHub 账号或 API Key。

## Windows 一键启动

打开 **PowerShell**，复制下面整行并按回车。无需管理员权限，无需单独安装 Node.js、npm 或 Git。

```powershell
irm https://raw.githubusercontent.com/liwhZ/TokenScope/v1.0.0/install.ps1 | iex
```

这条命令会下载并执行 [v1.0.0 安装脚本](https://github.com/liwhZ/TokenScope/blob/v1.0.0/install.ps1)。请确认信任该仓库再运行。脚本自动识别 Windows x64 或 ARM64，下载对应的便携包，核对 SHA-256，解压到 `%LOCALAPPDATA%\TokenScope`，然后在浏览器打开 [本地看板](http://127.0.0.1:49231/)。包内自带 Node.js 运行时，不修改系统 PATH。首次索引可能需要一些时间。

- **再次打开**　重复运行命令即可复用同一版本。也可以按 Win + R，输入 `%LOCALAPPDATA%\TokenScope`，双击 **启动看板.cmd**。
- **停止服务**　关闭网页不会停止后台服务。双击同目录的 **停止看板.cmd**。电脑重启后需手动再次启动。
- **卸载**　先停服，按需备份目录内的 `data`，再删除 TokenScope 程序目录。请保留自己的 `.codex`。
- **没有数据**　确认默认目录下的 `sessions` 或 `archived_sessions` 有 `.jsonl` 或 `.jsonl.zst` 日志。页面约每 3 秒检查变化，用量要等 Codex 写入记录后才会出现。

### 手动下载与故障排查

无法访问脚本或希望先检查文件时，下载 [Windows x64 便携包](https://github.com/liwhZ/TokenScope/releases/download/v1.0.0/TokenScope-windows-x64.zip) 或 [Windows ARM64 便携包](https://github.com/liwhZ/TokenScope/releases/download/v1.0.0/TokenScope-windows-arm64.zip)，完整解压到有写入权限的本地目录，双击 **启动看板.cmd**。校验值见 [Releases](https://github.com/liwhZ/TokenScope/releases/tag/v1.0.0)。GitHub 的 **Code → Download ZIP** 是源码包，需要自行安装 [Node.js 24 或更高版本](https://nodejs.org/en/download)。

<details>
<summary>端口 49231 已被占用，或已有旧版本</summary>

若已有其他版本正在运行，请先停止原服务。安装脚本遇到不同版本或非空的未知目录时会停止，避免覆盖现有文件。旧版用户迁移前请先备份跟踪数据。

也可在便携包目录打开 PowerShell，将端口改为 49232。用同一端口执行启动和停止命令。

```powershell
$env:TOKENSCOPE_PORT = '49232'
.\runtime\node.exe .\launcher.cjs
# 使用完毕后执行
.\runtime\node.exe .\launcher.cjs --stop
```

启动失败时可运行 `.\runtime\node.exe .\server.cjs` 查看错误，按 Ctrl+C 退出。

</details>

## 修改预算并持续跟踪

**Codex 决定实际预算，看板只记录变更。** 如果已修改过配置，直接从第 2 步补录当时的时间。

1. **设置 Codex。** 备份 `%USERPROFILE%\.codex\config.toml`，在第一个 `[表名]` 之前添加或更新下面这行，避免重复定义。保存后记下时间，并新开 Codex 会话。

   ```toml
   tool_output_token_limit = 6000
   ```

   [Codex 配置参考](https://learn.chatgpt.com/docs/config-file/config-reference)将它定义为单次工具或函数输出存入历史的 Token 预算。较长结果可能被截断。它不限制整轮输入、模型回复或每日总用量。项目配置等也可能覆盖全局值。

2. **登记一次变更。** 进入 **优化跟踪 → 设置跟踪**，填入同样的预算和实际变更时间（北京时间 UTC+8），点击 **开始跟踪**。看板不会读写 `config.toml`，也无法确认每次调用实际用了哪个值。
3. **持续观察。** 看板以变更时刻为分界，固定之前 168 小时的基线，自动统计之后 168 小时。中途用 **上周同期** 比较等长时段，选 **仅新会话** 减少旧配置干扰。满 7 天且日志读取完整后会锁定结果，可点 **导出对比**。
4. **测试下一档。** 例如从 `6000` 改为 `4000`，先改 Codex 配置，再在看板登记新的预算和时间。建议每轮只改一项，完整观察 7 天后再调整。**设置跟踪** 可切回旧记录，每次仅更新当前选中的一轮。切换记录不会切换 Codex 的实际配置。

服务关闭期间不采集，重新启动或切回记录时会从仍保留的日志补算。已删除的日志无法恢复。跟踪设置与汇总保存在项目的 `data/` 下，迁移或替换项目时请先停服并备份该目录。

### 怎样判断预算合适

| 主要指标 | 观察方法 |
| --- | --- |
| 每轮工具返回 | 看相似任务中返回的可见文本是否减少。 |
| 重复读取率 | 同一会话、同一窗口和工作目录内，相同的成功读取命令从第二次起计入。必要的复查也可能被计数。 |
| 每轮未缓存输入 | 用输入减去缓存输入，再除以有用量记录的提问轮次。 |
| 每轮模型调用 | 用调用次数除以提问轮次，检查补读是否带来更多调用。 |

如果每轮工具返回和未缓存输入下降，重复读取率、截断提示和调用次数没有增加，且任务质量稳定，可以保留当前预算。若补读增多，先在 **会话明细 → 工具调用** 检查具体返回，考虑缩小读取范围或调回上一档。

![优化跟踪界面，使用模拟会话数据](docs/preview.png)

*图中均为模拟数据，仅展示界面。*

## 统计口径与隐私

- **用量来自日志。** 优先使用 `token_usage_record`，旧日志回退到 `token_count` 差额。总量为输入加输出。缓存输入已含在输入中，推理已含在输出中。缓存写入缺失时显示横线。
- **来源占比为估算。** 新增文本按可见内容计算，包含工具参数、返回、AGENTS.md、技能等。媒体和不可见指令未分词，长文本会抽样。工具返回占比高不等于它占全部输入或费用的同等比例。日志文本超过设置值也不能单独证明截断失效。
- **数据留在本机。** 服务只监听 `127.0.0.1`，读取本机日志，可能从 `session_index.jsonl` 和 `state_*.sqlite` 补充标题。请勿开放端口或转发到公网。预览可能含敏感信息，遮盖有限。分享截图、CSV 或提交改动前请检查，勿上传个人日志、配置及 `data/`。
- **本地分词。** 使用 [@dqbd/tiktoken 1.0.22](https://www.npmjs.com/package/@dqbd/tiktoken/v/1.0.22) 的 lite 运行时和 `o200k_base`，见[第三方许可](tokenizer/LICENSE)。运行 `node --test` 可验证预算、记录切换和统计边界。
- **便携包。** 包含 [Node.js v24.24.0 官方 Windows 运行时](https://nodejs.org/dist/v24.24.0/) 和随附的 
untime/LICENSE。打包脚本见 [tools/build-portable.ps1](https://github.com/liwhZ/TokenScope/blob/v1.0.0/tools/build-portable.ps1)。
