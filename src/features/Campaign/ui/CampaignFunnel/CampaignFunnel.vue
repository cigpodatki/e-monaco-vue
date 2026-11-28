<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CampaignSummary } from '@/entities/Campaign/model/types/campaignSummary'
import cls from './CampaignFunnel.module.scss'

const props = defineProps<{ summary: CampaignSummary[] }>()

// The API returns one row per owner plus a final sums row with owner.id === 'Suma'.
const TOTAL = 'Suma'
const NO_OWNER = '__none__'
const selected = ref<string>(TOTAL)

const keyOf = (row: CampaignSummary) => row.owner?.id ?? NO_OWNER

const owners = computed(() =>
    (props.summary ?? []).filter((row) => keyOf(row) !== TOTAL),
)

const row = computed<CampaignSummary | undefined>(() =>
    (props.summary ?? []).find((r) => keyOf(r) === selected.value),
)

const stages = computed(() => {
    const r = row.value
    if (!r) return []
    const n = (v?: number) => Number(v) || 0
    const conversationsAndLater = n(r.rozmowy) + n(r.proces) + n(r.nowyKlient)
    const processAndLater = n(r.proces) + n(r.nowyKlient)
    return [
        { label: 'Wszystkie firmy', value: n(r.suma), color: '#c9c3f5' },
        { label: 'Przerobione', value: n(r.przerobiono), color: '#b0a6f2' },
        { label: 'Nadają się', value: n(r.nadajeSie), color: '#9483ee' },
        {
            label: 'Rozmowa / oferta lub dalej',
            value: conversationsAndLater,
            color: '#7a63ea',
        },
        {
            label: 'Umowa / dokumenty lub dalej',
            value: processAndLater,
            color: '#6b46fe',
        },
        { label: 'Nowy klient', value: n(r.nowyKlient), color: '#1e7a46' },
    ]
})

const max = computed(() => Math.max(1, stages.value[0]?.value ?? 1))

function pct(value: number, of: number) {
    if (!of) return '–'
    return `${Math.round((value / of) * 100)}%`
}
</script>

<template>
    <div
        v-if="summary?.length"
        :class="cls.CampaignFunnel"
    >
        <div :class="cls.top">
            <span :class="cls.title">Lejek</span>
            <select
                v-model="selected"
                :class="cls.select"
            >
                <option :value="TOTAL">Wszyscy handlowcy</option>
                <option
                    v-for="o in owners"
                    :key="keyOf(o)"
                    :value="keyOf(o)"
                >
                    {{
                        o.owner
                            ? `${o.owner.firstName ?? ''} ${o.owner.lastName ?? ''}`
                            : 'Bez opiekuna'
                    }}
                </option>
            </select>
        </div>

        <div
            v-for="(stage, i) in stages"
            :key="stage.label"
            :class="cls.stage"
        >
            <span :class="cls.label">{{ stage.label }}</span>
            <div :class="cls.track">
                <div
                    :class="cls.bar"
                    :style="{
                        width: `${Math.max(
                            (stage.value / max) * 100,
                            stage.value ? 1 : 0,
                        )}%`,
                        background: stage.color,
                    }"
                ></div>
            </div>
            <span :class="cls.value">{{ stage.value }}</span>
            <span
                :class="cls.conv"
                :title="i ? 'Konwersja z poprzedniego etapu' : ''"
                >{{ i ? pct(stage.value, stages[i - 1].value) : '' }}</span
            >
        </div>
    </div>
</template>
