/**
 * ArtistHub Scroll Lock & Restoration Manager
 *
 * Ensures document.body and document.documentElement never remain frozen
 * after Razorpay Checkout modal or simulation modals open, close, crash, or unmount.
 */

export const unlockScroll = () => {
  try {
    // 1. Clear inline styles on body
    document.body.style.removeProperty('overflow');
    document.body.style.removeProperty('position');
    document.body.style.removeProperty('top');
    document.body.style.removeProperty('width');
    document.body.style.removeProperty('padding-right');

    if (document.body.style.overflow === 'hidden') {
      document.body.style.overflow = '';
    }
    if (document.body.style.position === 'fixed') {
      document.body.style.position = '';
    }

    // 2. Clear inline styles on documentElement
    document.documentElement.style.removeProperty('overflow');
    document.documentElement.style.removeProperty('position');
    if (document.documentElement.style.overflow === 'hidden') {
      document.documentElement.style.overflow = '';
    }

    // 3. Remove any orphaned Razorpay backdrop containers that might block clicks/scrolling
    const rzpContainers = document.querySelectorAll('.razorpay-container');
    rzpContainers.forEach((el) => {
      try {
        el.remove();
      } catch (e) {
        // quiet ignore
      }
    });

    // 4. Remove any stranded simulation modal
    const simModal = document.getElementById('artisthub-sandbox-payment-modal');
    if (simModal) {
      simModal.remove();
    }
  } catch (err) {
    console.warn('[ScrollLock] Failed to unlock scroll styles:', err);
  }
};

export const lockScroll = () => {
  try {
    document.body.style.overflow = 'hidden';
  } catch (err) {
    console.warn('[ScrollLock] Failed to lock scroll:', err);
  }
};
