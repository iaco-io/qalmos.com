<script lang="ts">
  // a page still to come: its name
  let { title }: { title: string } = $props()
</script>

<div class="placeholder">
  <h1>{title}</h1>
</div>

<style>
  .placeholder {
    display: grid;
    justify-items: center;
  }
</style>
