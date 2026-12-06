(() => {
    const video = document.querySelector("video.tutorial-clip");
    if (!video) return;

    const dialog = video.closest("dialog, [role='dialog']");
    if (!dialog) return;

    function resetVideo() {
        video.pause();
        video.currentTime = 0;
    }

    if (dialog instanceof HTMLDialogElement) {
        dialog.addEventListener("close", resetVideo);
    } else {
        // The shared instructions overlay closes by adding its hidden class.
        new MutationObserver(() => {
            if (dialog.classList.contains("hidden")) resetVideo();
        }).observe(dialog, { attributes: true, attributeFilter: ["class"] });
    }

    window.addEventListener("pagehide", resetVideo);
})();
