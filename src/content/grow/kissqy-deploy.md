---
title: "机器鸭模型部署"
description: "记录怎样把新训练好的模型装到机器鸭上。装好后要能正常跑，不满意时还能切回原来的模型。"
project: "MicroDuckmini"
order: 3
---

这篇是给自己留的部署手册。目标很具体：训练出一个新模型之后，把它正确装到机器鸭上，并且随时能切回旧模型。

部署容易乱，是因为文件和命令分散在三处：训练用的电脑、传输过程、鸭子主控。下面先用白话说明部署在做什么，再按五步走。命令和路径放在每一步后面，方便照着做。

一句话概括整个部署：在训练电脑上把模型重新导出成完整部署包，传到鸭子上的一个新目录，再让控制程序改去加载这个新模型。旧模型目录不动，不满意就改回去。

## 先分清四样容易搞混的东西

这四样看起来都像“模型配置”，其实各管一段：

| 东西 | 它是什么 | 它管什么 |
|---|---|---|
| 训练目录里的模型文件 | 训练结束时自动导出的模型文件 | 只有模型本身，鸭子不会直接拿它来加载 |
| 完整部署包 | 模型文件，加上合同、清单、训练记录和上游参数目录，打成 ZIP | 鸭子加载时要核对的整套材料 |
| 模型目录里的运行配置 | 执行配置和运行时配置 | 这个模型跑起来时用哪套动作参数 |
| 控制程序配置和中控网页 | 控制配置文件和网页界面 | 真正决定当前加载哪个模型的，是控制配置；网页只是操作界面 |

对应的文件名如下，后面核对时按这个表找：

| 角色 | 文件 |
|---|---|
| 模型本身 | policy.onnx |
| 合同 | deployment-contract.json |
| 清单 | manifest.json |
| 上游参数 | upstream-params/ |
| 执行配置 | deployment-execution.json |
| 运行时配置 | deployment-runtime.json |
| 当前生效的控制配置 | robotd.toml |

还有一条不能破：部署的必须是整个模型目录，不能只替换单个模型文件。鸭子加载时会同时核对该目录里的合同、清单和模型文件是否对得上。拿旧模型的合同来凑，会被直接拒绝加载。

## 整条路怎么走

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

图里从左到右是：训练电脑导出，传到鸭子，鸭子加载新模型。下面绿色一块是真机检查，不满意就回滚。

## 现在走哪条路

平时看到过两种做法。目前真正走通的，是用远程登录手动部署完整包。

| 做法 | 现在能不能用 | 建议 |
|---|---|---|
| 在中控网页上传模型包 | kissqy 文档写明后来已经去掉这个入口，实测后台也没有上传入口 | 除非明确看到导入入口，否则不走 |
| 远程登录后手动部署完整包 | 已经完整验证可用，每一步都能直接看到文件和启动日志 | 作为固定流程 |

## 五步标准流程

### 1. 导出前先核对

导出之前先确认两件事：

- 仿真里不仅看了走、退、转向和起身能不能完成，也看了具体是怎么发力的
- 导出时填写的物理参数，和这次训练完全一致

| 项目 | 要求 | 自训纯行走模型参考值 |
|---|---|---|
| 观测与动作数量 | 61 个观测输入，14 个动作输出 | 一致 |
| 控制频率 | 每秒 50 拍 | 一致 |
| 动作缩放 | 与训练时相同 | 1.0 |
| 舵机比例增益 | 与训练时相同 | 5.0 |
| 动作滤波 | 与训练时相同 | 关闭，不滤波 |

导出请求里对应的键名是：

```yaml
training_action_scale: 1.0
training_firmware_p: 5.0
action_filter:
  enabled: false
```

这一步做完，应该能确定：要导出的就是这次训练出来的那个模型，而且参数没有填错。

### 2. 在训练电脑上导出完整部署包

导出在 4050 的 Linux 子系统里做。不要直接拿训练目录里自动生成的模型文件。那份文件本身格式没问题：61 个观测输入、14 个动作输出，观测归一化也打包进去了。但鸭子加载时还会核对同目录合同。

做法是把这次训练用的请求文件复制一份，改这三处：

```yaml
op: export
checkpoint: model_XXXX.pt
export_path: policy.onnx
```

操作改成导出，检查点指向要导出的权重，导出路径指向导出目录下的模型文件。网络结构、奖励权重和上面表里的物理参数，都沿用训练时的值，然后调用适配器：

