let supportsDisplayTransition;

function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (
    typeof window === 'undefined' ||
    !window.CSS?.supports?.('transition-behavior', 'allow-discrete') ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  const beforeDisplay = getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = beforeDisplay === 'block' && getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return typeof window !== 'undefined' && Boolean(window.CSS?.supports?.('overlay', 'auto')) && canTransitionDisplay();
}

export async function closeTopLayerDialog(dialog) {
  if (!dialog) return;
  if (!dialog.open) return;

  if (!supportsTopLayerExit() && typeof dialog.getAnimations === 'function') {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 350)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }

  dialog.returnValue = '';
  if (typeof dialog.close === 'function') {
    dialog.close();
  }
}

export function attachDialogBackdropDismiss(dialog, onDismiss) {
  if (!dialog || typeof HTMLDialogElement === 'undefined') return () => {};

  const handleCancel = (event) => {
    if (!supportsTopLayerExit()) {
      event.preventDefault();
      closeTopLayerDialog(dialog).then(() => onDismiss?.());
    }
  };

  dialog.addEventListener('cancel', handleCancel);

  if ('closedBy' in HTMLDialogElement.prototype) {
    return () => {
      dialog.removeEventListener('cancel', handleCancel);
    };
  }

  const handleClick = (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const isContent =
      rect.top <= event.clientY &&
      event.clientY <= rect.top + rect.height &&
      rect.left <= event.clientX &&
      event.clientX <= rect.left + rect.width;
    if (isContent) return;
    closeTopLayerDialog(dialog).then(() => onDismiss?.());
  };

  dialog.addEventListener('click', handleClick);
  return () => {
    dialog.removeEventListener('cancel', handleCancel);
    dialog.removeEventListener('click', handleClick);
  };
}
