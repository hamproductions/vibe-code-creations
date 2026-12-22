let pointer = false;

window.addEventListener('pointerdown', () => (pointer = true), { capture: true });
window.addEventListener(
  'keydown',
  (e) => {
    if (e.key === 'Tab') pointer = false;
  },
  { capture: true }
);

export const lastInputWasPointer = () => pointer;
