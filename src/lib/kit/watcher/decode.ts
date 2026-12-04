const GLYPHS = '#%&/<>=+*0123456789ABCDEF';

/** `text` partway (0..1) through decoding out of noise, settling from the left. */
export const decode = (text: string, progress: number, random: () => number = Math.random) => {
	const settled = Math.floor(Math.min(1, Math.max(0, progress)) * text.length);
	return [...text]
		.map((char, i) =>
			i < settled || char === ' ' ? char : GLYPHS[Math.floor(random() * GLYPHS.length)]
		)
		.join('');
};
