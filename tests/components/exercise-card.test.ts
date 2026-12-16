// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { ExerciseCard } from "../../src/components/exercise-card";
import { DurationSetRow } from "../../src/components/duration-set-row";
import { DEFAULT_SETTINGS, type WorkoutSet } from "../../src/types";
import { EMPTY_BESTS } from "../../src/utils/sets";
import { click, element, exercise, input, trackIntervals, workoutSet } from "../helpers/dom";

// Hold timing without the get-set buffer; buffer behaviour has its own tests
const SETTINGS = { ...DEFAULT_SETTINGS, holdBufferSeconds: 0 };

describe("ExerciseCard weight units", () => {
	it("preserves an existing empty set's unit when it differs from settings", () => {
		const data = exercise("Bench");
		const card = new ExerciseCard(document.body, data, null, { ...SETTINGS, weightUnit: "lbs" }, EMPTY_BESTS,
			{ onExerciseChanged: vi.fn() });
		const root = card.getRootEl();
		expect(element(root, ".ln-set-weight-unit").textContent).toBe("kg");
		input(root, ".ln-weight-input", "100");
		click(root, ".ln-set-check");
		expect(data.sets[0]).toMatchObject({ weight: 100, unit: "kg", completed: true });
		card.destroy();
	});

	it("creates an empty added set in the settings unit while preserving the cleared set's unit", () => {
		const data = exercise("Bench");
		data.sets[0]!.weight = 80;
		const card = new ExerciseCard(document.body, data, null, { ...SETTINGS, weightUnit: "lbs" }, EMPTY_BESTS,
			{ onExerciseChanged: vi.fn() });
		const root = card.getRootEl();
		input(root, ".ln-weight-input", "");
		click(root, ".ln-add-set-btn");
		expect(data.sets.map((set) => [set.weight, set.unit])).toEqual([[0, "kg"], [0, "lbs"]]);
		expect(Array.from(root.querySelectorAll(".ln-set-weight-unit"), (el) => el.textContent)).toEqual(["kg", "lbs"]);
		card.destroy();
	});

	it("toggles a row's unit from the badge without changing the typed weight", () => {
		const data = exercise("Bench");
		const onExerciseChanged = vi.fn();
		const card = new ExerciseCard(document.body, data, null, SETTINGS, EMPTY_BESTS, { onExerciseChanged });
		const root = card.getRootEl();
		input(root, ".ln-weight-input", "102.5");
		const weightInput = element<HTMLInputElement>(root, ".ln-weight-input");
		weightInput.focus();
		const badge = element<HTMLButtonElement>(root, ".ln-set-weight-unit");
		const mousedown = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
		badge.dispatchEvent(mousedown);
		expect(mousedown.defaultPrevented).toBe(true);
		badge.click();
		expect(document.activeElement).toBe(weightInput);
		expect(badge.textContent).toBe("lbs");
		expect(weightInput.value).toBe("102.5");
		expect(weightInput.getAttribute("aria-label")).toBe("Weight (lbs)");
		expect(data.sets[0]).toMatchObject({ weight: 102.5, unit: "lbs" });
		expect(onExerciseChanged).toHaveBeenCalled();

		click(root, ".ln-add-set-btn");
		expect(data.sets.map((set) => [set.weight, set.unit])).toEqual([[102.5, "lbs"], [102.5, "lbs"]]);
		const badges = Array.from(root.querySelectorAll<HTMLButtonElement>(".ln-set-weight-unit"));
		expect(badges.map((el) => el.textContent)).toEqual(["lbs", "lbs"]);

		badges[1]!.click();
		expect(data.sets.map((set) => set.unit)).toEqual(["lbs", "kg"]);
		click(root, ".ln-set-check");
		expect(data.sets[0]).toMatchObject({ weight: 102.5, unit: "lbs", completed: true });
		card.destroy();
	});

	it("adds the previous unit to a placeholder only when it differs from the row", () => {
		const data = exercise("Pull-up");
		data.sets.push(workoutSet());
		const lastData = {
			date: "2026-09-20",
			sets: [
				{ weight: 0, reps: 10, unit: "kg" as const, completed: true },
				{ weight: 20, reps: 8, unit: "lbs" as const, completed: true },
			],
		};
		const card = new ExerciseCard(document.body, data, lastData, SETTINGS, EMPTY_BESTS,
			{ onExerciseChanged: vi.fn() });
		const root = card.getRootEl();
		expect(element(root, ".ln-exercise-previous").textContent).toBe("Previous: 20 lbs x 8");
		const weights = Array.from(root.querySelectorAll<HTMLInputElement>(".ln-weight-input"), (el) => el.placeholder);
		const reps = Array.from(root.querySelectorAll<HTMLInputElement>(".ln-reps-input"), (el) => el.placeholder);
		expect(weights).toEqual(["0", "20 lbs"]);
		expect(reps).toEqual(["10", "8"]);
		const badge = root.querySelectorAll<HTMLButtonElement>(".ln-set-weight-unit")[1]!;
		badge.click();
		expect(root.querySelectorAll<HTMLInputElement>(".ln-weight-input")[1]!.placeholder).toBe("20");
		card.destroy();
	});

	it("shows a bodyweight previous set as reps only", () => {
		const lastData = { date: "2026-09-20", sets: [{ weight: 0, reps: 10, unit: "kg" as const, completed: true }] };
		const card = new ExerciseCard(document.body, exercise("Pull-up"), lastData, SETTINGS, EMPTY_BESTS,
			{ onExerciseChanged: vi.fn() });
		expect(element(card.getRootEl(), ".ln-exercise-previous").textContent).toBe("Previous: 10 reps");
		card.destroy();
	});
});

