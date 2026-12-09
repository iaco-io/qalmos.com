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
      const place = (animate: boolean) => {
        const target = container.querySelector<HTMLElement>(selector);
        this.visible = target !== null;
        if (!target) return;

        const outer = container.getBoundingClientRect();
        const inner = target.getBoundingClientRect();
        this.animate = animate;
        this.x = inner.left - outer.left - container.clientLeft + container.scrollLeft;
        this.y = inner.top - outer.top - container.clientTop + container.scrollTop;
        this.width = inner.width;
        this.height = inner.height;
      };

      $effect(() => {
        track();
        place(untrack(() => this.visible));
      });

      const observer = new ResizeObserver(() => place(false));
      observer.observe(container);
      return () => observer.disconnect();
    };
  }
}
