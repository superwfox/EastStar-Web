const motion = matchMedia('(prefers-reduced-motion: reduce)');
const rest = { transform: 'none', opacity: 1, filter: 'blur(0px)' };

export function createViewTransition(container) {
  let animation = null;

  function cancel() {
    animation?.cancel();
    animation = null;
    container.classList.remove('is-switching-view');
  }

  motion.addEventListener('change', () => {
    if (motion.matches) animation?.finish();
  });

  return {
    cancel,
    get active() { return animation !== null; },
    async run(from, to, offset, change) {
      let start = rest;
      if (animation && from) {
        const { transform, opacity, filter } = getComputedStyle(from);
        start = { transform, opacity, filter };
      }
      cancel();
      if (!from || !offset || motion.matches || document.hidden) {
        change();
        return;
      }

      const distance = Math.sign(offset) * Math.min(112, Math.max(40, innerWidth * .075));
      const hidden = x => ({ transform: `translateX(${x}px)`, opacity: 0, filter: 'blur(2px)' });
      container.classList.add('is-switching-view');
      let transition = from.animate([start, hidden(-distance)],
        { duration: 150, easing: 'cubic-bezier(.48,.02,.86,.55)', fill: 'both' });
      animation = transition;
      try {
        await transition.finished;
        if (animation !== transition || change() === false || motion.matches || document.hidden) return;
        transition.cancel();
        transition = to.animate([hidden(distance), rest], { duration: 290, easing: 'cubic-bezier(.16,1,.3,1)' });
        animation = transition;
        await transition.finished;
      } catch (error) {
        if (error.name !== 'AbortError') throw error;
      } finally {
        if (animation === transition) cancel();
      }
    }
  };
}
