<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useToast } from 'vue-toastification'
import Modal from '@/shared/ui/Modal/Modal.vue'
import Button from '@/shared/ui/Button/Button.vue'
import { getApiErrorMessage } from '@/shared/lib/getApiErrorMessage'
import { useCompanies } from '@/features/Company/model/services/useCompanies'
import {
    MAX_OFFERS,
    fetchOffersPreview,
    sendOffer,
    sendTestOffer,
    withImages,
    type OfferPreview,
    type OfferResult,
    type OfferTemplate,
    type OffersPreview,
} from '../model/offersApi'
import cls from './OffersModal.module.scss'

const props = defineProps<{ isOpen: boolean; companyIds: string[] }>()
const emit = defineEmits<{
    (event: 'update:isOpen', value: boolean): void
    (event: 'sent'): void
}>()

const toast = useToast()
const { refetch } = useCompanies()

const data = ref<OffersPreview | null>(null)
const loading = ref(false)
const loadError = ref('')
const checked = ref<Set<string>>(new Set())
const activeId = ref<string | null>(null)
const results = ref<Record<string, OfferResult>>({})
const sendingId = ref<string | null>(null)
const isSending = ref(false)
const isTesting = ref(false)
const progress = ref({ done: 0, all: 0 })
const template = ref<OfferTemplate>('graphic')

const templates: { id: OfferTemplate; label: string; title: string }[] = [
    { id: 'graphic', label: 'Graficzny', title: 'Ze zdjęciem i przyciskami' },
    {
        id: 'simple',
        label: 'Prosty',
        title: 'Jak zwykły mail: bez grafik i linków, większa szansa na zakładkę Główne',
    },
]
const chosen = (offer?: OfferPreview) =>
    template.value === 'simple' ? offer?.simple : offer

const hasLevel = (offer: OfferPreview, level: string) =>
    offer.issues.some((issue) => issue.level === level)
const canSend = (offer: OfferPreview) =>
    !!offer.version &&
    !hasLevel(offer, 'error') &&
    !['sent', 'unknown'].includes(results.value[offer.companyId]?.status)

const offers = computed(() => data.value?.offers ?? [])
const active = computed(() =>
    offers.value.find(({ companyId }) => companyId === activeId.value),
)
const activeHtml = computed(() =>
    withImages(chosen(active.value)?.html ?? '', data.value?.images ?? []),
)
const toSend = computed(() =>
    offers.value.filter(
        (offer) => checked.value.has(offer.companyId) && canSend(offer),
    ),
)
const sentCount = computed(
    () =>
        Object.values(results.value).filter(({ status }) => status === 'sent')
            .length,
)
const zl = (value = 0) => `${value.toLocaleString('pl-PL')} zł`

let loadId = 0
async function load() {
    const id = ++loadId
    data.value = null
    loadError.value = ''
    results.value = {}
    checked.value = new Set()
    activeId.value = null

    if (props.companyIds.length > MAX_OFFERS) {
        loadError.value = `Jednorazowo można przygotować najwyżej ${MAX_OFFERS} ofert. Zaznaczono: ${props.companyIds.length}.`
        return
    }

    loading.value = true
    try {
        const preview = await fetchOffersPreview(props.companyIds)
        if (id !== loadId) return
        data.value = preview
        checked.value = new Set(
            preview.offers
                .filter(
                    (offer) => canSend(offer) && !hasLevel(offer, 'confirm'),
                )
                .map(({ companyId }) => companyId),
        )
        activeId.value = preview.offers[0]?.companyId ?? null
    } catch (error) {
        if (id !== loadId) return
        loadError.value = getApiErrorMessage(
            error,
            'Nie udało się przygotować ofert.',
        )
    } finally {
        if (id === loadId) loading.value = false
    }
}

watch(
    () => props.isOpen,
    (isOpen) => {
        if (isOpen) load()
    },
)

function toggle(companyId: string) {
    if (checked.value.has(companyId)) checked.value.delete(companyId)
    else checked.value.add(companyId)
}

function close() {
    // Escape or a click outside must not hide a running send.
    if (isSending.value) return
    loadId++
    emit('update:isOpen', false)
    if (sentCount.value) emit('sent')
}

async function send() {
    if (isSending.value || !toSend.value.length) return
    const queue = [...toSend.value]
    isSending.value = true
    progress.value = { done: 0, all: queue.length }

    const versions = queue.map((offer) => chosen(offer)?.version as string)

    for (const [index, { companyId }] of queue.entries()) {
        sendingId.value = companyId
        try {
            results.value[companyId] = await sendOffer(
                companyId,
                versions[index],
            )
        } catch (error: any) {
            // Without an answer from the server the mail may have gone out.
            const answered = !!error?.response && error.response.status < 500
            results.value[companyId] = {
                companyId,
                status: answered ? 'failed' : 'unknown',
                error: answered
                    ? getApiErrorMessage(error, 'Nie udało się wysłać.')
                    : 'Brak odpowiedzi serwera. Zanim ponowisz, sprawdź, czy kopia przyszła na skrzynkę.',
            }
        }
        progress.value.done++
    }

    sendingId.value = null
    isSending.value = false
    const sent = queue.filter(
        ({ companyId }) => results.value[companyId].status === 'sent',
    ).length
    if (sent === queue.length) toast.success(`Wysłano oferty: ${sent}`)
    else toast.warning(`Wysłano ${sent} z ${queue.length} ofert`)
    refetch.value()
}

