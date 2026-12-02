---
title: "Mamba Explained: From State Space Equations to the Actual Architecture"
subtitle: "A practical, architecture-first guide to understanding Mamba, selective SSMs, tensor dimensions, state updates, and how the blocks actually work."
description: "An architecture-first guide to Mamba: selective SSMs, tensor dimensions, state updates, and what actually happens inside a Mamba block."
date: 2026-12-02 10:00:00 +0530
tags: [Deep Learning, State Space Models, Mamba]
image: /assets/img/blog/mamba-infographic.jpg
math: true
---

Most explanations of Mamba begin with State Space Models (SSMs), introduce the mathematical foundations, discuss discretization, and eventually arrive at Mamba’s selective mechanism. This background is important, but it often leaves readers with a different set of questions:

- What exactly happens inside a Mamba block?
- What is the dimension of the state for each feature channel?
- Why is the transition matrix diagonal?
- If the input is a scalar for one channel, how does it update an N-dimensional state?
- What do B, C and Δ look like in the implementation?
- Are B and C shared across channels?
- How does one Mamba block pass information to the next?
- If the SSM equations look relatively simple, how can the architecture learn complex sequence distributions?
- Would a full state transition matrix with interactions between state components improve performance?

This article aims to fill that architectural gap. Rather than only explaining the background of SSMs, it walks through the computation, tensor dimensions, common misunderstandings, and the reasoning behind Mamba’s architectural choices.

---

## 1. Before understanding Mamba: what is an SSM?

A State Space Model describes how an internal state evolves over time and how that state produces an observable output.

The continuous-time formulation is:

$$
\frac{dh(t)}{dt}=Ah(t)+Bx(t)
$$

$$
y(t)=Ch(t)+Dx(t)
$$

| Symbol | Meaning |
|---|---|
| $$x(t)$$ | Input to the system |
| $$h(t)$$ | Internal state |
| $$A$$ | State transition dynamics |
| $$B$$ | Input-to-state transformation |
| $$C$$ | State-to-output transformation |
| $$D$$ | Direct input-to-output contribution |
| $$y(t)$$ | Output |

### What is a state?

Imagine a vehicle moving along a road. If we know only its position, we cannot accurately predict its future position. We also need its velocity, and perhaps its acceleration.

We might represent the state as:

$$
h(t)=\begin{bmatrix}p(t)\\v(t)\end{bmatrix}
$$

where $$p(t)$$ is position and $$v(t)$$ is velocity.

In sequence modelling, however, the state does not necessarily represent a physical quantity. It may be a learned representation that encodes information from previous tokens. **The state is essentially the model’s internal memory of the sequence.**

### Why is there a derivative?

The derivative describes the rate at which the state changes. For example:

$$
\frac{dp(t)}{dt}=v(t)
$$

The rate of change of position is velocity. For physical systems, we generally derive the equations from governing laws—Newton’s laws for mechanical systems, Kirchhoff’s laws for circuits, and conservation laws for many other systems. For learned SSMs, dynamics can instead be learned from data.

---

## 2. From continuous-time SSM to discrete-time SSM

Sequence data used in machine learning are usually discrete: text tokens, sampled EEG/ECG, audio frames or sensor readings. We therefore convert the continuous-time SSM into a discrete recurrence:

$$
h_t=\bar A h_{t-1}+\bar Bx_t
$$

$$
y_t=Ch_t
$$

For zero-order hold discretization:

$$
\bar A=e^{\Delta A}
$$

$$
\bar B=\left(\int_0^\Delta e^{sA}ds\right)B
$$

Discretization converts continuous dynamics into a recurrence that can be evaluated at individual time steps. In a traditional time-invariant SSM, the parameters are fixed. In Mamba, Δ becomes input-dependent, which is central to its selective mechanism.

The recurrence has two contributions:

- **Previous state:** $$\bar A h_{t-1}$$, describing how the previous state is propagated.
- **Current input:** $$\bar B x_t$$, describing how the current input contributes to the new state.

---

