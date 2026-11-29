<script setup lang="ts">
import cls from './MunicipalitiesFilter.module.scss'
import Button from '@/shared/ui/Button/Button.vue'
import AddIcon from '@/shared/assets/icons/Add.vue'
import Icon from '@/shared/ui/Icon/Icon.vue'
import Input from '@/shared/ui/Input/Input.vue'
import Flex from '@/shared/ui/Flex/Flex.vue'
import AddMunicipalitiesModal from '../AddMunicipalitiesModal.vue'
import ImportRatesModal from '../ImportRatesModal/ImportRatesModal.vue'
import ImportIcon from '@/shared/assets/icons/ImportIcon.vue'
import { computed, ref } from 'vue'
import { useUserStore } from '@/entities/User'
import { useMunicipalityFilterStore } from '@/features/MunicipalitiesFilter'
import { debounce } from 'lodash'
import { storeToRefs } from 'pinia'

const companyFilterStore = useMunicipalityFilterStore()
let modalOpen = ref(false)
const importRatesOpen = ref(false)
const userStore = useUserStore()
const canImportRates = computed(() =>
    ['superadmin', 'admin'].includes(userStore.loggedInUser?.role ?? ''),
)

const changeInputValue = debounce((value: string) => {
    companyFilterStore.setSearchTerm(value)
}, 500)

function openModal() {
    modalOpen.value = true
}
</script>

<template>
    <Flex
        gap="4"
        align="center"
        :class="cls.MunicipalitiesFilter"
    >
        <Button
            variant="secondary"
            :max="false"
            @click="openModal"
        >
            <Icon
                color="primary-variant"
                :icon="AddIcon"
            />
            Dodaj gminę
        </Button>
        <Button
            v-if="canImportRates"
            variant="secondary"
            :max="false"
            @click="importRatesOpen = true"
        >
            <ImportIcon :class="cls.importIcon" />
            Importuj stawki z Excela
        </Button>
        <Input
            :with-search-icon="true"
            :class="cls.input"
            variant="secondary"
            name="companies-input"
            placeholder="Szukaj według słowa kluczowego..."
            @update:modelValue="changeInputValue"
        />
        <AddMunicipalitiesModal v-model:isModalOpen="modalOpen" />
        <ImportRatesModal v-model:isModalOpen="importRatesOpen" />
    </Flex>
</template>
