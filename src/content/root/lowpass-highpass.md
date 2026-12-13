滤波按变化的快慢挑选信号。

- **低通**：慢变化留下，快变化削弱，输出更平滑。
- **高通**：快变化留下，慢变化削弱，细节更突出。

两者看的是同一件事的两端。信号几乎不变时，低通让它通过，高通把它压小。相邻时刻差得很大时，低通削掉一部分，高通把它留下来。

---

## 1. 一阶低通

一阶低通的递推式是：

<div class="note-math" role="math" aria-label="y t 等于 α 乘 x t，加 (1 减 α) 乘上一拍的 y">
<var>y</var><sub>t</sub> = <var>α</var> <var>x</var><sub>t</sub> + (1 − <var>α</var>) <var>y</var><sub>t−1</sub>
</div>

- <var>x</var><sub>t</sub> 是这一拍的输入。
- <var>y</var><sub>t−1</sub> 是上一拍的输出。
- <var>y</var><sub>t</sub> 是这一拍的输出。
- <var>α</var> 是滤波系数，取值在 0 到 1 之间。

这是一阶 IIR 低通：这一拍的输出用到了上一拍的输出，过去的结果会一直传下来。

### 1.1 α 在两端分别是什么

- <var>α</var> = 1：<var>y</var><sub>t</sub> = <var>x</var><sub>t</sub>，输出就是当前输入，**不滤波**。
- 0 &lt; <var>α</var> &lt; 1：输出掺进上一拍的结果。输入突然跳一下，这一拍只跟上一部分。
- <var>α</var> **越小，上一拍留下的比例越大，滤波越强**，输出越平滑，也越慢。

### 1.2 展开之后，它是过去输入的加权平均

把上一拍再代进去：

<div class="note-math" role="math" aria-label="y t 等于 α x t，加 α(1−α) x 上一拍，加 α(1−α) 的平方乘更早一拍，依次下去">
<var>y</var><sub>t</sub> = <var>α</var> <var>x</var><sub>t</sub> + <var>α</var>(1−<var>α</var>)<var>x</var><sub>t−1</sub> + <var>α</var>(1−<var>α</var>)<sup>2</sup> <var>x</var><sub>t−2</sub> + ⋯
</div>

输出是过去各拍输入的加权平均。当前这一拍权重最大，越早的那一拍权重按 (1−<var>α</var>) 的幂次变小。<var>α</var> 越小，旧输入占的比重越大，新的跳变被平均得越厉害。

### 1.3 阶跃：最终值不变，到达变慢

假设上一拍输出是 0，输入从这一拍起突然变成 1，并且一直保持。输出和 1 的差距每一拍乘以 (1−<var>α</var>)：

<div class="note-math" role="math" aria-label="y n 等于 1 减 (1 减 α) 的 n 次方">
<var>y</var><sub>n</sub> = 1 − (1−<var>α</var>)<sup>n</sup>
</div>

以 <var>α</var> = 0.7 为例：

| 拍 | 计算 | 输出 |
|---|---|---|
| 第 1 拍 | 0.7 × 1.0 + 0.3 × 0 | 0.7 |
| 第 2 拍 | 0.7 × 1.0 + 0.3 × 0.7 | 0.91 |
| 第 3 拍 | 0.7 × 1.0 + 0.3 × 0.91 | 0.973 ≈ 0.97 |

只要输入保持不变，输出最后仍会到达它。所以低通不改变最终值，只让到达变慢。它减小的是每一拍的**变化速度**，不是把最终值按比例缩小。

### 1.4 输入很快反向时

如果输入很快又反过来，输出可能还没追上就掉头。摆动幅度会变小，同时输出会落后于输入。

### 1.5 电路上的低通

物理低通是：输入**串联电阻**，输出端**并联电容**到地。

电容的容抗是

<div class="note-math" role="math" aria-label="X C 等于 1 除以 2π f C">
<var>X</var><sub>C</sub> = 1 / (2π <var>f</var> <var>C</var>)
</div>

频率越高，容抗越小。电容并在输出端到地时：低频时电容像断路，信号留在输出端；高频时电容像短路，输出被拉向地。所以低频通过，高频被削弱。

截止频率是

<div class="note-math" role="math" aria-label="f c 等于 1 除以 2π R C">
<var>f</var><sub>c</sub> = 1 / (2π <var>R</var> <var>C</var>)
</div>

到达截止频率时，增益降到约 0.707。

---

## 2. 一阶高通

一阶高通的差分式是：

<div class="note-math" role="math" aria-label="y t 等于 x t 减 α 乘上一拍的 x">
<var>y</var>[<var>t</var>] = <var>x</var>[<var>t</var>] − <var>α</var> <var>x</var>[<var>t</var>−1]
</div>

<var>α</var> 通常取 0.95 到 0.97。这是一阶 FIR 高通：这一拍的输出只由当前输入和上一拍输入决定，不用上一拍的输出。

这里的 <var>α</var> 和低通里的 <var>α</var> **不是同一个旋钮**。低通的 <var>α</var> 越大，滤波越弱。高通的 <var>α</var> 越大，减去的上一拍越多，对慢变化压得越狠。

### 2.1 高通滤波器是什么

高通滤波器（High-Pass Filter, HPF）允许高频信号通过，同时削弱或阻止低频信号通过。

- 允许通过：高于截止频率的信号。
- 削弱或过滤：低于截止频率的信号。

