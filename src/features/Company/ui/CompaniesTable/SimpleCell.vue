<script setup lang="ts">
import { nextTick, ref } from 'vue'
import type { Cell } from '@tanstack/table-core'
import { FlexRender } from '@tanstack/vue-table'
import type { Company } from '@/entities/Company'
import type { SimpleCell } from './simpleCells'
import cls from './CompaniesTable.module.scss'

// One cell of the simplified view. The "editing" flag lives here, not in the
// table, so a click re-renders only this cell. The <td> is keyed by cell id
// (company id + column), so the editor survives the reload after a save and
// resets when the row leaves the page.
const props = defineProps<{
    cell: Cell<Company, unknown>
    simple: SimpleCell
}>()

const isEditing = ref(false)

// Swaps in the editor, then opens it by clicking its own trigger (all
// simplified columns have a button or input). setTimeout: this click must
// finish first, or the editor's outside-click handling would close it again.
async function edit(event: MouseEvent) {
    const td = (event.currentTarget as HTMLElement).closest('td')
    isEditing.value = true
    await nextTick()
    setTimeout(() => td?.querySelector<HTMLElement>('button, input')?.click())
}
</script>

<template>
    <FlexRender
        v-if="isEditing"
        :render="props.cell.column.columnDef.cell"
        :props="props.cell.getContext()"
    />
    <span
        v-else
        :class="[cls.simpleCell, simple.class]"
        :style="simple.style"
        :title="simple.title ?? 'Kliknij, aby edytować'"
        @click="edit"
    >
        {{ simple.text || '–' }}
    </span>
</template>