```bash
cd ~/workspace/microduck_rl
.venv/bin/python ~/workspace/kissqy_adapter/runtime_adapter.py <导出请求.json>
```

导出完成后，按打包格式把配套文件打成一个 ZIP。完整部署包一共 10 个文件：

| 文件 | 作用 |
|---|---|
| policy.onnx | 神经网络本身 |
| manifest.json | 记录模型文件的指纹和输入输出数量 |
| deployment-contract.json | 写明加载位置、控制频率、动作缩放、舵机增益、滤波、关节限位 |
| checkpoint.pt | 导出时用的原始权重 |
| training-request.json、training-config.json | 这次训练的请求和配置 |
| deployment-profile.toml | 这个模型的运行参数片段 |
| upstream-params/env.yaml、upstream-params/agent.yaml | 训练时的环境和算法配置，鸭子靠它生成运行时配置 |
| 使用说明.md | 随包说明 |

这一步做完，应该能确认：ZIP 没有损坏，清单里的指纹和模型文件一致，加载位置是走路这一档，包里带着训练配置，必须满足的模型设置也和训练时一致。合同里这项设置的键名是：

```text
required_policy_settings
```

### 3. 确认网络，把包传到鸭子上

1. 确认鸭子和 4050 连在同一个热点下。
2. 在系统蓝牙列表里看 kissqy 后面的地址。这里只读数字，不用配对。也可以直接用下面这个主机名：

```text
radxa-zero3.local
```
3. 在 4050 终端把 ZIP 传到鸭子的临时目录：

```bash
scp <本地部署包>.zip radxa@<鸭子IP>:/tmp/
```

这一步做完，鸭子的临时目录里应该能看到这个 ZIP。临时目录路径是：

```text
/tmp/
```

### 4. 备份、切换，并核对真正生效的配置

先分清两处位置。模型放在模型目录，当前加载哪个模型写在控制配置里：

| 位置 | 路径 |
|---|---|
| 模型目录 | /opt/robot/feetech-ft5-r5/models/ |
| 当前生效的控制配置 | /etc/robot/feetech-ft5/robotd.toml |
| 上一层同名配置 | /etc/robot/robotd.toml |

部署时改的是带舵机型号的那份。同目录里还有固件自己留下的两份副本，robotd.saved.toml 和 robotd.toml.previous，平时不用动。

先登录鸭子，备份当前配置，并看一眼现有目录。备份时如果目标文件已经存在，就不要覆盖，这样才能保住最初那份原版备份：

```bash
ssh -t radxa@<鸭子IP>
sudo cp -n /etc/robot/feetech-ft5/robotd.toml /etc/robot/feetech-ft5/robotd.toml.bak
sudo cat /etc/robot/feetech-ft5/robotd.toml
ls -la /opt/robot/feetech-ft5-r5/models/
```

再解压到一个新建目录，旧模型完全不动：

```bash
sudo mkdir -p /opt/robot/feetech-ft5-r5/models/<新目录名>
sudo python3 -m zipfile -e /tmp/<部署包>.zip /opt/robot/feetech-ft5-r5/models/<新目录名>
sudo chmod -R a+rX /opt/robot/feetech-ft5-r5/models/<新目录名>
ls -la /opt/robot/feetech-ft5-r5/models/<新目录名>
```

然后把鸭子平放在安全平面上，只改控制配置里走路那一行，并重启服务：

```bash
sudo sed -i 's|^"walk" = ".*"|"walk" = "/opt/robot/feetech-ft5-r5/models/<新目录名>/policy.onnx"|' /etc/robot/feetech-ft5/robotd.toml
grep '"walk"' /etc/robot/feetech-ft5/robotd.toml
sudo systemctl restart robotd.service
systemctl is-active robotd.service
sudo journalctl -u robotd.service -n 25 --no-pager
```

启动日志里出现下面这行，并且指向新目录的模型文件，合同、指纹、舵机增益也都通过，才算装好：

```text
policy loaded mode="walk"
```

装好不等于参数生效正确。切换之后还要立刻核对运行配置。这里有一处关键区别：