## 3. Why does a time-invariant SSM have a convolution representation?

Starting with:

$$
h_t=\bar Ah_{t-1}+\bar Bx_t
$$

Assuming a zero initial state:

$$
h_1=\bar Bx_1
$$

$$
h_2=\bar A\bar Bx_1+\bar Bx_2
$$

$$
h_3=\bar A^2\bar Bx_1+\bar A\bar Bx_2+\bar Bx_3
$$

In general:

$$
h_t=\sum_{j=0}^{t-1}\bar A^j\bar Bx_{t-j}
$$

Since $$y_t=Ch_t$$:

$$
y_t=\sum_{j=0}^{t-1}C\bar A^j\bar Bx_{t-j}
$$

Define:

$$
K_j=C\bar A^j\bar B
$$

Then:

$$
\boxed{y_t=\sum_{j=0}^{t-1}K_jx_{t-j}}
$$

This is a convolution. The SSM kernel is generated from the state-space parameters A, B and C. Unlike a conventional CNN that directly learns a finite collection of kernel weights, the SSM generates its kernel from structured dynamics.

### Does the kernel change at every time step?

No, not in a time-invariant SSM. For fixed parameters, the kernel remains fixed during a forward pass and is applied at different positions through shifting alignment. During training, A, B and C are updated through gradient descent, so the generated kernel changes between training updates.

### Why does Mamba not simply use convolution?

Mamba introduces input-dependent parameters. The parameters governing the recurrence vary depending on the current input token. There is no single fixed convolution kernel that represents the entire selective recurrence in the same straightforward way as a time-invariant SSM. Mamba uses a selective scan to compute its recurrence efficiently.

- **Traditional SSM:** Can be expressed as a fixed convolution kernel or recurrence.
- **Selective Mamba SSM:** Uses input-dependent dynamics and is computed through a selective scan.

---

## 4. What is the difference between an RNN and a recurrent SSM?

A recurrent computation is not necessarily a conventional RNN. “Recurrent” simply means that the current state depends on the previous state.

A conventional RNN commonly uses:

$$
h_t=\tanh(W_hh_{t-1}+W_xx_t+b)
$$

An SSM instead uses structured dynamics:

$$
h_t=\bar Ah_{t-1}+\bar Bx_t
$$

Mamba introduces input-dependent selection:

$$
h_t=\bar A_t h_{t-1}+\bar B_t x_t
$$

Both can be recurrent. The difference lies in the mathematical structure and parameterization of the recurrence.

---

## 5. How can a relatively simple SSM model complex distributions?

The recurrence may look simple:

$$
h_t=\bar Ah_{t-1}+\bar Bx_t
$$

But it is only one component of a larger neural architecture. Representational capability comes from several components working together:

- State dimension
- Multiple feature channels
- Learned projections
- Input-dependent selection
- Local convolution
- Nonlinear activations
- Gating
- Output projections
- Residual connections
- Stacking multiple blocks

### State dimension

For one feature channel:

$$
h_t^{(d)}\in\mathbb{R}^{N}
$$

The state is not necessarily a scalar. Each channel maintains N state components.

### Feature mixing and nonlinearities

The model performs transformations before and after the SSM. Projections mix features, and nonlinear activations allow representations that cannot be expressed by a single linear recurrence alone.

### Selection and stacking

Mamba’s parameters are input-dependent. Multiple blocks progressively transform sequence representations, each learning different transformations.

The simplicity of the recurrence should not be confused with the simplicity of the overall neural network.

---

## 6. Understanding the multidimensional SSM

The mathematical formulation often begins with scalar inputs and outputs. Neural networks, however, process vectors of features.

### Start with one scalar input

Suppose:

$$
x_t\in\mathbb{R}
$$

The state may have N components:

$$
h_t\in\mathbb{R}^{N}
$$

The update is:

$$
h_t=\bar Ah_{t-1}+\bar Bx_t
$$

For a full transition matrix:

$$
\bar A\in\mathbb{R}^{N\times N},\quad h_{t-1}\in\mathbb{R}^{N}
$$

