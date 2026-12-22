(() => {
    const dialog = document.getElementById("instructionsDialog");
    const opener = document.querySelector("[data-open-instructions]");
    const close = dialog?.querySelector("[data-close-instructions]");
    if (!(dialog instanceof HTMLDialogElement) || !opener || !close) return;

    opener.addEventListener("click", () => {
        if (!dialog.open) dialog.showModal();
    });
    close.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => {
        if (event.target === dialog) dialog.close();
    });
    // Keep document-level game shortcuts out of help. Native Escape still closes it.
    dialog.addEventListener("keydown", event => event.stopPropagation());
    dialog.addEventListener("close", () => opener.focus({ preventScroll: true }));
})();
