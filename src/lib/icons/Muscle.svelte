<script lang="ts">
  import { Icon, type LucideIconNode, type LucideProps } from '@lucide/svelte';

  let props: LucideProps = $props();

  const iconNode: LucideIconNode[] = [
    [
      'path',
      {
        d: 'M10.905 17.5a1 1 0 0110.87 3.835 1 1 0 01-.945.665H5.938a4 4 0 01-3.923-4.784L4.899 2.804A1 1 0 015.88 2h4.6a1 1 0 01.869.504l1.264 2.212a1 1 0 01-.286 1.31l-2.769 1.98a1 1 0 01-1.37-.2L7.558 7'
      }
    ],
    ['path', { d: 'M8.835 8.183 11.06 17' }]
  ];
</script>

<Icon name="muscle" {...props} {iconNode} />
