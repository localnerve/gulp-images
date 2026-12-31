export type NamedUnit = import('../utils.js').ResponsiveUnit & {
    name: string;
};
/**
 * @typedef {import('../utils.js').ResponsiveUnit & { name: string }} NamedUnit
 */
/**
 * Flatten the accepted config shapes into one list, and reject options that
 * would otherwise be ignored.
 *
 * @param {NonNullable<import('../utils.js').Settings['responsiveConfig']>} config - Config from settings
 * @returns {NamedUnit[]} One entry per variant
 */
export declare function readConfig(config: NonNullable<import('../utils.js').Settings['responsiveConfig']>): NamedUnit[];
/**
 * Work out the resize for one variant.
 *
 * @param {import('../utils.js').ResponsiveUnit} unit - Variant config
 * @param {{ width: number, height: number }} image - Source image size
 * @returns {{ width: number, height: number, method: 'lanczos3'|'mitchell'|'catrom'|'triangle' }|null} Options for
 *   @jsquash/resize, or null to skip the variant
 */
export declare function readResize(unit: import('../utils.js').ResponsiveUnit, image: {
    width: number;
    height: number;
}): {
    width: number;
    height: number;
    method: 'lanczos3' | 'mitchell' | 'catrom' | 'triangle';
} | null;
/**
 * Rename a file path relative to its base.
 *
 * @param {string} relative - Path relative to the base, e.g. `images/hero.jpg`
 * @param {import('../utils.js').ResponsiveUnit['rename']} rename - New path, path parts, or a function returning either
 * @returns {string} New relative path
 */
export declare function renamePath(relative: string, rename: import('../utils.js').ResponsiveUnit['rename']): string;
