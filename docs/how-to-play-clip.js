(() => {
    const video = document.querySelector("video.tutorial-clip");
    if (!video) return;

    const dialog = video.closest("dialog, [role='dialog']");
    if (!dialog) return;

    function resetVideo() {
        video.pause();
        video.currentTime = 0;
    }

    const nativeDialog = dialog instanceof HTMLDialogElement;
    if (nativeDialog) {
        document.querySelector("[data-open-tutorial-dialog]")?.addEventListener("click", () => dialog.showModal());
    }

    function syncVideo() {
        const isOpen = nativeDialog ? dialog.open : !dialog.hidden && !dialog.classList.contains("hidden");
        if (!isOpen) {
            resetVideo();
            return;
        }
        // Reopen at the video even after reading the last section of the instructions.
        video.closest(".help-window")?.scrollTo(0, 0);
        const source = video.querySelector("source[data-src]");
        if (!source) return;
        source.src = source.dataset.src;
        delete source.dataset.src;
        video.load();
    }

    new MutationObserver(syncVideo).observe(dialog, {
        attributes: true,
        attributeFilter: nativeDialog ? ["open"] : ["class", "hidden"]
    });
    syncVideo();

    window.addEventListener("pagehide", resetVideo);
})();
