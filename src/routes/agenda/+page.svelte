<script lang="ts">
  import CalPetBar from '#lib/components/CalPetBar.svelte';
</script>

<div class="agenda">
  <header>
    <CalPetBar />
  </header>
  <h1>agenda</h1>
</div>

<style>
  .agenda {
    align-self: start;
    display: grid;
    gap: var(--space-4);
    justify-items: center;
    width: 100%;
    max-width: 40rem;
  }

  header {
    position: sticky;
    top: 0;
    z-index: 1;
    width: calc(100% + 2 * var(--space-2));
    margin-top: calc(-1 * var(--space-3));
    padding-top: var(--space-3);
    background: var(--bg);
  }

  header::after {
    content: '';
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    height: 2.5rem;
    background: linear-gradient(var(--bg), transparent);
    -webkit-backdrop-filter: blur(8px);
    backdrop-filter: blur(8px);
    -webkit-mask-image: linear-gradient(black, transparent);
    mask-image: linear-gradient(black, transparent);
    pointer-events: none;
  }
</style>
