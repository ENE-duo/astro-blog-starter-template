---
title: "机器鸭模型部署"
description: "给自己留的一份 MicroDuckmini 模型部署手册：四层核心认识、部署架构图、两条路径对比、五步标准流程，以及实测踩过的坑和避雷表。"
project: "MicroDuckmini"
order: 3
---

重新训练了一个模型之后，下一步是把它装到鸭子上实测。之前部署之所以容易乱，是因为要处理的文件和命令跨了训练机、传输和鸭子主控三端。这篇按自己复盘顺手的顺序，理成一套固定的部署手册，以后每次换模型都直接照着走。

<h2 id="s1">先建立核心认识</h2>

部署容易搞混，主要是因为有四样不同层级的东西长得都像“模型配置”，其实各管一段：

| 东西 | 是什么 | 管什么 |
|---|---|---|
| 训练目录里的裸 ONNX | 训练结束时自动导出的模型文件 | 只有神经网络本身，没有校验合同和清单 |
| 完整部署包 ZIP | policy.onnx 加上合同 deployment-contract.json、清单 manifest.json、训练记录和 upstream-params/ | 鸭子加载模型时要核对的“身份证” |
| 模型目录里的运行配置 | deployment-execution.json、deployment-runtime.json | 动作幅度、滤波，以及头部和身体指令的范围 |
| robotd.toml 与中控 | 控制程序 robotd 的配置文件和网页界面 | robotd.toml 决定 walk 槽加载哪个模型，中控只是操作界面 |

一句话概括整个部署：用 kissqy 的适配器把检查点重新导出成完整部署包，放进鸭子上一个新目录，再让 robotd.toml 里的 walk 那一行指向它。旧模型目录原封不动，随时能切回去。

<figure class="note-diagram" aria-label="从 RTX 4050 导出到 Radxa Zero 3W 真机验证与回滚的部署架构图">
<svg viewBox="0 0 820 390" width="100%" style="max-width:820px;display:block;margin:0 auto;" xmlns="http://www.w3.org/2000/svg">
<defs>
<marker id="deploy-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
<path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/>
</marker>
<marker id="deploy-arrow-green" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
<path d="M 0 1 L 10 5 L 0 9 z" fill="#059669"/>
</marker>
</defs>

<rect x="12" y="14" width="245" height="215" rx="12" fill="#fff7ed" stroke="#ea580c" stroke-width="1.6"/>
<text x="26" y="38" font-size="13" font-weight="700" fill="#9a3412">橙色 · RTX 4050（WSL）导出</text>
<rect x="28" y="52" width="213" height="42" rx="8" fill="#ffffff" stroke="#fdba74"/>
<text x="134" y="71" text-anchor="middle" font-size="12.5" font-weight="600" fill="#0f172a">model_XXXX.pt</text>
<text x="134" y="87" text-anchor="middle" font-size="11" fill="#475569">训练检查点</text>

<rect x="28" y="110" width="213" height="44" rx="8" fill="#ffffff" stroke="#fdba74"/>
<text x="134" y="129" text-anchor="middle" font-size="12" font-weight="600" fill="#0f172a">kissqy_adapter/runtime_adapter.py</text>
<text x="134" y="145" text-anchor="middle" font-size="11" fill="#475569">op = export</text>

<rect x="28" y="170" width="213" height="46" rx="8" fill="#ffffff" stroke="#fdba74"/>
<text x="134" y="189" text-anchor="middle" font-size="12.5" font-weight="600" fill="#0f172a">完整部署包 .zip</text>
<text x="134" y="205" text-anchor="middle" font-size="10.8" fill="#475569">policy.onnx + 合同 + 清单 + params</text>

<line x1="134" y1="94" x2="134" y2="108" stroke="#64748b" stroke-width="1.5" marker-end="url(#deploy-arrow)"/>
<line x1="134" y1="154" x2="134" y2="168" stroke="#64748b" stroke-width="1.5" marker-end="url(#deploy-arrow)"/>

