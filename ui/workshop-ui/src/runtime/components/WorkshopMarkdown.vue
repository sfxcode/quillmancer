<script lang="ts">
import { defineComponent, h, shallowRef, watch } from 'vue'
import { createSafeParser, renderNodes } from '../utils/markdown'
import type { MarkdownNode } from '../utils/markdown'

// Markdown of the story texts through Comark. No plugins and no auto-close (raw HTML and Comark components stay text),
// plain elements instead of a host's prose components, and a tag allowlist on the parsed tree; there is no `v-html`.
// The parser is async, so the plain text shows first (also on the server, so hydration matches) and the parsed tree
// replaces it. There is no `Suspense`: a boundary nested in the host's own boundary did not resolve in Nuxt.
const parse = createSafeParser()

export default defineComponent({
  name: 'WorkshopMarkdown',
  props: { text: { type: String, default: '' } },
  setup(props) {
    const plain = (text: string): MarkdownNode[] => (text.trim() ? [['p', {}, text.trim()]] : [])
    const tree = shallowRef<MarkdownNode[]>(plain(props.text))
    let latest = 0
    watch(() => props.text, async (text) => {
      const mine = ++latest
      const nodes = await parse(text.trim())
      if (mine === latest) tree.value = nodes
    }, { immediate: true, flush: 'sync' })
    return () => h('div', { class: 'workshop-markdown whitespace-pre-line [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_code]:font-mono [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_h4]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5' }, renderNodes(tree.value))
  }
})
</script>
