# Habitat Simulation Using Neural Networks

**MY WORLD** is an interactive artificial-life simulator that runs entirely in your browser. Watch a seed choose and distribute 35–65 creatures and one predator per ten creatures across a river habitat, then open an individual creature’s neural network to see the signals behind its behavior.

**React · TypeScript · Vite · Canvas · Web Workers**

## Quick start

Use Node.js **22 or later** and npm.

```bash
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) after Vite starts. The simulation runs locally without an account, API keys, or a backend. Saved simulations stay in your browser’s IndexedDB storage.

## Explore the simulation

| View | What you can do |
| --- | --- |
| **Ecosystem** | Pan and zoom across a 1,600 × 960 habitat with a river, forests, and mountains. Blue markers are creatures, red markers are predators, and green dots are food. |
| **Brain inspector** | Click a creature and choose **Brain → Inspect**. Click any neuron to read its activation, connections, weights, and weighted contributions. |
| **Activity replay** | Choose **View Previous Important Activity** to revisit recorded meals, matings, and attacks. **Pause brain** freezes the readout while the world keeps running. |
| **Lineage** | Follow both parents through the family tree. Founders have labels such as A1, B1, and AA1, descendants receive generation labels such as A2-1, and later generations use short unique codes. |
| **Evolution Lab** | Compare two genomes or a genome against randomly initialized controls. Run paired trials across presets such as food scarcity or geographic isolation and export the results as JSON or CSV. |
| **God Mode** | Change terrain, add food or creatures, and adjust settings such as temperature, mutation, and population limits. |

Try pausing the world after a creature eats. Open its activity replay, select **Eat**, and compare the recorded action with the incoming connections. Under **Effect on this frame’s outputs**, the inspector reruns the same inputs with the selected neuron silenced and shows which output values change.

## How behavior and inheritance work

Each creature has a feedforward network with **32 inputs, two hidden layers of 24 and 16 neurons, and 8 outputs**. Inputs describe the creature’s senses and internal state. Outputs include movement, eating, attacking, resting, and bracing. The world converts eligible requests into actions and records what happened at that tick.

The networks use seeded random initialization. Offspring inherit weights and traits from both parents with configurable mutation. At the default settings, mature creatures must see each other, get within reach, and both have at least **90% energy** to mate. A pair can produce at most four offspring across its lifetime. The environment also applies built-in steering rules for food, threats, and mates. Activity replay shows the actual network values alongside the recorded simulation action.

## Project structure

| Path | Responsibility |
| --- | --- |
| [`src/sim/`](src/sim/) | Terrain, climate, creature behavior, genetics, and paired experiments |
| [`src/worker.ts`](src/worker.ts) | Simulation loop and snapshots passed to the interface |
| [`src/WorldCanvas.tsx`](src/WorldCanvas.tsx) | Habitat rendering, camera controls, and creature selection |
| [`src/Brain.tsx`](src/Brain.tsx) | Interactive neural diagram and activity replay |
| [`src/storage.ts`](src/storage.ts) | Browser-local saves and data exports |
| [`tests/`](tests/) | Tests for reproduction, seeded behavior, brain interpretation, and camera bounds |

## Development

```bash
npm test         # Run the automated tests
npm run build    # Type-check and write the production build to dist/
```