async function sendTest() {
    if (!activeId.value || isTesting.value) return
    isTesting.value = true
    try {
        const { email } = await sendTestOffer(activeId.value, template.value)
        toast.success(`Wysłano test na ${email}`)
    } catch (error) {
        toast.error(getApiErrorMessage(error, 'Nie udało się wysłać testu.'))
    } finally {
        isTesting.value = false
    }
}
</script>

<template>
    <Modal
        :is-open="isOpen"
        title="Wyślij ofertę"
        tall
        @update:is-open="close"
    >
        <div :class="cls.OffersModal">
            <p
                v-if="loading"
                :class="cls.message"
            >
                Przygotowuję oferty...
            </p>
            <p
                v-else-if="loadError"
                :class="[cls.message, cls.error]"
            >
                {{ loadError }}
            </p>
            <template v-else-if="data">
                <p
                    v-if="!data.configured"
                    :class="cls.banner"
                >
                    Wysyłka ofert nie jest jeszcze skonfigurowana. Możesz
                    obejrzeć podgląd.
                </p>
                <div :class="cls.columns">
                    <ul :class="cls.list">
                        <li
                            v-for="offer in offers"
                            :key="offer.companyId"
                            :class="[
                                cls.item,
                                { [cls.active]: offer.companyId === activeId },
                            ]"
                            @click="activeId = offer.companyId"
                        >
                            <input
                                type="checkbox"
                                :aria-label="`Wyślij do ${offer.companyName}`"
                                :checked="
                                    canSend(offer) &&
                                    checked.has(offer.companyId)
                                "
                                :disabled="isSending || !canSend(offer)"
                                @click.stop
                                @change="toggle(offer.companyId)"
                            />
                            <div :class="cls.details">
                                <b>{{ offer.companyName || 'Bez nazwy' }}</b>
                                <span>{{ offer.email ?? 'brak e-maila' }}</span>
                                <span v-if="offer.total"
                                    >Oszczędność {{ zl(offer.total) }}</span
                                >
                                <span
                                    v-if="offer.fees"
                                    :class="cls.info"
                                >
                                    Aktywacja {{ zl(offer.fees.activation) }},
                                    biuro {{ zl(offer.fees.office) }}, baza
                                    {{ zl(offer.fees.base) }}
                                </span>
                                <span
                                    v-for="issue in offer.issues"
                                    :key="issue.text"
                                    :class="cls[issue.level]"
                                    >{{ issue.text }}</span
                                >
                                <span
                                    v-if="sendingId === offer.companyId"
                                    :class="cls.info"
                                    >Wysyłam...</span
                                >
                                <span
                                    v-else-if="
                                        results[offer.companyId]?.status ===
                                        'sent'
                                    "
                                    :class="cls.success"
                                    >Wysłano</span
                                >
                                <span
                                    v-else-if="results[offer.companyId]"
                                    :class="cls.error"
                                    >{{ results[offer.companyId].error }}</span
                                >
                            </div>
                        </li>
                    </ul>
                    <div :class="cls.preview">
                        <template v-if="activeHtml">
                            <div
                                :class="cls.templates"
                                role="radiogroup"
                                aria-label="Wzór maila"
                            >
                                <b>Wzór:</b>
                                <label
                                    v-for="option in templates"
                                    :key="option.id"
                                    :title="option.title"
                                >
                                    <input
                                        v-model="template"
                                        type="radio"
                                        name="offer-template"
                                        :value="option.id"
                                        :disabled="isSending || isTesting"
                                    />
                                    {{ option.label }}
                                </label>
                            </div>
                            <p :class="cls.subject">
                                <b>Temat:</b> {{ active?.subject }}
                            </p>
                            <iframe
                                :srcdoc="activeHtml"
                                :class="cls.frame"
                                title="Podgląd oferty"
                                sandbox="allow-popups"
                            ></iframe>
                        </template>
                        <p
                            v-else
                            :class="cls.message"
                        >
                            Uzupełnij dane leada, żeby zobaczyć ofertę.
                        </p>
                    </div>
                </div>
            </template>
        </div>
        <div :class="cls.footer">
            <Button
                variant="secondary"
                :max="false"
                :disabled="isSending"
                @click="close"
                >{{ sentCount ? 'Zamknij' : 'Anuluj' }}</Button
            >
            <Button
                variant="secondary"
                :max="false"
                :disabled="
                    !data?.configured || !activeHtml || isTesting || isSending
                "
                :title="data ? `Na adres ${data.testEmail}` : ''"
                @click="sendTest"
                >{{
                    isTesting ? 'Wysyłam test...' : 'Wyślij test do mnie'
                }}</Button
            >
            <Button
                :max="false"
                :disabled="!data?.configured || !toSend.length || isSending"
                @click="send"
                >{{
                    isSending
                        ? `Wysyłam ${progress.done + 1} z ${progress.all}...`
                        : `Wyślij do klientów (${toSend.length})`
                }}</Button
            >
        </div>
    </Modal>
</template>
