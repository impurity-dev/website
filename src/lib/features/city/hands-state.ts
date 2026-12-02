/**
 * What the hands need to know that only the shell can tell: whether keys are being pressed. The
 * terminal calls `tap` on every keystroke; the city reads how recently, and eases it out.
 */
export const held = {
	/** The share of the view, from the bottom, that the terminal covers: the view is framed above it. */
	cover: 0.08,
	/** Seconds of tapping left (set on each key, counts down in the city). */
	typing: 0,
	tap() {
		this.typing = 0.5;
	}
};
