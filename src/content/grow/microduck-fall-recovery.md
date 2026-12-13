> 日期：2026-12-12
> 项目：kissqy/Microduck-kissqy 机器鸭（Microduck HD1910），主板 Radxa Zero 3W，电脑端控制台 Studio V340
> 目标：鸭子摔倒后确实能站起来，但经常站起来又倒下去。要提高**起身之后站住**的成功率。

---

## 1. 背景

- 控制程序是 `/opt/robot/feetech-ft5-r5/robotd-music`，以 50 Hz 运行，观测 61 维，动作 14 维。
- 当前走路模型是 joint/combined velstand（任务名 `Mjlab-VelStand-Rough-Backlash-MicroDuck`），路径：
  `/opt/robot/feetech-ft5-r5/models/1cbf8730eadd75a5704332c9f3c10f60/policy.onnx`
- **摔倒后的起身也是这个走路模型在做**，没有单独的站立/起身模型。还没有训练或部署自己的起身模型。
- 12 月 10 日已完成组装和校准。最初的现象是摔倒后趴着、腿乱蹬，起不来；后来能起来了，但站不稳。

## 2. 从模型输出到舵机：命令是怎么传下去的

<figure class="note-diagram" aria-label="从模型输出到舵机的命令传递流程">
	<ol class="dg-row">
		<li class="dg-node">模型原始输出<br />14 维</li>
		<li class="dg-node">乘动作缩放<br /><code>action_scale</code></li>
		<li class="dg-node">加上站立姿势 HOME<br />得到目标角</li>
		<li class="dg-node">低通滤波<br /><code>head_lowpass</code> / <code>legs_lowpass</code></li>
		<li class="dg-node">限位裁剪</li>
		<li class="dg-node">发给舵机</li>
	</ol>
</figure>

排查用 `robotctl monitor` 录日志。日志里的 `targets` 是**滤波之后**的目标角，`joints` 是舵机实际角度，`safety.gravity` 的 z 分量表示身体姿态。

## 3. 怎么看日志曲线

- **`gravity z`（身体直立程度）**：接近 **-1** 是站直，接近 **0** 是趴在地上。曲线往下掉到 -1 是在起身，往上弹回 0 是又倒了。
- **膝盖曲线**：**实线**是发给舵机的目标角度，**虚线**是舵机实际转到的角度。实线剧烈上下锯齿，说明指令在猛甩；走成平直线，说明稳住了。

正常的「摔倒 → 站稳」分 4 步：

1. **倒地**：`gravity z` 在 0 附近。
2. **撑地起身**：`gravity z` 一路降到 -1，膝盖发力把身体撑起来。
3. **缓冲收稳**：到 -1 后不再弹回，膝盖目标可能还有一两下修正，但幅度迅速变小。
4. **站稳保持**：`gravity z` 贴着 -1 走直线，膝盖的目标和实际角度也一起走平。

失败的情况：刚掉到 -1 只撑了很短时间（例如 21:38 那次只撑了 0.24 秒）就弹回 0，膝盖目标一直猛甩没收住，实际关节也跟不上，刚站直又被自己带倒。

<figure class="note-figure">
	<img src="/images/grow/fall-normal-vs-fail.png" alt="正常站稳与起身后又倒的四阶段对比图" width="1950" height="1125" loading="lazy" decoding="async" />
	<figcaption>图 1：左图为 17:03 基线里正常的「倒地 → 撑地起身 → 缓冲收稳 → 站稳保持」四阶段；右图为 21:38 试验中刚站直 0.24 秒就因膝盖目标剧烈跳变而再次倒地。</figcaption>
</figure>

## 4. 排查过程：逐个排除原因

以 17:03 录的 `/home/radxa/fall-log.jsonl`（约 12.2 秒，日志 20 Hz）为基线。开头和结尾鸭子是站稳的，中间反复起来又倒下。

