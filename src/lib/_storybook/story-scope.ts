import { LIVE } from '#lib/sims/system';
import { AVATAR } from '#lib/visit/city/metropolis/index';
import { Settings } from '#lib/core/runtime/settings';
import { WindowService } from '#lib/core/runtime/window-service';
import { setScope } from '#lib/core/lifecycle/scope-context';
import { createAppScope, createVisitScope } from '#lib/app/game/services';

/** The services a story's screens read: one visit, shared by the stories of a page. */
export const storyScope = createVisitScope(createAppScope(new Settings({ matches: () => false }), new WindowService()));

/** Call in a story's instance script, so the screens in it find `storyScope` in their context. */
export const provideStoryScope = () => setScope(storyScope);

/** The live system and the visitor's body a city story is built with. */
export const storyCity = { engine: storyScope.get(LIVE), body: storyScope.get(AVATAR) };
