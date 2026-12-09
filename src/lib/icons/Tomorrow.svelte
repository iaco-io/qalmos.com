<script lang="ts">
  import { Icon, type LucideIconNode, type LucideProps } from '@lucide/svelte';

  let props: LucideProps = $props();

  // lucide's sunset, with redo's arrow coming from the left into the sun (rays at 30° and 60°)
  const iconNode: LucideIconNode[] = [
    ['path', { d: 'M1.5 6a10 10 0 0 1 10.5 4' }],
    ['path', { d: 'M12 5v5H7' }],
    ['path', { d: 'M16 18a4 4 0 0 0-8 0' }],
    ['path', { d: 'M2 18h2' }],
    ['path', { d: 'M20 18h2' }],
    ['path', { d: 'M22 22H2' }],
    ['path', { d: 'm3.34 13 1.73 1' }],
    ['path', { d: 'm20.66 13-1.73 1' }],
    ['path', { d: 'm17 9.34-1 1.73' }]
  ];
</script>

<Icon name="tomorrow" {...props} {iconNode} />
