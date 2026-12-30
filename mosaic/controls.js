const TOAST_FADE = 300;

export default function create(context) {
  const { state, imageUpload, messageBox, messageText, closeMessageBtn, controlsContainer, toastContainer, toastMessageElement, originalButtonStates, controlsToDisable } = context;
  const isLoading = (button) => originalButtonStates.has(button);
  // The pressed button keeps the focus while it works, so it says that it is off instead of being disabled.
  function setButtonLoading(
    button,
    loading,
    loadingHTML = '<i aria-hidden="true" class="fas fa-spinner fa-spin mr-2"></i>Processing...'
  ) {
    if (!button) return;
    if (loading) {
      if (!isLoading(button)) originalButtonStates.set(button, button.innerHTML);
      button.innerHTML = loadingHTML;
      button.setAttribute("aria-disabled", "true");
    } else if (isLoading(button)) {
      button.innerHTML = originalButtonStates.get(button);
      button.removeAttribute("aria-disabled");
      originalButtonStates.delete(button);
    }
  }
  // Every other control is really disabled, and a disabled control loses the focus. It comes back afterwards, unless it has gone elsewhere.
  let focused = null;
  function returnFocus() {
    if (!focused || focused.disabled || messageBox.open) return;
    if (document.activeElement === document.body) focused.focus();
    focused = null;
  }
  function setControlsDisabled(isDisabled, except = []) {
    const active = document.activeElement;
    if (isDisabled && controlsToDisable.includes(active) && !except.includes(active)) focused = active;
    controlsToDisable.forEach((control) => {
      if (control && !except.includes(control)) {
        control.disabled = isDisabled;
      }
    });
    if (controlsContainer) {
      controlsContainer.style.opacity = isDisabled ? "0.7" : "1";
      controlsContainer.style.pointerEvents = isDisabled ? "none" : "auto";
    }
    if (imageUpload && !except.includes(imageUpload)) {
      imageUpload.disabled = isDisabled;
      const label = imageUpload.nextElementSibling;
      if (label && label.tagName === "LABEL") {
        label.style.opacity = isDisabled ? "0.7" : "1";
        label.style.pointerEvents = isDisabled ? "none" : "auto";
      }
    }
    if (!isDisabled) returnFocus();
  }
  function debounce(func, delay) {
    let timeoutId;
    return function (...args) {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        func.apply(this, args);
      }, delay);
    };
  }
  function showToast(message, duration = 3000) {
    if (!toastContainer || !toastMessageElement) {
      return;
    }
    toastMessageElement.textContent = message;
    toastContainer.classList.remove("opacity-0");
    if (state.toastTimeoutId) {
      clearTimeout(state.toastTimeoutId);
    }
    state.toastTimeoutId = setTimeout(() => {
      toastContainer.classList.add("opacity-0");
      state.toastTimeoutId = setTimeout(() => {
        toastMessageElement.textContent = "";
      }, TOAST_FADE);
    }, duration);
  }
  function showMessageBox(message) {
    messageText.textContent = message;
    if (!messageBox.open) messageBox.showModal();
  }
  closeMessageBtn.addEventListener("click", () => messageBox.close());
  messageBox.addEventListener("close", returnFocus);
  return { isLoading, setButtonLoading, setControlsDisabled, debounce, showToast, showMessageBox };
}
