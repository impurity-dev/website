import { LIVE } from '#lib/sims/system';
import { AVATAR } from '#lib/visit/city/metropolis/index';
import { Settings } from '#lib/core/runtime/settings';
import { BrowserService } from '#lib/core/runtime/browser-service';
import { setScope } from '#lib/core/lifecycle/scope-context';
import { createAppScope, createVisitScope } from '#lib/app/game/services';
import { APP_LOADS } from '#lib/app/game/loading';
import { CityRealm, type CityRealmProps } from '#lib/visit/city/metropolis/world';

const storyBrowser = new BrowserService();
storyBrowser.start();

/** The services a story's screens read: one visit, shared by the stories of a page. */
export const storyScope = createVisitScope(createAppScope(new Settings({ matches: () => false }), storyBrowser));

/** Call in a story's instance script, so the screens in it find `storyScope` in their context. */
export const provideStoryScope = () => setScope(storyScope);

/** The live system and the visitor's body a city story is built with. */
export const storyCity = { engine: storyScope.get(LIVE), body: storyScope.get(AVATAR) };

/** A city as the game builds it: from what the app's loads made of the stone and the scenery. */
export const storyRealm = async (props: Omit<CityRealmProps, 'stone' | 'built'>) => {
    const loads = storyScope.get(APP_LOADS);
    const [stone, built] = await Promise.all([loads.stone.load(), loads.scenery.load()]);
    return CityRealm.assemble({ ...props, stone, built });
};