### 2.2 从相邻采样看，为什么它是高通

- **低频 / 慢变化**：相邻采样点很像，<var>x</var>[<var>t</var>] ≈ <var>x</var>[<var>t</var>−1]，相减后变小，被抑制。
- **高频 / 快变化**：相邻采样点差异大，相减后保留明显，被留下。

所以它是一个很轻量的一阶高通，属于差分型滤波。

用常数检查最直接。若输入一直是同一个值 <var>c</var>，则

<div class="note-math" role="math" aria-label="y t 等于 c 减 α c，等于 (1 减 α) c">
<var>y</var>[<var>t</var>] = <var>c</var> − <var>α</var> <var>c</var> = (1−<var>α</var>)<var>c</var>
</div>

<var>α</var> = 0.97 时，这个不变的分量只剩原来的 0.03。直流和很慢的变化被压下去，相邻两拍的差被留下来。

---

## 3. 物理高通：串联电容

物理高通是：输入**串联电容**，输出端**并联电阻**到地。

<figure class="note-figure">
	<img src="/images/root/rc-highpass-circuit.png" alt="RC 高通电路：输入串联电容，输出端电阻到地" width="1043" height="493" loading="lazy" decoding="async" />
	<figcaption>图 1：输入信号经过电容，输出取自电容和电阻的连接点，电阻另一端接地。</figcaption>
</figure>

电容的容抗仍然是

<div class="note-math" role="math" aria-label="X C 等于 1 除以 2π f C">
<var>X</var><sub>C</sub> = 1 / (2π <var>f</var> <var>C</var>)
</div>

容抗和频率成反比。

- 频率 <var>f</var> 很高时，容抗 <var>X</var><sub>C</sub> 很小，电容就像导线，信号可以顺利通过。
- 频率 <var>f</var> 很低时，容抗 <var>X</var><sub>C</sub> 很大，电容就像一道墙，阻挡信号通过。

接到这个电路上：

- 输入端 <var>V</var><sub>in</sub> 与电容相连，输出端 <var>V</var><sub>out</sub> 取自电阻与电容的连接点。
- 频率很低时，电容容抗非常大，相当于断路，电压大部分被电容挡住，无法传到电阻两端，所以 <var>V</var><sub>out</sub> ≈ 0。
- 频率很高时，电容容抗非常小，相当于短路，输入电压几乎无损地传到输出端，所以 <var>V</var><sub>out</sub> ≈ <var>V</var><sub>in</sub>。

通过率就是增益：

<div class="note-math" role="math" aria-label="A 等于 V out 除以 V in">
<var>A</var> = <var>V</var><sub>out</sub> / <var>V</var><sub>in</sub>
</div>

物理低通和物理高通是同一类 RC 电路，只是电阻和电容对调了位置。

---

## 4. 幅频特性与截止频率

<figure class="note-figure">
	<img src="/images/root/highpass-frequency-response.png" alt="高通幅频特性：频率升高后增益趋向 1" width="726" height="400" loading="lazy" decoding="async" />
	<figcaption>图 2：横轴是频率，纵轴是增益。截止频率处增益约为 0.707。频率继续升高，曲线趋向 1。</figcaption>
</figure>

这张图描述电路对不同频率信号的通过率。

- 横轴 <var>f</var> 是频率。
- 纵轴 <var>A</var> 是增益，也就是输出与输入的比例。

**截止频率**：信号频率达到截止频率时，增益 <var>A</var> 下降到大约 0.707，也就是 1/√2。

为什么是 0.707：在这一点上，电阻和电容的阻抗大小相等。对功率而言，这是半功率点，0.707<sup>2</sup> ≈ 0.5，信号功率衰减了一半。

趋势：频率增加时，曲线越来越平缓并趋向 1，高频被几乎无损地通过。截止频率左侧，曲线急剧下降，低频被大幅度削弱。

---

## 5. 物理高通和数字高通

**本质原理一致。** 公式 <var>y</var>[<var>n</var>] = <var>x</var>[<var>n</var>] − <var>α</var> · <var>x</var>[<var>n</var>−1] 是模拟电路 RC 高通滤波的数字离散近似。

- **物理高通**：利用电容随频率变化的阻抗来改变电流，是连续的模拟信号处理。
- **数字高通**：利用差分方程改变采样点数值，是数字域的离散信号处理。

---

## 6. 两边对照

| | 低通 | 高通 |
|---|---|---|
| 留下 | 慢变化 | 快变化 |
| 削弱 | 快变化、突然跳变 | 慢变化、直流和低频趋势 |
| 数字形式 | <var>y</var><sub>t</sub> = <var>α</var> <var>x</var><sub>t</sub> + (1−<var>α</var>)<var>y</var><sub>t−1</sub> | <var>y</var>[<var>t</var>] = <var>x</var>[<var>t</var>] − <var>α</var> <var>x</var>[<var>t</var>−1] |
| 用到的上一拍 | 上一拍的**输出**，所以是递归的 | 上一拍的**输入**，所以是 FIR |
| α 的方向 | α 越小越平滑；α = 1 不滤波 | α 通常取 0.95 到 0.97，越大越强调相邻差 |
| 电路 | 串联电阻，电容并到地 | 串联电容，电阻并到地 |

一句话：低通把突然的变化抹平，高通把缓慢的变化减掉。
