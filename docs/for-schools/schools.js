(() => {
    'use strict';

    if (window.FuNumberFeatures?.forSchools !== true) return;

    const form = document.getElementById('school-feedback-form');
    const game = document.getElementById('feedback-game');
    const comments = document.getElementById('feedback-comments');
    const collaboration = document.getElementById('feedback-collaboration');
    const copyButton = document.getElementById('copy-feedback');
    const status = document.getElementById('feedback-status');
    const fallback = document.getElementById('feedback-fallback');
    const feedbackText = document.getElementById('feedback-text');

    form.addEventListener('input', () => {
        status.textContent = '';
        fallback.hidden = true;
    });

    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (!form.reportValidity() || !comments.value.trim()) {
            if (!comments.value.trim()) {
                status.textContent = 'Please add a short comment before copying your feedback.';
                comments.focus();
            }
            return;
        }

        const message = [
            'FuNumber Games school feedback',
            '',
            `Game: ${game.value}`,
            '',
            'Feedback:',
            comments.value.trim(),
            '',
            `Interested in longer-term collaboration: ${collaboration.checked ? 'Yes' : 'Not indicated'}`
        ].join('\n');

        copyButton.disabled = true;
        fallback.hidden = true;
        status.textContent = 'Preparing your feedback…';
        try {
            if (!navigator.clipboard?.writeText) throw new Error('Clipboard is unavailable');
            await navigator.clipboard.writeText(message);
            status.textContent = 'Feedback copied. Paste it into a reply to the email or message that introduced these games.';
        } catch {
            feedbackText.value = message;
            fallback.hidden = false;
            feedbackText.focus();
            feedbackText.select();
            status.textContent = 'Automatic copying is unavailable. Copy the selected text below and paste it into your reply.';
        } finally {
            copyButton.disabled = false;
        }
    });

    copyButton.disabled = false;
})();