<rect x="285" y="160" width="160" height="66" rx="12" fill="#f3f4f6" stroke="#64748b" stroke-width="1.6"/>
<text x="365" y="183" text-anchor="middle" font-size="12.5" font-weight="700" fill="#334155">灰色 · 传输</text>
<text x="365" y="204" text-anchor="middle" font-size="11.5" fill="#475569">scp 传到鸭子 /tmp/</text>

<line x1="257" y1="193" x2="283" y2="193" stroke="#64748b" stroke-width="1.6" marker-end="url(#deploy-arrow)"/>

<rect x="474" y="14" width="334" height="215" rx="12" fill="#eff6ff" stroke="#2563eb" stroke-width="1.6"/>
<text x="490" y="38" font-size="13" font-weight="700" fill="#1e40af">蓝色 · 鸭子主控 Radxa Zero 3W</text>

<rect x="490" y="52" width="302" height="44" rx="8" fill="#ffffff" stroke="#93c5fd"/>
<text x="641" y="71" text-anchor="middle" font-size="12" font-weight="600" fill="#0f172a">解压到新目录（旧模型不动）</text>
<text x="641" y="87" text-anchor="middle" font-size="11" fill="#475569">/opt/robot/feetech-ft5-r5/models/&lt;名字&gt;/</text>

<rect x="490" y="110" width="302" height="44" rx="8" fill="#ffffff" stroke="#93c5fd"/>
<text x="641" y="129" text-anchor="middle" font-size="12" font-weight="600" fill="#0f172a">修改 /etc/robot/feetech-ft5/robotd.toml</text>
<text x="641" y="145" text-anchor="middle" font-size="11" fill="#475569">只改 walk 那一行指向新目录</text>

<rect x="490" y="170" width="302" height="46" rx="8" fill="#ffffff" stroke="#93c5fd"/>
<text x="641" y="189" text-anchor="middle" font-size="12" font-weight="600" fill="#0f172a">重启 robotd.service</text>
<text x="641" y="205" text-anchor="middle" font-size="11" fill="#475569">自动校验合同、清单、SHA256 指纹</text>

<line x1="641" y1="96" x2="641" y2="108" stroke="#64748b" stroke-width="1.5" marker-end="url(#deploy-arrow)"/>
<line x1="641" y1="154" x2="641" y2="168" stroke="#64748b" stroke-width="1.5" marker-end="url(#deploy-arrow)"/>
<path d="M 445 193 L 460 193 L 460 74 L 488 74" fill="none" stroke="#64748b" stroke-width="1.6" marker-end="url(#deploy-arrow)"/>

<rect x="12" y="258" width="796" height="118" rx="12" fill="#ecfdf5" stroke="#059669" stroke-width="1.6"/>
<text x="28" y="282" font-size="13" font-weight="700" fill="#065f46">绿色 · 真机安全验证与极速回滚</text>

<rect x="28" y="298" width="390" height="60" rx="8" fill="#ffffff" stroke="#6ee7b7"/>
<text x="223" y="322" text-anchor="middle" font-size="13" font-weight="600" fill="#0f172a">顺序测试：提空检查 → HOME → 保持 → 低速行走</text>
<text x="223" y="343" text-anchor="middle" font-size="11.5" fill="#475569">记录：参数 / 动作表现 / 电池电压(&gt;7.0V) / 是否撞限位</text>

<rect x="468" y="298" width="324" height="60" rx="8" fill="#ffffff" stroke="#6ee7b7"/>
<text x="630" y="322" text-anchor="middle" font-size="13" font-weight="600" fill="#0f172a">不满意立刻回滚（约 30 秒）</text>
<text x="630" y="343" text-anchor="middle" font-size="11.5" fill="#475569">还原 robotd.toml.bak → 重启 robotd.service</text>

