(() => {
    const { hostname, origin, pathname, protocol } = window.location;
    if (protocol !== "https:" || !["funumbergames.com", "www.funumbergames.com"].includes(hostname)) return;

    const measurementId = "G-NKWMXK95XV";
    window.dataLayer = window.dataLayer || [];
    function gtag() {
        window.dataLayer.push(arguments);
    }

    gtag("consent", "default", {
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied"
    });
    globalThis.FuNumberAnalytics = {
        trackGame(event, gameId) {
            gtag("event", event, { game_id: gameId });
        }
    };

    gtag("js", new Date());
    gtag("config", measurementId, {
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_location: origin + pathname,
        page_referrer: document.referrer ? new URL(document.referrer).origin : ""
    });

    const tag = document.createElement("script");
    tag.async = true;
    tag.src = "https://www.googletagmanager.com/gtag/js?id=" + measurementId;
    document.head.append(tag);
})();
