import { $api } from '@/shared/api/api'
import { ALL_ROWS } from '@/shared/const/pagination'
import type { Municipality } from '../types/municipality'
import { useQuery } from 'vue-query'

// All gminy, loaded once and shared by every Gmina dropdown.
export const useMunicipalities = () => {
    return useQuery(
        ['municipalities', 'all-options'],
        async () => {
            const response = await $api.get<{
                municipalities: Municipality[]
            }>('municipalities', { params: { take: ALL_ROWS } })

            return response.data.municipalities.sort((a, b) =>
                a.name.localeCompare(b.name, 'pl'),
            )
        },
        {
            // No initialData: with staleTime it would count as fresh and the
            // request would never be sent.
            staleTime: 5 * 60 * 1000,
            refetchOnWindowFocus: false,
        },
    )
}