| 猜想 | 是否成立 | 依据 |
|---|---|---|
| 关节角度没给够 | ❌ 不成立 | 起身时膝盖和髋俯仰的目标摆幅很大，左膝大约从 -1.93 到 1.90 rad。角度没给够的话，目标本身应该很小、很慢。 |
| 膝盖顶在限位上 | ❌ 不成立 | 左膝实际大约只到 -0.95 到 1.05 rad，限位是 ±1.57 rad。膝盖和髋俯仰很少被裁剪。 |
| 舵机堵转、不动 | ❌ 不成立 | 关节速度能到大约 10 rad/s，大误差时也多半在朝当时的目标动。开头和结尾命令平稳时，舵机能跟上，鸭子能站稳。 |
| 目标变化太快，关节跟不上 | ✅ 成立 | 12.24 秒里左膝目标反向 62 次，右膝 66 次。相邻两帧之间膝盖命令最大变化超过 2 rad，关节自己最多只动了约 0.6 rad。关节还没到位，目标已经换边了。 |

<figure class="note-diagram" aria-label="逐个排除原因的判断流程">
	<ol class="dg-col">
		<li class="dg-node">滤波后的目标够不够大</li>
		<li class="dg-arrow"><span>够大，摆幅超过 1.5 rad</span></li>
		<li class="dg-node">发给舵机前有没有被限位裁掉</li>
		<li class="dg-arrow"><span>膝盖和髋俯仰很少被裁</span></li>
		<li class="dg-node">关节是停住，还是在追</li>
		<li class="dg-arrow"><span>在动，但目标来回翻</span></li>
		<li class="dg-node dg-node--result">不是角度没给够<br />是目标变化太快，关节跟不上</li>
	</ol>
</figure>

> 注意：不要因为以为「角度没给够」去加大 `action_scale`。当时它是 1.0，不会额外放大动作。

## 5. 进一步定位：问题出在刚站直的那一刻

把「目标来回翻」拆开看，左膝 61 次反向里，身体接近直立时有 29 次，倾斜时 15 次，接近倒地时 17 次。

再看站直之后的几段，比较目标反向之前关节误差和身体倾斜谁先变大。结果是：**身体刚回到接近直立时，膝盖目标就突然大幅跳变或反向，而前一帧的关节误差往往还不大。** 不是关节先跟不上、身体先倾倒，目标才回头补救。

| 时刻 | 现象 | 前一帧误差 | 当时 gravity z |
|---|---|---|---|
| 1.26 s | 右膝目标从 0.06 变到 -0.94 rad，实际仍在 0.01 附近 | 很小 | -0.992 |
| 5.40 s | 左膝命令变化 -1.01 rad | -0.11 rad | -0.998 |
| 5.64 s | 右膝命令变化 -1.38 rad | 0.07 rad | -0.979 |
| 8.88 s | 左膝命令变化 -1.12 rad | 0.17 rad | -0.982 |
| 10.02 s | 左膝命令变化 -1.90 rad | 0.17 rad | -0.990 |
| 11.34 s | 左膝命令变化 -2.48 rad，之后目标逐渐变小，从约 11.7 s 起一直站到记录结束 | 0.28 rad | — |

<figure class="note-diagram" aria-label="刚站直时膝盖目标跳变导致再次摔倒的过程">
	<div class="dg-branch">
		<div class="dg-node">刚回到接近直立<br />前一帧膝盖误差较小</div>
		<div class="dg-arrow dg-arrow--h" aria-hidden="true"></div>
		<div class="dg-node dg-node--key">膝盖目标突然跳变或反向<br />约 1 到 2 rad</div>
		<div class="dg-split">
			<div class="dg-path">
				<div class="dg-arrow dg-arrow--h" aria-hidden="true"></div>
				<div class="dg-node">关节去追，误差变大</div>
				<div class="dg-arrow dg-arrow--h" aria-hidden="true"></div>
				<div class="dg-node dg-node--bad">身体再次倾斜、摔倒</div>
			</div>
			<div class="dg-path">
				<div class="dg-arrow dg-arrow--h" aria-hidden="true"></div>
				<div class="dg-node dg-node--good">最后一次之后目标变小<br />于是站住</div>
			</div>
		</div>
	</div>
