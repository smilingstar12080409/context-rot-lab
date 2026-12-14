# Context Rot Lab — Interactive Softmax Attention & Long-Context Simulator

An interactive browser laboratory visualizing **why LLMs get dumber in long chats** well before hitting their advertised token limit — powered by a live Softmax Attention budget model.

Built for **VisualEngine Lab** (Episode A7: *Why AI Gets Dumber in Long Chats — Context Rot Visualized*).

- **Live Interactive Demo**: https://smilingstar12080409.github.io/context-rot-lab/
- **YouTube Walkthrough (4 min)**: https://youtu.be/_PvwHsEZf_U

## What You Can Test Live
1. **128K Softmax Dilution**: Stretch a clean 2K chat to 128K tokens (less than 15% of a 1M window) and watch a fixed `Σ = 100%` Softmax attention budget starve a critical rule (`Currency = EUR`) until output silently flips to `USD`.
2. **Attention Sinks (Xiao et al., MIT StreamingLLM)**: Observe initial-token sinks absorbing ~25–35% of Softmax probability mass as a numerical pressure valve.
3. **Lost in the Middle (Liu et al., Stanford)**: Freeze length at 64K and drag the rule directly across the context window (`5% → 50% → 95%`) to trace the >20-point U-shaped recall valley.
4. **Chroma's Distractor Trap (Chroma Research, July 2025)**: Inject 1–4 outdated `USD` turns and toggle **Coherent vs. Shuffled** haystacks to see why logically coherent chat history hijacks attention harder than random noise.
5. **Context Engineering (`Compact & Pin`)**: Prune distractors, compact 128K history to a 4K brief, and pin the rule to the primacy/recency edge to snap recall back to 96%.

## Controls & Shortcuts
- `1` – `5`: Animated story beats
- `Drag` directly on the Context Ribbon or U-Curve to move the rule
- `F1` – `F4`: Camera spotlight presets
- `V`: Native 9:16 mobile / Shorts layout
- `R`: Clean full-bleed recording mode
- `Space`: Pause / resume animation

## Run Locally
Zero build step, zero external dependencies — open `index.html` directly in any modern browser.
