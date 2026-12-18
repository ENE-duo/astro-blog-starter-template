---
title: "低通与高通"
description: "一阶低通、高通的递推式，以及和 RC 电路怎么对应。"
order: 1
---

滤波按变化的快慢挑选信号。低通保留慢变化、削弱快变化，让输出更平滑；高通保留快变化、削弱慢变化，把跳变和细节凸显出来。

两者看的是同一件事的两端。信号几乎不变时，低通放它过去，高通把它压小；相邻时刻差得很大时，低通削掉一部分，高通把它留下来。下面先从最简单的一阶数字形式看起，再对照物理上的 RC 电路，把低通和高通放进同一套直觉里。

## 一阶低通：把快变化抹平

一阶低通的递推式是：

<div class="note-math" role="math" aria-label="y t 等于 α 乘 x t，加 (1 减 α) 乘上一拍的 y">
<var>y</var><sub>t</sub> = <var>α</var> <var>x</var><sub>t</sub> + (1 − <var>α</var>) <var>y</var><sub>t−1</sub>
</div>

其中 <var>x</var><sub>t</sub> 是这一拍的输入，<var>y</var><sub>t−1</sub> 是上一拍的输出，<var>y</var><sub>t</sub> 是这一拍的输出，滤波系数 <var>α</var> 取值在 0 到 1 之间。因为这一拍用到了上一拍的输出，过去的结果会持续往后传递，所以它是一阶 IIR（递归型）低通。

先看 <var>α</var> 在两端时的边界情况：

- <var>α</var> = 1 时，<var>y</var><sub>t</sub> = <var>x</var><sub>t</sub>，输出就是当前输入，相当于不滤波。
- 0 < <var>α</var> < 1 时，输出里掺进了上一拍的结果；输入突然跳一下，这一拍只跟上一部分。
- <var>α</var> 越小，上一拍留下的比例越大，滤波越强，输出越平滑，响应也越慢。

把上一拍的 <var>y</var><sub>t−1</sub> 反复代回去，就能看出它到底在算什么：

<div class="note-math" role="math" aria-label="y t 等于 α x t，加 α(1−α) x 上一拍，加 α(1−α) 的平方乘更早一拍，依次下去">
<var>y</var><sub>t</sub> = <var>α</var> <var>x</var><sub>t</sub> + <var>α</var>(1−<var>α</var>)<var>x</var><sub>t−1</sub> + <var>α</var>(1−<var>α</var>)<sup>2</sup> <var>x</var><sub>t−2</sub> + ⋯
</div>

本质上，输出是过去各拍输入的加权平均。当前这一拍权重最大，越早的输入权重按 (1−<var>α</var>) 的幂次衰减。<var>α</var> 越小，旧输入占的比重越大，新的跳变被平均得越厉害。

拿一个最简单的阶跃输入手算一下，性质会更清楚。假设上一拍输出为 0，输入从这一拍起突然变成 1 并一直保持，那么输出与 1 的差距每一拍都会乘以 (1−<var>α</var>)：

<div class="note-math" role="math" aria-label="y n 等于 1 减 (1 减 α) 的 n 次方">
<var>y</var><sub>n</sub> = 1 − (1−<var>α</var>)<sup>n</sup>
</div>

取 <var>α</var> = 0.7，前三拍如下：

| 拍 | 计算 | 输出 |
|---|---|---|
| 第 1 拍 | 0.7 × 1.0 + 0.3 × 0 | 0.7 |
| 第 2 拍 | 0.7 × 1.0 + 0.3 × 0.7 | 0.91 |
| 第 3 拍 | 0.7 × 1.0 + 0.3 × 0.91 | 0.973 ≈ 0.97 |

只要输入保持不变，输出最终还是会到达 1。低通并不改变最终值，也不会把信号按比例缩小，它改变的只是每一拍逼近目标的速度。代价在于，当输入很快又反过来时，输出可能还没追上就得掉头——摆动幅度会缩小，同时输出会落后于输入。

## 一阶高通：把慢变化减掉

低通把历史输出掺进当前结果，靠平均压住突变。反过来，如果想压住不变的成分、只留住变化，最直接的做法是用当前输入减去上一拍输入：

<div class="note-math" role="math" aria-label="y t 等于 x t 减 α 乘上一拍的 x">
<var>y</var><sub>t</sub> = <var>x</var><sub>t</sub> − <var>α</var> <var>x</var><sub>t−1</sub>
</div>

这里的 <var>α</var> 通常取 0.95 到 0.97。和低通对比，结构上有两处关键区别：

- 这一拍的输出只由当前输入和上一拍输入决定，不依赖上一拍的输出，因此它是一阶 FIR（非递归差分型）高通。
- 这里的 <var>α</var> 和低通里的 <var>α</var> 方向相反：低通的 <var>α</var> 越大，滤波越弱；高通的 <var>α</var> 越大，减去的上一拍越多，对慢变化的压制越强。