</figure>

另外，腿部目标相邻两帧的变化量：

- 开头站稳的 1.2 秒：最大只有 0.068 rad
- 结尾站稳之后：最大 0.350 rad
- 中间几次刚回到接近直立、随后又倒的阶段：中位数 0.444 rad，四分之一超过 0.8 rad，最大 2.476 rad
- 倒地或明显倾斜时：中位数 0.149 rad，超过 0.8 rad 的只有 2%

也就是说，**大跳变更集中在刚站直之后**，而不是倒在地上起身的时候。

**关于原因的边界**：日志里的 `targets` 已经经过缩放和滤波，而滤波只会减弱快速变化、不会自己造出跳变。所以跳变在滤波之前就已经有了，位置在「模型算出动作，再变成关节目标」这一段。模型原始输出和它看到的观测各占多少，还没有单独拆开。

## 6. 运行参数 `deployment-execution.json`

这个 walk 模型的原始导出包里**没有** `deployment-execution.json`，它是后来单独加在模型目录里的运行配置。原始训练参数是三个 1.0。

打包时的配置：

```json
{
  "action_scale": 1.0,
  "head_lowpass": 0.5,
  "legs_lowpass": 0.7,
  "mode": "uniform"
}
```

- 这份配置从 kissqy v1.0.146 开始加上，当时是缩放 0.9、头部 0.5、腿部 0.7；v1.0.148 把旧默认 0.9 迁到了 1.0，两个滤波不变。
- `mode: "uniform"` 表示行走、原地保持和倒地恢复都用同一组参数。
- 全局配置里的 `action_scale = 0.7` **不作用于**当前这个行走模型。
- 改这个文件**不需要重新编译**，它是启动时读取的配置。改完执行 `sudo systemctl restart robotd` 即可生效（重启前先扶住鸭子）。
- 文件路径：`/opt/robot/feetech-ft5-r5/models/1cbf8730eadd75a5704332c9f3c10f60/deployment-execution.json`
- JSON 最后一项后面**不能加逗号**，否则不是合法 JSON，配置可能加载失败。

## 7. 低通滤波是什么

滤波作用在关节目标上：

<div class="note-math" role="math" aria-label="这一拍送出的目标 = α × 这一拍新算出的目标 + (1 − α) × 上一拍送出的目标">这一拍送出的目标 = <var>α</var> × 这一拍新算出的目标 + (1 − <var>α</var>) × 上一拍送出的目标</div>

其中 <var>α</var> 就是 `head_lowpass` 或 `legs_lowpass`。

- <var>α</var> = 1.0：送出的就是新目标，**不滤波**。
- <var>α</var> &lt; 1.0：送出的目标会掺进上一拍的结果。新目标突然跳一下，这一拍只跟上一部分，剩下的后面几拍慢慢补。<var>α</var> **越小，滤波越强**。
- 如果新目标保持不变，滤波后的目标最后仍会到达它，所以它不改变最终角度，只是让到达变慢。
- 如果新目标很快又反过来，滤波后的目标可能还没追上就掉头，摆动幅度也会变小，同时动作会落后。

以 `legs_lowpass = 0.7` 为例，膝盖目标从 0 突然跳到 1.0 rad 并保持：

| 拍 | 计算 | 送出的目标 |
|---|---|---|
| 第 1 拍 | 0.7 × 1.0 + 0.3 × 0 | 0.7 |
| 第 2 拍 | 0.7 × 1.0 + 0.3 × 0.7 | 0.91 |
| 第 3 拍 | 0.7 × 1.0 + 0.3 × 0.91 | 0.973 ≈ 0.97 |

和动作缩放不同：滤波减小的是目标每一拍的**变化速度**，不是把最终角度按比例缩小。

## 8. 参数试验记录

