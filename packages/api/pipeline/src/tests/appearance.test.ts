import { appUserIdOf } from "@hackerfeed/api-features/testing";
import {
	BUILT_IN_PALETTES,
	DEFAULT_PALETTE,
	MAX_PALETTES_PER_USER,
} from "@hackerfeed/entity-state/appearance";
import { palettes } from "@hackerfeed/entity-state/tables";
import { describe, expect } from "vitest";
import { INTEGRATION, test } from "./support/test";
import { SUNSET as sunset } from "./support/world";

describe("appearance access", () => {
	test(
		"needs a signed-in reader for every procedure",
		INTEGRATION,
		async ({ api }) => {
			for (const [path, method] of [
				["palettes.list", "GET"],
				["palettes.create", "POST"],
				["palettes.update", "POST"],
				["palettes.delete", "POST"],
			]) {
				const response = await api.request(
					`/api/rpc/${path.replace(".", "/")}`,
					{ method },
				);
				expect(response.status).toBe(401);
			}
		},
	);
});

describe("palettes", () => {
	test(
		"list the built-in palettes, then the reader's own",
		INTEGRATION,
		async ({ world: { alice, bob } }) => {
			expect(await alice.client.palettes.list()).toEqual([
				...BUILT_IN_PALETTES,
				{ ...sunset, id: alice.paletteId, builtIn: false },
			]);
			expect(await bob.client.palettes.list()).toEqual(BUILT_IN_PALETTES);
		},
	);

	test(
		"accept only #RRGGBB colours, and store them upper-cased",
		INTEGRATION,
		async ({ api, database }) => {
			const reader = api.as("user_reader");

			for (const baseColor of [
				"red",
				"#FFF",
				"#FFF6D5FF",
				"url(https://example.com/x)",
				"#FFF6D5; background: url(//example.com)",
			])
				await expect(
					reader.palettes.create({ ...sunset, baseColor }),
				).rejects.toMatchObject({ code: "BAD_REQUEST" });
			expect(await database.select().from(palettes).all()).toEqual([]);

			const created = await reader.palettes.create({
				...sunset,
				accentColor: "#7c3aed",
			});
			expect(created).toMatchObject(sunset);
			expect(await database.select().from(palettes).all()).toMatchObject([
				{ accentColor: "#7C3AED" },
			]);
		},
	);

	test(
		"can be renamed and recoloured by their owner",
		INTEGRATION,
		async ({ api }) => {
			const reader = api.as("user_reader");
			const created = await reader.palettes.create(sunset);
			const dusk = { ...sunset, name: "Dusk", baseRole: "text" as const };

			expect(await reader.palettes.update({ ...dusk, id: created.id })).toEqual(
				{ ...dusk, id: created.id, builtIn: false },
			);
			expect((await reader.palettes.list()).at(-1)).toEqual({
				...dusk,
				id: created.id,
				builtIn: false,
			});
		},
	);

	test(
		"can't be selected, changed or removed by someone else",
		INTEGRATION,
		async ({ world: { alice, bob } }) => {
			const theirs = alice.paletteId ?? "";

			await expect(
				bob.client.settings.update({
					changes: [{ name: "palette", value: theirs }],
				}),
			).rejects.toMatchObject({ code: "NOT_FOUND" });
			await expect(
				bob.client.palettes.update({
					...sunset,
					name: "Mine",
					id: theirs,
				}),
			).rejects.toMatchObject({ code: "NOT_FOUND" });
			await bob.client.palettes.delete({ id: theirs });

			expect(await alice.client.settings.get()).toMatchObject({
				palette: { ...sunset, id: theirs, builtIn: false },
			});
		},
	);

	test(
		"fall back to the default when the selected one is deleted",
		INTEGRATION,
		async ({ world: { alice } }) => {
			await alice.client.palettes.delete({ id: alice.paletteId ?? "" });

			expect(await alice.client.settings.get()).toMatchObject({
				theme: alice.settings.theme,
				palette: DEFAULT_PALETTE,
				chatProvider: alice.settings.chatProvider,
				saved: true,
			});
		},
	);

	test(
		"stop at the palette limit with BAD_REQUEST",
		INTEGRATION,
		async ({ api, database }) => {
			const reader = api.as("user_reader");
			await reader.settings.get();
			const owner = await appUserIdOf(database, "user_reader");
			const [first, ...rest] = Array.from(
				{ length: MAX_PALETTES_PER_USER },
				() => database.insert(palettes).values({ ...sunset, appUserId: owner }),
			);
			if (first) await database.batch([first, ...rest]);

			await expect(reader.palettes.create(sunset)).rejects.toMatchObject({
				code: "BAD_REQUEST",
			});
			await api.as("user_stranger").palettes.create(sunset);
		},
	);
});
