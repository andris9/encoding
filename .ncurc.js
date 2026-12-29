'use strict';

module.exports = {
    upgrade: true,
    target: name => {
        // iconv-lite 1.x is ESM-only, so require() of it fails without require(esm), and it changes
        // what several charsets convert to. Stay on 0.x: 'minor' still takes new 0.x releases.
        if (name === 'iconv-lite') {
            return 'minor';
        }
        return 'latest';
    }
};
