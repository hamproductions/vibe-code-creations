export default function create(context) {
  const { state, imageUpload, messageBox, messageText, closeMessageBtn, controlsContainer, toastContainer, toastMessageElement, HIDDEN_CLASS, originalButtonStates, controlsToDisable } = context;
  function setButtonLoading(
    button,
    isLoading,
    loadingHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Processing...'
  ) {
    if (!button) return;
    if (isLoading) {
      if (!originalButtonStates.has(button)) {
        originalButtonStates.set(button, {
          innerHTML: button.innerHTML,
          originalDisabled: button.disabled
        });
      }
      button.innerHTML = loadingHTML;
      button.disabled = true;
    } else {
      if (originalButtonStates.has(button)) {
        const originalState = originalButtonStates.get(button);
        button.innerHTML = originalState.innerHTML;
        button.disabled = originalState.originalDisabled;
        originalButtonStates.delete(button);
      }
    }
  }
  function setControlsDisabled(isDisabled, except = []) {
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
      const label = imageUpload.parentElement;
      if (label && label.tagName === "LABEL") {
        label.style.opacity = isDisabled ? "0.7" : "1";
        label.style.pointerEvents = isDisabled ? "none" : "auto";
      }
    }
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
    toastContainer.classList.remove(HIDDEN_CLASS);
    if (state.toastTimeoutId) {
      clearTimeout(state.toastTimeoutId);
    }
    state.toastTimeoutId = setTimeout(() => {
      toastContainer.classList.add(HIDDEN_CLASS);
      state.toastTimeoutId = null;
    }, duration);
  }
  function showMessageBox(message) {
    messageText.textContent = message;
    messageBox.classList.remove(HIDDEN_CLASS);
  }
  closeMessageBtn.addEventListener("click", () => {
    messageBox.classList.add(HIDDEN_CLASS);
  });
  return { setButtonLoading, setControlsDisabled, debounce, showToast, showMessageBox };
}