- 走路和站立联合模型：动作缩放和滤波优先看模型目录里的执行配置，头部指令范围看运行时配置。第一次部署联合模型时，新目录缺了这两份文件，动作缩放退回 0.7，头部范围被卡在 ±0.05，中控点后退没反应。补齐并重启后才恢复。
- 纯行走模型：控制程序加载执行配置前会检查任务名，只允许联合模型使用。如果往纯行走模型目录里放这份文件，会直接拒绝加载。删掉之后就能正常加载。它的动作缩放和滤波由控制配置里的策略段决定。

当时测纯行走模型时，配置里的默认值是动作缩放 0.7、头部滤波 0.5、腿部滤波 0.7，而模型训练时用的是 1.0、不滤波。开测前把这三项都改成 1.0 并重启，动作才和训练条件一致。

| 模型类型 | 动作缩放和滤波由谁决定 | 注意 |
|---|---|---|
| 走路和站立联合模型 | 模型目录里的运行配置优先 | 新目录缺这份文件时，会退回全局默认值 |
| 纯行走模型 | 控制配置里的策略段 | 目录里不能放执行配置，否则拒绝加载 |

### 5. 真机按从安全到实际的顺序测，不满意就回滚

上机测试按这个顺序，前一步稳了再做下一步：

1. 提空检查：把鸭子拎在手里上电，看关节有没有乱抖或猛甩。
2. 回到站立姿势：平放桌面扶稳，执行回正，确认回到标准站姿。
3. 原地保持：不给前进指令，看能不能站稳。
4. 低速行走：小幅度测试前进、后退、转向。如果是联合模型，再测摔倒后能不能自己起来。纯行走模型没有起身能力，摔了直接扶起。

每次测试记下四样：当时的参数、动作表现、电池电压、有没有持续撞限位。电池电压低于 7.0 V 时，舵机力气会明显变软，容易把电量问题误判成模型问题。

结果不满意时，用备份还原配置再重启，大约 30 秒就能切回原版。新模型目录留在硬盘上，不影响运行：

```bash
sudo cp /etc/robot/feetech-ft5/robotd.toml.bak /etc/robot/feetech-ft5/robotd.toml
sudo systemctl restart robotd.service
grep '"walk"' /etc/robot/feetech-ft5/robotd.toml
```

回滚之后，如果觉得原来的模型也比之前差，先别急着怀疑模型。有一次回滚后就是这样。核对下来，配置和备份完全一致。差别在于滤波从之前一直在用的头部 0.4、腿部 0.6，回到了出厂默认的 0.5、0.7。另外当时电池掉到过 6.84 V，舵机通信也有读取超时。同一个模型表现不同，变的往往是这些外部条件。模型权重在真机推理时不会自己改变。

## 以前踩过的坑

| 踩过的坑 | 当时发生了什么 | 以后怎么避开 |
|---|---|---|
| 直接用训练目录里的模型文件 | 没有合同和清单，鸭子直接拒绝加载 | 一律重新导出并打完整 ZIP |
| 以为要备份旧模型文件 | 旧模型目录本来就没动，决定加载哪个模型的是配置文件 | 切换前备份控制配置，新模型放新目录 |
| 看错终端，以为鸭子上的文件没了 | 其实是在 4050 的 Linux 子系统里看了系统目录，并没有登录进鸭子 | 敲命令前先确认提示符是不是 radxa@radxa-zero3 |
| 联合模型新目录缺运行配置 | 缺执行配置和运行时配置，后退没反应，动作衔接异常 | 切换后对比新旧目录文件，并看启动日志里实际生效的参数 |
| 给纯行走模型放了联合模型的运行配置 | 控制程序直接拒绝加载 | 纯行走模型不放这份文件 |
| 中控网页认不出新目录名 | 网页参数面板只认原版目录名，但控制程序本身照常工作 | 以启动日志为准，不以网页面板显示为准 |
| 回滚后觉得原版变差 | 配置没变，是滤波回到默认值、电压偏低，并且通信有丢包 | 先对比配置，再查滤波、电压和通信日志 |
| 仿真里只看能不能做成，没看怎么做成 | 仿真里起得来，上真机却一直撞限位起不来 | 仿真验证时除了看结果，还要看具体怎么发力 |

最后一条比部署流程本身更要紧。部署只能保证模型被正确装上、按训练时的配置运行。模型在仿真里学到的动作方式能不能搬到真机上，要在上机前仔细看。那次联合模型在真机上起不来的原因，记在[起身训练复盘](/grow/fullc768-postmortem/)里。