Thus, $$\bar Ah_{t-1}\in\mathbb{R}^{N}$$. If $$\bar B\in\mathbb{R}^{N}$$, multiplying it by the scalar $$x_t$$ also produces an N-dimensional vector. The terms can be added.

### What happens when the input has D feature channels?

Now:

$$
x_t\in\mathbb{R}^{D}
$$

and:

$$
x_t=\begin{bmatrix}x_t^{(0)}\\x_t^{(1)}\\\vdots\\x_t^{(D-1)}\end{bmatrix}
$$

Each $$x_t^{(d)}$$ is a **scalar**. The superscript d identifies a feature channel; it does not mean the input is an N-dimensional vector.

Each channel maintains its own N-dimensional state:

$$
h_t^{(d)}\in\mathbb{R}^{N}
$$

The complete state is conceptually:

$$
\boxed{h_t\in\mathbb{R}^{D\times N}}
$$

For example, if D=4 and N=3, the state is a 4-by-3 matrix: four feature channels, each with three state components.

---

## 7. Why is the state transition matrix diagonal?

In the diagonal SSM formulation used by Mamba, the transition matrix is structured as diagonal. For one channel, suppose:

$$
A=\begin{bmatrix}a_1&0&0\\0&a_2&0\\0&0&a_3\end{bmatrix}
$$

and:

$$
h_{t-1}=\begin{bmatrix}h_1\\h_2\\h_3\end{bmatrix}
$$

Then:

$$
Ah_{t-1}=\begin{bmatrix}a_1h_1\\a_2h_2\\a_3h_3\end{bmatrix}
$$

Each state component is multiplied by its own coefficient. There are no off-diagonal terms.

**The diagonal structure means each state component is transitioned independently by its own coefficient.**

### Why is this computationally useful?

A full transition matrix requires N-by-N parameters. A diagonal matrix requires only N values for the transition. This reduces computation and memory requirements.

### Would a full transition matrix improve performance?

Potentially. A full matrix permits state components to interact directly through the transition. However, it increases computation and may complicate efficient parallelization.

A diagonal transition does not mean the entire Mamba network cannot mix features. Feature interaction can occur through input projections, output projections, convolution, gating and stacked blocks.

A full transition matrix is an interesting modification to test, but it is not guaranteed to outperform the diagonal formulation.

---

## 8. Understanding the selective SSM in Mamba

A traditional time-invariant SSM uses fixed dynamics. Mamba introduces input-dependent selection: the current input influences selected parameters of the SSM, allowing the recurrence to behave differently depending on the input.

In original Mamba-1, the key input-dependent quantities include:

- Δ
- B
- C

The continuous-time matrix A remains learned but structured. Δ influences discretization, making the discrete transition input-dependent.

### Does selection change the state dimension?

No. The state dimension N remains fixed. Selection changes parameter values, not the size of the state.

### What are Δ, B and C?

For input sequence:

$$
X\in\mathbb{R}^{B\times L\times D}
$$

where B is batch size, L sequence length and D inner feature dimension, the generated parameters are conceptually:

$$
\Delta\in\mathbb{R}^{B\times L\times D}
$$

$$
B,C\in\mathbb{R}^{B\times L\times N}
$$

This is the simplified original Mamba-1 parameterization; variants and implementations may differ.

#### Δ: input-dependent discretization step

For a token:

$$
\Delta_t\in\mathbb{R}^{D}
$$

Each inner feature channel receives its own Δ. A learned projection generates Δ, followed by softplus to ensure positive values. Δ influences the discretization:

$$
\bar A_t=e^{\Delta_t A}
$$

It changes the discretized dynamics; it is not the state and does not change the number of state variables.

#### B: input-to-state parameter

For the original Mamba-1 parameterization:

$$
B_t\in\mathbb{R}^{N}
$$

B determines how the current input contributes to the state update. The discretized input coefficient is used in the update:

$$
h_t^{(d)}=\bar A_t^{(d)}\odot h_{t-1}^{(d)}+\bar B_t^{(d)}x_t^{(d)}
$$

