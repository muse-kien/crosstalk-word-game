# crosstalk-word-game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/muse-kien/crosstalk-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/muse-kien/crosstalk-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**CROSSTALK** — a 1968 press-wire word game with a twist that is not Wordle, not Hangman, not an anagram: two words have been riffle-shuffled onto a single teletype tape, each keeping its own left-to-right order (for example `C S L O T O U R D M` unbraids into CLOUD + STORM). Lift tiles onto the Upper Ink rail or drop them onto the Lower Vermilion rail — letter order never changes — until both rails read as real English words. Any valid pair wins, not just the intended one: a non-canonical split (BREAD/STEAM played as BREAM/STEAD) earns the +75 ALT-WIRE bonus.

New editors start on the **Training Wire**: one gentle 4+4 tape (PINE / BARK) with a **Desk Coach** at their elbow — a state-aware panel that watches the tape and walks the player through meeting the tape, sorting tiles, reading Transmit feedback, and their first clear, in about two minutes. It is unscored and never touches the press profile; finishing it (or even missing it) ends at a debrief that hands the player over to the real thing.

A Daily Dispatch is 5 seeded wires (4+4 → 5+5 → 5+6 → 5+5 plus a rogue static letter to eject → 6+6 blind), generated deterministically from the calendar date with an FNV-1a + mulberry32 engine, so every player gets the same puzzles offline. The stage is a **column-locked loom**: every tape letter owns one column for the whole wire — a sorted tile leaves a punched ghost in its tape cell and appears on its rail in the same column, joined by a vertical routing tick, so the eye can verify that letter order never changes. Each rail ends in a **readout** that spells the word that rail currently holds and grades it live (✓ VALID WORD / ✕ NOT A WORD), flanked by a telemetry strip (tape-balance zone bar, SORTED counter, TAPE CLEAR / PAIR VALID lamps), a 3-zone signal bar and sync gauge after each Transmit, and a Transmission Log of receipts. Around the wires sit the systems that keep editors coming back: 4 Signal Lamps per wire, an Ink hint economy (Pin Anchor / Rail Heads / Clear Line), combo and Clean-Press scoring with a live combo meter on the wire strip (×2 — next clear +25, and up; the meter pulses once a streak reaches ×3), a plain-language note whenever TRANSMIT cannot arm yet — wrong rail counts, or the rogue letter still off the Static Clip — plus a LAST LAMP warning on the final Signal Lamp, daily + Hot-Press streaks with Press Pass shields, a 6-tier Press League ladder, 12 ink-stamp achievements, a 14-day playable archive, and a shareable teletype proof slip. The **proof sheet** closes the edition word-first: every wire prints the pair the player actually unbraided in monumental type — Upper Ink black, Lower Vermilion red — with ALT-WIRE rows tinted and stamped in brass, under a single FINAL EDITION line carrying the total and the peak combo. Entrance motion is a single restrained stamp-in on the result banner, fully disabled under `prefers-reduced-motion`. 138 curated pairs across 15 Desk Beats, an offline validation dictionary, zero dependencies, zero network.

Bounty: https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080 — open it in desktop Chrome
node test/determinism.test.mjs   # seeded determinism + rules tests
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in: copies game/ + screenshots/ and writes out/dossier.json
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
