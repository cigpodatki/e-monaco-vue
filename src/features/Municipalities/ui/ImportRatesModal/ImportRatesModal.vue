<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useQueryClient } from 'vue-query'
import { useToast } from 'vue-toastification'
import Modal from '@/shared/ui/Modal/Modal.vue'
import Flex from '@/shared/ui/Flex/Flex.vue'
import Button from '@/shared/ui/Button/Button.vue'
import ImportIcon from '@/shared/assets/icons/ImportIcon.vue'
import { $api } from '@/shared/api/api'
import cls from './ImportRatesModal.module.scss'

type ItemStatus = 'new' | 'changed' | 'unchanged' | 'missing' | 'create'

interface ImportItem {
    rowNumber: number
    name: string
    status: ItemStatus
    year: number
    tractorRate: number
    trailerRate: number
    otherRate: number
    current: { tractorRate: number; trailerRate: number } | null
    previous: { year: number; tractorRate: number; trailerRate: number } | null
}

interface ImportReport {
    dryRun: boolean
    year: number
    summary: Record<ItemStatus | 'errors' | 'skippedOtherYear', number>
    items: ImportItem[]
    errors: { rowNumber: number; name: string | null; reason: string }[]
}

const props = defineProps<{ isModalOpen: boolean }>()
const emit = defineEmits<{
    (event: 'update:isModalOpen', value: boolean): void
}>()

const toast = useToast()
const queryClient = useQueryClient()

const fileInput = ref<HTMLInputElement | null>(null)
const file = ref<File | null>(null)
const year = ref(new Date().getFullYear() + 1)
const createMissing = ref(false)
const loading = ref(false)
const report = ref<ImportReport | null>(null)
const saved = ref(false)
const tab = ref<'changes' | 'missing' | 'errors'>('changes')

const statusLabel: Record<ItemStatus, string> = {
    new: 'Nowa stawka',
    changed: 'Zmiana',
    unchanged: 'Bez zmian',
    missing: 'Brak gminy w aplikacji',
    create: 'Nowa gmina',
}

const changes = computed(
    () =>
        report.value?.items.filter((i) =>
            ['new', 'changed', 'create'].includes(i.status),
        ) ?? [],
)
const missing = computed(
    () => report.value?.items.filter((i) => i.status === 'missing') ?? [],
)
const hasChanges = computed(() => changes.value.length > 0)

function reset() {
    file.value = null
    report.value = null
    saved.value = false
    tab.value = 'changes'
    createMissing.value = false
}

watch(
    () => props.isModalOpen,
    (open) => {
        if (open) reset()
    },
)

function close() {
    emit('update:isModalOpen', false)
}

function selectFile(selected?: File | null) {
    if (!selected) return
    if (!selected.name.toLowerCase().endsWith('.xlsx')) {
        toast.error('Wybierz plik Excel .xlsx')
        return
    }
    file.value = selected
    report.value = null
    saved.value = false
}

function onInputChange(e: Event) {
    selectFile((e.target as HTMLInputElement).files?.[0])
}

watch([year, createMissing], () => {
    // parameters changed – previous preview is no longer valid
    report.value = null
    saved.value = false
})

async function send(dryRun: boolean) {
    if (!file.value) return
    loading.value = true
    try {
        const formData = new FormData()
        formData.append('file', file.value, file.value.name)
        const { data } = await $api.post<ImportReport>(
            '/municipalities/rates/import',
            formData,
            {
                headers: { 'Content-Type': 'multipart/form-data' },
                params: {
                    year: year.value,
                    dryRun,
                    createMissing: createMissing.value,
                },
            },
        )
        report.value = data
        if (!dryRun) {
            saved.value = true
            queryClient.invalidateQueries('municipalities')
            queryClient.invalidateQueries('companies')
            toast.success(
                `Zapisano stawki ${data.year}: ${
                    data.summary.new +
                    data.summary.changed +
                    data.summary.create
                } gmin`,
            )
        }
    } catch (error: any) {
        toast.error(
            error?.response?.data?.message ??
                'Nie udało się zaimportować stawek',
        )
    } finally {
        loading.value = false
    }
}