<path d="M 641 216 L 641 242 L 223 242 L 223 296" fill="none" stroke="#059669" stroke-width="1.6" marker-end="url(#deploy-arrow-green)"/>
<line x1="418" y1="328" x2="466" y2="328" stroke="#059669" stroke-width="1.6" stroke-dasharray="5,4" marker-end="url(#deploy-arrow-green)"/>
<text x="442" y="319" text-anchor="middle" font-size="11" fill="#065f46">异常</text>
</svg>
</figure>

<h2 id="s2">两条部署路径</h2>

平时看到过两种做法，目前实际走通的是 SSH 手动部署完整包：

| 维度 | 中控界面导入 | SSH 手动部署（当前标准流程） |
|---|---|---|
| 做法 | 在中控界面上传模型 ZIP 并绑定到槽位 | 传 ZIP、解压到新目录、改 robotd.toml、重启 robotd |
| 现状 | kissqy 文档写明 v154 起已移除模型导入按钮、上传接口和命令行入口，实测后台也没有上传入口 | 已完整验证可用，每一步都能直接看到文件和启动日志 |
| 建议 | 除非中控里明确看到导入入口，否则不走这条路 | 作为固定部署流程 |

不管走哪条路，有一条铁律不能破：部署的必须是整个模型包目录，不能只替换单个 policy.onnx。训练目录里的 ONNX 本身格式没问题（61 维观测输入、14 维动作输出，观测归一化也打包进去了），但 robotd 加载模型时会同时核对同目录下的 deployment-contract.json、manifest.json 和 policy.onnx 的 SHA256。拿旧模型的合同来凑会因为 SHA256 对不上被直接拒载。

<h2 id="s3">五步标准流程</h2>

<h3 id="step1">1. 导出前核对</h3>

导出之前，先确认两件事：一是仿真里不仅验证了走、退、转向和起身的结果，也看清楚了具体的发力方式；二是导出请求里的物理契约参数和本次训练严格一致：

| 项目 | 要求 | 自训纯行走模型参考值 |
|---|---|---|
| 观测与动作维度 | 61 维观测输入，14 维动作输出 | 一致 |
| 控制频率 | 50 Hz | 一致 |
| training_action_scale | 与训练时相同 | 1.0 |
| training_firmware_p（舵机 P 增益） | 与训练时相同 | 5.0 |
| action_filter（动作滤波） | 与训练时相同 | enabled: false（不滤波） |

<h3 id="step2">2. 4050 导出部署包</h3>

导出在 4050 的 WSL 里做，不要直接拿训练目录里的裸 ONNX。做法是把这次训练用的请求 JSON 复制一份，把 op 改成 export，checkpoint 指向要导出的 model_XXXX.pt，export_path 指向导出目录下的 policy.onnx，网络结构、奖励权重和上面表里的物理参数全部沿用训练时的值，然后调用适配器导出：

```bash
cd ~/workspace/microduck_rl
.venv/bin/python ~/workspace/kissqy_adapter/runtime_adapter.py <导出请求.json>
```

导出完成后，按 kissqy 的打包格式把配套文件打成一个 ZIP。核对过完整部署包里一共 10 个文件：

| 文件 | 作用 |
|---|---|
| policy.onnx | 神经网络本体 |
| manifest.json | 记录 policy.onnx 的 SHA256 和输入输出维度 |
| deployment-contract.json | 部署合同，写明槽位、控制频率、动作缩放、舵机 P 增益、滤波、关节限位等 |
| checkpoint.pt | 导出时用的原始权重 |
| training-request.json、training-config.json | 这次训练的请求和配置 |
| deployment-profile.toml | 这个模型的运行参数片段 |
| upstream-params/env.yaml、upstream-params/agent.yaml | 训练时的环境和算法配置，鸭子靠它生成 deployment-runtime.json |
| 使用说明.md | 随包说明 |

