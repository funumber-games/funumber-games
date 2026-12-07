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
        document.querySelector("[data-open-tutorial-dialog]")?.addEventListener("click", () => dialog.showModal());
        dialog.addEventListener("close", resetVideo);
    } else {
        // Custom instruction overlays can close with the hidden attribute or class.
        new MutationObserver(() => {
            if (dialog.hidden || dialog.classList.contains("hidden")) resetVideo();
        }).observe(dialog, { attributes: true, attributeFilter: ["class", "hidden"] });
    }

    window.addEventListener("pagehide", resetVideo);
})();
