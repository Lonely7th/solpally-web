for (const form of document.querySelectorAll("[data-launch-notify]")) {
  const button = form.querySelector("button");
  const status = form.querySelector('[role="status"]');

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = form.dataset.sending;

    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.elements.email.value }),
        signal: AbortSignal.timeout(10000),
      });
      if (response.status === 204) {
        form.reset();
        status.textContent = form.dataset.success;
      } else if (response.status === 429) {
        status.textContent = form.dataset.limited;
      } else if (response.status === 422) {
        status.textContent = form.dataset.invalid;
      } else {
        status.textContent = form.dataset.error;
      }
    } catch {
      status.textContent = form.dataset.error;
    } finally {
      button.disabled = false;
    }
  });

  button.disabled = false;
}