打包后的通过标准：ZIP 校验无损坏，manifest.json 里的 SHA256 与 policy.onnx 一致，slot 是 walk，required_policy_settings 与训练时一致，且包内带有 upstream-params/。

<h3 id="step3">3. 确认网络并传包</h3>

1. 确认鸭子和 4050 连在同一个热点下。
2. 在系统蓝牙列表里看 kissqy <IP>（只读数字，不用配对），或直接用主机名 radxa-zero3.local。
3. 在 4050 终端把 ZIP 传到鸭子的 /tmp/：

```bash
scp <本地部署包>.zip radxa@<鸭子IP>:/tmp/
```

<h3 id="step4">4. 上机备份、切换与核对配置</h3>

鸭子上的模型统一放在 /opt/robot/feetech-ft5-r5/models/，每个动作各占一个目录。真正生效的配置文件是 /etc/robot/feetech-ft5/robotd.toml（不是上一层的 /etc/robot/robotd.toml），同目录里的 robotd.saved.toml 和 robotd.toml.previous 是固件自己留下的副本，平时不用动。

4a. 登录鸭子，先备份当前配置并看一眼现有目录。cp -n 在目标文件已存在时不会覆盖，能保住最初那份原版备份：

```bash
ssh -t radxa@<鸭子IP>
sudo cp -n /etc/robot/feetech-ft5/robotd.toml /etc/robot/feetech-ft5/robotd.toml.bak
sudo cat /etc/robot/feetech-ft5/robotd.toml
ls -la /opt/robot/feetech-ft5-r5/models/
```

4b. 解压到一个新建目录，旧模型完全不动：

```bash
sudo mkdir -p /opt/robot/feetech-ft5-r5/models/<新目录名>
sudo python3 -m zipfile -e /tmp/<部署包>.zip /opt/robot/feetech-ft5-r5/models/<新目录名>
sudo chmod -R a+rX /opt/robot/feetech-ft5-r5/models/<新目录名>
ls -la /opt/robot/feetech-ft5-r5/models/<新目录名>
```

4c. 把鸭子平放在安全平面上，只改 robotd.toml 里的 walk 那一行并重启服务：

```bash
sudo sed -i 's|^"walk" = ".*"|"walk" = "/opt/robot/feetech-ft5-r5/models/<新目录名>/policy.onnx"|' /etc/robot/feetech-ft5/robotd.toml
grep '"walk"' /etc/robot/feetech-ft5/robotd.toml
sudo systemctl restart robotd.service
systemctl is-active robotd.service
sudo journalctl -u robotd.service -n 25 --no-pager
```

启动日志里出现 policy loaded mode="walk" 指向新目录的 policy.onnx，并且合同、SHA256、舵机 P 增益校验全部通过，才算装好了。

4d. 切换之后，立刻核对运行配置。装好不等于参数生效正确，这里联合模型和纯行走模型有一处关键区别：

- 联合模型（VelStand）：动作缩放和滤波优先看模型目录里的 deployment-execution.json，头部指令范围看 deployment-runtime.json。之前第一次部署联合模型时，新目录缺了这两份文件，导致 action_scale 退回 0.7、头部范围被卡在 ±0.05，中控点后退没反应，补齐并重启后才对齐原版。
- 纯行走模型：固件加载 deployment-execution.json 前会检查任务名，只允许联合模型使用。如果往纯行走模型目录里放这份文件，robotd 会直接拒绝加载。删掉之后就能正常加载，它的 action_scale 和滤波由 robotd.toml 的 [policy] 段决定。

当时测纯行走模型时，robotd.toml 里的默认值是 action_scale 0.7、head_lowpass 0.5、legs_lowpass 0.7，而模型训练时用的是 1.0、不滤波。开测前把这三项都改成了 1.0 并重启，动作才和训练条件一致。