Because $$x_t^{(d)}$$ is scalar and $$\bar B_t^{(d)}$$ is an N-dimensional vector, their product is N-dimensional.

#### C: state-to-output parameter

$$
C_t\in\mathbb{R}^{N}
$$

The readout is conceptually:

$$
y_t^{(d)}=C_t^T h_t^{(d)}
$$

An N-dimensional state is combined into a scalar output for that channel.

### Are B and C shared across channels?

**Yes. In the original Mamba-1 parameterization, B and C are generated per token and shared/broadcast across inner feature channels. Δ is generated separately for each inner feature channel.**

| Parameter | Dimension for one token | Shared across inner channels? |
|---|---|---|
| A | Conceptually (D,N) | Structured learned dynamics |
| Δ | (D) | No |
| B | (N) | Yes |
| C | (N) | Yes |
| State h | (D,N) | State maintained per channel |

This sharing pattern is specific to the original Mamba-1 formulation discussed here. Other SSM variants may use different parameterizations.

---

## 9. Tensor dimensions through a numerical example

Suppose D=4 and N=3.

At time t:

$$
x_t=\begin{bmatrix}0.2\\1.4\\-0.3\\0.8\end{bmatrix}\in\mathbb{R}^{4}
$$

Each value is a scalar feature channel. Each channel has a three-dimensional state:

$$
h_t^{(0)},h_t^{(1)},h_t^{(2)},h_t^{(3)}\in\mathbb{R}^{3}
$$

The complete state is:

$$
h_t\in\mathbb{R}^{4\times3}
$$

### Δ

$$
\Delta_t=\begin{bmatrix}\Delta_t^{(0)}\\\Delta_t^{(1)}\\\Delta_t^{(2)}\\\Delta_t^{(3)}\end{bmatrix}\in\mathbb{R}^{4}
$$

Each channel has its own Δ.

### B and C

$$
B_t=\begin{bmatrix}b_1\\b_2\\b_3\end{bmatrix},\quad
C_t=\begin{bmatrix}c_1\\c_2\\c_3\end{bmatrix}
$$

Both are N-dimensional vectors and are shared across the four inner channels at this token in the original Mamba-1 parameterization.

### State update for channel 0

$$
h_t^{(0)}=\bar A_t^{(0)}\odot h_{t-1}^{(0)}+\bar B_t^{(0)}x_t^{(0)}
$$

- $$h_{t-1}^{(0)}\in\mathbb{R}^{3}$$
- $$\bar A_t^{(0)}\in\mathbb{R}^{3}$$
- $$x_t^{(0)}\in\mathbb{R}$$
- $$\bar B_t^{(0)}\in\mathbb{R}^{3}$$

The first term is element-wise multiplication of two three-dimensional vectors. The second is scalar multiplication of a three-dimensional vector. Both produce three-dimensional vectors, so they can be added.

The same computation occurs for the other channels.

---

## 10. Understanding the complete Mamba block

The selective SSM is one component of a larger architectural block.

**Typical flow:**

Input sequence → Input projection → Split into main and gate branches → Main branch: causal Conv1D → SiLU → Selective SSM → Element-wise gating → Output projection → Residual addition → Block output.

### Input

$$
X\in\mathbb{R}^{B\times L\times d_{\text{model}}}
$$

### Input projection

A learned projection transforms the input and splits it into main and gate branches, typically with shapes:

$$
X_{\text{main}},X_{\text{gate}}\in\mathbb{R}^{B\times L\times d_{\text{inner}}}
$$

The main branch performs temporal processing; the gate branch modulates the processed representation later.

### Causal Conv1D

The main branch passes through a causal convolution:

$$
X_{\text{conv}}=\operatorname{Conv1D}(X_{\text{main}})
$$

Causal convolution prevents the representation at time t from depending on future time steps. It captures local temporal patterns such as short waveform changes, spikes or local oscillatory patterns.

The sequence length is preserved:

$$
X_{\text{conv}}\in\mathbb{R}^{B\times L\times d_{\text{inner}}}
$$

