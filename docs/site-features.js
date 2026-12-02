(() => {
    'use strict';

    // Enable this when the school page is ready to share.
    const features = Object.freeze({ forSchools: false });
    window.FuNumberFeatures = features;

    const requiredFeature = document.documentElement.dataset.featurePage;
    if (requiredFeature) {
        if (features[requiredFeature] !== true) {
            window.location.replace(new URL('index.html', document.currentScript.src).href);
            return;
        }
        document.documentElement.hidden = false;
    }

    let hydrated = false;
    function revealEnabledFeatures() {
        if (hydrated) return;
        hydrated = true;
        document.querySelectorAll('template[data-feature]').forEach(template => {
            if (features[template.dataset.feature] === true) {
                template.replaceWith(template.content.cloneNode(true));
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', revealEnabledFeatures, { once: true });
    } else {
        revealEnabledFeatures();
    }
})();