| 模型类型 | 动作缩放和滤波由谁决定 | 注意事项 |
|---|---|---|
| 联合模型（VelStand） | 模型目录里的 deployment-execution.json 优先 | 新目录缺这份文件时，会退回 robotd.toml 的默认值 |
| 纯行走模型 | robotd.toml 的 [policy] 段 | 目录里不能放 deployment-execution.json，否则拒绝加载 |

<h3 id="step5">5. 真机首测与回滚</h3>

上机测试按从安全到接近实际使用的顺序来，前一步稳了再做下一步：

1. 提空检查：把鸭子拎在手里上电，看关节有没有乱抖或猛甩。
2. 回到 HOME：平放桌面扶稳，执行 HOME，确认回到标准站姿。
3. 原地保持：零速度指令下看能不能站稳。
4. 低速行走：小幅度测试前进、后退、转向；如果是联合模型，再测摔倒后能不能自己起来（纯行走模型没有起身能力，摔了直接扶起）。

每次测试顺手记下四样东西：当时的参数、动作表现、电池电压、有没有持续撞限位。电池电压低于 7.0 V 时，舵机力矩会明显变软，容易把电量问题误判成模型问题。

结果不满意时，用备份还原 robotd.toml 再重启，大约 30 秒就能切回原版，新模型目录留在硬盘上不影响运行：

```bash
sudo cp /etc/robot/feetech-ft5/robotd.toml.bak /etc/robot/feetech-ft5/robotd.toml
sudo systemctl restart robotd.service
grep '"walk"' /etc/robot/feetech-ft5/robotd.toml
```

回滚之后，如果觉得原来的模型也比之前差，先别急着怀疑模型。有一次回滚后就是这样，核对下来 robotd.toml 和备份完全一致，差别在于滤波从之前一直在用的 head 0.4、legs 0.6 回到了出厂默认 0.5、0.7，另外当时电池掉到过 6.84 V，舵机总线也有读取超时。同一个模型表现不同，变的往往是这些外部条件，模型权重在真机推理时不会改变。

<h2 id="s4">历史踩坑避雷表</h2>

| 踩过的坑 | 当时发生了什么 | 以后怎么避开 |
|---|---|---|
| 直接用训练目录里的 ONNX | 没有合同和清单，鸭子直接拒载 | 一律用 runtime_adapter.py 从检查点重新导出并打完整 ZIP |
| 以为要备份旧 ONNX | 旧模型目录本来就没动，决定加载哪个模型的是 robotd.toml | 切换前 cp -n 备份 robotd.toml，新模型放新目录 |
| 看错终端以为 /opt 文件没了 | 其实是在 4050 的 WSL 里看了 /opt，没登进鸭子 | 敲命令前先确认提示符是不是 radxa@radxa-zero3 |
| 联合模型新目录缺运行配置 | 缺 deployment-execution.json 和 deployment-runtime.json，后退没反应、衔接异常 | 切换后对比新旧目录文件，看 journalctl 启动日志里实际生效的参数 |
| 给纯行走模型放 deployment-execution.json | 固件只允许联合模型使用这份文件，直接拒绝加载 | 纯行走模型不放这份文件，直接改 robotd.toml 的 [policy] 段 |
| 中控网页认不出新目录名 | 网页参数面板只认原版目录名，但 robotd 本身照常发控制指令 | 以 robotd.service 启动日志为准，不以网页面板显示为准 |
| 回滚后觉得原版变差 | robotd.toml 完全没变，是滤波回到默认值、电压偏低且总线有丢包 | 先对比配置，再查滤波、电压和总线日志 |
| 仿真里只看成败没看动作方式 | 仿真里起得来，上真机却一直撞限位起不来 | 仿真验证时除了看结果，还要看具体怎么发力 |

最后一条其实比部署本身更要紧。部署流程只能保证模型被正确装上、按训练时的配置运行，模型在仿真里学到的发力方式能不能搬到真机上，要在上机前仔细看动作本身。那次联合模型在真机上起不来的原因，放到 fullC768 的复盘里讲。
