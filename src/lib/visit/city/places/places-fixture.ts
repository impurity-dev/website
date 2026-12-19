/** The five places' layouts, seeded: what the tests about them share. */
import { seededRandom } from '#lib/_test/random';
import { aboutLayout } from './about';
import { archiveLayout } from './archive';
import { signalLayout } from './contact';
import { foundryLayout } from './projects';
import { helixLayout } from './skills';

export const PLACES = {
    about: aboutLayout(seededRandom(1)),
    experience: archiveLayout(seededRandom(1)),
    projects: foundryLayout(seededRandom(1)),
    skills: helixLayout(seededRandom(1)),
    contact: signalLayout(seededRandom(1))
};