### SiLU

$$
\operatorname{SiLU}(x)=x\sigma(x)
$$

The activation is element-wise, so the dimensions remain unchanged.

### Generate Δ, B and C

Learned projections generate input-dependent parameters from the processed representation. In original Mamba-1:

$$
\Delta\in\mathbb{R}^{B\times L\times d_{\text{inner}}}
$$

$$
B,C\in\mathbb{R}^{B\times L\times N}
$$

### Selective SSM / scan

Conceptually:

$$
h_t^{(d)}=\bar A_t^{(d)}\odot h_{t-1}^{(d)}+\bar B_t^{(d)}x_t^{(d)}
$$

The state is updated for every feature channel and read using C. The output has shape:

$$
Y_{\text{SSM}}\in\mathbb{R}^{B\times L\times d_{\text{inner}}}
$$

### Gate branch

$$
G=\operatorname{SiLU}(X_{\text{gate}})
$$

with:

$$
G\in\mathbb{R}^{B\times L\times d_{\text{inner}}}
$$

### Element-wise gating

$$
Y_{\text{gated}}=Y_{\text{SSM}}\odot G
$$

Both tensors have the same shape, so this is element-wise multiplication—not matrix multiplication.

### Output projection and residual

$$
Y_{\text{out}}=W_{\text{out}}Y_{\text{gated}}
$$

$$
Y=X+Y_{\text{out}}
$$

The output shape returns to:

$$
Y\in\mathbb{R}^{B\times L\times d_{\text{model}}}
$$

The residual connection adds the original input to the transformed representation.

---

## 11. What goes into the next Mamba block?

The output of a Mamba block is not the internal SSM state. The complete transformed sequence is passed to the next block.

$$
X^{(0)}\rightarrow\text{Mamba Block 1}\rightarrow X^{(1)}
$$

$$
X^{(1)}\rightarrow\text{Mamba Block 2}\rightarrow X^{(2)}
$$

Each block receives and outputs a tensor of shape:

$$
(B,L,d_{\text{model}})
$$

The internal state h of Block 1 is not directly passed to Block 2.

---

## 12. Why use a diagonal state transition instead of interactions?

A full transition matrix would allow:

$$
h_t=Ah_{t-1}+\cdots
$$

where A is N-by-N. Off-diagonal entries allow one state component to directly influence another.

This could potentially increase expressive capability, but it also increases computation and may complicate efficient training.

The diagonal SSM still exists within a network that mixes features through projections, convolution, gating and stacking.

Possible research alternatives include diagonal, block-diagonal, full or low-rank state transitions. Their performance needs to be evaluated experimentally rather than assumed.

---

## 13. Mamba compared with other sequence models

No single sequence architecture is universally best.

| Architecture | Main mechanism | Typical strengths |
|---|---|---|
| RNN | Recurrent nonlinear state update | Simple sequential modelling |
| LSTM/GRU | Gated recurrent state | Gated memory |
| CNN/1D CNN | Local temporal filters | Local pattern extraction |
| TCN | Causal, often dilated convolution | Efficient receptive-field expansion |
| Transformer | Self-attention | Explicit content-dependent token interactions |
| SSM | Structured state dynamics | State-based temporal modelling |
| Mamba | Selective SSM | Input-dependent state dynamics with efficient sequence processing |

CNNs can model local temporal patterns. Transformers use attention to establish interactions between tokens. SSMs process sequences through structured state evolution. Mamba adds input-dependent selection.

### How do we determine whether Mamba is suitable?

Consider:

1. **Sequence length:** Is long-sequence efficiency important?
2. **Dependencies:** Does the task require local patterns, long-range dependencies, periodicity or cross-channel interaction?
3. **Dataset size:** Could a complex architecture overfit?
4. **Compute:** Consider training memory, inference memory, throughput and latency.
5. **Baselines:** Compare with relevant CNNs, TCNs, Transformers, RNNs and task-specific models.
6. **Robustness:** Evaluate noise, out-of-distribution data, missing channels and generalization.

