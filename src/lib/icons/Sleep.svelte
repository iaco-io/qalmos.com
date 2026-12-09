<script lang="ts">
  import { Icon, type LucideIconNode, type LucideProps } from '@lucide/svelte';

  let props: LucideProps = $props();

  const iconNode: LucideIconNode[] = [
    ['path', { d: 'M3 3h7l-7 7h7' }],
    ['path', { d: 'M14 9h6l-6 6h6' }],
    ['path', { d: 'M6 17h4l-4 4h4' }]
  ];
</script>

<Icon name="sleep" {...props} {iconNode} />
