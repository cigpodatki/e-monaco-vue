<script setup lang="ts">
import { computed, ref, toRefs, watch } from 'vue'
import Select from '@/shared/ui/Select/Select.vue'
import { useField } from 'vee-validate'
import { useMunicipalities } from '../../model/services/useMunicipalities'
import type { Municipality } from '../../model/types/municipality'

interface Props {
    asInput?: boolean
    label?: string
    type?: string
    name: string
    defaultValue?: string | string[]
    multiple?: boolean
}

const props = defineProps<Props>()

const { name, defaultValue } = toRefs(props)

const emit = defineEmits(['update'])

const { errorMessage, value, handleChange } = useField<string | string[]>(
    name,
    undefined,
    {
        initialValue: defaultValue?.value,
    },
)

let inputValue = ref('')
const { data } = useMunicipalities()

// Selected first, then up to 50 matches, so the open list stays short.
const MAX_MATCHES = 50

const options = computed(() => {
    const all = data.value ?? []
    const selectedIds = new Set(
        ([] as string[]).concat(value.value ?? []).filter(Boolean),
    )
    const query = inputValue.value.trim().toLocaleLowerCase('pl')

    const selected = all.filter((it) => selectedIds.has(it.id))
    const matches = all
        .filter(
            (it) =>
                !selectedIds.has(it.id) &&
                (!query || it.name.toLocaleLowerCase('pl').includes(query)),
        )
        .slice(0, MAX_MATCHES)

    return [...selected, ...matches].map((it: Municipality) => ({
        id: it.id,
        name: it.name,
    }))
})

function onUpdate(value: string) {
    console.log('Selected municipality ID:', value)
    emit('update', value)
}

watch(defaultValue!, () => {
    handleChange(defaultValue?.value)
})
</script>

<template>
    <Select
        v-model="value"
        v-bind="$props"
        v-model:input-value="inputValue"
        :multiple="multiple"
        :options="options"
        with-input
        :as-input="asInput"
        :label="label"
        :error-message="errorMessage"
        @update:modelValue="onUpdate"
    />
</template>
