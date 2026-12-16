export default {
    '*.{js,jsx,ts,tsx,mjs,cjs,mts,cts}': ['oxlint --fix', 'oxfmt --no-error-on-unmatched-pattern'],

    '*.{json,jsonc,css,scss,html,md,mdx,yaml,yml}': ['oxfmt --no-error-on-unmatched-pattern'],
};