Architecture selection should be empirical, not based on popularity alone.

---

## 14. Common questions, answered

**Q: How do we know what derivative to write for a system?**  
For physical systems, derive the equations from governing laws and define a state that captures sufficient information about its evolution. For learned SSMs, dynamics can be learned from data.

**Q: Why can such a simple SSM model complex distributions?**  
The recurrence is only one part of the network. State dimension, projections, nonlinearities, selection, convolution, gating, residuals and stacking provide representational capacity.

**Q: Does stacking many Mamba blocks make it possible to learn complex representations?**  
Stacking increases compositional capacity, but depth alone does not guarantee good learning.

**Q: Does a diagonal A mean all channels are independent?**  
State components do not directly interact through A, but the complete network mixes features through projections, convolution, gating and stacking.

**Q: Does selection change the state dimension?**  
No. N remains fixed; parameter values change.

**Q: Is $$x_t^{(d)}$$ an N-dimensional vector?**  
No. It is a scalar for feature channel d. B is N-dimensional, so multiplying B by that scalar produces an N-dimensional state contribution.

**Q: What is $$h_t^{(d)}$$?**  
The N-dimensional state maintained for feature channel d at time t.

**Q: Why is A diagonal?**  
It makes the state transition efficient by transitioning state components independently.

**Q: Are B and C shared across channels in Mamba?**  
In original Mamba-1, yes: B and C are generated per token and broadcast across inner channels. Δ is channel-specific.

**Q: Does selective Mamba change dimensions?**  
No. Dimensions are fixed by the architecture; selection changes values.

**Q: What goes into the next block?**  
The complete transformed sequence, not the previous block’s internal state.

**Q: Would a full transition matrix improve performance?**  
Possibly, but it needs controlled experimental validation.

**Q: Why does Mamba use scan instead of convolution?**  
Input-dependent parameters make the recurrence time-varying; a single fixed convolution kernel is no longer the same straightforward representation. Mamba uses selective scan.

**Q: Is Mamba better than Transformers or CNNs for every task?**  
No. Architecture selection is task-dependent and should be evaluated against appropriate baselines.

---

## 15. Visual guide to Mamba’s architecture

Use the accompanying infographic to connect the mathematical explanation with the architecture and tensor dimensions.

![Mamba and State Space Models architecture infographic](/assets/img/blog/mamba-infographic.jpg)

*Visual guide: multidimensional SSM, channel-wise states, diagonal transitions, parameter dimensions and the Mamba block.*

---

## 16. Final mental model

1. **SSM:** A system that evolves an internal state over time.
2. **Discrete SSM:** The state is updated at discrete time steps.
3. **Multidimensional SSM:** Each feature channel maintains an N-dimensional state.
4. **Selective SSM:** Input-dependent parameters modify the discretized dynamics and readout. In original Mamba-1, B and C are shared across inner channels per token, while Δ is channel-specific.
5. **Mamba block:** Projection → Convolution → SiLU → Selective SSM → Gate → Output Projection → Residual.
6. **Stacked Mamba:** Each block passes the complete transformed sequence to the next block.

Mamba is often introduced through the mathematical foundations of State Space Models, discretization, convolutional representations and the selective mechanism. These concepts are essential, but understanding them alone does not necessarily explain how the actual neural-network architecture operates.

The architecture becomes easier to understand when examined at several levels: the continuous-time system, discrete recurrence, multidimensional state, diagonal transition, input-dependent parameter generation, selective scan, complete Mamba block and stacking.

The central idea is that Mamba does not rely on a complicated recurrence alone. It combines structured state dynamics with input-dependent selection, local processing, gating, feature transformations and depth.

**Understanding the tensor dimensions and the operations inside the block bridges the gap between knowing the SSM equations and actually understanding Mamba as a neural architecture.**

---

> **AI disclosure:** I used AI to help write and organize this article. I hope the explanation nevertheless helps readers understand the Mamba architecture more clearly, particularly the details that are often glossed over in introductory explanations.
