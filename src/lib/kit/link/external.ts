/** Whether an address is one to follow out of the site: an absolute `https:` URL. */
export const isHttps = (href: string) => {
    try {
        return new URL(href).protocol === 'https:';
    } catch {
        return false;
    }
};

/**
 * The attributes of a link out of the site, to spread on an `<a>`: a new tab with no opener. An
 * address that is not `https:` gets none, so it goes nowhere. They are spread, not written out, as
 * the router's lint rule is for the site's own routes and an outside address is not one.
 */
export const external = (href: string | undefined) => (href && isHttps(href) ? { href, target: '_blank', rel: 'noopener noreferrer' } : {});
