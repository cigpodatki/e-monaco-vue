<script setup lang="ts">
import { computed, ref, toRefs, watch } from 'vue'
import Select from '@/shared/ui/Select/Select.vue'
import { useField } from 'vee-validate'
import { useContactPersons } from '@/entities/ContactPerson/model/services/useContactPersons'
import type { ContactPerson } from '../../model/types/contactPerson'

interface Props {
    asInput?: boolean
    label?: string
    type?: string
    name: string
    defaultValue?: string[]
    // Shown while closed; the search runs only once opened.
    selectedPersons?: ContactPerson[]
}

const props = defineProps<Props>()
const emit = defineEmits(['update'])

const { name, defaultValue, selectedPersons } = toRefs(props)

const { errorMessage, value, handleChange } = useField<string[]>(
    name,
    undefined,
    {
        initialValue: defaultValue?.value || [],
    },
)

let inputValue = ref('')
const isOpened = ref(false)
const isFetchEnabled = computed(() => !selectedPersons?.value || isOpened.value)

const { data } = useContactPersons(
    inputValue,
    value,
    defaultValue,
    isFetchEnabled,
)

const persons = computed<ContactPerson[]>(() =>
    isOpened.value && data.value?.length
        ? data.value
        : selectedPersons?.value ?? data.value ?? [],
)

function onUpdate(value: string[]) {
    emit('update', value)
}

watch(defaultValue!, () => {
    handleChange(defaultValue?.value)
})

function getInfo(person: ContactPerson) {
    const value = []

    if (person.phone) {
        value.push(`Telefon: ${person.phone}`)
    }
    if (person.phone2) {
        value.push(`Telefon 2: ${person.phone2}`)
    }
    if (person.firstName) {
        value.push(`Imię: ${person.firstName} ${person.lastName ?? ''}`)
    }
    if (person.email) {
        value.push(`E-Mail: ${person.email}`)
    }
    if (person.role) {
        value.push(`Rola: ${person.role}`)
    }

    return value.join(', ')
}

function formatName(person: ContactPerson) {
    if (person.phone) {
        return person.phone
    }
    if (person.firstName || person.lastName) {
        return `${person.firstName ?? ''} ${person.lastName ?? ''}`.trim()
    }
    return person.email ?? ''
}
</script>
<template>
    <Select
        v-model="value"
        v-model:inputValue="inputValue"
        :options="
            persons.map((it: ContactPerson) => ({
                id: it.id,
                name: formatName(it),
                info: getInfo(it),
            }))
        "
        @open="isOpened = true"
        :multiple="true"
        :as-input="asInput"
        :label="label"
        v-bind="$props"
        :error-message="errorMessage"
        with-input
        @update:modelValue="onUpdate"
    />
</template>
