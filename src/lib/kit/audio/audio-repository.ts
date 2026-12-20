import { Repository } from '#lib/core/data/repository';

export type SoundSettings = { muted: boolean; volume: number };

export const DEFAULT_VOLUME = 0.7;

/** The volume and mute the visitor chose, kept on this device between visits. */
export class AudioRepository extends Repository {
    private static readonly KEY = 'site.audio.settings';

    settings = (): SoundSettings => {
        const saved = this.readJson(AudioRepository.KEY) as Partial<SoundSettings> | null;
        const volume = saved?.volume;
        if (typeof saved?.muted === 'boolean' && typeof volume === 'number' && volume >= 0 && volume <= 1) return { muted: saved.muted, volume };
        return { muted: false, volume: DEFAULT_VOLUME };
    };

    saveSettings = (settings: SoundSettings) => this.writeJson(AudioRepository.KEY, settings);
}
