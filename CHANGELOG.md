# Changelog

All notable changes to LiftOff. Newest first; each release has a `## <version> - <date>` section, which is also what the plugin shows in "What's new" after an update.

## 0.8.0 - 2026-12-16

- New setting **Hide personal record notifications** (off by default). It hides the 🏆 badge on sets and the PR count in the "Workout saved!" message. PRs are still saved in your workout note. Thanks to [@mw07c6](https://github.com/mw07c6) for the idea and the code.

## 0.7.1 - 2026-11-18

- Styling cleanup for the exercise history link and list, so the plugin passes Obsidian's style checks. Nothing changes in how they work.

## 0.7.0 - 2026-11-18

- Tap an exercise's name during a workout to see its history: your bests on top, then your recent sessions, newest first, with each session's sets and note. It works for weighted and bodyweight sets, holds, and interval timers. The name can also be reached with Tab and opened with Enter or Space.
- Saved workouts now carry their stats as properties, so Obsidian Bases and Dataview can chart and tabulate them: `total_volume`, `volume_unit`, `working_sets`, `pr_count`, `prs`, and `exercise_names`. The `## Summary` section is unchanged, and older notes still load.
- A ready-made Bases table of all your workouts is in the repository at [`docs/bases/Workouts.base`](https://github.com/hpasic/obsidian-liftoff/blob/main/docs/bases/Workouts.base). Copy it into your vault to use it.

## 0.6.0 - 2026-10-29

- Bodyweight sets now earn a **Rep PR** for the most reps you have done at bodyweight.
- PRs and total volume stay correct when an exercise mixes kg and lbs rows. The summary's volume is shown in your default unit.
- Tap a row's unit badge to switch that row between kg and lbs. The number stays as you typed it. Completed rows dim the badge, and a bodyweight hint now reads "Previous: 10 reps".
- Log left and right reps for one-sided exercises. Mark an exercise **Left / right** in the library, or **Per side** in a template, and each set row shows L and R reps. Notes show them as `10 / 8`, volume counts both sides, and PRs use your weaker side.
- Change an exercise's type after creating it. Editing it in the library updates every template that uses it, with a notice. The exercise card menu has **Change type…**, which asks first if completed sets would be dropped, and template rows have a type dropdown.
- A started interval timer now survives the app reloading or resuming. Finishing the workout afterwards still keeps its settings and adds "Timer stopped early." Finishing during the "Get ready" count-in saves it as not started.
- Two workouts on the same day are ordered by start time only when both notes have one. Otherwise they go by file time.

## 0.5.2 - 2026-10-05

- Finishing a workout after an interval timer's "Get ready" count-in, while it is still running or paused, now keeps the timer's settings and adds "Timer stopped early." to its note, instead of saving it as not started.
- Two workouts on the same day are ordered by start time, so the later session's numbers and note fill in next time.
- Each weight row shows its own unit, so a weight carried over in kg stays kg even when your default unit is lbs.
- LiftOff now has a Donate button in Community Plugins. If it helps your training, [buy me a coffee on Ko-fi](https://ko-fi.com/hpasic).

## 0.5.1 - 2026-09-23

- New "What's new" window after an update shows what changed since the version you last used. Turn it off in settings with **Show what's new after updates**.
- Exercises picked from the built-in catalog while editing a template are now saved to your library as catalog exercises, the same as picks made during a workout.
- The exercise picker works from the keyboard: Tab to a body-part chip or a result and press Enter or Space.
- The bundled exercise catalog is now sorted the same way on every machine.

## 0.5.0 - 2026-09-23

- Holds start with a short "Get set" count-down, and the same buffer is subtracted when you stop, so the saved time is the hold itself. Set it in **Hold buffer** (default 5 seconds, 0 turns it off).
- Add an optional weight to any hold for loaded carries and weighted planks. A weight carried over from last time keeps its unit.
- The screen stays on while an interval timer, hold, or rest timer is running (**Keep screen awake**, on by default).
- Last session's note for an exercise shows up under its name. An exercise with a note is saved even when you skipped all its sets, without hiding your earlier numbers.

## 0.4.0 - 2026-09-23

- Adding an exercise now searches your own library and a built-in catalog of 1,318 exercises at once. Search by name, muscle, or equipment; shorthand like `db curl` works.
- Browse the catalog by body part with a row of chips.
- **+ Create** is always there, so anything missing is one tap away, as a weight exercise, an interval timer, or a hold.
