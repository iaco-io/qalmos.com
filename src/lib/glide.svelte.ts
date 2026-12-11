import { untrack } from 'svelte';

// a highlight that glides to whichever element inside a container matches a selector
export class Glide {
  x = $state(0);
  y = $state(0);
  width = $state(0);
  height = $state(0);
  visible = $state(false);
  animate = $state(false);

  // attach to the container; `track` says what to watch (e.g. the selected day)
  follow(selector: string, track: () => unknown) {
    return (container: HTMLElement) => {
      let watched: HTMLElement | null = null;

      const place = (animate: boolean) => {
        const target = container.querySelector<HTMLElement>(selector);
        this.visible = target !== null;
        // the highlight also follows the target's own size (a count appearing or going, say)
        if (target !== watched) {
          if (watched) observer.unobserve(watched);
          if (target) observer.observe(target);
          watched = target;
        }
        if (!target) return;

        const outer = container.getBoundingClientRect();
        const inner = target.getBoundingClientRect();
        this.animate = animate;
        this.x = inner.left - outer.left - container.clientLeft + container.scrollLeft;
        this.y = inner.top - outer.top - container.clientTop + container.scrollTop;
        this.width = inner.width;
        this.height = inner.height;
      };

      const observer = new ResizeObserver(() => place(untrack(() => this.visible)));
      observer.observe(container);

      $effect(() => {
        track();
        place(untrack(() => this.visible));
      });

      return () => observer.disconnect();
    };
  }
}
