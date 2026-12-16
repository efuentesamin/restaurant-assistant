export default {
    '*.{js,jsx,ts,tsx,mjs,cjs,mts,cts}': ['oxlint --fix', 'oxfmt'],

    '*.{json,jsonc,css,scss,html,md,mdx,yaml,yml}': ['oxfmt'],
};