function expectDurationSets(card: ExerciseCard, rows: DurationSetRow[], sets: WorkoutSet[]) {
	// Read-only inspection: all mutations go through the real DOM handlers.
	const actualRows = card["setRows"];
	const roots = Array.from(card.getRootEl().querySelectorAll(".ln-sets-container > .ln-duration-row"));
	expect(actualRows).toHaveLength(rows.length);
	expect(roots).toHaveLength(rows.length);
	expect(card.getExercise().sets).toEqual(sets);
	rows.forEach((row, index) => {
		expect(actualRows[index]).toBe(row);
		expect(roots[index]).toBe(row.getRootEl());
		expect(row.getSet()).toEqual(sets[index]);
		const type = sets[index]!.setType ?? "working";
		const label = { working: String(index + 1), warmup: "W", drop: "D", failure: "F" }[type];
		const button = element(roots[index]!, ".ln-set-number");
		expect(button.textContent).toBe(label);
		expect(button.getAttribute("aria-label")).toBe(`Set ${index + 1} (${type}). Tap to change type.`);
	});
}

describe("ExerciseCard duration set operations", () => {
	it("refreshes previous hints after removal and append without interrupting a shifted hold", () => {
		const tracking = trackIntervals();
		const data = exercise("Plank", "duration");
		data.sets = [workoutSet(), workoutSet(), workoutSet()];
		const lastData = {
			date: "2026-09-20",
			sets: [30, 60, 90].map((durationSeconds) => ({ ...workoutSet(), durationSeconds })),
		};
		const card = new ExerciseCard(document.body, data, lastData, SETTINGS, EMPTY_BESTS,
			{ onExerciseChanged: vi.fn() });
		const root = card.getRootEl();
		const rows = [...card["setRows"]] as DurationSetRow[];
		const hints = () => Array.from(root.querySelectorAll(".ln-duration-previous"), (el) => el.textContent);
		expect(hints()).toEqual(["prev 0:30", "prev 1:00", "prev 1:30"]);
		const running = rows[1]!;
		const runningRoot = running.getRootEl();
		click(runningRoot, ".ln-duration-action");
		const display = element(runningRoot, ".ln-duration-display");
		const ids = tracking.ids();
		expect(ids).toHaveLength(1);
		vi.advanceTimersByTime(5250);
		expect(display.textContent).toBe("0:05");

		click(rows[0]!.getRootEl(), ".ln-set-remove");
		rows.shift();
		expectDurationSets(card, rows, [workoutSet(), workoutSet()]);
		expect(hints()).toEqual(["prev 0:30", "prev 1:00"]);
		expect(element(runningRoot, ".ln-duration-display")).toBe(display);
		expect(display.textContent).toBe("0:05");
		expect(tracking.ids()).toEqual(ids);
		expect(tracking.clear).not.toHaveBeenCalled();

		click(root, ".ln-add-set-btn");
		rows.push(card["setRows"][2] as DurationSetRow);
		expectDurationSets(card, rows, [workoutSet(), workoutSet(), workoutSet()]);
		expect(hints()).toEqual(["prev 0:30", "prev 1:00", "prev 1:30"]);
		expect(element(runningRoot, ".ln-duration-display")).toBe(display);
		expect(display.textContent).toBe("0:05");
		expect(tracking.ids()).toEqual(ids);
		expect(tracking.clear).not.toHaveBeenCalled();
		expect(vi.getTimerCount()).toBe(1);
		vi.advanceTimersByTime(2000);
		expect(display.textContent).toBe("0:07");
		expect(element(runningRoot, ".ln-duration-action").textContent).toBe("Stop");
		click(runningRoot, ".ln-duration-action");
		expect(data.sets[0]).toMatchObject({ durationSeconds: 7, completed: true });
		expect(runningRoot.querySelector(".ln-duration-previous")).toBeNull();
		click(runningRoot, ".ln-duration-action");
		expect(element(runningRoot, ".ln-duration-previous").textContent).toBe("prev 0:30");
		card.destroy();
		tracking.expectClearedOnce(ids);
	});

	it.each([
		[0, undefined, "prev 0:00"],
		[undefined, 0, null],
	] as const)("updates hint visibility when shifting from %s/%s history", (first, second, expected) => {
		const data = exercise("Plank", "duration");
		data.sets = [workoutSet(), workoutSet(), { ...workoutSet(), durationSeconds: 5 }];
		const lastData = {
			date: "2026-09-20",
			sets: [first, second, 0].map((durationSeconds) => ({ ...workoutSet(), durationSeconds })),
		};
		const card = new ExerciseCard(document.body, data, lastData, SETTINGS, EMPTY_BESTS,
			{ onExerciseChanged: vi.fn() });
		const rows = [...card["setRows"]] as DurationSetRow[];
		const shiftedRoot = rows[1]!.getRootEl();
		const display = element(shiftedRoot, ".ln-duration-display");
		expect(shiftedRoot.querySelector(".ln-duration-previous")?.textContent ?? null)
			.toBe(second === undefined ? null : "prev 0:00");
		click(rows[0]!.getRootEl(), ".ln-set-remove");
		expect(shiftedRoot.querySelector(".ln-duration-previous")?.textContent ?? null).toBe(expected);
		expect(element(shiftedRoot, ".ln-duration-display")).toBe(display);
		expect(rows[2]!.getRootEl().querySelector(".ln-duration-previous")).toBeNull();
		card.destroy();
	});

	it("preserves a 90-second hold across append/removal and stops at its current index", () => {
		const tracking = trackIntervals();
		const data = exercise("Plank", "duration");
		data.sets = [workoutSet(), workoutSet(), workoutSet()];
		const callbacks = { onExerciseChanged: vi.fn(), onSetCompleted: vi.fn() };
		const card = new ExerciseCard(document.body, data, null, SETTINGS, EMPTY_BESTS, callbacks);
		const root = card.getRootEl();
		const rows = [...card["setRows"]] as DurationSetRow[];
		const running = rows[1]!;
		const runningRoot = running.getRootEl();
		click(runningRoot, ".ln-duration-action");
		const display = element(runningRoot, ".ln-duration-display");
		const ids = tracking.ids();
		expect(ids).toHaveLength(1);
		vi.advanceTimersByTime(90000);
		expect(display.textContent).toBe("1:30");

		expect(element(root, ".ln-add-set-btn").textContent).toBe("+ Add hold");
		click(root, ".ln-add-set-btn");
		// Pre-fix append destroys this row and clears its ticker; identity rejects that.
		rows.push(card["setRows"][3] as DurationSetRow);
		expectDurationSets(card, rows, Array.from({ length: 4 }, workoutSet));
		expect(element(runningRoot, ".ln-duration-display")).toBe(display);
		expect(tracking.ids()).toEqual(ids);
		expect(tracking.clear).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1000);
		expect(display.textContent).toBe("1:31");

		click(rows[0]!.getRootEl(), ".ln-set-remove");
		rows.shift();
		expectDurationSets(card, rows, Array.from({ length: 3 }, workoutSet));
		expect(element(runningRoot, ".ln-duration-display")).toBe(display);
		expect(tracking.ids()).toEqual(ids);
		expect(tracking.clear).not.toHaveBeenCalled();
		expect(vi.getTimerCount()).toBe(1);
		vi.advanceTimersByTime(9250);
		expect(display.textContent).toBe("1:40");
		expect(element(runningRoot, ".ln-duration-action").textContent).toBe("Stop");
		click(runningRoot, ".ln-duration-action");
		expectDurationSets(card, rows, [
			{ ...workoutSet(), durationSeconds: 100, completed: true }, workoutSet(), workoutSet(),
		]);
		expect(callbacks.onSetCompleted).toHaveBeenCalledExactlyOnceWith(data.sets[0]);
		expect(callbacks.onExerciseChanged).toHaveBeenLastCalledWith(data);
		expect(element(root, ".ln-exercise-set-count").textContent).toBe("⏱ 1/3");
		tracking.expectClearedOnce(ids);
		card.destroy();
		tracking.expectClearedOnce(ids);
		expect(tracking.start).toHaveBeenCalledTimes(1);
		expect(vi.getTimerCount()).toBe(0);
	});

	it("removes a running hold once without clearing its sibling or clearing it again on destroy", () => {
		const tracking = trackIntervals();
		const data = exercise("Plank", "duration");
		data.sets = [workoutSet(), workoutSet()];
		const callbacks = { onExerciseChanged: vi.fn(), onSetCompleted: vi.fn() };
		const card = new ExerciseCard(document.body, data, null, SETTINGS, EMPTY_BESTS, callbacks);
		const [removed, sibling] = card["setRows"] as DurationSetRow[];
		click(removed!.getRootEl(), ".ln-duration-action");
		click(sibling!.getRootEl(), ".ln-duration-action");
		const ids = tracking.ids();
		expect(ids).toHaveLength(2);
		vi.advanceTimersByTime(2000);
		const removedDisplay = element(removed!.getRootEl(), ".ln-duration-display");
		const siblingDisplay = element(sibling!.getRootEl(), ".ln-duration-display");
		click(removed!.getRootEl(), ".ln-set-remove");
		tracking.expectClearedOnce([ids[0]!]);
		// Pre-fix removal also clears/rebuilds the sibling: cleanup alone would pass.
		expect(tracking.clear).toHaveBeenCalledTimes(1);
		expect(tracking.clear).not.toHaveBeenCalledWith(ids[1]);
		expect(tracking.ids()).toEqual(ids);
		expectDurationSets(card, [sibling!], [workoutSet()]);
		expect(removed!.getRootEl().isConnected).toBe(false);
		vi.advanceTimersByTime(3000);
		expect(removedDisplay.textContent).toBe("0:02");
		expect(element(sibling!.getRootEl(), ".ln-duration-display")).toBe(siblingDisplay);
		expect(siblingDisplay.textContent).toBe("0:05");
		expect(callbacks.onSetCompleted).not.toHaveBeenCalled();
		expect(vi.getTimerCount()).toBe(1);
		card.destroy();
		card.destroy();
		tracking.expectClearedOnce(ids);
		expect(tracking.clear).toHaveBeenCalledTimes(2);
		expect(tracking.start).toHaveBeenCalledTimes(2);
		expect(vi.getTimerCount()).toBe(0);
	});

	it.each([
		["first", "middle", "last"],
		["middle", "last", "first"],
		["last", "first", "middle"],
	])("keeps rows, sets and DOM parallel through %s/%s/%s removals and appends", (...positions) => {
		const data = exercise("Plank", "duration");
		data.sets = ["working", "warmup", "drop", "failure"].map((setType) =>
			({ ...workoutSet(), setType } as WorkoutSet));
		const callbacks = { onExerciseChanged: vi.fn(), onSetCompleted: vi.fn() };
		const card = new ExerciseCard(document.body, data, null, SETTINGS, EMPTY_BESTS, callbacks);
		const rows = [...card["setRows"]] as DurationSetRow[];
		const sets = data.sets.map((set) => ({ ...set }));
		expectDurationSets(card, rows, sets);
		for (const position of positions) {
			const index = position === "first" ? 0 : position === "middle" ? 1 : rows.length - 1;
			const removed = rows[index]!;
			click(removed.getRootEl(), ".ln-set-remove");
			rows.splice(index, 1);
			sets.splice(index, 1);
			// Pre-fix renumbering looks correct, but replaces every surviving object/element.
			expectDurationSets(card, rows, sets);
			expect(removed.getRootEl().isConnected).toBe(false);

			// First/middle removal shifts this row; exercise both changed and completed callbacks.
			const shiftedIndex = Math.min(index, rows.length - 1);
			const shiftedRoot = rows[shiftedIndex]!.getRootEl();
			const nextType = { working: "warmup", warmup: "drop", drop: "failure", failure: "working" } as const;
			const setType = nextType[sets[shiftedIndex]!.setType ?? "working"];
			click(shiftedRoot, ".ln-set-number");
			sets[shiftedIndex] = { ...sets[shiftedIndex]!, setType };
			expectDurationSets(card, rows, sets);
			expect(callbacks.onExerciseChanged).toHaveBeenLastCalledWith(data);
			click(shiftedRoot, ".ln-duration-action");
			vi.advanceTimersByTime(2250);
			click(shiftedRoot, ".ln-duration-action");
			sets[shiftedIndex] = { ...sets[shiftedIndex]!, durationSeconds: 2, completed: true };
			expectDurationSets(card, rows, sets);
			expect(callbacks.onSetCompleted).toHaveBeenLastCalledWith(data.sets[shiftedIndex]);
			click(shiftedRoot, ".ln-duration-action"); // Reset writes through onSetChanged too.
			sets[shiftedIndex] = { ...sets[shiftedIndex]!, durationSeconds: 0, completed: false };
			expectDurationSets(card, rows, sets);

			click(card.getRootEl(), ".ln-add-set-btn");
			rows.push(card["setRows"][rows.length] as DurationSetRow);
			sets.push(workoutSet());
			expectDurationSets(card, rows, sets);
		}
		expect(callbacks.onSetCompleted).toHaveBeenCalledTimes(3);
		expect(vi.getTimerCount()).toBe(0);
		card.destroy();
	});
});