| 时间 | 腿部滤波 | 头部滤波 | 结果 |
|---|---|---|---|
| 17:03 | 0.7 | 0.5 | 基线。摔倒后能多次回到接近直立，结束时站直。倒地时间约占 42%。 |
| 18:04 | 改成 0.5（加强滤波） | 0.5 | 已生效。对话中没有留下这次的日志或结论。 |
| 21:38 | 1.0（不滤波） | 1.0 | **更差。** 见下。 |

21:38 把三个参数全部改回训练默认的 1.0 后，录了 `fall-log-1p0.jsonl`（约 15.4 秒）：

- 倒在地上的时间约占 **72%**，17:03 那次约 **42%**。
- 接近直立的时间约占 **16%**，上次约 **44%**。
- 开始时站了约 1.9 秒，之后只有两次很短地接近直立（约 0.06 秒和 0.24 秒）。结束时还在起来，`gravity z` 为 -0.85，没有站直。
- 身体接近直立时，腿部目标每步变化的中位数是 **1.437 rad**，上次是 **0.379 rad**。不滤波时，跳变更完整地送了出去。
- 倒地期间腿部关节速度中位数 2.76 rad/s，上次 4.07 rad/s。地上反复摆腿但速度更低，和「动作看起来更笨重」对得上。

**结论：把滤波全部改回 1.0 不能当作修复。**

<figure class="note-figure">
	<img src="/images/grow/fall-1p0-compare.png" alt="17:03 基线与 21:38 全 1.0 试验对比图" width="1680" height="980" loading="lazy" decoding="async" />
	<figcaption>图 2：17:03 基线（腿部滤波 0.7、头部滤波 0.5）与 21:38 全 1.0（不滤波）的 <code>gravity z</code> 及左右膝盖目标/实际角度对比。</figcaption>
</figure>

## 9. 当前状态与下一步

- 截至 21:34:47 之后，鸭子上的配置仍是三个 1.0。
- 备份 `/home/radxa/deployment-execution.json.bak` 是 `legs_lowpass` 0.7、`head_lowpass` 0.5，**不是**全 1.0。
- 之前提出过一个改法，**还没有写进程序**：倒地起身时目标照旧，只在身体**已经接近直立**时，限制目标每一拍最多能变多少，挡住突然跳变和反向。这样不会把起身动作一起拖慢。

<figure class="note-diagram" aria-label="提出的改法：只在身体接近直立时限制目标变化">
	<div class="dg-decision">
		<div class="dg-node">模型算出关节目标</div>
		<div class="dg-arrow" aria-hidden="true"></div>
		<div class="dg-node dg-node--ask">身体是否已经接近直立</div>
		<div class="dg-cases">
			<div class="dg-case">
				<div class="dg-arrow"><span>还倒着或明显倾斜</span></div>
				<div class="dg-node">目标照旧<br />不影响起身</div>
			</div>
			<div class="dg-case">
				<div class="dg-arrow"><span>已经接近直立</span></div>
				<div class="dg-node dg-node--key">限制这一拍目标最多能变多少<br />挡住突然跳变和反向</div>
			</div>
		</div>
		<div class="dg-arrow dg-arrow--merge" aria-hidden="true"></div>
		<div class="dg-node">发给舵机</div>
	</div>
</figure>

- 注意：日志是 20 Hz，控制是 50 Hz，日志里相邻两帧的变化量是约 0.06 秒内的，不能直接当作每一控制拍的上限。
- 如果继续，应以 **17:03 那次（腿部滤波 0.7）为对照**，不要再把滤波设成 1.0。

## 10. 相关文件

- `/home/radxa/fall-log.jsonl`：17:03 基线
- `/home/radxa/fall-log-1p0.jsonl`：21:38 全 1.0 试验
- 对比图：图 1 `fall-normal-vs-fail.png`（正常站稳与起身后又倒的四阶段对比图，见第 3 节）、图 2 `fall-1p0-compare.png`（17:03 与 21:38 全 1.0 对比图，见第 8 节）
