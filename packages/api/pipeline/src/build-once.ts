import { type Context, Effect, Layer, Scope } from "effect";

/**
 * Builds `layer` at once, for every request the isolate serves. It must hold no
 * reader and no I/O: Workers can't share either between requests, so a layer
 * that waits for something is a defect here.
 */
export const buildOnce = <Services>(
	layer: Layer.Layer<Services>,
): Context.Context<Services> =>
	Effect.runSync(Layer.buildWithScope(layer, Scope.makeUnsafe()));