从相邻采样点来看，它筛选频率的机制非常直接：信号变化很慢时，<var>x</var><sub>t</sub> ≈ <var>x</var><sub>t−1</sub>，相减后剩下的值很小，低频成分被压下去；信号跳变很快时，相邻两拍差异明显，相减后仍会保留下来。

用常数输入检验最直观。若输入一直停在同一个值 <var>c</var>，则：

<div class="note-math" role="math" aria-label="y t 等于 c 减 α c，等于 (1 减 α) c">
<var>y</var><sub>t</sub> = <var>c</var> − <var>α</var> <var>c</var> = (1−<var>α</var>)<var>c</var>
</div>

当 <var>α</var> = 0.97 时，这个不变的分量只剩原来的 0.03。直流和缓慢漂移被大幅压低，相邻两拍的差值则被留了下来。

## 物理实现：RC 电路与截止频率

从数字采样回到连续电路，低通和高通同样是对称的——物理上都可以用同一个电阻 <var>R</var> 和电容 <var>C</var> 实现，核心全在电容的容抗：

<div class="note-math" role="math" aria-label="X C 等于 1 除以 2π f C">
<var>X</var><sub>C</sub> = 1 / (2π <var>f</var> <var>C</var>)
</div>

容抗和频率 <var>f</var> 成反比。频率很低时，<var>X</var><sub>C</sub> 很大，电容接近断路，像一道挡住信号的墙；频率很高时，<var>X</var><sub>C</sub> 很小，电容接近短路，像一根顺畅的导线。

把电阻和电容对调位置，就分别得到 RC 低通和 RC 高通：

- RC 低通：输入串联电阻，输出端并联电容到地。低频时电容接近断路，信号留在输出端；高频时电容接近短路，输出被拉向地，于是低频通过、高频被削弱。
- RC 高通：输入串联电容，输出端并联电阻到地。低频时电容容抗极大，电压大部分被挡在电容两端，<var>V</var><sub>out</sub> ≈ 0；高频时电容近似导通，电压几乎无损传到电阻两端，<var>V</var><sub>out</sub> ≈ <var>V</var><sub>in</sub>。

<figure class="note-figure">
	<img src="/images/root/rc-highpass-circuit.png" alt="RC 高通电路：输入串联电容，输出端电阻到地" width="1043" height="493" loading="lazy" decoding="async" />
	<figcaption>图 1：RC 高通电路。输入信号经过电容，输出取自电容和电阻的连接点，电阻另一端接地。</figcaption>
</figure>

电路对某一频率的通过率用增益衡量：

<div class="note-math" role="math" aria-label="A 等于 V out 除以 V in">
<var>A</var> = <var>V</var><sub>out</sub> / <var>V</var><sub>in</sub>
</div>

无论是 RC 低通还是 RC 高通，转折的位置都由同一个截止频率决定：

<div class="note-math" role="math" aria-label="f c 等于 1 除以 2π R C">
<var>f</var><sub>c</sub> = 1 / (2π <var>R</var> <var>C</var>)
</div>

在截止频率处，电阻和电容的阻抗大小相等，增益 <var>A</var> 降到 1/√2 ≈ 0.707。按功率算，0.707<sup>2</sup> ≈ 0.5，也就是信号功率衰减一半的半功率点。

<figure class="note-figure">
	<img src="/images/root/highpass-frequency-response.png" alt="高通幅频特性：频率升高后增益趋向 1" width="726" height="400" loading="lazy" decoding="async" />
	<figcaption>图 2：RC 高通的幅频特性。横轴是频率，纵轴是增益。截止频率处增益约为 0.707；频率继续升高，曲线趋向 1。</figcaption>
</figure>

对照图 2 可以看到，高通在截止频率右侧逐渐平缓并趋近 1，高频几乎无损通过；截止频率左侧则迅速跌落，低频被明显削弱。RC 低通的幅频曲线正好相反，在截止频率左侧趋近 1，右侧随频率升高而下降。

模拟 RC 电路和前面的数字式做的是同一件事，只是处在不同的实现域：前者靠电容阻抗随频率变化在连续时间里分压，后者在离散采样点上直接做递推或差分。

## 低通与高通对照

| 维度 | 低通 | 高通 |
|---|---|---|
| 留下 | 慢变化 | 快变化 |
| 削弱 | 快变化、突然跳变 | 慢变化、直流与低频趋势 |
| 数字形式 | <var>y</var><sub>t</sub> = <var>α</var> <var>x</var><sub>t</sub> + (1−<var>α</var>)<var>y</var><sub>t−1</sub> | <var>y</var><sub>t</sub> = <var>x</var><sub>t</sub> − <var>α</var> <var>x</var><sub>t−1</sub> |
| 依赖的上一拍 | 上一拍的输出（IIR，递归） | 上一拍的输入（FIR，非递归差分） |
| α 的方向 | α 越小越平滑；α = 1 不滤波 | 通常取 0.95 到 0.97，越大对慢变化压制越强 |
| RC 电路 | 串联电阻，电容并到地 | 串联电容，电阻并到地 |

低通把突然的变化抹平，高通把缓慢的变化减掉。