const fmt = (v?: number | null) =>
    v === null || v === undefined ? '–' : `${v.toLocaleString('pl-PL')} zł`

function diff(item: ImportItem) {
    const base = item.current ?? item.previous
    if (!base) return null
    return (
        item.tractorRate +
        item.trailerRate -
        base.tractorRate -
        base.trailerRate
    )
}
</script>

<template>
    <Modal
        :is-open="props.isModalOpen"
        title="Import stawek z Excela"
        description="Np. STAWKI_2027.xlsx – arkusz GMINY, kolumny: Gmina, CIAGNIK, NACZEPA, Z ROKU"
        @update:isOpen="emit('update:isModalOpen', $event)"
    >
        <div :class="cls.ImportRatesModal">
            <Flex
                direction="column"
                align="start"
                gap="16"
                :class="cls.wrapper"
            >
                <div
                    v-if="!file"
                    :class="cls.dropArea"
                    @drop.prevent="(e) => selectFile(e.dataTransfer?.files[0])"
                    @dragover.prevent
                    @click="fileInput?.click()"
                >
                    <ImportIcon />
                    <input
                        ref="fileInput"
                        type="file"
                        accept=".xlsx"
                        :class="cls.fileInput"
                        @change="onInputChange"
                    />
                    <p>Przeciągnij plik .xlsx lub kliknij, aby wybrać</p>
                </div>

                <Flex
                    v-else
                    gap="8"
                    align="center"
                    :class="cls.fileRow"
                >
                    <span :class="cls.fileName">{{ file.name }}</span>
                    <Button
                        variant="secondary"
                        :max="false"
                        size="size_s"
                        @click="reset"
                        >Zmień plik</Button
                    >
                </Flex>

                <Flex
                    gap="16"
                    align="center"
                >
                    <label :class="cls.field">
                        Rok stawek
                        <input
                            v-model.number="year"
                            type="number"
                            min="2000"
                            max="2100"
                            :class="cls.yearInput"
                        />
                    </label>
                    <label :class="cls.field">
                        <input
                            v-model="createMissing"
                            type="checkbox"
                        />
                        Dodaj gminy, których nie ma w aplikacji
                    </label>
                </Flex>

                <p :class="cls.hint">
                    Importowane są tylko wiersze z kolumną „Z ROKU” równą
                    wybranemu rokowi. Stawki z groszami są zaokrąglane w górę.
                    Oszczędności firm przeliczą się automatycznie po zapisaniu.
                </p>

                <template v-if="report">
                    <div :class="cls.summary">
                        <div>
                            <b>{{ report.summary.new }}</b> nowych stawek
                        </div>
                        <div>
                            <b>{{ report.summary.changed }}</b> zmienionych
                        </div>
                        <div v-if="report.summary.create">
                            <b>{{ report.summary.create }}</b> nowych gmin
                        </div>
                        <div>
                            <b>{{ report.summary.unchanged }}</b> bez zmian
                        </div>
                        <div :class="{ [cls.warn]: report.summary.missing }">
                            <b>{{ report.summary.missing }}</b> brak gminy w
                            aplikacji
                        </div>
                        <div :class="{ [cls.warn]: report.summary.errors }">
                            <b>{{ report.summary.errors }}</b> błędów
                        </div>
                        <div :class="cls.muted">
                            {{ report.summary.skippedOtherYear }} wierszy z
                            innego roku pominięto
                        </div>
                    </div>

                    <div
                        v-if="saved"
                        :class="cls.success"
                    >
                        Zapisano. Stawki {{ report.year }} są już używane w
                        wyliczeniach.
                    </div>

                    <Flex
                        gap="8"
                        :class="cls.tabs"
                    >
                        <button
                            :class="{ [cls.active]: tab === 'changes' }"
                            @click="tab = 'changes'"
                        >
                            Zmiany ({{ changes.length }})
                        </button>
                        <button
                            :class="{ [cls.active]: tab === 'missing' }"
                            @click="tab = 'missing'"
                        >
                            Brak w aplikacji ({{ missing.length }})
                        </button>
                        <button
                            :class="{ [cls.active]: tab === 'errors' }"
                            @click="tab = 'errors'"
                        >
                            Błędy ({{ report.errors.length }})
                        </button>
                    </Flex>

                    <div :class="cls.tableWrapper">
                        <table
                            v-if="tab !== 'errors'"
                            :class="cls.table"
                        >
                            <thead>
                                <tr>
                                    <th>Wiersz</th>
                                    <th>Gmina</th>
                                    <th>Status</th>
                                    <th>Ciągnik</th>
                                    <th>Naczepa</th>
                                    <th>Poprzednio (ciąg./nacz.)</th>
                                    <th>Zmiana zestawu</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr
                                    v-for="item in tab === 'changes'
                                        ? changes
                                        : missing"
                                    :key="item.rowNumber"
                                >
                                    <td>{{ item.rowNumber }}</td>
                                    <td>{{ item.name }}</td>
                                    <td>{{ statusLabel[item.status] }}</td>
                                    <td>{{ fmt(item.tractorRate) }}</td>
                                    <td>{{ fmt(item.trailerRate) }}</td>
                                    <td>
                                        <template
                                            v-if="item.current ?? item.previous"
                                        >
                                            {{
                                                fmt(
                                                    (item.current ??
                                                        item.previous)!
                                                        .tractorRate,
                                                )
                                            }}
                                            /
                                            {{
                                                fmt(
                                                    (item.current ??
                                                        item.previous)!
                                                        .trailerRate,
                                                )
                                            }}
                                            <span
                                                v-if="
                                                    !item.current &&
                                                    item.previous
                                                "
                                                :class="cls.muted"
                                                >({{
                                                    item.previous.year
                                                }})</span
                                            >
                                        </template>
                                        <template v-else>–</template>
                                    </td>
                                    <td
                                        :class="{
                                            [cls.up]: (diff(item) ?? 0) > 0,
                                            [cls.down]: (diff(item) ?? 0) < 0,
                                        }"
                                    >
                                        <template v-if="diff(item) !== null">
                                            {{ diff(item)! > 0 ? '+' : ''
                                            }}{{ fmt(diff(item)) }}
                                        </template>
                                        <template v-else>–</template>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                        <table
                            v-else
                            :class="cls.table"
                        >
                            <thead>
                                <tr>
                                    <th>Wiersz</th>
                                    <th>Gmina</th>
                                    <th>Problem</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr
                                    v-for="err in report.errors"
                                    :key="err.rowNumber"
                                >
                                    <td>{{ err.rowNumber }}</td>
                                    <td>{{ err.name ?? '–' }}</td>
                                    <td>{{ err.reason }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </template>
            </Flex>

            <div :class="cls.footer">
                <Flex
                    gap="8"
                    justify="center"
                >
                    <Button
                        variant="secondary"
                        @click="close"
                        >{{ saved ? 'Zamknij' : 'Anuluj' }}</Button
                    >
                    <Button
                        variant="secondary"
                        :disabled="!file || loading"
                        @click="send(true)"
                        >{{
                            loading && !report ? 'Sprawdzam…' : 'Sprawdź'
                        }}</Button
                    >
                    <Button
                        variant="primary"
                        :disabled="!report || !hasChanges || saved || loading"
                        @click="send(false)"
                        >{{
                            loading && report
                                ? 'Zapisuję…'
                                : `Zapisz zmiany (${changes.length})`
                        }}</Button
                    >
                </Flex>
            </div>
        </div>
    </Modal>
</template>
