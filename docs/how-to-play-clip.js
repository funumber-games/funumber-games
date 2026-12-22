(() => {
    const video = document.querySelector("video.tutorial-clip");
    const dialog = video?.closest("dialog, [role='dialog']") || document.getElementById("helpDialog");
    if (!dialog) return;

    const nativeDialog = dialog instanceof HTMLDialogElement;
    if (nativeDialog) {
        document.querySelector("[data-open-tutorial-dialog]")?.addEventListener("click", () => {
            if (!dialog.open) dialog.showModal();
        });
    }
    if (!video) return;

    function resetVideo() {
        video.pause();
        video.currentTime = 0;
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
