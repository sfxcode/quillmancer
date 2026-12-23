<script lang="ts">
import { defineComponent, h, shallowRef, watch } from 'vue'
import { createSafeParser, renderNodes } from '../utils/markdown'
import type { MarkdownNode } from '../utils/markdown'

// Markdown of an answer that is still arriving. Comark closes unterminated markup (`**bold`, an open code fence, a half
// link) before it parses, so every frame renders. Same safety as `WorkshopMarkdown`: no default plugins (raw HTML and
// Comark components stay text), a tag allowlist on the tree, no `v-html`. The last tree stays on screen while the next
// one parses, so there is no flicker.
const parse = createSafeParser({ autoClose: true })

export default defineComponent({
  name: 'WorkshopStreamMarkdown',
  props: { text: { type: String, default: '' } },
  setup(props) {
    const tree = shallowRef<MarkdownNode[]>([])
    let latest = 0
    watch(() => props.text, async (text) => {
      const mine = ++latest
      const nodes = await parse(text, true)
      if (mine === latest) tree.value = nodes
    }, { immediate: true })
    return () => h('div', { class: 'workshop-markdown whitespace-pre-line [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_code]:font-mono [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_h4]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5' }, [
      ...renderNodes(tree.value)
    ])
  }
})
</script>