describe("ExerciseCard", () => {
	it("hides the PR badge when personal record notifications are disabled", () => {
		const settings = { ...SETTINGS, hidePR: true };
		const data = exercise("Bench Press");
		data.sets[0] = { ...workoutSet(), weight: 100, reps: 5 };
		const card = new ExerciseCard(document.body, data, null, settings, EMPTY_BESTS,
			{ onExerciseChanged: vi.fn() });
		click(card.getRootEl(), ".ln-set-check");
		expect(card.getRootEl().querySelector(".ln-pr-badge")).toBeNull();
		card.destroy();
	});

	it("reads personal record notification changes from an open card", () => {
		const settings = { ...SETTINGS, hidePR: false };
		const data = exercise("Bench Press");
		data.sets = [100, 110, 120].map((weight) => ({ ...workoutSet(), weight, reps: 5 }));
		const card = new ExerciseCard(document.body, data, null, settings, EMPTY_BESTS,
			{ onExerciseChanged: vi.fn() });
		const rows = card.getRootEl().querySelectorAll(".ln-set-check");
		rows[0]!.click();
		expect(card.getRootEl().querySelectorAll(".ln-pr-badge")).toHaveLength(1);
		settings.hidePR = true;
		rows[1]!.click();
		expect(card.getRootEl().querySelectorAll(".ln-pr-badge")).toHaveLength(1);
		settings.hidePR = false;
		rows[2]!.click();
		expect(card.getRootEl().querySelectorAll(".ln-pr-badge")).toHaveLength(2);
		card.destroy();
	});

	it("absorbs a hidden PR before an equal completed set", () => {
		const settings = { ...SETTINGS, hidePR: true };
		const data = exercise("Bench Press");
		data.sets = [100, 100].map((weight) => ({ ...workoutSet(), weight, reps: 5 }));
		const card = new ExerciseCard(document.body, data, null, settings, EMPTY_BESTS,
			{ onExerciseChanged: vi.fn() });
		const rows = card.getRootEl().querySelectorAll(".ln-set-check");
		rows[0]!.click();
		settings.hidePR = false;
		rows[1]!.click();
		expect(card.getRootEl().querySelector(".ln-pr-badge")).toBeNull();
		card.destroy();
	});

	it("shows Rep PR for bodyweight sets and absorbs it before a later tie", () => {
		const data = exercise("Pull-ups");
		data.sets = [8, 8, 9].map((reps) => ({ ...workoutSet(), weight: 0, reps }));
		const card = new ExerciseCard(document.body, data, null, SETTINGS, EMPTY_BESTS,
			{ onExerciseChanged: vi.fn() });
		const rows = card.getRootEl().querySelectorAll(".ln-sets-container > .ln-set-row");
		click(rows[0]!, ".ln-set-check");
		expect(rows[0]!.nextElementSibling?.textContent).toContain("Rep PR");
		click(rows[1]!, ".ln-set-check");
		expect(card.getRootEl().querySelectorAll(".ln-pr-badge")).toHaveLength(1);
		click(rows[2]!, ".ln-set-check");
		expect(rows[2]!.nextElementSibling?.textContent).toContain("Rep PR");
		card.destroy();
	});

	it("rolls back a removed PR before detecting the next completed set", () => {
		const data = exercise("Bench Press");
		data.sets = [
			{ ...workoutSet(), weight: 100, reps: 5 },
			{ ...workoutSet(), weight: 90, reps: 5 },
		];
		const card = new ExerciseCard(document.body, data, null, DEFAULT_SETTINGS, {
			maxWeight: 80,
			maxOneRM: 80 * (1 + 5 / 30),
			maxVolume: 400,
			maxBodyweightReps: 0,
		}, { onExerciseChanged: vi.fn() });

		const first = element(card.getRootEl(), ".ln-sets-container > .ln-set-row");
		click(first, ".ln-set-check");
		expect(first.nextElementSibling?.classList.contains("ln-pr-badge")).toBe(true);
		click(first, ".ln-set-remove");

		const second = element(card.getRootEl(), ".ln-sets-container > .ln-set-row");
		click(second, ".ln-set-check");
		expect(second.nextElementSibling?.classList.contains("ln-pr-badge")).toBe(true);
		card.destroy();
	});

	it.each(["timer", "duration"] as const)("collapse preserves a running %s and destroy clears it exactly once", (type) => {
		const tracking = trackIntervals();
		const data = exercise("Exercise", type);
		const callbacks = { onExerciseChanged: vi.fn(), onSetCompleted: vi.fn() };
		const card = new ExerciseCard(document.body, data, null, SETTINGS, EMPTY_BESTS, callbacks);
		const root = card.getRootEl();
		click(root, type === "timer" ? ".ln-timer-block-start-btn" : ".ln-duration-action");
		const display = element(root, type === "timer" ? ".ln-timer-block-countdown" : ".ln-duration-display");
		click(root, ".ln-exercise-header");
		expect(root.classList.contains("ln-exercise-collapsed")).toBe(true);
		vi.advanceTimersByTime(2000);
		expect(display.textContent).toBe(type === "timer" ? "8" : "0:02");
		click(root, ".ln-exercise-header");
		expect(root.classList.contains("ln-exercise-collapsed")).toBe(false);
		expect(display.isConnected).toBe(true);
		expect(card.getExercise()).toBe(data);
		expect(tracking.ids()).toHaveLength(1);
		card.destroy();
		card.destroy();
		tracking.expectClearedOnce(tracking.ids());
		expect(vi.getTimerCount()).toBe(0);
		expect(root.isConnected).toBe(false);
	});

	it("destroy clears every running hold in a card exactly once", () => {
		const tracking = trackIntervals();
		const data = exercise("Plank", "duration");
		data.sets = [workoutSet(), workoutSet(), workoutSet()];
		const card = new ExerciseCard(document.body, data, null, SETTINGS, EMPTY_BESTS,
			{ onExerciseChanged: vi.fn() });
		for (const row of Array.from(card.getRootEl().querySelectorAll(".ln-duration-row"))) {
			click(row, ".ln-duration-action");
		}
		expect(tracking.ids()).toHaveLength(3);
		card.destroy();
		card.destroy();
		tracking.expectClearedOnce(tracking.ids());
		expect(vi.getTimerCount()).toBe(0);
	});

	it("writes timer edits, completion and reset through to the exercise", () => {
		const data = exercise("Intervals", "timer");
		data.intervals = 1;
		const callbacks = { onExerciseChanged: vi.fn(), onSetCompleted: vi.fn() };
		const card = new ExerciseCard(document.body, data, null, SETTINGS, EMPTY_BESTS, callbacks);
		input(card.getRootEl(), ".ln-timer-block-input", "2");
		expect(data.workSeconds).toBe(2);
		expect(callbacks.onExerciseChanged).toHaveBeenLastCalledWith(data);
		click(card.getRootEl(), ".ln-timer-block-start-btn");
		vi.advanceTimersByTime(12000);
		expect(data.sets).toEqual([{ weight: 0, reps: 0, unit: "kg", completed: true }]);
		expect(callbacks.onSetCompleted).toHaveBeenCalledTimes(1);
		click(card.getRootEl(), ".ln-timer-block-reset-btn");
		expect(data.sets).toEqual([]);
		card.destroy();
	});

	it("writes a completed hold through and updates the card count", () => {
		const data = exercise("Plank", "duration");
		const callbacks = { onExerciseChanged: vi.fn(), onSetCompleted: vi.fn() };
		const card = new ExerciseCard(document.body, data, null, SETTINGS, EMPTY_BESTS, callbacks);
		click(card.getRootEl(), ".ln-duration-action");
		vi.advanceTimersByTime(4250);
		click(card.getRootEl(), ".ln-duration-action");
		expect(data.sets[0]).toMatchObject({ durationSeconds: 4, completed: true });
		expect(callbacks.onSetCompleted).toHaveBeenCalledExactlyOnceWith(data.sets[0]);
		expect(element(card.getRootEl(), ".ln-exercise-set-count").textContent).toBe("⏱ 1/1");
		card.destroy();
	});
});

