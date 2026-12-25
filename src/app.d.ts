// sveltekit's own types, filled in
declare global {
  namespace App {
    // a history step's own state (no new page): the welcome's step that keeps back on it
    interface PageState {
      welcome?: boolean
    }
  }
}

export {}
