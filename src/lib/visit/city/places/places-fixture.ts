/** The five places' layouts, seeded: what the tests about them share. */
import { seededRandom } from '#lib/_test/random';
import { aboutLayout } from '#lib/visit/city/places/layouts/about';
import { archiveLayout } from '#lib/visit/city/places/layouts/archive';
import { signalLayout } from '#lib/visit/city/places/layouts/contact';
import { foundryLayout } from '#lib/visit/city/places/layouts/projects';
import { helixLayout } from '#lib/visit/city/places/layouts/skills';

export const PLACES = {
    about: aboutLayout(seededRandom(1)),
    experience: archiveLayout(seededRandom(1)),
    projects: foundryLayout(seededRandom(1)),
    skills: helixLayout(seededRandom(1)),
    contact: signalLayout(seededRandom(1))
};
