# Prototype Decisions & Primary Sources

- **Prototype Branch**: `prototype/room-and-ui-explorations`
- **Artifacts on Prototype Branch**:
  - `prototypes/room-lifecycle-logic.html`: Validated the Room ID (`^[A-Z]{2}\d{6}$`) normalization/validation, exact 2-player capacity locks (Tic-Tac-Toe, Chess, Xiangqi), 2–4 player bot/friend mixing (Monopoly, Cờ Cá Ngựa), and strict 4-player human-only enforcement for Ma Sói.
  - `prototypes/lobby-ui-variants.html`: Evaluated 3 structurally distinct Lobby layouts (`?variant=A|B|C`).
- **Selected Direction (Folded into `main`)**:
  - **Variant A (Tabletop Lounge Hero + Quick Join Room ID Bar + Structured 2D/3D Game Showcase Cards)** was chosen because it surfaces the `AI123456` Room ID join bar immediately at top-of-fold without sacrificing clear 2D vs. 3D visual hierarchy and scales cleanly down to mobile `390×844` without cramped sidebars.