describe("ExerciseCard history", () => {
	it("opens history from the name without collapsing; the rest of the header still collapses", () => {
		const onShowHistory = vi.fn();
		const card = new ExerciseCard(document.body, exercise("Bench"), null, SETTINGS, EMPTY_BESTS,
			{ onExerciseChanged: vi.fn(), onShowHistory });
		const root = card.getRootEl();
		click(root, ".ln-exercise-name.ln-exercise-name-link");
		expect(onShowHistory).toHaveBeenCalledOnce();
		expect(root.classList.contains("ln-exercise-collapsed")).toBe(false);
		click(root, ".ln-exercise-header");
		expect(root.classList.contains("ln-exercise-collapsed")).toBe(true);
		expect(onShowHistory).toHaveBeenCalledOnce();
		card.destroy();
	});

	it.each(["Enter", " "])("opens history from the focused name with %j without collapsing or scrolling", (key) => {
		const onShowHistory = vi.fn();
		const card = new ExerciseCard(document.body, exercise("Bench"), null, SETTINGS, EMPTY_BESTS,
			{ onExerciseChanged: vi.fn(), onShowHistory });
		const root = card.getRootEl();
		const name = root.querySelector(".ln-exercise-name-link")!;
		expect(name.getAttribute("role")).toBe("button");
		expect(name.getAttribute("tabindex")).toBe("0");
		const evt = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
		name.dispatchEvent(evt);
		expect(onShowHistory).toHaveBeenCalledOnce();
		expect(evt.defaultPrevented).toBe(true);
		expect(root.classList.contains("ln-exercise-collapsed")).toBe(false);
		card.destroy();
	});

	it("leaves the name a plain label without a history callback", () => {
		const card = new ExerciseCard(document.body, exercise("Bench"), null, SETTINGS, EMPTY_BESTS,
			{ onExerciseChanged: vi.fn() });
		const root = card.getRootEl();
		expect(root.querySelector(".ln-exercise-name-link")).toBeNull();
		click(root, ".ln-exercise-name");
		expect(root.classList.contains("ln-exercise-collapsed")).toBe(true);
		card.destroy();
	});
});

describe("ExerciseCard previous note", () => {
	it.each(["weight", "duration", "timer"] as const)("shows last session's note on a %s card", (type) => {
		const lastData = { date: "2026-09-20", sets: [], note: "  increase weight next time\n" };
		const card = new ExerciseCard(document.body, exercise("Lift", type), lastData, SETTINGS, EMPTY_BESTS,
			{ onExerciseChanged: vi.fn() });
		const note = element(card.getRootEl(), ".ln-exercise-previous-note");
		expect(note.textContent).toBe("Last note: increase weight next time");
		// Read-only: it sits under the header, apart from this session's note input
		expect(note.previousElementSibling?.classList.contains("ln-exercise-header")).toBe(true);
		expect(element<HTMLTextAreaElement>(card.getRootEl(), ".ln-exercise-note-input").value).toBe("");
		card.destroy();
	});

	it.each([undefined, "   "])("renders nothing when the previous note is %j", (note) => {
		const card = new ExerciseCard(document.body, exercise("Lift"), { date: "2026-09-20", sets: [], note },
			SETTINGS, EMPTY_BESTS, { onExerciseChanged: vi.fn() });
		expect(card.getRootEl().querySelector(".ln-exercise-previous-note")).toBeNull();
		card.destroy();
	});

	it("dates the note when it is newer than the session the hints come from", () => {
		const lastData = { date: "2026-09-16", sets: [], note: "skipped, shoulder pain", noteDate: "2026-09-23" };
		const card = new ExerciseCard(document.body, exercise("Bench"), lastData, SETTINGS, EMPTY_BESTS,
			{ onExerciseChanged: vi.fn() });
		expect(element(card.getRootEl(), ".ln-exercise-previous-note").textContent)
			.toBe("Last note (2026-09-23): skipped, shoulder pain");
		expect(element(card.getRootEl(), ".ln-exercise-last-date").textContent).toBe("Last: 2026-09-16");
		card.destroy();
	});
});
